import "server-only";

import { and, asc, db, desc, eq, isNull, products, productTranslations, sql } from "@workspace/db";
import { productInStore } from "@workspace/lib/stores/scope/server";
import type { StoreRow } from "@workspace/lib/stores/server";
import { isSwitchOn } from "@/lib/stores/platform-switches.server";
import { SEO_AUDIT_MAX_PRODUCTS, type SeoAuditProduct } from "./seo-audit.lib";

/** The products shoppers see in this store, newest first (rule 5). The store is already authorized. */
export async function loadSeoAuditProducts(store: StoreRow, actor: "owner" | "staff"): Promise<SeoAuditProduct[]> {
  const catalogSplit = await isSwitchOn("stores_catalog_split");
  // The store's main language, else the one there is.
  const text = db
    .select({
      title: productTranslations.title,
      metaTitle: productTranslations.metaTitle,
      // Lengths only: descriptions can be long, and may hold HTML.
      descriptionLength: sql<number>`char_length(btrim(coalesce(nullif(btrim(${productTranslations.metaDescription}), ''), regexp_replace(left(${productTranslations.description}, 5000), '<[^>]*>|&nbsp;', ' ', 'g'), ''), E' \\n\\r\\t'))`.as("description_length"),
    })
    .from(productTranslations)
    .where(eq(productTranslations.productId, products.id))
    .orderBy(sql`(${productTranslations.locale} = ${store.defaultLocale}) DESC`, asc(productTranslations.locale))
    .limit(1)
    .as("seo_text");
  const rows = await db
    .select({
      id: products.id,
      sku: products.sku,
      title: text.title,
      metaTitle: text.metaTitle,
      descriptionLength: text.descriptionLength,
      hasPhoto: sql<boolean>`coalesce(jsonb_typeof(${products.images}) = 'array' AND ${products.images} <> '[]'::jsonb, false)`,
    })
    .from(products)
    .leftJoinLateral(text, sql`true`)
    .where(
      and(
        eq(products.sellerId, store.sellerId),
        eq(products.status, "active"),
        isNull(products.deletedAt),
        productInStore(store.id, { catalogSplit, actor }),
      ),
    )
    .orderBy(desc(products.createdAt), asc(products.id))
    .limit(SEO_AUDIT_MAX_PRODUCTS);
  return rows.map(({ sku, ...row }) => ({ ...row, title: row.title ?? sku ?? "", descriptionLength: row.descriptionLength ?? 0 }));
}
