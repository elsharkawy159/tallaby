import type { SQL } from "drizzle-orm";
import { and, db, desc, eq, productCosts, products, sql } from "@workspace/db";
import { cairoToday } from "@/lib/analytics/cairo-days.lib";

/**
 * A product's cost over time (0224, ROADMAP.md F-183b). Server-only: the table is private and no
 * storefront code may read it. Callers pass the session seller's id and the checked store's
 * `inStore` condition (`requireProductStore` / `loadProductStorePage`, CLAUDE.md rule 5).
 */
type ProductRef = { sellerId: string; productId: string; inStore: SQL };

const isTheProduct = ({ sellerId, productId, inStore }: ProductRef) =>
  and(eq(products.id, productId), eq(products.sellerId, sellerId), inStore);

/** The cost the form shows: the newest one, unless the store has changed its currency since. */
export async function readProductCost(ref: ProductRef, currency: string): Promise<number | null> {
  const [latest] = await db
    .select({ cost: productCosts.cost, currency: productCosts.currency })
    .from(productCosts)
    .innerJoin(products, eq(products.id, productCosts.productId))
    .where(isTheProduct(ref))
    .orderBy(desc(productCosts.effectiveFrom))
    .limit(1);
  return latest && latest.cost !== null && latest.currency === currency ? Number(latest.cost) : null;
}

/**
 * Saves the cost from `day` (Cairo) on; null empties it. A second save on the same day replaces the
 * first, and an unchanged cost writes nothing. False when the product isn't in the store.
 */
export async function writeProductCost(
  ref: ProductRef,
  { cost, currency, day = cairoToday() }: { cost: number | null; currency: string; day?: string },
): Promise<boolean> {
  const [product] = await db.select({ id: products.id }).from(products).where(isTheProduct(ref)).limit(1);
  if (!product) return false;

  if (cost === (await readProductCost(ref, currency))) return true;

  await db
    .insert(productCosts)
    .values({ productId: product.id, effectiveFrom: day, cost: cost === null ? null : cost.toFixed(2), currency })
    .onConflictDoUpdate({
      target: [productCosts.productId, productCosts.effectiveFrom],
      set: { cost: sql`excluded.cost`, currency: sql`excluded.currency`, updatedAt: sql`now()` },
    });
  return true;
}
