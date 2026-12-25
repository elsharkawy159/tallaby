/**
 * The store's product index (F-154b): the compact, cached list of every product
 * the store shows that the /products filters match and count
 * (shop-filters.lib.ts). The rows are those of `readProducts`
 * (product-list.server.ts); price, sale and stock are what the card shows
 * (`toSummary`, catalog.server.ts).
 *
 * The store comes from the request host (CLAUDE.md rule 5).
 */
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { and, asc, db, desc, eq, inArray, products, productVariants } from "@workspace/db";
import { cacheProfiles, createCachedQuery } from "@workspace/cache";
import { parsePriceJson } from "@workspace/lib";
import { normalizeMinOrderQuantity } from "@workspace/lib/orders/min-order-quantity";
import { applyBundleAvailability } from "@workspace/lib/products/bundles/server";
import type { StoreCategoryFilter } from "@workspace/lib/store-sites/catalog-data";
import { productShownInStore } from "@workspace/lib/stores/scope/server";
import { variantHasStock } from "@/components/product-page/product-page.lib";
import { SIZE_TYPES } from "@/lib/product-feed/product-feed.lib";
import { searchStoreProductIds } from "@/lib/products/product-list.server";
import type { ProductLocale } from "@/lib/product-translations";
import { storefrontCatalog, storefrontCatalogTags } from "@/lib/storefront.server";
import { COLOR_TYPE_NAMES, getOptionMeta, resolveHexFromName } from "@/lib/variant-colors";
import { getVariantDisplayFields } from "@/lib/variant-localized";
import { parseVariantOption } from "@/lib/variant-utils";
import {
  MAX_VALUE_LENGTH,
  NO_SHOP_FILTERS,
  SHOP_FILTERS_MIN_PRODUCTS,
  SHOP_INDEX_MAX_PRODUCTS,
  colorKey,
  inStoreCategory,
  matchShopRows,
  shopFacets,
  shopFilterCount,
  sizeKey,
  type ShopFacets,
  type ShopFilters,
  type ShopIndex,
  type ShopIndexRow,
  type ShopIndexVariant,
} from "./shop-filters.lib";

export type ShopIndexSourceVariant = {
  option1: string | null;
  option2: string | null;
  option3: string | null;
  localized: unknown;
  stock: number | null;
};

/** One product as the database read selects it, with its variants in the seller's order. */
export type ShopIndexSource = {
  id: string;
  price: unknown;
  quantity: string | number | null;
  trackStock: boolean;
  isBundle: boolean;
  minOrderQuantity: number;
  averageRating: number | null;
  sellerBrandId: string | null;
  sellerCategoryId: string | null;
  categoryId: string | null;
  variants: ShopIndexSourceVariant[];
};

const SLOTS = ["option1", "option2", "option3"] as const;

/** Whether an option is a colour or a size: its preset kind, else (custom or no kind) its name. */
function optionGroup(kind: unknown, typeName: string): "color" | "size" | null {
  if (kind === "color" || kind === "size") return kind;
  if (typeof kind === "string" && kind !== "custom") return null;
  const name = typeName.toLowerCase();
  if (COLOR_TYPE_NAMES.includes(name)) return "color";
  return SIZE_TYPES.has(name) ? "size" : null;
}

/** The card's rule for a product without variants, its own minimum order included. */
function productInStock(row: Pick<ShopIndexSource, "trackStock" | "minOrderQuantity"> & { quantity?: unknown }): boolean {
  return row.trackStock === false || Number(row.quantity ?? 0) >= normalizeMinOrderQuantity(row.minOrderQuantity);
}

/**
 * Pure. Keys come from the variant's base option text, so they are the same in
 * every language; labels are in the page's language. Rows that are bundles
 * must carry their availability already (`applyBundleAvailability`).
 */
