import "server-only";

import { and, asc, db, desc, eq, exists, ilike, inArray, isNull, or, products, productTranslations, productVariants, sql } from "@workspace/db";
import { getPriceFinal } from "@workspace/lib";
import { formatVariantTitleFromCart } from "@workspace/lib/orders";
import { productInStore } from "@workspace/lib/stores/scope/server";
import type { StoreAccessContext } from "@/lib/auth/require-seller.server";
import { isSwitchOn } from "@/lib/stores/platform-switches.server";
import type { LabelLine, LabelRef } from "./labels.lib";

/** One thing a label can be printed for. */
export type LabelItem = LabelRef & {
  title: string;
  /** The option, such as "Black, L". */
  option: string | null;
  price: number;
  /** What the barcode encodes: the option's barcode, its SKU, or the product's SKU. */
  code: string | null;
};

type LabelProduct = { id: string; title: string; items: LabelItem[] };

const SEARCH_LIMIT = 20;
const clean = (value: string | null | undefined) => value?.trim() || null;

/** Products of this store only (rule 5), each as itself or as its options. The store is already authorized. */
async function loadLabelProducts({ seller, store, actor }: StoreAccessContext, locale: string, where: ReturnType<typeof and>, limit: number): Promise<LabelProduct[]> {
  const catalogSplit = await isSwitchOn("stores_catalog_split");
  const rows = await db
    .select({
      id: products.id,
      sku: products.sku,
      price: products.price,
      // Nested: a one-table select strips the table name from a field's top-level columns.
      title: sql<string | null>`${sql`(SELECT t.title FROM ${productTranslations} t WHERE t.product_id = ${products.id} ORDER BY (t.locale = ${locale}) DESC, t.locale LIMIT 1)`}`,
    })
    .from(products)
    .where(
      and(
        eq(products.sellerId, seller.sellerId),
        isNull(products.deletedAt),
        productInStore(store.id, { catalogSplit, scope: "managed", actor: actor.kind }),
        where,
      ),
    )
    .orderBy(desc(products.createdAt), asc(products.id))
    .limit(limit);
  if (!rows.length) return [];

  const variants = await db
    .select()
    .from(productVariants)
    .where(inArray(productVariants.productId, rows.map((row) => row.id)))
    .orderBy(asc(productVariants.position), asc(productVariants.id));

  return rows.map((row) => {
    const title = row.title ?? row.sku ?? "";
    const own = variants.filter((variant) => variant.productId === row.id);
    return {
      id: row.id,
      title,
      items: own.length
        ? own.map((variant) => ({
            kind: "variant" as const,
            id: variant.id,
            title,
            option: formatVariantTitleFromCart(variant),
            price: getPriceFinal(variant.price),
            code: clean(variant.barCode) ?? clean(variant.sku) ?? clean(row.sku),
          }))
        : [{ kind: "product" as const, id: row.id, title, option: null, price: getPriceFinal(row.price), code: clean(row.sku) }],
    };
  });
}

/** The newest products, or those whose name, SKU or barcode matches. */
export async function findLabelProducts(access: StoreAccessContext, locale: string, query: string): Promise<LabelProduct[]> {
  const text = query.trim().slice(0, 100);
  const pattern = `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const where = text
    ? or(
        ilike(products.sku, pattern),
        exists(
          db
            .select({ one: sql`1` })
            .from(productTranslations)
            .where(and(eq(productTranslations.productId, products.id), ilike(productTranslations.title, pattern))),
        ),
        exists(
          db
            .select({ one: sql`1` })
            .from(productVariants)
            .where(and(eq(productVariants.productId, products.id), or(ilike(productVariants.sku, pattern), ilike(productVariants.barCode, pattern)))),
        ),
      )
    : undefined;
  return loadLabelProducts(access, locale, where, SEARCH_LIMIT);
}

/** The asked labels in the asked order; ids that aren't this store's are left out. */
export async function loadLabels(access: StoreAccessContext, locale: string, lines: readonly LabelLine[]): Promise<{ value: LabelItem; quantity: number }[]> {
  if (!lines.length) return [];
  const ids = (kind: LabelRef["kind"]) => lines.filter((line) => line.kind === kind).map((line) => line.id);
  const [productIds, variantIds] = [ids("product"), ids("variant")];
  const where = or(
    productIds.length ? inArray(products.id, productIds) : undefined,
    variantIds.length
      ? inArray(products.id, db.select({ id: productVariants.productId }).from(productVariants).where(inArray(productVariants.id, variantIds)))
      : undefined,
  );
  const items = (await loadLabelProducts(access, locale, where, lines.length)).flatMap((product) => product.items);
  return lines.flatMap(({ kind, id, quantity }) => {
    const value = items.find((item) => item.kind === kind && item.id === id);
    return value ? [{ value, quantity }] : [];
  });
}
