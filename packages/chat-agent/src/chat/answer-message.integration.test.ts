import { randomUUID } from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { tallabyScope } from "../sites/chat-scope";
import type { TurnDeps } from "@workspace/agent/core";
import { and, db, eq, sellers, storeChatClaims, storeChatConversations, storeChatMessages } from "@workspace/db";
import { visitorHash } from "../conversations/visitor.server";
import type { ChatOutput } from "../dto/chat.dto";
import { seedStore, type SeededStore } from "../eval/seed.server";
import { STORES } from "../eval/stores.data";
import { saveKnowledge } from "../knowledge/knowledge.server";
import { createReplyQuota } from "../quota/reply-quota.server";
import { DEFAULT_CHAT_SETTINGS } from "../settings/settings.dto";
import { answerShopper, readChat, type AnswerDeps, type ChatContext } from "./answer-message.server";

/** The AI's side of a turn, written by the test. */
const says = (output: Partial<ChatOutput>) =>
  vi.fn(async () => ({
    object: { text: "أيوه عندنا", products: [], topic: "products", needsHuman: false, ...output },
    usage: { inputTokens: 10, outputTokens: 5 },
    modelId: "m",
  })) as unknown as TurnDeps["generate"] & ReturnType<typeof vi.fn>;
const promptOf = (generate: ReturnType<typeof says>, call = 0) => generate.mock.calls[call]![0].content[0].text as string;

