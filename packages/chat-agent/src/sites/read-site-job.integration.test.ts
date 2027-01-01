import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { chatAccounts, chatProducts, chatSiteReads, chatSites, chatTexts, db, eq, inArray, sql } from "@workspace/db";
import { createIsolationWorld, type IsolationWorld } from "../../../lib/src/stores/isolation.fixtures";
import { ensureOutsideAccount } from "../accounts/chat-account.server";
import { tallabyScope, type ChatScope } from "./chat-scope";
import { addOutsideSite } from "./outside-site.server";
import { readSiteNow, readWaitingSites, startReading, type JobDeps } from "./read-site-job.server";

describe.skipIf(!process.env.TEST_DATABASE_URL)("reading a website (integration)", () => {
  let world: IsolationWorld;
  const host = () => `s${randomUUID().slice(0, 12)}.com`;

  const person = async (userId: string, website: string): Promise<ChatScope> => {
    const accountId = await ensureOutsideAccount(userId, "ar");
    const site = await addOutsideSite(accountId, website);
    if (!site.ok) throw new Error(site.error);
    return { accountId, siteId: site.siteId };
  };

  /** A made-up website with products /product/0 … and one rules page. */
  const website = (count: number, { price = 10, fail = false, pageMs = 1, title = (i: number) => `منتج ${i}` } = {}) => {
    const state = { opened: [] as string[], most: 0, open: 0 };
    const reader: NonNullable<JobDeps["reader"]> = {
      agent: "StoreReader",
      wait: async () => undefined,
      get: async (url) => {
        state.opened.push(url);
        state.most = Math.max(state.most, ++state.open);
        await new Promise((resolve) => setTimeout(resolve, pageMs));
        state.open--;
        const { origin, pathname } = new URL(url);
        const product = /^\/product\/(\d+)$/.exec(pathname);
        const body =
          pathname === "/"
            ? `<p>${"كلام ".repeat(80)}</p><a href="/shipping">الشحن</a>`
            : pathname === "/shipping"
              ? `<h1>الشحن</h1><p>${"التوصيل خلال ثلاثة أيام. ".repeat(60)}</p>`
              : pathname === "/sitemap.xml"
                ? `<urlset>${Array.from({ length: count }, (_, i) => `<url><loc>${origin}/product/${i}</loc></url>`).join("")}</urlset>`
                : product
                  ? `<script type="application/ld+json">${JSON.stringify({ "@type": "Product", name: title(Number(product[1])), offers: { price, priceCurrency: "EGP" } })}</script>`
                  : null;
        return fail && pathname !== "/robots.txt" ? { status: 403, body: "", finalUrl: url } : { status: body === null ? 404 : 200, body: body ?? "", finalUrl: url };
      },
    };
    return { reader, ...state, state };
  };

  const row = async ({ siteId }: ChatScope) => (await db.select().from(chatSiteReads).where(eq(chatSiteReads.siteId, siteId)))[0]!;
  const live = async (scope: ChatScope) => {
    const { liveRun } = await row(scope);
    return (await db.select().from(chatProducts).where(eq(chatProducts.siteId, scope.siteId))).filter(({ run }) => run === liveRun);
  };

  beforeAll(async () => {
    world = await createIsolationWorld(db as never);
  }, 60_000);
  const wipe = () => db.delete(chatAccounts).where(inArray(chatAccounts.userId, [world.a.sellerId, world.b.sellerId]));
  beforeEach(wipe);
  afterAll(async () => {
    if (world) await wipe();
    await world?.cleanup();
  });

  it("reads a website, starts the trial, and keeps prices and pieces of the rules", async () => {
    const scope = await person(world.a.sellerId, host());
    expect([await startReading(scope), await startReading(scope)]).toEqual([true, false]);
    const ended: ChatScope[] = [];
    expect(await readWaitingSites({ reader: website(12, { price: 1250.5 }).reader, onEnded: async (site) => ended.push(site) })).toBe(1);
    expect(ended).toEqual([scope]);
    expect(await row(scope)).toMatchObject({ state: "done", products: 12, pages: 1, reason: null, position: null, lease: null });
    const products = await live(scope);
    expect(products).toHaveLength(12);
    expect(products[0]).toMatchObject({ accountId: scope.accountId, price: "1250.500", currency: "EGP", available: null });
    expect((await db.select().from(chatTexts).where(eq(chatTexts.siteId, scope.siteId))).length).toBeGreaterThan(1);
    const [account] = await db.select().from(chatAccounts).where(eq(chatAccounts.id, scope.accountId));
    expect(new Date(account!.trialEndsAt!).getTime() - new Date(account!.trialStartedAt!).getTime()).toBe(7 * 86_400_000);
  });

  it("stops at the trial's 300 products", async () => {
    const scope = await person(world.a.sellerId, host());
    await startReading(scope);
    await readSiteNow(scope, { reader: website(450).reader });
    expect(await row(scope)).toMatchObject({ state: "done", products: 300 });
  });

  it("goes on where it stopped, with the first products already in use", async () => {
    const scope = await person(world.a.sellerId, host());
    await startReading(scope);
    // 60 pages, two at a time, 10 ms each: several slices of 40 ms on any computer.
    const site = website(60, { pageMs: 10 });
    // No time at all: one short slice each time, as if the server restarted in between.
    let runs = 0;
    while ((await readSiteNow(scope, { reader: site.reader, sliceMs: 40 }, 0)) === "paused" && runs++ < 200) {
      // The chat can be tried from its first products on, so its trial has started by then.
      const [account] = await db.select({ ends: chatAccounts.trialEndsAt }).from(chatAccounts).where(eq(chatAccounts.id, scope.accountId));
      expect(account!.ends !== null).toBe((await row(scope)).liveRun !== null);
    }
    expect(runs).toBeGreaterThan(1);
    expect(await live(scope)).toHaveLength(60);
    expect(new Set(site.state.opened).size).toBe(site.state.opened.length);
  });

  it("never lets two workers read one website, whoever added it", async () => {
    const name = host();
    const [a, b] = [await person(world.a.sellerId, name), await person(world.b.sellerId, name)];
    await startReading(a);
    await startReading(b);
    const site = website(40);
    const results = await Promise.all(Array.from({ length: 6 }, () => readSiteNow(a, { reader: site.reader })));
    expect(results.filter((result) => result === "ended")).toHaveLength(1);
    const other = website(40);
    const [first, second] = await Promise.all([readWaitingSites({ reader: other.reader }), readWaitingSites({ reader: other.reader })]);
    expect(first + second).toBe(1);
    expect([site.state.most, other.state.most]).toEqual([2, 2]);

    // While one account's reading holds the website, the other's waits.
    await startReading(a);
    await startReading(b);
    await db.update(chatSiteReads).set({ state: "reading", lease: randomUUID(), leaseUntil: sql`now() + interval '1 minute'` }).where(eq(chatSiteReads.siteId, a.siteId));
    expect(await readSiteNow(b, { reader: site.reader })).toBeNull();
    await db.update(chatSiteReads).set({ leaseUntil: sql`now() - interval '1 second'` }).where(eq(chatSiteReads.siteId, a.siteId));
    expect(await readSiteNow(b, { reader: site.reader })).toBe("ended");
  });

  it("lets a busy website rest before anyone goes on", async () => {
    const scope = await person(world.a.sellerId, host());
    await startReading(scope);
    const site = website(3);
    expect(await readSiteNow(scope, { reader: { ...site.reader, get: async (url) => ({ status: 429, body: "", finalUrl: url }) } })).toBe("paused");
    expect(await row(scope)).toMatchObject({ state: "reading", lease: null });
    expect(await readWaitingSites({ reader: site.reader })).toBe(0);
    await db.update(chatSiteReads).set({ nextAt: sql`now()` }).where(eq(chatSiteReads.siteId, scope.siteId));
    expect(await readSiteNow(scope, { reader: site.reader })).toBe("ended");
    expect(await live(scope)).toHaveLength(3);
  });

  it("drops a slice whose lease was lost", async () => {
    const scope = await person(world.a.sellerId, host());
    await startReading(scope);
    const site = website(5);
    const reader = { ...site.reader, get: async (url: string, options: { maxBytes: number }) => {
      await db.update(chatSiteReads).set({ lease: randomUUID() }).where(eq(chatSiteReads.siteId, scope.siteId));
      return site.reader.get(url, options);
    } };
    expect(await readSiteNow(scope, { reader })).toBe("lost");
    expect(await live(scope)).toHaveLength(0);
  });

  it("takes a good second reading whole, and changes nothing after a bad one", async () => {
    const scope = await person(world.a.sellerId, host());
    const again = async (site: ReturnType<typeof website>) => {
      await startReading(scope);
      await readSiteNow(scope, { reader: site.reader });
      return { ...(await row(scope)), found: await live(scope) };
    };
    const idsOf = (found: { url: string; id: string }[]) => Object.fromEntries(found.map(({ url, id }) => [url, id]));
    const first = idsOf((await again(website(20))).found);
    await db.update(chatProducts).set({ hidden: true }).where(sql`${chatProducts.siteId} = ${scope.siteId} AND ${chatProducts.url} LIKE '%/product/3'`);

    const good = await again(website(15, { price: 99 }));
    expect([good.state, good.found.length, new Set(good.found.map(({ price }) => price)), good.found.filter(({ hidden }) => hidden).map(({ url }) => url.at(-1))]).toEqual(["done", 15, new Set(["99.000"]), ["3"]]);

    // Cards of earlier chats still find their products.
    expect(first).toMatchObject(idsOf(good.found));

    const few = await again(website(7, { price: 1 }));
    expect([few.state, few.reason, few.found.length, few.found[0]!.price]).toEqual(["stopped", "too_few", 15, "99.000"]);
    const blocked = await again(website(20, { fail: true }));
    expect([blocked.state, blocked.reason, blocked.found.length]).toEqual(["stopped", "blocked", 15]);
    // Nothing of the bad readings is left behind.
    expect(await db.$count(chatProducts, eq(chatProducts.siteId, scope.siteId))).toBe(15);
  });

  it("saves texts Postgres would refuse, and gives up after a day", async () => {
    const scope = await person(world.a.sellerId, host());
    await startReading(scope);
    await readSiteNow(scope, { reader: website(1, { title: () => "Cup\u0000 \ud83d big" }).reader });
    expect((await live(scope))[0]!.title).toBe("Cup  big");
    await startReading(scope);
    await db.update(chatSiteReads).set({ startedAt: sql`now() - interval '25 hours'` }).where(eq(chatSiteReads.siteId, scope.siteId));
    expect(await readWaitingSites({ reader: website(1).reader })).toBe(0);
    expect(await row(scope)).toMatchObject({ state: "stopped", reason: "unreachable" });
  });

  it("reads only outside websites of the account itself", async () => {
    const [a, b] = [await person(world.a.sellerId, host()), await person(world.b.sellerId, host())];
    expect(await startReading({ accountId: a.accountId, siteId: b.siteId })).toBe(false);
    await db.insert(chatAccounts).values({ id: world.a.sellerId, sellerId: world.a.sellerId }).onConflictDoNothing();
    await db.insert(chatSites).values({ id: world.a.a1, accountId: world.a.sellerId, storeId: world.a.a1 }).onConflictDoNothing();
    expect(await startReading(tallabyScope(world.a.sellerId, world.a.a1))).toBe(false);
    await startReading(b);
    await expect(db.insert(chatProducts).values({ accountId: a.accountId, siteId: b.siteId, run: randomUUID(), url: "https://x.com/1", title: "x", searchText: "x" })).rejects.toThrow();
  });
});
