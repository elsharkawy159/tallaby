import { beforeAll, describe, expect, it } from "vitest";
import { chatProducts, db, eq, sql } from "@workspace/db";
import { seedOutside, type SeededSite } from "../../eval/seed-outside.server";
import { STORES } from "../../eval/stores.data";
import type { ProductQuery } from "../store-connector.types";
import { createExternalConnector } from "./external-connector.server";
import type { PageDeps } from "./external-products.server";

const ld = (offer: object) => `<h1>x</h1><script type="application/ld+json">${JSON.stringify({ "@type": "Product", name: "x", offers: offer })}</script>`;
const page = (price: number, availability = "InStock") => ld({ price, priceCurrency: "EGP", availability: `https://schema.org/${availability}` });

describe.skipIf(!process.env.TEST_DATABASE_URL)("an outside store's answers (integration)", () => {
  let candles: SeededSite;
  let fashion: SeededSite;
  beforeAll(async () => {
    [candles, fashion] = await Promise.all([seedOutside(STORES.candles), seedOutside(STORES.fashion)]);
  }, 60_000);

  const connect = ({ scope, pages }: SeededSite, over: Partial<PageDeps> = {}) => createExternalConnector(scope, { name: "متجر", pages: { ...pages, ...over } });
  const age = (site: SeededSite) => db.update(chatProducts).set({ seenAt: sql`now() - interval '1 hour'` }).where(eq(chatProducts.siteId, site.scope.siteId));
  const find = (group: string[], more: Partial<ProductQuery> = {}): ProductQuery => ({ groups: [group], limit: 10, ...more });
  const answer = (body: string, status = 200): PageDeps["get"] => async (url) => ({ status, body, finalUrl: url });

  it("finds a product and reads its page again, once a minute", async () => {
    await age(candles);
    let opened = 0;
    const get: PageDeps["get"] = async (url) => (opened++, { status: 200, body: page(199), finalUrl: url });
    const connector = connect(candles, { get });
    const [lavender] = await connector.findProducts(find(["لافندر"]));
    expect(lavender).toMatchObject({ id: candles.ids.get("lavender"), price: 199, currency: "EGP", available: true });
    expect(lavender!.path).toMatch(/^https:\/\/.+\/product\/lavender$/);
    expect((await connector.productsByIds([lavender!.id]))[0]).toMatchObject({ price: 199 });
    expect(opened).toBe(1);
  });

  it("forgives a typo", async () => {
    await age(candles);
    expect((await connect(candles).findProducts(find(["لفندر"]))).map(({ id }) => id)).toContain(candles.ids.get("lavender"));
  });

  it("drops a product that no longer fits the budget", async () => {
    await age(candles);
    const query = find(["لافندر"], { maxPrice: 200 });
    expect(await connect(candles, { get: answer(page(190)) }).findProducts(query)).toHaveLength(1);
    await age(candles);
    expect(await connect(candles, { get: answer(page(900)) }).findProducts(query)).toEqual([]);
  });

  it("shows no price it can't confirm", async () => {
    const shown = async (over: Partial<PageDeps>) => {
      await age(fashion);
      return (await connect(fashion, over).productsByIds([fashion.ids.get("bag")!]))[0];
    };
    const unknown = { price: null, listPrice: null, available: null };
    expect(await shown({ get: async () => Promise.reject(new Error("down")) })).toMatchObject(unknown);
    expect(await shown({ get: answer("", 503) })).toMatchObject(unknown);
    expect(await shown({ get: async () => ({ status: 200, body: page(5), finalUrl: "https://other.com/product/bag" }) })).toMatchObject(unknown);
    expect(await shown({ get: async (url) => ({ status: 200, body: page(5), finalUrl: new URL("/", url).href }) })).toMatchObject(unknown);
    expect(await shown({ get: answer(ld({ price: 50 })) })).toMatchObject({ price: null });
    const started = Date.now();
    expect(await shown({ get: () => new Promise(() => undefined), waitMs: 100 })).toMatchObject(unknown);
    expect(Date.now() - started).toBeLessThan(1_500);
    expect(await shown({ get: answer(page(450, "OutOfStock")) })).toMatchObject({ price: 450, available: false });
  });

  it("forgets a product whose page is gone", async () => {
    const id = candles.ids.get("trap")!;
    await age(candles);
    expect(await connect(candles, { get: answer("", 404) }).productsByIds([id])).toEqual([]);
    expect(await connect(candles).productsByIds([id])).toEqual([]);
  });

  it("opens five pages for a question at most, and eight for an old chat", async () => {
    await age(fashion);
    let opened = 0;
    const get: PageDeps["get"] = async (url) => (opened++, fashion.pages.get(url, { maxBytes: 1 }));
    const found = await connect(fashion, { get }).findProducts({ groups: [], limit: 10 });
    expect([opened, found.length, found.filter(({ price }) => price !== null).length]).toEqual([5, 10, 5]);
    await age(fashion);
    opened = 0;
    expect(await connect(fashion, { get }).productsByIds([...fashion.ids.values()].slice(0, 20))).toHaveLength(20);
    expect(opened).toBe(8);
  });

  it("never reads another website's products or pages, nor a hidden product", async () => {
    await age(fashion);
    expect(await connect(candles).productsByIds([fashion.ids.get("bag")!])).toEqual([]);
    const mixed = createExternalConnector({ accountId: candles.scope.accountId, siteId: fashion.scope.siteId }, { name: "x", pages: fashion.pages });
    expect([await mixed.productsByIds([fashion.ids.get("bag")!]), await mixed.knowledge("الاسترجاع")]).toEqual([[], []]);
    await db.update(chatProducts).set({ hidden: true }).where(eq(chatProducts.id, fashion.ids.get("bag")!));
    expect(await connect(fashion).productsByIds([fashion.ids.get("bag")!])).toEqual([]);
    await db.update(chatProducts).set({ hidden: false }).where(eq(chatProducts.id, fashion.ids.get("bag")!));
  });

  it("answers from the pages that fit, within their size", async () => {
    const returns = await connect(candles).knowledge("ممكن ارجع الشمعة؟");
    expect(returns[0]?.question).toBe("الاستبدال والاسترجاع");
    expect(returns.length).toBeLessThanOrEqual(3);
    expect((await connect(candles).knowledge("بتشحنوا اسكندرية؟"))[0]?.answer).toContain("65");
    expect(await connect(candles).knowledge("؟")).toEqual([]);
  });
});
