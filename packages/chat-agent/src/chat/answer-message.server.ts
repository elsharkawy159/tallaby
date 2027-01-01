import { maskPhones, runTurn, type TurnDeps } from "@workspace/agent/core";
import { createExternalConnector } from "../connectors/external/external-connector.server";
import { createTallabyConnector } from "../connectors/tallaby/tallaby-connector.server";
import type { ProductFact, StoreConnector } from "../connectors/store-connector.types";
import { readTurn, readTurns, saveTurn, type SavedAnswer, type SavedTurn, type Shopper } from "../conversations/conversations.server";
import { createChatFeature } from "../definition";
import type { ChatAnswer, ChatInput, ReadyCode } from "../dto/chat.dto";
import type { ShopperMessage } from "../dto/message.dto";
import type { ChatReply, ChatTurn, ProductCard } from "../dto/reply.types";
import { topicsIn } from "../facts/search-terms.lib";
import type { KnowledgeEntry } from "../knowledge/knowledge.dto";
import { readKnowledge } from "../knowledge/knowledge.server";
import { sameQuestion } from "../knowledge/match-knowledge.lib";
import { createReplyQuota, type ReplyQuota } from "../quota/reply-quota.server";
import type { ChatSettings } from "../settings/settings.dto";

/**
 * One shopper message, from the saved chat to the saved answer. The caller has
 * checked that the store is open for chat and the shopper is within the limits.
 * The history and the last products come from the database, never from the page.
 */

export type ChatContext = Shopper & {
  settings: ChatSettings;
  locale: "ar" | "en";
  /** An outside website and its name. Without it, a store on Tallaby. */
  outside?: { name: string };
  /** The store's own answers, for example from a cache. */
  knowledge?: () => Promise<KnowledgeEntry[]>;
};

export type AnswerDeps = Partial<TurnDeps> & { quota?: ReplyQuota; save?: typeof saveTurn };

const HISTORY_TURNS = 6;

function connectorFor(context: ChatContext): StoreConnector {
  const { accountId, siteId, locale, settings, knowledge, outside } = context;
  if (outside) return createExternalConnector({ accountId, siteId }, { name: outside.name, hasWhatsapp: settings.can.shareContact && settings.whatsapp !== "", knowledge });
  return createTallabyConnector(
    { sellerId: accountId, storeId: siteId, locale },
    { use: settings.use, sharesContact: settings.can.shareContact, hiddenProductIds: settings.hiddenProductIds, hiddenCategoryIds: settings.hiddenCategoryIds, knowledge },
  );
}

const OPTIONS_SHOWN = 6;

const toCard = ({ id, title, price, priceFrom, listPrice, currency, available, preorder, image, path, options, pricedOn }: ProductFact): ProductCard => ({
  ...{ id, title, price, ...(priceFrom && { priceFrom }), listPrice, currency, ...(pricedOn && { pricedOn }), available, preorder, image, path },
  options: options.filter((option) => option.available).map((option) => option.name).slice(0, OPTIONS_SHOWN),
});

/** What the AI may see of the chat so far. Greetings and failed answers say nothing. */
function historyOf(turns: SavedTurn[]): Pick<ChatInput, "history" | "recentProductIds"> {
  const said = turns.filter(({ answer }) => answer.kind !== "failed" && answer.body);
  return {
    history: said.slice(-HISTORY_TURNS).flatMap(({ question, answer }) => [
      { role: "user" as const, text: question },
      { role: "assistant" as const, text: answer.body },
    ]),
    recentProductIds: said.at(-1)?.answer.productIds.slice(0, 8) ?? [],
  };
}

/** Saved answers as the page shows them. Prices, stock and delivery are read again, so an old card is never wrong. */
async function toReplies(connector: StoreConnector, turns: SavedTurn[], showsProducts: boolean): Promise<ChatTurn[]> {
  const ids = showsProducts ? [...new Set(turns.flatMap(({ answer }) => answer.productIds))] : [];
  const products = new Map((ids.length ? await connector.productsByIds(ids) : []).map((fact) => [fact.id, toCard(fact)]));
  return Promise.all(
    turns.map(async ({ turnId, question, answer }): Promise<ChatTurn> => {
      if (answer.kind === "failed") return { turnId, question, reply: answer.topic === "closed" ? { kind: "closed" } : { kind: "failed" } };
      if (answer.kind === "ready") return { turnId, question, reply: answer.body ? { kind: "saved", text: answer.body } : { kind: "ready", code: answer.topic as ReadyCode } };
      const asksDelivery = answer.topic === "delivery" || topicsIn(question).has("delivery");
      const delivery = asksDelivery && answer.topic !== "off_topic" ? await connector.delivery(question) : null;
      return {
        turnId,
        question,
        reply: { kind: "ai", text: answer.body, products: answer.productIds.flatMap((id) => products.get(id) ?? []), delivery: delivery?.area ? delivery : null, handoff: answer.needsHuman },
      };
    }),
  );
}

