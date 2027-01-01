import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { TurnDeps } from "@workspace/agent/core";
import { chatAccounts, chatProducts, chatSiteReads, chatTexts, db, eq, inArray } from "@workspace/db";
import { createIsolationWorld, type IsolationWorld } from "../../../lib/src/stores/isolation.fixtures";
import { deleteOutsideAccount, ensureOutsideAccount } from "../accounts/chat-account.server";
import { createExternalConnector } from "../connectors/external/external-connector.server";
import { readKnowledge } from "../knowledge/knowledge.server";
import type { ChatScope } from "../sites/chat-scope";
import { importProductFile } from "../sites/import-products.server";
import { addOutsideSite, removeOutsideSite } from "../sites/outside-site.server";
import { listSiteProducts, setProductHidden } from "../sites/site-products.server";
import { acceptSuggestion, dropSuggestion, readSuggestions, suggestQuestions } from "../sites/suggest-questions.server";
import { countSiteEvent, readSiteStats, readSiteStatus } from "../stats/site-stats.server";
import { deleteDocument, listDocuments, readDocument, saveDocument } from "./documents.server";

/** A pretend model that always gives `object`, and counts its calls. */
function model(object: unknown) {
  const calls: unknown[] = [];
  const generate = (async (options: unknown) => (calls.push(options), { object, modelId: "test", usage: {} })) as unknown as TurnDeps["generate"];
  return { generate, calls };
}
const broken = { generate: (async () => Promise.reject(new Error("down"))) as unknown as TurnDeps["generate"] };

