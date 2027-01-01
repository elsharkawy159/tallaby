import { createHash, randomUUID } from "node:crypto";
import { and, chatSiteReads, chatSites, chatTexts, db, eq, sql } from "@workspace/db";
import { mappedRowSchema, splitImageLinks, validateRow, type ValidRow } from "@workspace/lib/products/file-rows";
import { isStoreCurrency } from "@workspace/lib";
import type { FoundProduct } from "@workspace/store-reader";
import { z } from "zod";
import { startTrial } from "../accounts/chat-account.server";
import type { ChatScope } from "./chat-scope";
import { dropOthers, productLimit, replaceProducts, saveProducts } from "./read-site-job.server";

/**
 * A seller's own product file, for a website we can't read (F-206f). The browser
 * read it; every row is checked again here, by the rules of the dashboard's own
 * import. It takes the place of what the chat knew; the website's pages stay.
 */

/** Products one file may have, whatever the plan. */
export const FILE_PRODUCTS_MAX = 2_000;
const SUMMARY_MAX = 600;

const fileRowSchema = mappedRowSchema.pick({ row: true, name: true, nameAr: true, nameEn: true, description: true, descriptionAr: true, descriptionEn: true, price: true, salePrice: true, stock: true, images: true, colors: true, sizes: true }).extend({ link: z.string().max(2_000).optional() });
export type FileRow = z.infer<typeof fileRowSchema>;
const inputSchema = z.object({ currency: z.string().refine(isStoreCurrency), rows: z.array(fileRowSchema).min(1).max(FILE_PRODUCTS_MAX) });

export type ImportResult = { ok: true; added: number; /** Without a name or a clear price. */ skipped: number; /** More than the plan keeps. */ left: number } | { ok: false; error: "invalid" | "no_products" | "not_found" };

/** The product's page when the file says one on this website; else the website itself, told apart by the name. */
function addressOf(link: string | undefined, title: string, site: { host: string }): string {
  try {
    const url = new URL(link ?? "");
    if (url.protocol === "https:" && !url.username && !url.port && url.hostname.toLowerCase().replace(/^www\./, "") === site.host) return url.href;
  } catch {
    // No link, or not one.
  }
  return `https://${site.host}/#p-${createHash("sha256").update(title).digest("hex").slice(0, 16)}`;
}

function toProduct({ name, description, listPiastres, salePiastres, stock, colors, sizes }: ValidRow, { images, link }: FileRow, currency: string, site: { host: string }): FoundProduct {
  const title = name.ar ?? name.en ?? "";
  return {
    url: addressOf(link, title, site),
    title,
    price: (salePiastres ?? listPiastres) / 100,
    priceFrom: false,
    listPrice: salePiastres === null ? null : listPiastres / 100,
    currency,
    available: stock === null ? null : stock > 0,
    options: [
      { name: "اللون", values: colors },
      { name: "المقاس", values: sizes },
    ].filter(({ values }) => values.length),
    image: splitImageLinks(images ?? "").https[0] ?? null,
    // The other language's name is how some shoppers ask for it.
    summary: [name.ar && name.en, description.ar ?? description.en].filter(Boolean).join(" · ").slice(0, SUMMARY_MAX),
  };
}

export async function importProductFile(scope: ChatScope, input: unknown, now = new Date()): Promise<ImportResult> {
  const file = inputSchema.safeParse(input);
  if (!file.success) return { ok: false, error: "invalid" };
  const { rows, currency } = file.data;
  const { accountId, siteId } = scope;
  const [site] = await db.select({ host: chatSites.host }).from(chatSites).where(and(eq(chatSites.id, siteId), eq(chatSites.accountId, accountId)));
  if (!site?.host) return { ok: false, error: "not_found" };
  const { host } = site;

  // The first of two rows with one name or page: sheets repeat a product for each of its choices.
  const found = new Map<string, FoundProduct>();
  let skipped = 0;
  for (const row of rows) {
    const { link, ...cells } = row;
    const checked = validateRow(cells);
    if (!checked.ok) {
      skipped++;
      continue;
    }
    const product = toProduct(checked.value, { ...row, link }, currency, { host });
    if (!found.has(product.url)) found.set(product.url, product);
  }
  if (!found.size) return { ok: false, error: "no_products" };
  const products = [...found.values()].slice(0, await productLimit(scope));

  const own = { ...scope, run: randomUUID() };
  await db.transaction(async (tx) => {
    await tx.insert(chatSiteReads).values(scope).onConflictDoNothing();
    const [read] = await tx.select({ run: chatSiteReads.run, liveRun: chatSiteReads.liveRun }).from(chatSiteReads).where(and(eq(chatSiteReads.siteId, siteId), eq(chatSiteReads.accountId, accountId))).for("update");
    const before = read!.liveRun ?? read!.run;
    await saveProducts(tx, own, products);
    await replaceProducts(tx, own, before);
    await tx.update(chatTexts).set({ run: own.run }).where(and(eq(chatTexts.siteId, siteId), eq(chatTexts.accountId, accountId), eq(chatTexts.run, before)));
    await dropOthers(tx, scope, own.run);
    // Without a lease, a reading that was going on stops by itself.
    await tx
      .update(chatSiteReads)
      .set({ state: "done", run: own.run, liveRun: own.run, fromFile: true, liveAt: sql`now()`, endedAt: sql`now()`, products: products.length, reason: null, position: null, lease: null, leaseUntil: null, nextAt: null })
      .where(and(eq(chatSiteReads.siteId, siteId), eq(chatSiteReads.accountId, accountId)));
    await startTrial(accountId, now, tx);
  });
  return { ok: true, added: products.length, skipped, left: found.size - products.length };
}

