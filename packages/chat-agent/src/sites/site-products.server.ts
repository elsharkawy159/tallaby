import { and, asc, chatProducts, chatSiteReads, db, eq, sql } from "@workspace/db";
import { normalizeDocsSearch } from "@workspace/lib/docs/docs-search";
import type { ChatScope } from "./chat-scope";

/** What the chat knows of an outside store's products, for its seller. */
export type SiteProduct = { id: string; title: string; url: string; image: string | null; price: number | null; currency: string | null; hidden: boolean };

const PAGE = 30;

export async function listSiteProducts({ accountId, siteId }: ChatScope, { query = "", page = 1, hidden = false }: { query?: string; page?: number; hidden?: boolean }): Promise<{ items: SiteProduct[]; more: boolean }> {
  const words = normalizeDocsSearch(query).split(" ").filter(Boolean).slice(0, 6);
  const rows = await db
    .select({ id: chatProducts.id, title: chatProducts.title, url: chatProducts.url, image: chatProducts.image, price: chatProducts.price, currency: chatProducts.currency, hidden: chatProducts.hidden })
    .from(chatProducts)
    .innerJoin(chatSiteReads, and(eq(chatSiteReads.siteId, chatProducts.siteId), eq(chatSiteReads.accountId, chatProducts.accountId), eq(chatSiteReads.liveRun, chatProducts.run)))
    .where(and(eq(chatProducts.siteId, siteId), eq(chatProducts.accountId, accountId), hidden ? eq(chatProducts.hidden, true) : undefined, ...words.map((word) => sql`strpos(${chatProducts.searchText}, ${word}) > 0`)))
    .orderBy(asc(chatProducts.title), asc(chatProducts.id))
    .limit(PAGE + 1)
    .offset((Math.max(1, page) - 1) * PAGE);
  return { items: rows.slice(0, PAGE).map((row) => ({ ...row, image: row.image?.startsWith("https://") ? row.image : null, price: row.price === null ? null : Number(row.price) })), more: rows.length > PAGE };
}

/** A hidden product never reaches a shopper, and stays hidden after the next reading. */
export async function setProductHidden({ accountId, siteId }: ChatScope, id: string, hidden: boolean): Promise<boolean> {
  return (await db.update(chatProducts).set({ hidden }).where(and(eq(chatProducts.id, id), eq(chatProducts.siteId, siteId), eq(chatProducts.accountId, accountId))).returning({ id: chatProducts.id })).length > 0;
}