describe.skipIf(!process.env.TEST_DATABASE_URL)("documents, suggestions, products and numbers (integration)", () => {
  let world: IsolationWorld;
  let mine: ChatScope;
  let theirs: ChatScope;
  const person = async (userId: string): Promise<ChatScope> => {
    const accountId = await ensureOutsideAccount(userId, "ar");
    const site = await addOutsideSite(accountId, `d${randomUUID().slice(0, 12)}.com`);
    if (!site.ok) throw new Error(site.error);
    return { accountId, siteId: site.siteId };
  };
  const wipe = () => db.delete(chatAccounts).where(inArray(chatAccounts.userId, [world.a.sellerId, world.b.sellerId]));
  const ask = async (scope: ChatScope, text: string) => (await createExternalConnector(scope, { name: "متجر" }).knowledge(text)).map(({ answer }) => answer);
  const warranty = { name: "Warranty.pdf", kind: "pdf", text: "Every blender has a two year guarantee against motor faults." };
  const words = { pieces: [{ n: 1, words: "ضمان، خلاط، عطل الموتور" }] };
  const rows = [{ row: 2, name: "خلاط أحمر", price: "900", link: undefined }, { row: 3, name: "خلاط أزرق", price: "800", link: undefined }];

  beforeAll(async () => void (world = await createIsolationWorld(db as never)), 60_000);
  beforeEach(async () => {
    await wipe();
    [mine, theirs] = [await person(world.a.sellerId), await person(world.b.sellerId)];
  });
  afterAll(async () => {
    if (world) await wipe();
    await world?.cleanup();
  });

  it("finds a document in both languages, only for its own website, and after a new reading", async () => {
    const saved = await saveDocument(mine, warranty, model(words));
    expect(saved).toMatchObject({ ok: true, bothLanguages: true });
    await importProductFile(mine, { currency: "EGP", rows });
    expect(await ask(mine, "is there a guarantee on the blender?")).toEqual([warranty.text]);
    expect(await ask(mine, "الخلاط عليه ضمان؟")).toEqual([warranty.text]);
    expect(await ask(theirs, "الخلاط عليه ضمان؟")).toEqual([]);
    if (!saved.ok) return;
    expect(await readDocument(theirs, saved.id)).toBeNull();
    expect(await deleteDocument(theirs, saved.id)).toBe(false);
    expect(await readDocument(mine, saved.id)).toEqual({ name: warranty.name, text: warranty.text });
    expect(await deleteDocument(mine, saved.id)).toBe(true);
    expect(await db.select().from(chatTexts).where(eq(chatTexts.documentId, saved.id))).toEqual([]);
  });

  it("still saves when the AI is down, and refuses what it can't keep without calling it", async () => {
    expect(await saveDocument(mine, warranty, broken)).toMatchObject({ ok: true, bothLanguages: false });
    expect(await ask(mine, "guarantee on a blender")).toEqual([warranty.text]);
    const ai = model(words);
    for (const input of [{ ...warranty, text: " " }, { ...warranty, kind: "exe" }, { ...warranty, text: "a".repeat(40_001) }]) expect(await saveDocument(mine, input, ai)).toEqual({ ok: false, error: "invalid" });
    expect(await saveDocument({ ...mine, siteId: theirs.siteId }, warranty, ai)).toEqual({ ok: false, error: "not_found" });
    expect(ai.calls).toHaveLength(0);
    // Five on the trial, also when they arrive together.
    const results = await Promise.all(Array.from({ length: 6 }, () => saveDocument(mine, warranty, model(words))));
    expect(results.filter(({ ok }) => ok)).toHaveLength(4);
    expect(await listDocuments(mine)).toHaveLength(5);
    expect(await saveDocument(mine, warranty, ai)).toEqual({ ok: false, error: "limit" });
    expect(ai.calls).toHaveLength(0);
  });

  it("suggests only what a page says, once for the same pages, and waits for a yes", async () => {
    await importProductFile(mine, { currency: "EGP", rows });
    const [read] = await db.select().from(chatSiteReads).where(eq(chatSiteReads.siteId, mine.siteId));
    const body = "التوصيل خلال 3 أيام عمل لكل المحافظات. الإرجاع خلال 14 يومًا.";
    await db.insert(chatTexts).values({ ...mine, run: read!.liveRun!, url: "https://x.com/ship", title: "الشحن", piece: 0, body, searchText: body });
    const good = { page: 1, quote: "التوصيل خلال 3 أيام عمل لكل المحافظات", question: "متى يصل الطلب؟", answer: "خلال 3 أيام عمل." };
    const ai = model({ questions: [good, { ...good, question: "كم سعر الشحن؟", answer: "50 جنيه." }, { ...good, quote: "التوصيل مجاني لكل الطلبات", question: "مجاني؟" }, { page: 1, quote: "الإرجاع خلال 14 يومًا", question: "هل يمكن الإرجاع؟", answer: "خلال ١٤ يومًا." }, { ...good, page: 9, question: "؟" }] });
    expect(await suggestQuestions(mine, broken)).toBeNull();
    expect(await suggestQuestions(mine, ai)).toBe(2);
    expect(await suggestQuestions(mine, ai)).toBeNull();
    expect(ai.calls).toHaveLength(1);
    const [first, second] = await readSuggestions(mine);
    expect([first!.question, second!.question]).toEqual(["متى يصل الطلب؟", "هل يمكن الإرجاع؟"]);
    expect(await readKnowledge(mine)).toEqual([]);
    expect(await acceptSuggestion(theirs, first!.id)).toEqual({ ok: false, error: "not_found" });
    expect(await acceptSuggestion(mine, first!.id)).toMatchObject({ ok: true });
    await dropSuggestion(mine, second!.id);
    expect(await readSuggestions(mine)).toEqual([]);
    expect(await readKnowledge(mine)).toMatchObject([{ question: "متى يصل الطلب؟", answer: "خلال 3 أيام عمل." }]);
  });

  it("lists, finds and hides only its own products", async () => {
    await importProductFile(mine, { currency: "EGP", rows });
    expect((await listSiteProducts(mine, {})).items.map(({ title }) => title)).toEqual(["خلاط أحمر", "خلاط أزرق"]);
    const { items } = await listSiteProducts(mine, { query: "ازرق" });
    expect(items).toMatchObject([{ title: "خلاط أزرق", price: 800, hidden: false }]);
    expect((await listSiteProducts(theirs, {})).items).toEqual([]);
    expect(await setProductHidden(theirs, items[0]!.id, true)).toBe(false);
    expect(await setProductHidden(mine, items[0]!.id, true)).toBe(true);
    expect((await listSiteProducts(mine, { hidden: true })).items).toHaveLength(1);
    expect((await listSiteProducts(mine, { page: 2 })).items).toEqual([]);
  });

  it("counts what shoppers did and shows where the account stands", async () => {
    expect(await readSiteStatus(mine)).toMatchObject({ state: "waiting", until: null });
    await importProductFile(mine, { currency: "EGP", rows });
    expect(await readSiteStatus(mine)).toMatchObject({ state: "trial", daysLeft: 7, verified: false, plan: null });
    expect(await readSiteStatus(mine, new Date(Date.now() + 8 * 86_400_000))).toMatchObject({ state: "ended", daysLeft: 0 });
    await Promise.all([countSiteEvent(mine, "opened"), countSiteEvent(mine, "opened"), countSiteEvent(mine, "clicked"), countSiteEvent(theirs, "opened")]);
    expect(await readSiteStats(mine, "ar")).toEqual({ opened: 2, clicked: 1, chats: 0, questions: 0, answered: 0, shown: 0, topics: [], products: [] });
  });

  it("deletes a website or an account with everything in it, and nobody else's", async () => {
    await importProductFile(mine, { currency: "EGP", rows });
    await saveDocument(mine, warranty, model(words));
    expect(await removeOutsideSite({ ...mine, siteId: theirs.siteId })).toBe(false);
    expect(await removeOutsideSite(mine)).toBe(true);
    for (const table of [chatProducts, chatTexts]) expect(await db.select().from(table).where(eq(table.siteId, mine.siteId))).toEqual([]);
    expect(await deleteOutsideAccount(mine.accountId)).toBe(true);
    expect(await deleteOutsideAccount(mine.accountId)).toBe(false);
    expect(await readSiteStatus(theirs)).toMatchObject({ state: "waiting" });
  });
});
