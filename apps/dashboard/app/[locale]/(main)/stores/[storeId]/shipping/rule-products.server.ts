"use server";

import { and, desc, eq, exists, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { getLocale } from "next-intl/server";
import { z } from "zod";
import { db, productTranslations, products } from "@workspace/db";
import { parsePriceJson } from "@workspace/lib";
import { loadRuleCartLines } from "@workspace/lib/shipping/rule-cart/server";
import type { RuleCartLine } from "@workspace/lib/shipping/rules";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";

/**
 * Products for the shipping rules card (ROADMAP.md F-150e): the "Cart has
 * these products" picker and the "Try a cart" tester. Read only. The store is
 * re-checked for the session (owner or staff with `store.settings`) and only
 * its own products outside Trash are read, so a forged id finds nothing.
 */

const LIMIT = 20;

export type RuleProductOption = {
  id: string;
  title: string;
  /** The product's price in the store's currency (0 when it has none). */
  price: number;
  /** The product as the rules read it at checkout (category chain, brand, weight). */
  line: RuleCartLine;
};

const inputSchema = z
  .object({
    query: z.string().max(100).optional(),
    ids: z.array(z.guid()).max(50).optional(),
  })
  .strict();

export async function findRuleProducts(storeId: string, input: unknown): Promise<RuleProductOption[]> {
  const parsed = inputSchema.safeParse(input ?? {});
  if (!parsed.success) return [];
  let sellerId: string;
  let id: string;
  try {
    const { seller, store } = await requireStoreOrStaff(String(storeId), "store.settings");
    sellerId = seller.sellerId;
    id = store.id;
  } catch (error) {
    if (isAccessError(error)) return [];
    throw error;
  }

  const locale = await getLocale();
  const text = (parsed.data.query ?? "").trim();
  const ids = parsed.data.ids?.map((x) => x.toLowerCase()) ?? [];
  const pattern = `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const own = and(eq(products.storeId, id), eq(products.sellerId, sellerId), isNull(products.deletedAt));

  const rows = await db
    .select({
      id: products.id,
      price: products.price,
      title: sql<string | null>`${sql`(SELECT t.title FROM ${productTranslations} t WHERE t.product_id = ${products.id} ORDER BY (t.locale = ${locale}) DESC LIMIT 1)`}`,
    })
    .from(products)
    .where(
      and(
        own,
        ids.length > 0
          ? inArray(products.id, ids)
          : text
            ? or(
                ilike(products.sku, pattern),
                exists(
                  db
                    .select({ one: sql`1` })
                    .from(productTranslations)
                    .where(and(eq(productTranslations.productId, products.id), ilike(productTranslations.title, pattern))),
                ),
              )
            : undefined,
      ),
    )
    .orderBy(desc(products.createdAt))
    .limit(ids.length > 0 ? ids.length : LIMIT);

  const priced = rows.map((r) => ({ id: r.id, title: r.title ?? "", price: parsePriceJson(r.price).final ?? 0 }));
  const lines = await loadRuleCartLines(
    id,
    priced.map((p) => ({ productId: p.id, variantId: null, quantity: 1, unitPrice: p.price })),
  );
  const lineById = new Map(lines.map((l) => [l.productId, l]));
  return priced.flatMap((p) => {
    const line = lineById.get(p.id);
    return line ? [{ ...p, line }] : [];
  });
}
