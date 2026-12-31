import { and, db, desc, eq, exists, ilike, inArray, isNull, products, productTranslations, sql } from "@workspace/db";
import type { ChatScope } from "@workspace/chat-agent";
import type { ChatOption } from "./tallaby-chat.dto";

const FOUND = 20;

/** This store's products by name, or the ones with these ids. One in Trash, or of another store, is left out. */
export async function chatProductOptions(scope: ChatScope, locale: string, { query = "", ids }: { query?: string; ids?: string[] }): Promise<ChatOption[]> {
  if (ids?.length === 0) return [];
  const pattern = `%${query.trim().replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
  const named = db.select({ one: sql`1` }).from(productTranslations).where(and(eq(productTranslations.productId, products.id), ilike(productTranslations.title, pattern)));
  // Used through a second `sql`: placed directly in a one-table select, Drizzle writes `products.id` as a bare "id", which here is the translation's own.
  const title = sql`(SELECT t.title FROM ${productTranslations} t WHERE t.product_id = ${products.id} ORDER BY (t.locale = ${locale}) DESC LIMIT 1)`;
  const rows = await db
    .select({ id: products.id, title: sql<string | null>`${title}` })
    .from(products)
    .where(and(eq(products.storeId, scope.storeId), eq(products.sellerId, scope.sellerId), isNull(products.deletedAt), ids ? inArray(products.id, ids) : query.trim() ? exists(named) : undefined))
    .orderBy(desc(products.createdAt))
    .limit(ids ? ids.length : FOUND);
  return rows.map(({ id, title }) => ({ id, title: title ?? "" }));
}
