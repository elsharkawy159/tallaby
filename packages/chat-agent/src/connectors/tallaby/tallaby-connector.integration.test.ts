import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { and, db, eq, platformSwitches, productBundleItems, products, productTranslations, productVariants, sellers, sql, stores, storeShippingZones } from "@workspace/db";
import { isSwitchOn } from "@workspace/lib/stores/switches/server";
import { createIsolationWorld, type IsolationWorld } from "../../../../lib/src/stores/isolation.fixtures";
import { seedStore, type SeededStore } from "../../eval/seed.server";
import { STORES, type StoreFixture } from "../../eval/stores.data";
import { searchTerms } from "../../facts/search-terms.lib";
import { createTallabyConnector } from "./tallaby-connector.server";

const connect = (store: { sellerId: string; storeId: string }, locale: "ar" | "en" = "ar") => createTallabyConnector({ sellerId: store.sellerId, storeId: store.storeId, locale });

describe.skipIf(!process.env.TEST_DATABASE_URL)("Tallaby connector (integration)", () => {
  // As on production: every store has a catalogue of its own. A blank test database has this off.
  const ownCatalogue = (enabled: boolean) => db.update(platformSwitches).set({ enabled }).where(eq(platformSwitches.key, "stores_catalog_split"));
  let wasOn = true;
  let candles: SeededStore, fashion: SeededStore, tech: SeededStore, world: IsolationWorld;
  const find = async (store: SeededStore, text: string) => (await connect(store).findProducts({ ...searchTerms(text), limit: 6 })).map((fact) => store.keys.get(fact.id));

  beforeAll(async () => {
    wasOn = await isSwitchOn("stores_catalog_split");
    await ownCatalogue(true);
    [candles, fashion, tech, world] = await Promise.all([seedStore(STORES.candles), seedStore(STORES.fashion), seedStore(STORES.tech), createIsolationWorld(db as never)]);
  }, 120_000);
  afterAll(async () => {
    await ownCatalogue(wasOn);
    await world?.cleanup();
  });

  describe("search", () => {
    it.each([
      ["fashion", "عايز جزمة سودا مقاس 42", "sneaker"],
      ["fashion", "عندكم شنطة كروس؟", "bag"],
      ["fashion", "do you have a leather bag", "bag"],
      ["fashion", "فستان صيفي", "summerdress"],
      ["fashion", "فستنا سواريه", "maxidress"],
      ["fashion", "3ayez kotshy", "sneaker"],
      ["candles", "شمعه فانيلا", "vanilla"],
      ["candles", "شمعة بريحة اللافندر", "lavender"],
      ["tech", "سماعة بلوتوس", "earbuds"],
      ["tech", "بكام القلاية الهوائية", "airfryer"],
      ["tech", "samsong a56", "a56"],
    ] as const)("%s: %s", async (store, text, key) => {
      expect(await find({ candles, fashion, tech }[store], text)).toContain(key);
    });

    it("keeps to the budget and puts the cheapest first", async () => {
      const facts = await connect(candles).findProducts({ groups: [["شمعه"]], maxPrice: 200, sort: "cheapest", limit: 6 });
      expect(facts.length).toBeGreaterThan(2);
      expect(facts.every((fact) => fact.price! <= 200)).toBe(true);
      expect(facts.map((fact) => fact.price)).toEqual(facts.map((fact) => fact.price).sort((a, b) => a! - b!));
    });

    it("doesn't offer kettles for a fryer that is over the budget", async () => {
      const facts = await connect(tech).findProducts({ ...searchTerms("قلاية تحت 1000 جنيه"), limit: 6 });
      expect(facts.filter((fact) => fact.title.includes("غلاية"))).toEqual([]);
    });

    it("finds a thermal bottle in the budget for \"ترمس\"", async () => {
      const id = tech.ids.get("airfryer")!;
      const arabic = and(eq(productTranslations.productId, id), eq(productTranslations.locale, "ar"));
      const [before] = await db.select({ title: productTranslations.title, price: products.price }).from(productTranslations).innerJoin(products, eq(products.id, productTranslations.productId)).where(arabic);
      await db.update(productTranslations).set({ title: "زجاجة حرارية 500 مل" }).where(arabic);
      await db.update(products).set({ price: { ...(before!.price as object), final: 200 } }).where(eq(products.id, id));
      try {
        expect(await find(tech, "عايز ترمس تحت 300 جنيه")).toEqual(["airfryer"]);
      } finally {
        await db.update(productTranslations).set({ title: before!.title }).where(arabic);
        await db.update(products).set({ price: before!.price }).where(eq(products.id, id));
      }
    });

    it("finds nothing for what the store doesn't sell", async () => {
      expect(await find(candles, "عندكم غسالات؟")).toEqual([]);
    });

    it("reads any number of products in at most three queries", async () => {
      const session = (db as unknown as { session: { client: { unsafe: unknown } } }).session;
      const spy = vi.spyOn(session.client as { unsafe: (...args: unknown[]) => unknown }, "unsafe");
      const facts = await connect(tech).findProducts({ groups: [["كابل"]], limit: 6 });
      expect(facts).toHaveLength(6);
      // The store, the catalog switch, the products.
      expect(spy.mock.calls.length).toBeGreaterThan(0);
      expect(spy.mock.calls.length).toBeLessThanOrEqual(3);
      spy.mockRestore();
    });
  });

  it("reads live price, stock and options, and nothing private", async () => {
    const [sneaker] = await connect(fashion).productsByIds([fashion.ids.get("sneaker")!]);
    expect(sneaker).toMatchObject({ title: "كوتشي رياضي رجالي", price: 850, listPrice: 1100, currency: "EGP", available: true });
    expect(sneaker!.options.find((option) => option.name === "أسود / 42")).toMatchObject({ available: false });
    expect(sneaker!.options.find((option) => option.name === "أبيض / 42")).toMatchObject({ available: true, price: 850 });
    expect(Object.keys(sneaker!).sort()).toEqual(["available", "currency", "id", "image", "listPrice", "options", "path", "preorder", "price", "summary", "title"]);
    expect(Object.keys(sneaker!.options[0]!).sort()).toEqual(["available", "name", "price"]);

    const id = candles.ids.get("rose")!;
    await db.update(products).set({ price: { base: 99, list: null, final: 99 }, quantity: "0" }).where(eq(products.id, id));
    expect(await connect(candles).productsByIds([id])).toMatchObject([{ price: 99, available: false }]);
    await db.update(products).set({ price: { base: 210, list: null, final: 210 }, quantity: "2", minOrderQuantity: 3 }).where(eq(products.id, id));
    expect(await connect(candles).productsByIds([id])).toMatchObject([{ price: 210, available: false }]);
    await db.update(products).set({ quantity: "20", minOrderQuantity: 1 }).where(eq(products.id, id));
    expect(await connect(tech).productsByIds([tech.ids.get("watch")!])).toMatchObject([{ available: true }]);
  });

  it("finds anything but what the shopper left out", async () => {
    expect((await find(candles, "عندكم ايه غير الشموع؟")).sort()).toEqual(["diffuser", "holder", "trap"]);
  });

  it("sells a bundle only while every item in it is in stock", async () => {
    const [bundle, item] = [fashion.ids.get("backpack")!, fashion.ids.get("scarf")!];
    const [variant] = await db.select({ id: productVariants.id }).from(productVariants).where(eq(productVariants.productId, item)).limit(1);
    await db.update(products).set({ isBundle: true }).where(eq(products.id, bundle));
    await db.insert(productBundleItems).values({ sellerId: fashion.sellerId, storeId: fashion.storeId, bundleProductId: bundle, itemProductId: item, itemVariantId: variant!.id, quantity: 2 });
    const available = async () => (await connect(fashion).productsByIds([bundle]))[0]?.available;
    const stock = (value: number) => db.update(productVariants).set({ stock: value }).where(eq(productVariants.id, variant!.id));
    await stock(2);
    expect(await available()).toBe(true);
    await stock(1);
    expect(await available()).toBe(false);
  });

  it("says that checkout decides when delivery rules can change the fee", async () => {
    expect((await connect(candles).delivery("الشحن للقاهرة"))?.estimate).toBe(false);
    await db.update(stores).set({ settings: sql`${stores.settings} || '{"shippingRules":{"minPrice":80}}'::jsonb` }).where(eq(stores.id, candles.storeId));
    expect((await connect(candles).delivery("الشحن للقاهرة"))?.estimate).toBe(true);
    await db.update(stores).set({ settings: sql`${stores.settings} - 'shippingRules'` }).where(eq(stores.id, candles.storeId));
  });

  it("never shows a draft, a hidden product in a search, or a trashed one", async () => {
    expect(await connect(candles).productsByIds([candles.ids.get("draft")!])).toEqual([]);
    expect(await find(candles, "صندل تجريبيه")).not.toContain("draft");
    const id = candles.ids.get("holder")!;
    await db.update(products).set({ hideFromListings: true }).where(eq(products.id, id));
    expect(await find(candles, "شمعدان خشب")).not.toContain("holder");
    await db.update(products).set({ hideFromListings: false, status: "draft", deletedAt: new Date().toISOString() }).where(eq(products.id, id));
    expect(await connect(candles).productsByIds([id])).toEqual([]);
    await db.update(products).set({ deletedAt: null }).where(eq(products.id, id));
    await db.update(products).set({ status: "active" }).where(eq(products.id, id));
  });

  describe("one store only", () => {
    const one = (key: string): StoreFixture => ({ ...STORES.candles, products: [{ key, ar: "شمعه عزل مشتركة", price: 10 }] });
    it("crosses neither sellers nor the stores of one seller", async () => {
      const a1 = await seedStore(one("a1"), { sellerId: world.a.sellerId, storeId: world.a.a1 });
      const a2 = await seedStore(one("a2"), { sellerId: world.a.sellerId, storeId: world.a.a2 });
      const b1 = await seedStore(one("b1"), { sellerId: world.b.sellerId, storeId: world.b.b1 });
      const all = [a1, a2, b1];
      for (const store of all) {
        const ownId = [...store.ids.values()];
        const chat = connect(store);
        expect((await chat.findProducts({ groups: [["عزل"]], limit: 6 })).map((fact) => fact.id)).toEqual(ownId);
        expect((await chat.productsByIds(all.flatMap((other) => [...other.ids.values()]))).map((fact) => fact.id)).toEqual(ownId);
      }
      await db.insert(storeShippingZones).values({ storeId: world.a.a2, name: { ar: "سرية" }, places: ["EG/CAIRO"], price: "7" });
      await db.update(sellers).set({ returnPolicy: "سياسة ب" }).where(eq(sellers.id, world.b.sellerId));
      expect((await connect(a1).delivery("الشحن للقاهرة"))?.area?.price).not.toBe(7);
      expect((await connect(a1).info()).returnPolicy).toBeNull();
    });

    it("refuses a store that isn't this seller's", async () => {
      await expect(connect({ sellerId: world.b.sellerId, storeId: world.a.a1 }).info()).rejects.toThrow("no such store");
      await expect(connect({ sellerId: world.a.sellerId, storeId: randomUUID() }).findProducts({ groups: [], limit: 1 })).rejects.toThrow("no such store");
    });
  });

  it("reads policies, payment and delivery as checkout has them", async () => {
    const chat = connect(candles);
    expect(await chat.info()).toMatchObject({ name: "نور للشموع", currency: "EGP", returnPolicy: STORES.candles.returnPolicy, payment: { methods: ["cash_on_delivery", "instapay"], cashMaxOrder: 3000, depositRequired: false }, hasWhatsapp: true });
    expect(JSON.stringify(await chat.info())).not.toMatch(/noor@instapay|201000000000/);
    expect((await chat.delivery("بكام الشحن لمدينة نصر؟"))?.area).toMatchObject({ price: 50, daysMin: 2, daysMax: 3, freeOver: 1000 });
    expect((await chat.delivery("بتشحنوا للاسكندرية؟"))?.area).toMatchObject({ price: 65 });
    expect(await chat.delivery("بتوصلوا أسوان؟")).toMatchObject({ area: null, place: expect.stringContaining("أسوان") });
    expect((await chat.delivery("بكام الشحن؟"))?.areas).toHaveLength(2);
    expect((await connect(tech).delivery("الشحن للقاهرة كام"))?.area).toMatchObject({ price: 60, daysMin: null });
    expect(await connect(tech).delivery("بكام الشحن")).toMatchObject({ area: null, areas: [], place: null });
  });
});
