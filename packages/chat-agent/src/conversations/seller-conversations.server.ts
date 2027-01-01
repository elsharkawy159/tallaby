import { and, asc, chatProducts, count, db, desc, eq, inArray, products, productTranslations, sql, storeChatConversations, storeChatMessages } from "@workspace/db";
import { z } from "zod";
import type { ChatScope } from "../sites/chat-scope";

/**
 * The chats as the store's seller reads them. The caller has checked the seller,
 * the store and the right to see customers. Every read filters by both ids, and
 * the visitor's hash never leaves this file.
 */

const PAGE = 20;
/** A chat is deleted 90 days after its last message, so this only stops a runaway one. */
const MESSAGES_READ = 400;

export type SellerConversation = { id: string; locale: "ar" | "en"; needsHuman: boolean; startedAt: string; lastMessageAt: string; firstQuestion: string; questions: number };
export type SellerMessage = { turnId: string; role: "user" | "assistant"; kind: "user" | "ready" | "ai" | "failed"; body: string; topic: string | null; needsHuman: boolean; at: string; products: string[] };
export type UnansweredQuestion = { turnId: string; conversationId: string; question: string; at: string };
export type Paged<T> = { items: T[]; next: string | null };

const iso = (value: string) => new Date(value).toISOString();

/** The place after the last row of a page: its time and id. One that isn't ours starts from the top. */
const cursorSchema = z.tuple([z.iso.datetime(), z.uuid()]);
const cursorOf = (at: string, id: string) => `${iso(at)}|${id}`;
const placeOf = (cursor: string | null) => (cursor ? cursorSchema.safeParse(cursor.split("|")).data : undefined);

function paged<R, T>(rows: R[], toItem: (row: R) => T, place: (row: R) => string): Paged<T> {
  const shown = rows.slice(0, PAGE);
  return { items: shown.map(toItem), next: rows.length > PAGE ? place(shown.at(-1)!) : null };
}

const ownMessages = (scope: ChatScope) => and(eq(storeChatMessages.siteId, scope.siteId), eq(storeChatMessages.accountId, scope.accountId));
const ownConversations = (scope: ChatScope) => and(eq(storeChatConversations.siteId, scope.siteId), eq(storeChatConversations.accountId, scope.accountId));
/** Asked the AI, which didn't know. A shopper who asked for a person isn't a missing answer. */
const unanswered = (scope: ChatScope) => and(ownMessages(scope), eq(storeChatMessages.needsHuman, true), eq(storeChatMessages.role, "assistant"), eq(storeChatMessages.kind, "ai"));

/** The store's chats, the last active first. */
export async function listConversations(scope: ChatScope, cursor: string | null = null): Promise<Paged<SellerConversation>> {
  const place = placeOf(cursor);
  const rows = await db
    .select({ id: storeChatConversations.id, locale: storeChatConversations.locale, needsHuman: storeChatConversations.needsHuman, startedAt: storeChatConversations.createdAt, lastMessageAt: storeChatConversations.lastMessageAt })
    .from(storeChatConversations)
    .where(and(ownConversations(scope), place && sql`(${storeChatConversations.lastMessageAt}, ${storeChatConversations.id}) < (${place[0]}::timestamptz, ${place[1]}::uuid)`))
    .orderBy(desc(storeChatConversations.lastMessageAt), desc(storeChatConversations.id))
    .limit(PAGE + 1);
  if (rows.length === 0) return { items: [], next: null };
  const firsts = await db
    .selectDistinctOn([storeChatMessages.conversationId], {
      conversationId: storeChatMessages.conversationId,
      body: storeChatMessages.body,
      questions: sql<number>`(count(*) OVER (PARTITION BY ${storeChatMessages.conversationId}))::int`,
    })
    .from(storeChatMessages)
    .where(and(ownMessages(scope), eq(storeChatMessages.role, "user"), inArray(storeChatMessages.conversationId, rows.map(({ id }) => id))))
    .orderBy(storeChatMessages.conversationId, asc(storeChatMessages.createdAt));
  const byId = new Map(firsts.map((first) => [first.conversationId, first]));
  return paged(
    rows,
    (row) => ({ ...row, locale: row.locale as "ar" | "en", startedAt: iso(row.startedAt), lastMessageAt: iso(row.lastMessageAt), firstQuestion: byId.get(row.id)?.body ?? "", questions: byId.get(row.id)?.questions ?? 0 }),
    (row) => cursorOf(row.lastMessageAt, row.id),
  );
}

