import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { chatAccounts, chatProducts, chatSiteReads, chatSites, chatTexts, db, eq, inArray } from "@workspace/db";
import { createIsolationWorld, type IsolationWorld } from "../../../lib/src/stores/isolation.fixtures";
import { ensureOutsideAccount } from "../accounts/chat-account.server";
import { createExternalConnector } from "../connectors/external/external-connector.server";
import { createReplyQuota } from "../quota/reply-quota.server";
import type { ChatScope } from "./chat-scope";
import { importProductFile, type FileRow } from "./import-products.server";
import { addOutsideSite, removeOutsideSite } from "./outside-site.server";
import { listOwnSites, openOwnSite, readSiteProgress } from "./own-sites.server";
import { startReading } from "./read-site-job.server";

describe.skipIf(!process.env.TEST_DATABASE_URL)("product files and own websites (integration)", () => {
  let world: IsolationWorld;
  const host = `f${randomUUID().slice(0, 12)}.com`;
  const person = async (userId: string): Promise<ChatScope> => {
    const accountId = await ensureOutsideAccount(userId, "ar");
    const site = await addOutsideSite(accountId, host);
    if (!site.ok) throw new Error(site.error);
    return { accountId, siteId: site.siteId };
  };
  const rows: FileRow[] = [
    { row: 2, name: "حقيبة جلد", price: "1,200 جنيه", salePrice: "950", stock: "4", colors: "أسود، بني", images: "https://cdn.example.com/a.jpg", link: `https://www.${host}/bag` },
    { row: 3, name: "حزام", price: "300", stock: "0", link: "https://evil.example.com/belt" },
    { row: 4, name: "حزام", price: "310" },
    { row: 5, name: "محفظة", price: "100 - 200" },
    { row: 6, price: "50" },
  ];
  const opened: string[] = [];
  const find = (scope: ChatScope, word: string) => createExternalConnector(scope, { name: "متجر", pages: { get: async (url) => (opened.push(url), { status: 404, body: "", finalUrl: url }) } }).findProducts({ groups: [[word]], limit: 5 });

  beforeAll(async () => void (world = await createIsolationWorld(db as never)), 60_000);
  const wipe = () => db.delete(chatAccounts).where(inArray(chatAccounts.userId, [world.a.sellerId, world.b.sellerId]));
  beforeEach(async () => {
    opened.length = 0;
    await wipe();
  });
  afterAll(async () => {
    if (world) await wipe();
    await world?.cleanup();
  });

  it("answers from the file, with its day, and never opens a page for it", async () => {
    const scope = await person(world.a.sellerId);
    expect(await importProductFile(scope, { currency: "EGP", rows })).toEqual({ ok: true, added: 2, skipped: 2, left: 0 });
    const [bag] = await find(scope, "حقيبه");
    expect(bag).toMatchObject({ title: "حقيبة جلد", price: 950, listPrice: 1200, currency: "EGP", available: true, path: `https://www.${host}/bag`, pricedOn: expect.stringMatching(/^\d{4}-\d\d-\d\d$/) });
    // Another website's link is not followed: the card opens the store.
    expect((await find(scope, "حزام"))[0]).toMatchObject({ price: 300, available: false, path: expect.stringMatching(new RegExp(`^https://${host}/#p-`)) });
    expect(opened).toEqual([]);
    expect(await readSiteProgress(scope)).toMatchObject({ state: "done", products: 2, fromFile: true, reason: null });
    const [account] = await db.select({ ends: chatAccounts.trialEndsAt }).from(chatAccounts).where(eq(chatAccounts.id, scope.accountId));
    expect(account!.ends).not.toBeNull();
  });

  it("takes the place of a reading that failed or goes on, and keeps its pages, ids and hidden products", async () => {
    const scope = await person(world.a.sellerId);
    await startReading(scope);
    const [read] = await db.update(chatSiteReads).set({ state: "stopped", reason: "sitemap_off" }).where(eq(chatSiteReads.siteId, scope.siteId)).returning();
    await db.insert(chatTexts).values({ ...scope, run: read!.run, url: `https://${host}/shipping`, title: "الشحن", piece: 0, body: "خلال يومين", searchText: "خلال يومين" });
    await importProductFile(scope, { currency: "EGP", rows });
    const [bag] = await find(scope, "حقيبه");
    await db.update(chatProducts).set({ hidden: true }).where(eq(chatProducts.title, "حزام"));
    await importProductFile(scope, { currency: "EGP", rows: rows.map((row) => ({ ...row, salePrice: "900" })).slice(0, 2) });
    expect((await find(scope, "حقيبه"))[0]).toMatchObject({ id: bag!.id, price: 900 });
    expect(await find(scope, "حزام")).toEqual([]);
    expect(await db.select().from(chatProducts).where(eq(chatProducts.siteId, scope.siteId))).toHaveLength(2);
    expect((await db.select().from(chatTexts).where(eq(chatTexts.siteId, scope.siteId))).map(({ title }) => title)).toEqual(["الشحن"]);
  });

  it("keeps what was there when the file is no use", async () => {
    const scope = await person(world.a.sellerId);
    await importProductFile(scope, { currency: "EGP", rows });
    expect(await importProductFile(scope, { currency: "EGP", rows: [{ row: 2, name: "بلا سعر" }] })).toEqual({ ok: false, error: "no_products" });
    for (const input of [null, { currency: "XXX", rows }, { currency: "EGP", rows: [] }, { currency: "EGP", rows: [{ row: 1, hidden: "x" , name: 5 }] }]) expect(await importProductFile(scope, input)).toEqual({ ok: false, error: "invalid" });
    expect(await readSiteProgress(scope)).toMatchObject({ products: 2 });
  });

  it("lets a mistyped link go, and keeps the replies it used counted", async () => {
    const [mine, theirs] = [await person(world.a.sellerId), await person(world.b.sellerId)];
    await importProductFile(mine, { currency: "EGP", rows });
    const before = (await createReplyQuota({ ...mine, dailyCap: null }).status()).left;
    expect((await createReplyQuota({ ...mine, dailyCap: null }).claim(randomUUID())).ok).toBe(true);
    expect(await removeOutsideSite({ accountId: mine.accountId, siteId: theirs.siteId }, true)).toBe(false);
    expect(await removeOutsideSite(mine, true)).toBe(true);
    const again = await person(world.a.sellerId);
    expect((await createReplyQuota({ ...again, dailyCap: null }).status()).left).toBe(before - 1);
    await db.update(chatSites).set({ verifiedAt: new Date().toISOString() }).where(eq(chatSites.id, again.siteId));
    expect(await removeOutsideSite(again, true)).toBe(false);
  });

  it("opens only the signed-in person's own websites", async () => {
    const [mine, theirs] = [await person(world.a.sellerId), await person(world.b.sellerId)];
    expect((await listOwnSites(world.a.sellerId)).map(({ scope }) => scope)).toEqual([mine]);
    expect(await openOwnSite(world.a.sellerId, mine.siteId)).toMatchObject({ scope: mine, host, verified: false, ready: false });
    expect(await openOwnSite(world.a.sellerId, theirs.siteId)).toBeNull();
    // A store on Tallaby is not an outside website, even its owner's.
    expect(await openOwnSite(world.a.sellerId, world.a.a1)).toBeNull();
    expect(await openOwnSite(world.a.sellerId, "' OR 1=1")).toBeNull();
    const mixed = { accountId: mine.accountId, siteId: theirs.siteId };
    expect(await importProductFile(mixed, { currency: "EGP", rows })).toEqual({ ok: false, error: "not_found" });
    expect(await readSiteProgress(mixed)).toMatchObject({ state: "none" });
  });
});