/** The shopper's open conversation, for when the chat is opened again. */
export async function readChat(context: ChatContext, now = new Date()): Promise<ChatTurn[]> {
  const turns = await readTurns(context, now);
  return turns.length ? toReplies(connectorFor(context), turns, context.settings.can.suggestProducts) : [];
}

const plainAnswer = (more: Partial<SavedAnswer>): SavedAnswer => ({ kind: "ready", body: "", topic: null, productIds: [], needsHuman: false, ...more });

function toSaved(answer: ChatAnswer): SavedAnswer {
  if (answer.kind === "ready") return plainAnswer({ topic: answer.code, needsHuman: answer.code === "human" });
  return { kind: "ai", body: answer.text, topic: answer.topic, productIds: answer.products.map(({ id }) => id), needsHuman: answer.handoff || answer.topic === "unknown" };
}

const toReply = (answer: ChatAnswer): ChatReply =>
  answer.kind === "ready" ? answer : { kind: "ai", text: answer.text, products: answer.products.map(toCard), delivery: answer.delivery, handoff: answer.handoff };

/** Ids and the reason only: never the shopper's words or the answer. */
const logRefused = (siteId: string, reason: string) => console.warn(`[store_chat] ${siteId}: answer refused (${reason})`);

export async function answerShopper(context: ChatContext, message: ShopperMessage, signal?: AbortSignal, deps: AnswerDeps = {}): Promise<ChatReply> {
  const { settings, locale } = context;
  const { save = saveTurn, ...turnDeps } = deps;
  const askedAt = new Date();
  const connector = connectorFor(context);
  const showsProducts = settings.can.suggestProducts;

  const again = async (): Promise<ChatReply | null> => {
    const turn = await readTurn(context, message.turnId);
    return turn && turn.answer.kind !== "failed" ? (await toReplies(connector, [turn], showsProducts))[0]!.reply : null;
  };
  const [already, turns, entries] = await Promise.all([again(), readTurns(context, askedAt), (context.knowledge ?? (() => readKnowledge(context)))()]);
  if (already) return already;

  const store = (question: string, answer: SavedAnswer) => save(context, { turnId: message.turnId, question, answer, locale, askedAt }, new Date());

  // A tapped button, or the seller's question word for word: the seller's own answer, free and exact.
  const entry = "buttonId" in message ? entries.find(({ id }) => id === message.buttonId) : sameQuestion(entries, message.text);
  if (entry) {
    await store(entry.question, plainAnswer({ body: entry.answer, topic: "answer" }));
    return { kind: "saved", text: entry.answer };
  }
  // The seller deleted the button since the page was opened.
  if ("buttonId" in message) return { kind: "failed" };

  // Nothing after this line sees the shopper's phone number.
  const text = maskPhones(message.text);
  const quota = deps.quota ?? createReplyQuota({ accountId: context.accountId, siteId: context.siteId, dailyCap: settings.dailyCap });
  const failed = async (topic: "closed" | null): Promise<ChatReply> => {
    // The seller sees questions that got no answer. Losing one is no reason to show another error.
    await store(text, plainAnswer({ kind: "failed", topic })).catch(() => console.error("[store_chat] an unanswered question was not saved"));
    return { kind: topic ?? "failed" };
  };

  const feature = createChatFeature(connector, { tone: settings.tone, showsProducts });
  const input: ChatInput = { text, locale, ...historyOf(turns) };
  const result = await runTurn(feature, input, { turnId: message.turnId, ...(context.outside ? { ownerRef: context.accountId } : { sellerId: context.accountId }), refId: context.siteId, quota, signal }, turnDeps);
  if (result.status === "failed") {
    if (result.error === "aborted") return { kind: "failed" };
    if (result.error !== "no_quota") logRefused(context.siteId, result.reason ?? result.error);
    return failed(result.error === "no_quota" ? "closed" : null);
  }

  if (result.answer.kind === "ai" && result.answer.refused) logRefused(context.siteId, `${result.answer.refused}, products shown`);

  let kept: boolean;
  try {
    kept = await store(text, toSaved(result.answer));
  } catch (error) {
    await quota.giveBack(message.turnId);
    throw error;
  }
  // The same message was sent twice at once and the other one was first: its answer counts, this one doesn't show.
  if (!kept) return (await again()) ?? { kind: "failed" };
  if (result.status === "answered") {
    const free = result.answer.kind === "ai" && (result.answer.handoff || result.answer.topic === "unknown");
    // A claim left open here is given back by the daily job, so the shopper's answer never waits for it.
    await (free ? quota.giveBack(message.turnId) : quota.settle(message.turnId)).catch(() => console.error("[store_chat] a reply was not counted"));
  }
  return toReply(result.answer);
}
