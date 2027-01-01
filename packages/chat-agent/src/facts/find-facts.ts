import type { DeliveryFact, ProductFact, StoreConnector, StoreInfo } from "../connectors/store-connector.types";
import type { ChatInput } from "../dto/chat.dto";
import { asksBestSellers, searchTerms, topicsIn, type Topic } from "./search-terms.lib";

export const MAX_PRODUCTS = 10;
/** From the last answer, for "is it in blue?". */
const MAX_RECENT = 3;

export type ChatFacts = {
  /** `code` is what the model sees instead of the id. */
  products: { code: string; fact: ProductFact }[];
  info: StoreInfo;
  topics: Set<Topic>;
  delivery: DeliveryFact | null;
  /** The seller's own answers, the ones that fit the question first. */
  knowledge: { question: string; answer: string }[];
  /** False when the seller doesn't want the chat to show products. */
  showsProducts: boolean;
  /** The question names nothing: "what do you sell?". */
  browse: boolean;
  /** They ask what sells most, and the seller's own answers don't say. */
  popular: boolean;
  budget: number | null;
  /** Nothing fits the budget, so `products` are the cheapest dearer ones. */
  overBudget: boolean;
};

/** Everything one answer may use, read live and in parallel for the connector's store. */
export async function findFacts(connector: StoreConnector, input: Pick<ChatInput, "text" | "history" | "recentProductIds">, showsProducts = true): Promise<ChatFacts> {
  const search = searchTerms(input.text);
  const topics = topicsIn(input.text);
  const bestSellers = asksBestSellers(input.text);
  // "What sells most?" is about the store, not about the last products.
  const followUp = !bestSellers && input.history.length > 0 && input.recentProductIds.length > 0;
  // "What do you sell?" has no search words; a question about returns has none either, and needs no products.
  const browse = search.groups.length === 0 && topics.size === 0 && !followUp;
  const wantsProducts = showsProducts && (search.groups.length > 0 || browse || Boolean(search.sort) || search.maxPrice !== undefined);

  const findProducts = async () => {
    if (!wantsProducts) return { products: [], overBudget: false };
    const products = await connector.findProducts({ ...search, limit: MAX_PRODUCTS });
    if (products.length || search.maxPrice === undefined) return { products, overBudget: false };
    const dearer = await connector.findProducts({ ...search, maxPrice: undefined, sort: "cheapest", limit: 3 });
    return { products: dearer, overBudget: dearer.length > 0 };
  };

  // "طب والشحن لاسكندريه؟" after a delivery question may only name the place.
  const lastQuestion = [...input.history].reverse().find((message) => message.role === "user")?.text ?? "";
  const aboutDelivery = topics.has("delivery") || (search.groups.length > 0 && topicsIn(lastQuestion).has("delivery"));

  const [recent, found, info, delivery, knowledge] = await Promise.all([
    followUp && showsProducts ? connector.productsByIds(input.recentProductIds.slice(0, MAX_RECENT)) : [],
    findProducts(),
    connector.info(),
    aboutDelivery ? connector.delivery(input.text) : null,
    connector.knowledge(input.text),
  ]);
  const unique = new Map([...recent, ...found.products].map((fact) => [fact.id, fact]));
  return {
    products: [...unique.values()].slice(0, MAX_PRODUCTS).map((fact, index) => ({ code: `p${index + 1}`, fact })),
    info,
    topics,
    delivery,
    knowledge,
    showsProducts,
    browse: browse && showsProducts,
    popular: bestSellers && !knowledge.some(({ question, answer }) => asksBestSellers(question) || asksBestSellers(answer)),
    budget: search.maxPrice ?? null,
    overBudget: found.overBudget,
  };
}