export function buildShopIndex(rows: ShopIndexSource[], locale: string): ShopIndex {
  // Maps, then Object.fromEntries: a seller's text such as "__proto__" stays a plain key.
  const colors = new Map<string, { label: string; hex: string | null; swatch: boolean }>();
  const sizes = new Map<string, { label: string }>();

  const readVariant = (variant: ShopIndexSourceVariant, inStock: boolean): ShopIndexVariant | null => {
    const display = getVariantDisplayFields(variant, locale as ProductLocale);
    // For a slot the row's own columns leave empty (an option written in one language only).
    const fallback = getVariantDisplayFields(variant, "en");
    const meta = getOptionMeta(variant.localized);
    const own = { colors: new Set<string>(), sizes: new Set<string>() };
    SLOTS.forEach((slot, i) => {
      const base = parseVariantOption(variant[slot]?.trim() ? variant[slot] : fallback[slot]);
      if (!base?.value) return;
      const group = optionGroup(meta?.[i]?.kind, base.typeName);
      if (!group) return;
      const key = group === "color" ? colorKey(base.value) : sizeKey(base.value);
      if (!key || key.length > MAX_VALUE_LENGTH) return;
      const label = parseVariantOption(display[slot])?.value || base.value;
      if (group === "size") {
        own.sizes.add(key);
        if (!sizes.has(key)) sizes.set(key, { label });
        return;
      }
      own.colors.add(key);
      const typed: unknown = meta?.[i]?.swatch;
      const swatch = typeof typed === "string" && typed.trim() ? typed.trim() : null;
      const known = colors.get(key);
      if (!known) colors.set(key, { label, hex: swatch ?? resolveHexFromName(key), swatch: swatch !== null });
      else if (swatch && !known.swatch) colors.set(key, { ...known, hex: swatch, swatch: true });
    });
    if (!own.colors.size && !own.sizes.size) return null;
    return { colors: [...own.colors].sort(), sizes: [...own.sizes].sort(), inStock };
  };

  const indexRows = rows.map((row): ShopIndexRow => {
    const { final, list } = parsePriceJson(row.price);
    const variants = new Map<string, ShopIndexVariant>();
    let anyVariantInStock = false;
    for (const variant of row.variants) {
      const inStock = variantHasStock(row, variant);
      anyVariantInStock ||= inStock;
      const read = readVariant(variant, inStock);
      if (read) variants.set(JSON.stringify(read), read);
    }
    return {
      id: row.id,
      price: final,
      onSale: list !== null && list > final,
      rating: row.averageRating,
      inStock: row.variants.length ? anyVariantInStock : productInStock(row),
      brandId: row.sellerBrandId,
      sellerCategoryId: row.sellerCategoryId,
      categoryId: row.categoryId,
      variants: [...variants.values()],
    };
  });

  return {
    rows: indexRows,
    colors: Object.fromEntries([...colors].map(([key, { label, hex }]) => [key, { label, hex }])),
    sizes: Object.fromEntries(sizes),
  };
}

// ------------------------------------------------------------- cache entry

/** A bundle of the index: its stock is read after the cache. */
type IndexBundle = { id: string; minOrderQuantity: number };
type CachedIndex = { index: ShopIndex; bundles: IndexBundle[] };

type PackedRow = [id: string, price: number | null, onSale: 0 | 1, inStock: 0 | 1, rating: number | null, brand: number, sellerCategory: number, category: number, variants: number[]];
type Packed = { ids: string[]; variants: ShopIndexVariant[]; rows: PackedRow[]; colors: ShopIndex["colors"]; sizes: ShopIndex["sizes"]; bundles: IndexBundle[] };

/**
 * Next's Data Cache refuses entries over 2 MB (and throws in dev), counted
 * after a second JSON pass that escapes every quote. Repeated ids and variants
 * are stored once and the rest is deflated to base64, which has no quotes.
 */
const MAX_PACKED_LENGTH = 1_900_000;

function pack({ index, bundles }: CachedIndex): string {
  const ids = new Map<string, number>();
  const idAt = (id: string | null) => {
    if (id === null) return -1;
    if (!ids.has(id)) ids.set(id, ids.size);
    return ids.get(id)!;
  };
  const variants = new Map<string, { at: number; variant: ShopIndexVariant }>();
  const variantAt = (variant: ShopIndexVariant) => {
    const key = JSON.stringify(variant);
    if (!variants.has(key)) variants.set(key, { at: variants.size, variant });
    return variants.get(key)!.at;
  };
  const rows = index.rows.map((r): PackedRow => [
    r.id,
    r.price,
    r.onSale ? 1 : 0,
    r.inStock ? 1 : 0,
    r.rating,
    idAt(r.brandId),
    idAt(r.sellerCategoryId),
    idAt(r.categoryId),
    r.variants.map(variantAt),
  ]);
  const packed: Packed = { ids: [...ids.keys()], variants: [...variants.values()].map((v) => v.variant), rows, colors: index.colors, sizes: index.sizes, bundles };
  return deflateRawSync(JSON.stringify(packed)).toString("base64");
}