describe.skipIf(!process.env.TEST_DATABASE_URL)("one shopper message (integration)", () => {
  let candles: SeededStore, fashion: SeededStore;
  let visitor: string;
  beforeAll(async () => {
    [candles, fashion] = await Promise.all([seedStore(STORES.candles), seedStore(STORES.fashion)]);
    await Promise.all([candles, fashion].map(({ sellerId }) => db.update(sellers).set({ plan: "basic", planExpiresAt: null, planGraceUntil: null }).where(eq(sellers.id, sellerId))));
  }, 60_000);
  beforeEach(() => {
    visitor = visitorHash(randomUUID());
  });

  const context = (store = candles, more: Partial<ChatContext> = {}): ChatContext => ({ ...tallabyScope(store.sellerId, store.storeId), visitorHash: visitor, settings: DEFAULT_CHAT_SETTINGS, locale: "ar", ...more });
  const send = (text: string, deps: AnswerDeps = {}, ctx = context(), turnId = randomUUID()) => answerShopper(ctx, { turnId, locale: "ar", text }, undefined, deps);
  const used = async (store = candles) => (await createReplyQuota({ ...tallabyScope(store.sellerId, store.storeId), dailyCap: null }).status()).used;
  const saved = (store = candles) =>
    db
      .select({ role: storeChatMessages.role, kind: storeChatMessages.kind, body: storeChatMessages.body, needsHuman: storeChatMessages.needsHuman, conversationId: storeChatMessages.conversationId })
      .from(storeChatMessages)
      .innerJoin(storeChatConversations, eq(storeChatConversations.id, storeChatMessages.conversationId))
      .where(and(eq(storeChatMessages.siteId, store.storeId), eq(storeChatConversations.visitorHash, visitor)))
      .orderBy(storeChatMessages.createdAt);

  it("answers, saves both sides and uses one reply", async () => {
    const before = await used();
    const reply = await send("عندكم شمعة فانيليا؟", { generate: says({ products: ["p1"] }) });
    expect(reply).toMatchObject({ kind: "ai", text: "أيوه عندنا", products: [{ available: expect.any(Boolean), path: expect.stringMatching(/^\/products\//) }] });
    expect(JSON.stringify(reply)).not.toContain("summary");
    expect(await saved()).toMatchObject([{ role: "user", body: "عندكم شمعة فانيليا؟" }, { role: "assistant", kind: "ai", body: "أيوه عندنا" }]);
    expect(await used()).toBe(before + 1);
  });

  it("answers the same message once, however often it is sent", async () => {
    const before = await used();
    const generate = says({ products: ["p1"] });
    const turnId = randomUUID();
    const first = await send("عندكم شمعة فانيليا؟", { generate }, context(), turnId);
    expect(await send("عندكم شمعة فانيليا؟", { generate }, context(), turnId)).toEqual(first);
    expect(generate).toHaveBeenCalledTimes(1);
    const twin = randomUUID();
    const both = await Promise.all([1, 2].map(() => send("شمعة لافندر", { generate: says({}) }, context(), twin)));
    expect(both[0]).toEqual(both[1]);
    expect(await saved()).toHaveLength(4);
    expect(await used()).toBe(before + 2);
  });

  it("gives another visitor and another store nothing of this chat", async () => {
    const turnId = randomUUID();
    await send("عندكم شمعة فانيليا؟", { generate: says({}) }, context(), turnId);
    expect(await readChat(context())).toHaveLength(1);
    expect(await readChat(context(fashion))).toEqual([]);
    expect(await readChat(context(candles, { visitorHash: visitorHash(randomUUID()) }))).toEqual([]);
    // Someone else's message id opens nothing and changes nothing.
    const stranger = context(candles, { visitorHash: visitorHash(randomUUID()) });
    expect(await send("شمعة", { generate: says({ text: "غيره" }) }, stranger, turnId)).toEqual({ kind: "failed" });
    expect((await saved())[1]).toMatchObject({ body: "أيوه عندنا" });
  });

  it("reads the history from the database, and masks phone numbers in the saved text and the prompt", async () => {
    await send("عندكم شمعة فانيليا؟ رقمي 01012345678", { generate: says({ products: ["p1"] }) });
    const generate = says({});
    await send("طب ٠١٠١٢٣٤٥٦٧٨ كلموني عن السعر", { generate });
    const prompt = promptOf(generate);
    expect(prompt).toContain("Shopper: عندكم شمعة فانيليا؟ رقمي [phone]");
    expect(prompt).toContain("You: أيوه عندنا");
    for (const text of [prompt, JSON.stringify(await saved())]) expect(text).not.toMatch(/01012345678|٠١٠١٢٣٤٥٦٧٨/);
  });

  it("never charges when saving fails", async () => {
    const before = await used();
    const turnId = randomUUID();
    const broken = vi.fn(async () => Promise.reject(new Error("db down")));
    await expect(send("عندكم شمعة فانيليا؟", { generate: says({}), save: broken }, context(), turnId)).rejects.toThrow("db down");
    expect(await used()).toBe(before);
    expect(await db.select({ state: storeChatClaims.state }).from(storeChatClaims).where(eq(storeChatClaims.turnId, turnId))).toEqual([{ state: "returned" }]);
    // Sent again, it is answered and counted once.
    expect(await send("عندكم شمعة فانيليا؟", { generate: says({}) }, context(), turnId)).toMatchObject({ kind: "ai" });
    expect(await used()).toBe(before + 1);
  });

  it("shows the real price on the card when only the sentence was wrong, and logs why without the words", async () => {
    const log = vi.spyOn(console, "warn").mockImplementation(() => {});
    const reply = await send("ايه ارخص شمعة عندكم؟", { generate: says({ text: "أرخص شمعة بـ 7 جنيه", products: ["p1"] }) });
    expect(reply).toMatchObject({ kind: "ai", text: expect.stringContaining("أقرب المنتجات"), products: [{ price: expect.any(Number) }] });
    expect(JSON.stringify(reply)).not.toMatch(/refused|7 جنيه/);
    expect(log.mock.calls).toEqual([[expect.stringMatching(/wrong_money, products shown/)]]);
    expect(String(log.mock.calls)).not.toContain("شمعة");
    log.mockRestore();
  });

  it("charges nothing for a refused or failed answer, and answers it when it is sent again", async () => {
    const before = await used();
    const turnId = randomUUID();
    expect(await send("بكام الشمعة", { generate: says({ text: "السعر 7 جنيه" }) }, context(), turnId)).toEqual({ kind: "failed" });
    expect((await saved()).at(-1)).toMatchObject({ kind: "failed", body: "" });
    expect(await readChat(context())).toMatchObject([{ reply: { kind: "failed" } }]);
    expect(await used()).toBe(before);
    expect(await send("بكام الشمعة", { generate: says({}) }, context(), turnId)).toMatchObject({ kind: "ai" });
    expect(await saved()).toHaveLength(2);
    expect(await used()).toBe(before + 1);
  });

  it("charges nothing for \"I don't know, ask on WhatsApp\", and marks the chat for the seller", async () => {
    const before = await used();
    expect(await send("بتبيعوا بالجملة؟", { generate: says({ text: "مش متأكد", topic: "unknown", needsHuman: true }) })).toMatchObject({ kind: "ai", handoff: true });
    expect(await used()).toBe(before);
    expect((await saved()).at(-1)).toMatchObject({ needsHuman: true });
    const [conversation] = await db.select().from(storeChatConversations).where(eq(storeChatConversations.visitorHash, visitor));
    expect(conversation).toMatchObject({ needsHuman: true });
  });

  it("offers no WhatsApp when the seller keeps contact details out of the chat", async () => {
    const settings = { ...DEFAULT_CHAT_SETTINGS, can: { ...DEFAULT_CHAT_SETTINGS.can, shareContact: false } };
    const generate = says({ text: "مش متأكد", topic: "unknown", needsHuman: true });
    expect(await send("بتبيعوا بالجملة؟", { generate }, context(candles, { settings }))).toMatchObject({ handoff: false });
    expect(promptOf(generate)).toContain("never mention WhatsApp");
  });

  it("answers ready questions with no AI, and says so when no replies are left", async () => {
    const entry = await saveKnowledge(tallabyScope(candles.sellerId, candles.storeId), { question: "بتغلفوا هدايا؟", answer: "أيوه، بـ 25 جنيه.", isButton: true });
    if (!entry.ok) throw new Error(entry.error);
    const generate = says({});
    const quota = { ...createReplyQuota({ ...tallabyScope(candles.sellerId, candles.storeId), dailyCap: null }), claim: async () => ({ ok: false as const }) };
    const ctx = context();
    expect(await send("السلام عليكم", { generate, quota })).toEqual({ kind: "ready", code: "greeting" });
    expect(await answerShopper(ctx, { turnId: randomUUID(), locale: "ar", buttonId: entry.id }, undefined, { generate, quota })).toEqual({ kind: "saved", text: "أيوه، بـ 25 جنيه." });
    expect(await send("بتغلفوا هدايا", { generate, quota })).toEqual({ kind: "saved", text: "أيوه، بـ 25 جنيه." });
    expect(await answerShopper(context(fashion), { turnId: randomUUID(), locale: "ar", buttonId: entry.id }, undefined, { generate })).toEqual({ kind: "failed" });
    expect(await send("عندكم شمعة فانيليا؟", { generate, quota })).toEqual({ kind: "closed" });
    expect(generate).not.toHaveBeenCalled();
    expect((await readChat(ctx)).map(({ reply }) => reply.kind)).toEqual(["ready", "saved", "saved", "closed"]);
  });

  it("keeps two first messages in one conversation, and starts a new one after a day of silence", async () => {
    await Promise.all(["شمعة فانيليا", "شمعة لافندر"].map((text) => send(text, { generate: says({}) })));
    expect(new Set((await saved()).map((row) => row.conversationId)).size).toBe(1);
    const old = new Date(Date.now() - 25 * 3_600_000).toISOString();
    await db.update(storeChatConversations).set({ lastMessageAt: old }).where(eq(storeChatConversations.visitorHash, visitor));
    expect(await readChat(context())).toEqual([]);
    const generate = says({});
    await send("عندكم شمعة ورد؟", { generate });
    expect(promptOf(generate)).not.toContain("Shopper:");
    expect(new Set((await saved()).map((row) => row.conversationId)).size).toBe(2);
  });

  it("saves nothing and charges nothing when the shopper leaves", async () => {
    const before = await used();
    const controller = new AbortController();
    const leaves = vi.fn(async () => {
      controller.abort();
      throw new DOMException("stopped", "AbortError");
    }) as unknown as TurnDeps["generate"];
    await answerShopper(context(), { turnId: randomUUID(), locale: "ar", text: "شمعة فانيليا" }, controller.signal, { generate: leaves });
    expect(await saved()).toEqual([]);
    expect(await used()).toBe(before);
  });
});
