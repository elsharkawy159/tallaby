import { randomUUID } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as s from "@workspace/db/schema";
import { fakeProduct } from "./testing/fake-supplier";
import { createSupplierWorld, type SupplierWorld } from "./testing/supplier-world";

/** Adding a supplier's products to a store (F-99). Skipped when TEST_DATABASE_URL is unset. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("addSupplierProducts (integration)", { timeout: 60_000 }, () => {
  let world: SupplierWorld;
  let imports: typeof import("./supplier-import.server");
  let uploadFails = false;

  const add = (storeId: string, supplierProductIds: string[], extra: Record<string, unknown> = {}, ctx = world.ctx(storeId)) =>
    imports.addSupplierProducts(
      ctx,
      "taager",
      { supplierProductIds, margin: { kind: "none" }, categoryId: world.categoryId, ...extra } as never,
      {
        ...world.deps,
        sanitizeHtml: (html) => html.replace(/<script.*?<\/script>/g, ""),
        uploadImage: async () => {
          if (uploadFails) throw new Error("bucket down");
          return `p/${randomUUID()}.jpg`;
        },
        fetchImpl: (async () => new Response("jpeg", { headers: { "content-type": "image/jpeg" } })) as unknown as typeof fetch,
      },
    );
  const items = async (...args: Parameters<typeof add>) => {
    const result = await add(...args);
    if (!result.success) throw new Error(result.error);
    return result.data;
  };
  const offer = (...products: ReturnType<typeof fakeProduct>[]) => products.forEach((product) => world.fake.state.products.set(product.id, product));
  const newId = () => `P${randomUUID().slice(0, 8)}`;
  const productRow = async (id: string) => (await world.db.select().from(s.products).where(eq(s.products.id, id)))[0]!;
  const links = (productId: string) =>
    world.db.select().from(s.supplierProducts).where(eq(s.supplierProducts.productId, productId)).orderBy(asc(s.supplierProducts.supplierProductId));

  beforeAll(async () => {
    world = await createSupplierWorld(TEST_DATABASE_URL!);
    imports = await import("./supplier-import.server");
    await world.connect(world.w.a.a1);
    await world.connect(world.w.a.a2);
  }, 120_000);

  afterAll(async () => {
    await world?.cleanup();
  });

  beforeEach(() => {
    uploadFails = false;
  });

  it("adds a draft with its photo, stock, cost and link", async () => {
    const id = newId();
    offer(fakeProduct(id, { name: "Desk lamp", descriptionHtml: "<p>Bright.</p><script>x()</script>" }));
    const [item] = await items(world.w.a.a1, [id], { margin: { kind: "amount", piastres: 5000 } });
    expect(item).toMatchObject({ name: "Desk lamp", status: "created" });

    const product = await productRow(item!.productId!);
    expect(product).toMatchObject({ storeId: world.w.a.a1, status: "draft", addedVia: "supplier", sku: `taager-${id}`, trackStock: true });
    expect(Number(product.quantity)).toBe(100);
    expect(product.price).toMatchObject({ final: 500, list: 500 });
    expect(product.images).toHaveLength(1);
    const texts = await world.db.select().from(s.productTranslations).where(eq(s.productTranslations.productId, product.id));
    expect(texts.map((text) => text.locale).sort()).toEqual(["ar", "en"]);
    expect(texts[0]).toMatchObject({ title: "Desk lamp", content: "<p>Bright.</p>" });
    expect(await links(product.id)).toMatchObject([{ supplierProductId: id, variantId: null, cost: "360.00", minPrice: "450.00", available: true }]);
    expect(await world.db.select().from(s.productCosts).where(eq(s.productCosts.productId, product.id))).toMatchObject([{ cost: "360.00", currency: "EGP" }]);
  });

  it("joins options into one product and keeps the highest cost", async () => {
    const [red, blue] = [newId(), newId()].sort() as [string, string];
    offer(
      fakeProduct(red, { name: "Shirt", options: [{ name: "Colour", value: "Red" }] }),
      fakeProduct(blue, { name: "Shirt", options: [{ name: "Colour", value: "Blue" }], minPricePiastres: 49000, available: false }),
    );
    const added = await items(world.w.a.a1, [red, blue]);
    expect(added).toHaveLength(1);
    const variants = await world.db
      .select()
      .from(s.productVariants)
      .where(eq(s.productVariants.productId, added[0]!.productId!))
      .orderBy(asc(s.productVariants.position));
    expect(variants).toMatchObject([
      { title: "Red", option1: "Red", sku: `taager-${red}`, stock: 100, isDefault: true },
      { title: "Blue", option1: "Blue", sku: `taager-${blue}`, stock: 0, isDefault: false },
    ]);
    expect((await links(added[0]!.productId!)).map((link) => link.variantId)).toEqual(variants.map((variant) => variant.id));
    expect(await world.db.select().from(s.productCosts).where(eq(s.productCosts.productId, added[0]!.productId!))).toMatchObject([{ cost: "400.00" }]);
  });

  it("adds a product once, even when pressed twice", async () => {
    const id = newId();
    offer(fakeProduct(id));
    const both = (await Promise.all([items(world.w.a.a1, [id]), items(world.w.a.a1, [id])])).flat();
    expect(both.map((item) => item.status).sort()).toEqual(["already_added", "created"]);
    expect(new Set(both.map((item) => item.productId)).size).toBe(1);

    const { productId } = both[0]!;
    await world.db.update(s.products).set({ price: { base: 999, list: 999, final: 999 } }).where(eq(s.products.id, productId!));
    expect(await items(world.w.a.a1, [id])).toMatchObject([{ status: "already_added", productId }]);
    expect((await productRow(productId!)).price).toMatchObject({ final: 999 });
    expect(await links(productId!)).toHaveLength(1);
  });

  it("says when the product is in the trash, and makes no second copy", async () => {
    const id = newId();
    offer(fakeProduct(id));
    const [first] = await items(world.w.a.a1, [id]);
    await world.db.update(s.products).set({ deletedAt: new Date().toISOString() }).where(eq(s.products.id, first!.productId!));
    expect(await items(world.w.a.a1, [id])).toMatchObject([{ status: "in_trash", productId: first!.productId }]);

    // Deleted for good (the row stays for old orders): it can be added again.
    await world.db.update(s.products).set({ purgedAt: new Date().toISOString() }).where(eq(s.products.id, first!.productId!));
    const [again] = await items(world.w.a.a1, [id]);
    expect(again!.status).toBe("created");
    expect(again!.productId).not.toBe(first!.productId);
  });

  it("keeps stores apart", async () => {
    const id = newId();
    offer(fakeProduct(id));
    const [one] = await items(world.w.a.a1, [id]);
    const [two] = await items(world.w.a.a2, [id]);
    expect([one!.status, two!.status]).toEqual(["created", "created"]);
    expect((await productRow(two!.productId!)).storeId).toBe(world.w.a.a2);
    const foreign = { ...world.ctx(world.w.b.b1), storeId: world.w.a.a1 };
    expect(await add(world.w.a.a1, [id], {}, foreign)).toEqual({ success: false, error: "not_connected" });
    expect(await imports.unlinkSupplierProduct(foreign, one!.productId!)).toBe(false);
    expect((await links(one!.productId!))[0]!.unlinkedAt).toBeNull();
  });

  it("carries on past a photo or a product that fails", async () => {
    const [good, wrong] = [newId(), newId()];
    offer(fakeProduct(good), fakeProduct(wrong, { currency: "SAR" }));
    uploadFails = true;
    const added = await items(world.w.a.a1, [good, wrong, "gone"]);
    expect(added).toMatchObject([{ status: "created" }, { status: "failed" }, { name: "gone", status: "failed" }]);
    expect((await productRow(added[0]!.productId!)).images).toBeNull();
  });

  it("refuses bad input before asking the supplier", async () => {
    world.fake.state.calls.length = 0;
    const error = async (extra: Record<string, unknown>, ids = ["x"]) => {
      const result = await add(world.w.a.a1, ids, extra);
      return result.success ? null : result.error;
    };
    expect(await error({ margin: { kind: "percent", percent: -1 } })).toBe("invalid_input");
    expect(await error({}, [])).toBe("invalid_input");
    expect(await error({}, Array.from({ length: 21 }, (_, index) => `x${index}`))).toBe("invalid_input");
    expect(await error({ categoryId: randomUUID() })).toBe("invalid_category");
    expect(world.fake.state.calls).toEqual([]);
  });

  it("unlinks a product with all its options, and links it again when added again", async () => {
    const [s1, s2] = [newId(), newId()];
    offer(fakeProduct(s1, { name: "Cup", options: [{ name: "Size", value: "S" }] }), fakeProduct(s2, { name: "Cup", options: [{ name: "Size", value: "L" }] }));
    const [cup] = await items(world.w.a.a1, [s1, s2]);
    const before = await productRow(cup!.productId!);
    expect(await imports.unlinkSupplierProduct(world.ctx(world.w.a.a1), cup!.productId!)).toBe(true);
    expect((await links(cup!.productId!)).every((link) => link.unlinkedAt)).toBe(true);
    expect(await productRow(cup!.productId!)).toEqual(before);

    expect(await items(world.w.a.a1, [s1, s2])).toMatchObject([{ status: "linked_again", productId: cup!.productId }]);
    expect((await links(cup!.productId!)).every((link) => link.unlinkedAt === null)).toBe(true);
  });

  it("marks what the store already has in a search", async () => {
    const [has, new_] = [newId(), newId()];
    offer(fakeProduct(has, { name: `Search ${has}` }), fakeProduct(new_, { name: `Search ${new_}` }));
    await items(world.w.a.a1, [has]);
    const result = await imports.searchSupplierProducts(world.ctx(world.w.a.a1), "taager", { text: "Search", cursor: null }, world.deps);
    if (!result.success) throw new Error(result.error);
    expect(result.data.groups.map((group) => [group.products[0]!.id, group.added])).toEqual([
      [has, true],
      [new_, false],
    ]);
  });

  it("keeps the cost history to real changes", async () => {
    const productId = await world.product(world.w.a.a1);
    const costs = () => world.db.select().from(s.productCosts).where(and(eq(s.productCosts.productId, productId)));
    await world.db.insert(s.productCosts).values({ productId, effectiveFrom: "2026-01-01", cost: "360.00", currency: "EGP" });
    await world.db.transaction((tx) => imports.writeSupplierCost(tx as never, productId, 36000, "EGP"));
    expect(await costs()).toHaveLength(1);
    await world.db.transaction((tx) => imports.writeSupplierCost(tx as never, productId, 41000, "EGP"));
    await world.db.transaction((tx) => imports.writeSupplierCost(tx as never, productId, 42000, "EGP"));
    expect((await costs()).map((row) => row.cost).sort()).toEqual(["360.00", "420.00"]);
  });
});