function unpack(value: string): CachedIndex {
  const packed = JSON.parse(inflateRawSync(Buffer.from(value, "base64")).toString("utf8")) as Packed;
  const id = (at: number) => packed.ids[at] ?? null;
  return {
    index: {
      rows: packed.rows.map(([rowId, price, onSale, inStock, rating, brand, sellerCategory, category, variants]) => ({
        id: rowId,
        price,
        onSale: onSale === 1,
        rating,
        inStock: inStock === 1,
        brandId: id(brand),
        sellerCategoryId: id(sellerCategory),
        categoryId: id(category),
        variants: variants.map((at) => packed.variants[at]!),
      })),
      colors: packed.colors,
      sizes: packed.sizes,
    },
    bundles: packed.bundles,
  };
}

/** The packed index, or null when the store is too big for filters (cached too). A failed read throws, so it is never cached. */
const readShopIndex = createCachedQuery({
  name: "storefront:shop-index:v1",
  ttl: cacheProfiles.listing,
  tags: (sellerId: string, storeId: string, _catalogSplit: boolean, _locale: string) => storefrontCatalogTags(sellerId, storeId),
  query: async (sellerId: string, storeId: string, catalogSplit: boolean, locale: string): Promise<string | null> => {
    const rows = await db
      .select({
        id: products.id,
        price: products.price,
        quantity: products.quantity,
        trackStock: products.trackStock,
        isBundle: products.isBundle,
        minOrderQuantity: products.minOrderQuantity,
        averageRating: products.averageRating,
        sellerBrandId: products.sellerBrandId,
        sellerCategoryId: products.sellerCategoryId,
        categoryId: products.categoryId,
      })
      .from(products)
      // The conditions of `readProducts` (product-list.server.ts) for a store.
      .where(
        and(
          eq(products.status, "active"),
          eq(products.hideFromListings, false),
          eq(products.sellerId, sellerId),
          productShownInStore({ storeId, catalogSplit }),
        ),
      )
      .orderBy(desc(products.createdAt), desc(products.id))
      .limit(SHOP_INDEX_MAX_PRODUCTS + 1);
    if (rows.length > SHOP_INDEX_MAX_PRODUCTS) {
      console.warn(`[shop-index] store ${storeId} shows more than ${SHOP_INDEX_MAX_PRODUCTS} products: no filters`);
      return null;
    }

    const variantRows = rows.length
      ? await db
          .select({
            productId: productVariants.productId,
            option1: productVariants.option1,
            option2: productVariants.option2,
            option3: productVariants.option3,
            localized: productVariants.localized,
            stock: productVariants.stock,
          })
          .from(productVariants)
          .where(inArray(productVariants.productId, rows.map((row) => row.id)))
          .orderBy(asc(productVariants.position), asc(productVariants.id))
      : [];
    const byProduct = new Map<string, ShopIndexSourceVariant[]>();
    for (const { productId, ...variant } of variantRows) {
      if (productId === null) continue;
      const list = byProduct.get(productId);
      if (list) list.push(variant);
      else byProduct.set(productId, [variant]);
    }

    const index = buildShopIndex(rows.map((row) => ({ ...row, variants: byProduct.get(row.id) ?? [] })), locale);
    const bundles = rows.filter((row) => row.isBundle).map(({ id, minOrderQuantity }) => ({ id, minOrderQuantity }));
    const packed = pack({ index, bundles });
    if (packed.length > MAX_PACKED_LENGTH) {
      console.warn(`[shop-index] store ${storeId}: ${packed.length} bytes is too big to cache: no filters`);
      return null;
    }
    return packed;
  },
});

/**
 * A bundle's stock is its items' (0188), read live after the cached index as
 * every product list does: an item's stock change purges the store's lists only
 * when it reaches or leaves zero, and a bundle can sell out before that.
 */