/** One chat, oldest first, with the names of the products it showed. Null when it isn't this store's. */
export async function readConversation(scope: ChatScope, id: string, locale: string): Promise<SellerMessage[] | null> {
  const [own] = await db.select({ id: storeChatConversations.id }).from(storeChatConversations).where(and(ownConversations(scope), eq(storeChatConversations.id, id)));
  if (!own) return null;
  const rows = await db
    .select({
      turnId: storeChatMessages.turnId,
      role: storeChatMessages.role,
      kind: storeChatMessages.kind,
      body: storeChatMessages.body,
      topic: storeChatMessages.topic,
      needsHuman: storeChatMessages.needsHuman,
      at: storeChatMessages.createdAt,
      productIds: storeChatMessages.productIds,
    })
    .from(storeChatMessages)
    .where(and(ownMessages(scope), eq(storeChatMessages.conversationId, id)))
    .orderBy(desc(storeChatMessages.createdAt))
    .limit(MESSAGES_READ);
  const titles = await productTitles(scope, [...new Set(rows.flatMap((row) => row.productIds))], locale);
  return rows.reverse().map(({ productIds, at, ...row }) => ({ ...row, at: iso(at), products: productIds.flatMap((productId) => titles.get(productId) ?? []) }) as SellerMessage);
}

/** Names of products shown in chats: the store's own, or what was found on an outside website. */
export async function productTitles(scope: ChatScope, ids: string[], locale: string): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const found = await db.select({ id: chatProducts.id, title: chatProducts.title }).from(chatProducts).where(and(eq(chatProducts.siteId, scope.siteId), eq(chatProducts.accountId, scope.accountId), inArray(chatProducts.id, ids)));
  if (found.length) return new Map(found.map(({ id, title }) => [id, title]));
  const rows = await db
    .select({ id: products.id, title: productTranslations.title, locale: productTranslations.locale })
    .from(products)
    .innerJoin(productTranslations, eq(productTranslations.productId, products.id))
    .where(and(eq(products.storeId, scope.siteId), eq(products.sellerId, scope.accountId), inArray(products.id, ids)));
  // The shown language last, so it wins.
  return new Map(rows.sort((a, b) => Number(a.locale === locale) - Number(b.locale === locale)).map((row) => [row.id, row.title]));
}

/** Questions the AI had no answer for, the newest first. */
export async function listUnanswered(scope: ChatScope, cursor: string | null = null): Promise<Paged<UnansweredQuestion>> {
  const place = placeOf(cursor);
  const rows = await db
    .select({ id: storeChatMessages.id, turnId: storeChatMessages.turnId, conversationId: storeChatMessages.conversationId, at: storeChatMessages.createdAt })
    .from(storeChatMessages)
    .where(and(unanswered(scope), place && sql`(${storeChatMessages.createdAt}, ${storeChatMessages.id}) < (${place[0]}::timestamptz, ${place[1]}::uuid)`))
    .orderBy(desc(storeChatMessages.createdAt), desc(storeChatMessages.id))
    .limit(PAGE + 1);
  if (rows.length === 0) return { items: [], next: null };
  const questions = await db
    .select({ turnId: storeChatMessages.turnId, body: storeChatMessages.body })
    .from(storeChatMessages)
    .where(and(ownMessages(scope), eq(storeChatMessages.role, "user"), inArray(storeChatMessages.turnId, rows.map(({ turnId }) => turnId))));
  const byTurn = new Map(questions.map(({ turnId, body }) => [turnId, body]));
  return paged(rows, ({ turnId, conversationId, at }) => ({ turnId, conversationId, question: byTurn.get(turnId) ?? "", at: iso(at) }), (row) => cursorOf(row.at, row.id));
}

export async function countUnanswered(scope: ChatScope): Promise<number> {
  const [row] = await db.select({ value: count() }).from(storeChatMessages).where(unanswered(scope));
  return row?.value ?? 0;
}

/** The seller answered it, or doesn't need to: it leaves the list. False when it isn't on this store's list. */
export async function clearUnanswered(scope: ChatScope, turnId: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [row] = await tx.update(storeChatMessages).set({ needsHuman: false }).where(and(unanswered(scope), eq(storeChatMessages.turnId, turnId))).returning({ conversationId: storeChatMessages.conversationId });
    if (!row) return false;
    const [more] = await tx.select({ value: count() }).from(storeChatMessages).where(and(ownMessages(scope), eq(storeChatMessages.conversationId, row.conversationId), eq(storeChatMessages.needsHuman, true)));
    if (!more?.value) await tx.update(storeChatConversations).set({ needsHuman: false }).where(and(ownConversations(scope), eq(storeChatConversations.id, row.conversationId)));
    return true;
  });
}
