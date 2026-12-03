import { products } from "@workspace/db";
import { PRODUCT_ADDED_VIA, type ProductAddedVia } from "@workspace/lib/products/added-via";
import { sql, type SQL } from "drizzle-orm";

/**
 * How a product was added: `products.added_via` (0199), or, for a product from
 * before it, what the row itself shows; null when nothing does (a hand-typed
 * product and one from a link look the same).
 *
 * - SKUs only our own code makes: `IMP-<file>-<row>` (`importSku`),
 *   `AI-<build>-<product>` (`builderSku`), `shopify-<id>` (Shopify import).
 * - An AI mark (0112) no later than the row itself was inserted with it, which
 *   only the file import does; the product form marks the product after saving it.
 *
 * Only `products.*` columns here: the relational `findMany` aliases them.
 */
export const productAddedVia: SQL<ProductAddedVia | null> = sql<ProductAddedVia | null>`coalesce(${products.addedVia}, case
  when ${products.sku} ~ '^IMP-[0-9A-F]{10}-[0-9A-F]+$' then 'file'
  when ${products.sku} ~ '^AI-[0-9A-F]{8}-' then 'ai'
  when ${products.sku} ~ '^shopify-[0-9]+$' then 'shopify'
  when ${products.aiSource} = 'autofill_add' and ${products.aiAssistedAt} <= ${products.createdAt} then 'file'
  when ${products.aiSource} = 'autofill_add' then 'ai'
end)`;

/** The `?via=` filter: any of the picked methods, "unknown" = not recorded. Junk from the URL is dropped; null = no filter. */
export function addedViaCondition(values: readonly string[]): SQL | null {
  const methods = PRODUCT_ADDED_VIA.filter((method) => values.includes(method));
  const parts: SQL[] = [];
  if (methods.length) parts.push(sql`${productAddedVia} in (${sql.join(methods.map((method) => sql`${method}`), sql`, `)})`);
  if (values.includes("unknown")) parts.push(sql`${productAddedVia} is null`);
  return parts.length ? sql`(${sql.join(parts, sql` or `)})` : null;
}