async function withBundleStock(storeId: string, { index, bundles }: CachedIndex): Promise<ShopIndex> {
  if (!bundles.length) return index;
  const live = await applyBundleAvailability(
    storeId,
    bundles.map((bundle) => ({ ...bundle, isBundle: true, trackStock: false, quantity: 0 })),
  );
  const inStock = new Map(live.map((bundle) => [bundle.id, productInStock(bundle)]));
  return {
    ...index,
    rows: index.rows.map((row) => {
      const stock = inStock.get(row.id);
      return stock === undefined ? row : { ...row, inStock: stock, variants: row.variants.map((v) => ({ ...v, inStock: stock })) };
    }),
  };
}

/**
 * The index of one store's shown products, or null when there are no filters to
 * show: more than SHOP_INDEX_MAX_PRODUCTS products, or a failed read (logged).
 * `storeId` is the request host's store, never a client value.
 */
export async function getShopIndex(sellerId: string, storeId: string, locale: string): Promise<ShopIndex | null> {
  try {
    const { catalogSplit } = await storefrontCatalog({ storeId });
    const packed = await readShopIndex(sellerId, storeId, catalogSplit, locale);
    return packed === null ? null : await withBundleStock(storeId, unpack(packed));
  } catch (error) {
    console.error("[shop-index] read failed", error instanceof Error ? error.message : error);
    return null;
  }
}

// --------------------------------------------------------------- the listing

export type ShopListingInput = {
  sellerId: string;
  /** The request host's store, never a client value. */
  storeId: string;
  locale: string;
  category?: StoreCategoryFilter;
  /** The page's one brand (`query.brand`), checked against the store's brands. */
  brandId?: string;
  search?: string;
  /** The new filters (`query.filters`); two or more brands are in here. */
  filters: ShopFilters;
};

export type ShopListing = {
  /** The matched products' ids, in no order. Null: no new filter is in force, list as today. */
  ids: string[] | null;
  /** The choices to offer. Null: show no filters. */
  facets: ShopFacets | null;
  /** Products in the category, brand, search and filters. Null when the index can't be read. */
  total: number | null;
  /**
   * The filters in force: `filters` without the colours and sizes the store
   * doesn't have, or none when they can't be applied. Show these as picked,
   * not the address's.
   */
  applied: ShopFilters;
  /** The picked colours' and sizes' names (`color:<key>`, `size:<key>`): a pick the list offers no choice for still has one. */
  labels?: Record<string, string>;
};

/** The store's index and the products a search leaves of it, or null when either can't be read. */
async function readScope({ sellerId, storeId, locale, category, search }: ShopListingInput): Promise<{ index: ShopIndex; rows: ShopIndexRow[] } | null> {
  const index = await getShopIndex(sellerId, storeId, locale);
  if (!index) return null;
  let rows = category ? index.rows.filter((row) => inStoreCategory(row, category)) : index.rows;
  if (search) {
    try {
      const found = new Set(await searchStoreProductIds(sellerId, storeId, search, locale));
      rows = rows.filter((row) => found.has(row.id));
    } catch (error) {
      console.error("[shop-index] search failed", error instanceof Error ? error.message : error);
      return null;
    }
  }
  return { index, rows };
}

/**
 * What the /products filters list and offer (F-154c). Without an index the page
 * lists as if it had no filters, never an error.
 */
export async function loadShopListing(input: ShopListingInput): Promise<ShopListing> {
  const scope = await readScope(input);
  if (!scope) return { ids: null, facets: null, total: null, applied: NO_SHOP_FILTERS };
  const { index, rows } = scope;
  const applied: ShopFilters = {
    ...input.filters,
    colors: input.filters.colors.filter((key) => Object.hasOwn(index.colors, key)),
    sizes: input.filters.sizes.filter((key) => Object.hasOwn(index.sizes, key)),
  };
  // The page's one brand counts as a brand pick.
  const picks = input.brandId ? { ...applied, brands: [input.brandId] } : applied;
  const matched = matchShopRows(rows, picks);
  const labels = Object.fromEntries([
    ...applied.colors.map((key) => [`color:${key}`, index.colors[key]!.label]),
    ...applied.sizes.map((key) => [`size:${key}`, index.sizes[key]!.label]),
  ]);
  return {
    ids: shopFilterCount(applied) ? matched.map((row) => row.id) : null,
    facets: index.rows.length < SHOP_FILTERS_MIN_PRODUCTS ? null : shopFacets(index, rows, picks),
    total: matched.length,
    applied,
    labels,
  };
}
