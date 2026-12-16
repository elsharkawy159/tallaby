import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { getLocale } from "next-intl/server";
import { db, productTranslations, products, sellerProductBrands, sellerProductCategories } from "@workspace/db";
import { countProductsWithoutWeight } from "@workspace/lib/products/weight/server";
import { getShippingRulesSettings, listShippingRules } from "@workspace/lib/stores/shipping-rules/server";
import type { StoreShippingZone } from "@workspace/lib/stores/server";
import { labelStoreCategories } from "@/lib/stores/category-labels.lib";
import { ShippingRulesSection } from "./rules.client";
import type { RuleZoneOption, RulesMoney } from "./rules.types";

/**
 * Loads the Price rules section of the Delivery page (ROADMAP.md F-150e).
 * The page already checked the store is the session seller's (or shared with
 * `store.settings`); every read here is still scoped to that seller and store
 * (CLAUDE.md rule 5). Never cached (rule 8): rules change prices.
 */
export async function ShippingRulesData({
  sellerId,
  storeId,
  money,
  zones,
  storeFreeOver,
  readOnly,
}: {
  sellerId: string;
  storeId: string;
  money: RulesMoney;
  zones: StoreShippingZone[];
  storeFreeOver: number | null;
  readOnly: boolean;
}) {
  const locale = await getLocale();
  const ar = locale.startsWith("ar");
  const [rules, settings, categoryRows, brandRows, noWeightCount] = await Promise.all([
    listShippingRules(sellerId, storeId),
    getShippingRulesSettings(sellerId, storeId),
    // The store's own lists: a rule saves only ids whose store_id is this store.
    db
      .select({
        id: sellerProductCategories.id,
        name: sellerProductCategories.name,
        nameAr: sellerProductCategories.nameAr,
        parentId: sellerProductCategories.parentId,
        position: sellerProductCategories.position,
      })
      .from(sellerProductCategories)
      .where(and(eq(sellerProductCategories.storeId, storeId), eq(sellerProductCategories.sellerId, sellerId)))
      .orderBy(asc(sellerProductCategories.position), asc(sellerProductCategories.createdAt)),
    db
      .select({ id: sellerProductBrands.id, name: sellerProductBrands.name, nameAr: sellerProductBrands.nameAr })
      .from(sellerProductBrands)
      .where(and(eq(sellerProductBrands.storeId, storeId), eq(sellerProductBrands.sellerId, sellerId)))
      .orderBy(asc(sellerProductBrands.position), asc(sellerProductBrands.createdAt)),
    countProductsWithoutWeight(sellerId, storeId),
  ]);

  // Names of the products the rules name (only those, never the whole catalog).
  const productIds = [...new Set(rules.flatMap((r) => r.conditions.flatMap((c) => (c.type === "contains_product" ? c.ids : []))))];
  const productRows = productIds.length
    ? await db
        .select({
          id: products.id,
          title: sql<string | null>`${sql`(SELECT t.title FROM ${productTranslations} t WHERE t.product_id = ${products.id} ORDER BY (t.locale = ${locale}) DESC LIMIT 1)`}`,
        })
        .from(products)
        .where(and(inArray(products.id, productIds), eq(products.storeId, storeId), eq(products.sellerId, sellerId)))
    : [];

  const zoneOptions: RuleZoneOption[] = zones.map((z) => ({
    id: z.id,
    name: (!ar && z.nameEn) || z.nameAr,
    price: z.price,
    freeOver: z.freeOver,
    enabled: z.enabled,
  }));

  return (
    <ShippingRulesSection
      storeId={storeId}
      money={money}
      rules={rules}
      settings={settings}
      zones={zoneOptions}
      categories={labelStoreCategories(categoryRows, ar ? "ar" : "en")}
      brands={brandRows.map((b) => ({ id: b.id, name: (ar ? b.nameAr : b.name) || b.name || b.nameAr || "" }))}
      productNames={Object.fromEntries(productRows.map((p) => [p.id, p.title ?? ""]))}
      noWeightCount={noWeightCount}
      storeFreeOver={storeFreeOver}
      readOnly={readOnly}
    />
  );
}
