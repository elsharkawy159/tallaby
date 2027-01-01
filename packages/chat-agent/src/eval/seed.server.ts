import { randomUUID } from "node:crypto";
import { and, categories, db, eq, products, productTranslations, productVariants, sellerProductCategories, sellers, sql, stores, storeShippingZones, users } from "@workspace/db";
import { createAuthUsers } from "../../../db/src/testing/auth-users";
import { tallabyScope, type ChatScope } from "../sites/chat-scope";
import { ensureTallabySite } from "../sites/tallaby-site.server";
import type { StoreFixture } from "./stores.data";

/** Test only: writes a made-up store into the local test database. Removed after the test file by `createAuthUsers`. */

export type SeededStore = ChatScope & { sellerId: string; storeId: string; ids: Map<string, string>; keys: Map<string, string> };

const chunk = <T>(rows: T[], size = 500) => Array.from({ length: Math.ceil(rows.length / size) }, (_, i) => rows.slice(i * size, (i + 1) * size));

/** With `into`, the products go to another seller's row or a second store that already exists. */
export async function seedStore(fixture: StoreFixture, into?: { sellerId: string; storeId: string }): Promise<SeededStore> {
  if (!process.env.TEST_DATABASE_URL) throw new Error("seedStore needs TEST_DATABASE_URL");
  const sellerId = into?.sellerId ?? randomUUID();
  let storeId = into?.storeId ?? "";
  if (!into) {
    const slug = `chat-${sellerId.slice(0, 8)}`;
    await createAuthUsers(sellerId);
    await db.insert(users).values({ id: sellerId, isGuest: false, role: "seller" });
    await db.insert(sellers).values({ id: sellerId, businessName: fixture.name, displayName: fixture.name, slug, subdomain: slug, supportEmail: "chat@example.test", status: "approved", returnPolicy: fixture.returnPolicy, shippingPolicy: fixture.shippingPolicy });
    const [store] = await db.select({ id: stores.id }).from(stores).where(eq(stores.sellerId, sellerId));
    storeId = store!.id;
    await db
      .update(stores)
      .set({ name: fixture.name, description: fixture.about, contact: { whatsapp: "+201000000000" }, settings: { payments: fixture.payments, shipping: { method: "own", handlingDays: 1, freeShippingOver: fixture.freeShippingOver ?? null, otherPlaces: fixture.zones.length ? "refuse" : "tallaby_rates" } } })
      .where(eq(stores.id, storeId));
    if (fixture.zones.length)
      await db.insert(storeShippingZones).values(fixture.zones.map((zone, index) => ({ storeId, name: { ar: zone.ar, en: zone.en }, places: zone.places, price: String(zone.price), freeOver: zone.freeOver ? String(zone.freeOver) : null, deliveryDaysMin: zone.days[0], deliveryDaysMax: zone.days[1], sortOrder: index })));
  }

  const [category] = await db.select({ id: categories.id }).from(categories).limit(1);
  const names = [...new Set(fixture.products.flatMap((product) => product.category ?? []))];
  const own = names.length ? await db.insert(sellerProductCategories).values(names.map((name) => ({ sellerId, storeId, name, nameAr: name }))).returning({ id: sellerProductCategories.id, name: sellerProductCategories.name }) : [];
  const categoryId = new Map(own.map((row) => [row.name, row.id]));

  const ids = new Map(fixture.products.map((product) => [product.key, randomUUID()]));
  for (const part of chunk(fixture.products)) {
    await db.insert(products).values(
      part.map((product) => ({
        id: ids.get(product.key)!,
        sellerId,
        storeId,
        categoryId: category!.id,
        sellerCategoryId: product.category ? categoryId.get(product.category) : null,
        status: product.status ?? ("active" as const),
        hideFromListings: product.hidden ?? false,
        quantity: String(product.options ? product.options.reduce((sum, option) => sum + option.stock, 0) : (product.stock ?? 20)),
        trackStock: !product.unlimited,
        price: { base: product.price, list: product.list ?? null, final: product.price },
      })),
    );
    const texts = part.flatMap((product) => [
      { productId: ids.get(product.key)!, locale: "ar", title: product.ar, description: product.description ?? null },
      ...(product.en ? [{ productId: ids.get(product.key)!, locale: "en", title: product.en, description: product.description ?? null }] : []),
    ]);
    for (const rows of chunk(texts)) await db.insert(productTranslations).values(rows);
    const options = part.flatMap((product) =>
      (product.options ?? []).map((option, index) => ({ productId: ids.get(product.key)!, option1: option.name[0], option2: option.name[1] ?? null, stock: option.stock, position: index + 1, price: { base: option.price ?? product.price, list: null, final: option.price ?? product.price } })),
    );
    for (const rows of chunk(options)) await db.insert(productVariants).values(rows);
  }
  // A database trigger may have changed a status on insert: the test needs what the fixture says.
  for (const product of fixture.products.filter((item) => item.status === "draft"))
    await db.update(products).set({ status: "draft" }).where(and(eq(products.id, ids.get(product.key)!), eq(products.sellerId, sellerId)));
  // As a running database has them. Without it, the first searches plan for empty tables and take seconds.
  await db.execute(sql`ANALYZE products, product_translations, product_variants, seller_product_categories`);
  const scope = tallabyScope(sellerId, storeId);
  await ensureTallabySite(db, scope);
  return { ...scope, sellerId, storeId, ids, keys: new Map([...ids].map(([key, id]) => [id, key])) };
}
