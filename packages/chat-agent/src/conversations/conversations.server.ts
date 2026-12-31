import { and, db, desc, eq, gte, inArray, sql, storeChatConversations, storeChatMessages } from "@workspace/db";
import type { ChatScope } from "../settings/settings.server";

/**
 * A shopper's saved chat. Every read is for one store and one visitor (the hash
 * of the cookie), so a cookie from another store, or a guessed id, finds nothing.
 */

/** After this much silence the next message starts a new conversation. */
const SILENCE_MS = 24 * 60 * 60 * 1000;
/** Questions with their answers, for the page and for the AI. */
const TURNS_READ = 20;

export type Shopper = ChatScope & { visitorHash: string };

export type SavedAnswer = { kind: "ready" | "ai" | "failed"; body: string; topic: string | null; productIds: string[]; needsHuman: boolean };
export type SavedTurn = { turnId: string; question: string; answer: SavedAnswer };

const ownConversation = (shopper: Shopper) =>
  and(eq(storeChatConversations.storeId, shopper.storeId), eq(storeChatConversations.sellerId, shopper.sellerId), eq(storeChatConversations.visitorHash, shopper.visitorHash));

type Reader = Pick<typeof db, "select">;

async function openConversationId(shopper: Shopper, now: Date, client: Reader = db): Promise<string | null> {
  const [row] = await client
    .select({ id: storeChatConversations.id })
    .from(storeChatConversations)
    .where(and(ownConversation(shopper), gte(storeChatConversations.lastMessageAt, new Date(now.getTime() - SILENCE_MS).toISOString())))
    .orderBy(desc(storeChatConversations.lastMessageAt))
    .limit(1);
  return row?.id ?? null;
}

const messageColumns = {
  turnId: storeChatMessages.turnId,
  role: storeChatMessages.role,
  kind: storeChatMessages.kind,
  body: storeChatMessages.body,
  topic: storeChatMessages.topic,
  productIds: storeChatMessages.productIds,
  needsHuman: storeChatMessages.needsHuman,
};

function toTurns(rows: { turnId: string; role: string; kind: string; body: string; topic: string | null; productIds: string[]; needsHuman: boolean }[]): SavedTurn[] {
  const questions = new Map(rows.filter((row) => row.role === "user").map((row) => [row.turnId, row.body]));
  return rows.flatMap(({ role, turnId, kind, ...answer }) => {
    const question = questions.get(turnId);
    return role === "assistant" && question !== undefined ? [{ turnId, question, answer: { ...answer, kind: kind as SavedAnswer["kind"] } }] : [];
  });
}

/** The shopper's open conversation, oldest first. Empty when there is none. */
export async function readTurns(shopper: Shopper, now: Date): Promise<SavedTurn[]> {
  const id = await openConversationId(shopper, now);
  if (!id) return [];
  const rows = await db
    .select(messageColumns)
    .from(storeChatMessages)
    .where(and(eq(storeChatMessages.conversationId, id), eq(storeChatMessages.storeId, shopper.storeId)))
    .orderBy(desc(storeChatMessages.createdAt))
    .limit(TURNS_READ * 2);
  return toTurns(rows.reverse());
}

/** One message of this shopper that was already answered, whatever its age. */
export async function readTurn(shopper: Shopper, turnId: string): Promise<SavedTurn | null> {
  const rows = await db
    .select(messageColumns)
    .from(storeChatMessages)
    .where(
      and(
        eq(storeChatMessages.storeId, shopper.storeId),
        eq(storeChatMessages.turnId, turnId),
        inArray(storeChatMessages.conversationId, db.select({ id: storeChatConversations.id }).from(storeChatConversations).where(ownConversation(shopper))),
      ),
    );
  return toTurns(rows)[0] ?? null;
}

/**
 * Saves a question with its answer. False when this message was already
 * answered: the first answer stays. A failed one is replaced when it is sent again.
 */
export async function saveTurn(shopper: Shopper, turn: SavedTurn & { locale: "ar" | "en"; askedAt: Date }, now: Date): Promise<boolean> {
  const { storeId, sellerId, visitorHash } = shopper;
  const { turnId, answer } = turn;
  return db.transaction(async (tx) => {
    // Two first messages at once make one conversation.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`store_chat:${storeId}:${visitorHash}`}, 0))`);
    const at = now.toISOString();
    let conversationId = await openConversationId(shopper, now, tx);
    if (conversationId) {
      await tx
        .update(storeChatConversations)
        .set({ lastMessageAt: at, needsHuman: sql`${storeChatConversations.needsHuman} OR ${answer.needsHuman}` })
        .where(eq(storeChatConversations.id, conversationId));
    } else {
      const [made] = await tx
        .insert(storeChatConversations)
        .values({ storeId, sellerId, visitorHash, locale: turn.locale, needsHuman: answer.needsHuman, createdAt: at, lastMessageAt: at })
        .returning({ id: storeChatConversations.id });
      conversationId = made!.id;
    }
    const row = { conversationId, storeId, sellerId, turnId };
    // Always before its answer, also when both take less than a millisecond.
    const askedAt = new Date(Math.min(turn.askedAt.getTime(), now.getTime() - 1)).toISOString();
    await tx.insert(storeChatMessages).values({ ...row, role: "user", kind: "user", body: turn.question, createdAt: askedAt }).onConflictDoNothing();
    const values = { kind: answer.kind, body: answer.body, topic: answer.topic, productIds: answer.productIds, needsHuman: answer.needsHuman, createdAt: at };
    const [saved] = await tx
      .insert(storeChatMessages)
      .values({ ...row, role: "assistant", ...values })
      .onConflictDoUpdate({
        target: [storeChatMessages.storeId, storeChatMessages.turnId, storeChatMessages.role],
        set: values,
        setWhere: and(eq(storeChatMessages.kind, "failed"), eq(storeChatMessages.conversationId, conversationId)),
      })
      .returning({ id: storeChatMessages.id });
    return Boolean(saved);
  });
}
