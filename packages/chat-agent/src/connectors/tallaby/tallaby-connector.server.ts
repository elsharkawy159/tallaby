import type { KnowledgeEntry } from "../../knowledge/knowledge.dto";
import { readKnowledge } from "../../knowledge/knowledge.server";
import { knowledgeFor } from "../../knowledge/match-knowledge.lib";
import { tallabyScope } from "../../sites/chat-scope";
import type { ChatSettings } from "../../settings/settings.dto";
import type { StoreConnector } from "../store-connector.types";
import { readStore, storeCurrency, storeDelivery, storeInfo } from "./tallaby-info.server";
import { findStoreProducts, readStoreProducts, type StoreScope } from "./tallaby-products.server";

export type TallabyOptions = {
  /** What the seller lets the chat answer from. Everything without it. */
  use?: ChatSettings["use"];
  hiddenProductIds?: readonly string[];
  hiddenCategoryIds?: readonly string[];
  /** False: the chat never sends the shopper to WhatsApp. */
  sharesContact?: boolean;
  /** The store's own answers, for example from a cache. */
  knowledge?: () => Promise<KnowledgeEntry[]>;
};

/**
 * A store on Tallaby, for one message. The ids come from the request host's
 * store, never from the client. The store is read once and only if a method
 * needs it; a store that isn't this seller's, or isn't live, throws.
 */
export function createTallabyConnector(ids: { sellerId: string; storeId: string; locale: "ar" | "en" }, options: TallabyOptions = {}): StoreConnector {
  const { use, sharesContact = true, hiddenProductIds = [], hiddenCategoryIds = [], knowledge = () => readKnowledge(tallabyScope(ids.sellerId, ids.storeId)) } = options;
  const load = async () => {
    const store = await readStore(ids.sellerId, ids.storeId);
    if (!store) throw new Error("store_chat: no such store");
    const scope: StoreScope = { ...ids, currency: storeCurrency(store), hiddenProductIds, hiddenCategoryIds };
    return { store, scope };
  };
  let loaded: ReturnType<typeof load> | undefined;
  const open = () => (loaded ??= load());

  return {
    findProducts: async (query) => findStoreProducts((await open()).scope, query),
    productsByIds: async (productIds) => readStoreProducts((await open()).scope, productIds),
    info: async () => {
      const { store, scope } = await open();
      const read = await storeInfo(scope, store);
      const info = sharesContact ? read : { ...read, hasWhatsapp: false };
      if (!use) return info;
      return {
        ...info,
        about: use.about ? info.about : null,
        returnPolicy: use.returns ? info.returnPolicy : null,
        shippingPolicy: use.delivery ? info.shippingPolicy : null,
        payment: use.payment ? info.payment : { methods: [], cashMaxOrder: null, depositRequired: false },
      };
    },
    delivery: async (text) => {
      if (use && !use.delivery) return null;
      const { store, scope } = await open();
      return storeDelivery(scope, store, text);
    },
    knowledge: async (text) => knowledgeFor(await knowledge(), text),
  };
}
