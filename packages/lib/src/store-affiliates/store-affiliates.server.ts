import { randomBytes } from "node:crypto";
import { and, asc, count, db, desc, eq, sql, storeAffiliatePayouts, storeAffiliates, stores } from "@workspace/db";
import { commissionPiastresSql, orderStateSql } from "./affiliate-commission.sql";
import {
  type AffiliateInput,
  type AffiliateMoney,
  affiliateCodeFrom,
  affiliateMoney,
  type AffiliateOrderState,
  AFFILIATES_MAX,
  type CommissionType,
} from "./store-affiliates.lib";

/**
 * Marketing › Affiliates (0237, ROADMAP.md F-199). Callers pass a seller and a store they checked
 * (CLAUDE.md rule 5); every statement filters by both again. Never cached. What is owed is worked
 * out from the orders each time, and a payout is a note of money paid outside Tallaby: no wallet moves.
 */
export type AffiliateStoreRef = { sellerId: string; storeId: string };
type Queryable = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

const mine = ({ sellerId, storeId }: AffiliateStoreRef) => and(eq(storeAffiliates.sellerId, sellerId), eq(storeAffiliates.storeId, storeId));

export type StoreAffiliate = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  code: string;
  commissionType: CommissionType;
  commissionValue: number;
  currency: string;
  cookieDays: number;
  active: boolean;
};
export type AffiliateStats = { clicks: number; orders: number; money: AffiliateMoney[] };

const columns = {
  id: storeAffiliates.id,
  name: storeAffiliates.name,
  email: storeAffiliates.email,
  phone: storeAffiliates.phone,
  code: storeAffiliates.code,
  commissionType: storeAffiliates.commissionType,
  commissionValue: storeAffiliates.commissionValue,
  currency: storeAffiliates.currency,
  cookieDays: storeAffiliates.cookieDays,
  status: storeAffiliates.status,
};

/** Clicks, orders and money of these affiliates, by id. The caller already checked whose they are. */
export async function loadAffiliateStats(ids: string[], q: Queryable = db): Promise<Map<string, AffiliateStats>> {
  if (ids.length === 0) return new Map();
  const list = sql`(${sql.join(ids.map((id) => sql`${id}::uuid`), sql`, `)})`;
  const [clicks, orders, payouts] = await Promise.all([
    q.execute(sql`SELECT affiliate_id AS id, sum(clicks)::int AS n FROM store_affiliate_clicks WHERE affiliate_id IN ${list} GROUP BY 1`),
    q.execute(sql`
      SELECT id, state, currency, count(*)::int AS n, sum(piastres)::text AS piastres
        FROM (SELECT ao.affiliate_id AS id, ${orderStateSql} AS state, o.currency, ${commissionPiastresSql} AS piastres
                FROM store_affiliate_orders ao JOIN orders o ON o.id = ao.order_id
               WHERE ao.affiliate_id IN ${list}) x
       GROUP BY 1, 2, 3`),
    q.execute(sql`SELECT affiliate_id AS id, currency, sum((amount * 100)::bigint)::text AS piastres FROM store_affiliate_payouts WHERE affiliate_id IN ${list} GROUP BY 1, 2`),
  ]);
  const clickRows = [...clicks] as { id: string; n: number }[];
  const orderRows = ([...orders] as { id: string; state: AffiliateOrderState; currency: string; n: number; piastres: string }[]).map((r) => ({ ...r, piastres: Number(r.piastres) }));
  const payoutRows = ([...payouts] as { id: string; currency: string; piastres: string }[]).map((r) => ({ ...r, piastres: Number(r.piastres) }));
  return new Map(
    ids.map((id) => {
      const own = orderRows.filter((r) => r.id === id);
      return [
        id,
        {
          clicks: clickRows.find((r) => r.id === id)?.n ?? 0,
          orders: own.reduce((sum, r) => (r.state === "cancelled" ? sum : sum + r.n), 0),
          money: affiliateMoney(own, payoutRows.filter((r) => r.id === id)),
        },
      ];
    }),
  );
}

export async function listStoreAffiliates(ref: AffiliateStoreRef): Promise<(StoreAffiliate & AffiliateStats)[]> {
  const rows = await db.select(columns).from(storeAffiliates).where(mine(ref)).orderBy(asc(storeAffiliates.status), desc(storeAffiliates.createdAt)).limit(AFFILIATES_MAX);
  const stats = await loadAffiliateStats(rows.map((row) => row.id));
  return rows.map(({ status, commissionValue, ...row }) => ({ ...row, commissionValue: Number(commissionValue), active: status === "active", ...stats.get(row.id)! }));
}

export type AffiliateSaveError = "emailTaken" | "tooMany" | "notFound";

const isDuplicate = (error: unknown, index: string): boolean => {
  const e = error as { code?: string; constraint_name?: string; constraint?: string; cause?: unknown } | null;
  if (!e) return false;
  return (e.code === "23505" && (e.constraint_name ?? e.constraint) === index) || isDuplicate(e.cause, index);
};

const toColumns = (input: AffiliateInput, currency: string) => ({
  name: input.name,
  email: input.email,
  phone: input.phone,
  commissionType: input.commissionType,
  commissionValue: input.commissionValue.toFixed(2),
  currency,
  cookieDays: input.cookieDays,
  status: input.active ? ("active" as const) : ("inactive" as const),
});

/** `currency` is the store's now. A new commission applies to new orders only. */
export async function addStoreAffiliate(ref: AffiliateStoreRef, input: AffiliateInput, currency: string): Promise<AffiliateSaveError | null> {
  try {
    return await db.transaction(async (tx) => {
      // The store row is held, so two adds at once can't pass the limit together.
      const [store] = await tx.select({ id: stores.id }).from(stores).where(and(eq(stores.id, ref.storeId), eq(stores.sellerId, ref.sellerId))).for("update");
      if (!store) return "notFound";
      const [counted] = await tx.select({ n: count() }).from(storeAffiliates).where(mine(ref));
      if ((counted?.n ?? 0) >= AFFILIATES_MAX) return "tooMany";
      await tx.insert(storeAffiliates).values({ ...ref, ...toColumns(input, currency), code: affiliateCodeFrom(input.name, randomBytes(3).toString("hex")) });
      return null;
    });
  } catch (error) {
    if (isDuplicate(error, "store_affiliates_store_email_key")) return "emailTaken";
    throw error;
  }
}

/** The code never changes: the links they shared keep working. */
export async function updateStoreAffiliate(ref: AffiliateStoreRef, id: string, input: AffiliateInput, currency: string): Promise<AffiliateSaveError | null> {
  try {
    const rows = await db
      .update(storeAffiliates)
      .set({ ...toColumns(input, currency), updatedAt: sql`now()` })
      .where(and(eq(storeAffiliates.id, id), mine(ref)))
      .returning({ id: storeAffiliates.id });
    return rows.length > 0 ? null : "notFound";
  } catch (error) {
    if (isDuplicate(error, "store_affiliates_store_email_key")) return "emailTaken";
    throw error;
  }
}

/** Only one with no orders and no payments; the others can be turned off. */
export async function deleteStoreAffiliate(ref: AffiliateStoreRef, id: string): Promise<"notFound" | "hasOrders" | null> {
  return db.transaction(async (tx) => {
    // Held, so an order can't be linked between the check and the delete.
    const [found] = await tx.select({ id: storeAffiliates.id }).from(storeAffiliates).where(and(eq(storeAffiliates.id, id), mine(ref))).for("update");
    if (!found) return "notFound";
    const [used] = [
      ...(await tx.execute(sql`
        SELECT EXISTS (SELECT 1 FROM store_affiliate_orders WHERE affiliate_id = ${id}::uuid)
            OR EXISTS (SELECT 1 FROM store_affiliate_payouts WHERE affiliate_id = ${id}::uuid) AS yes`)),
    ] as { yes: boolean }[];
    if (used?.yes) return "hasOrders";
    await tx.delete(storeAffiliates).where(eq(storeAffiliates.id, id));
    return null;
  });
}

/**
 * Notes that everything owed in one currency was paid. The seller saw `piastres`; if an order
 * changed it since (or a double tap already paid it), nothing is saved.
 */
export async function markAffiliatePaid(
  ref: AffiliateStoreRef,
  id: string,
  { currency, piastres, actorUserId }: { currency: string; piastres: number; actorUserId: string },
): Promise<"notFound" | "changed" | null> {
  return db.transaction(async (tx) => {
    const [found] = await tx.select({ id: storeAffiliates.id }).from(storeAffiliates).where(and(eq(storeAffiliates.id, id), mine(ref))).for("update");
    if (!found) return "notFound";
    const owed = (await loadAffiliateStats([id], tx)).get(id)?.money.find((m) => m.currency === currency)?.owed ?? 0;
    if (owed <= 0 || owed !== piastres) return "changed";
    await tx.insert(storeAffiliatePayouts).values({ affiliateId: id, amount: (owed / 100).toFixed(2), currency, createdBy: actorUserId });
    return null;
  });
}

/** Takes back a payment noted by mistake: the amount is owed again. */
export async function undoAffiliatePayout(ref: AffiliateStoreRef, id: string, payoutId: string): Promise<boolean> {
  const rows = await db
    .delete(storeAffiliatePayouts)
    .where(
      and(
        eq(storeAffiliatePayouts.id, payoutId),
        eq(storeAffiliatePayouts.affiliateId, id),
        sql`EXISTS (SELECT 1 FROM ${storeAffiliates} WHERE ${and(eq(storeAffiliates.id, id), mine(ref))})`,
      ),
    )
    .returning({ id: storeAffiliatePayouts.id });
  return rows.length > 0;
}

export type AffiliateOrderRow = { id: string; number: string; createdAt: string; state: AffiliateOrderState; piastres: number; currency: string };
export type AffiliatePayoutRow = { id: string; piastres: number; currency: string; createdAt: string };
export type AffiliateActivity = { orders: AffiliateOrderRow[]; payouts: AffiliatePayoutRow[] };

export const AFFILIATE_ACTIVITY_ROWS = 20;

/** Raw rows: bigint comes as text, dates as the driver gives them. */
const clean = <T extends { piastres: number; createdAt: string }>(rows: Iterable<unknown>): T[] =>
  ([...rows] as T[]).map((r) => ({ ...r, piastres: Number(r.piastres), createdAt: new Date(r.createdAt).toISOString() }));

/** The newest orders and payments of some affiliates. The caller already checked whose they are. */
export async function loadAffiliateActivity(ids: string[]): Promise<Map<string, AffiliateActivity>> {
  const activity = await Promise.all(
    ids.map(async (id): Promise<[string, AffiliateActivity]> => {
      const [orders, payouts] = await Promise.all([
        db.execute(sql`
          SELECT o.id, o.order_number AS number, ao.created_at AS "createdAt", ${orderStateSql} AS state, ${commissionPiastresSql}::text AS piastres, o.currency
            FROM store_affiliate_orders ao JOIN orders o ON o.id = ao.order_id
           WHERE ao.affiliate_id = ${id}::uuid ORDER BY ao.created_at DESC LIMIT ${AFFILIATE_ACTIVITY_ROWS}`),
        db.execute(sql`
          SELECT id, (amount * 100)::bigint::text AS piastres, currency, created_at AS "createdAt"
            FROM store_affiliate_payouts WHERE affiliate_id = ${id}::uuid ORDER BY created_at DESC LIMIT ${AFFILIATE_ACTIVITY_ROWS}`),
      ]);
      return [id, { orders: clean<AffiliateOrderRow>(orders), payouts: clean<AffiliatePayoutRow>(payouts) }];
    }),
  );
  return new Map(activity);
}

/** Null when the affiliate isn't this store's. */
export async function getStoreAffiliateActivity(ref: AffiliateStoreRef, id: string): Promise<AffiliateActivity | null> {
  const [found] = await db.select({ id: storeAffiliates.id }).from(storeAffiliates).where(and(eq(storeAffiliates.id, id), mine(ref))).limit(1);
  return found ? (await loadAffiliateActivity([id])).get(id)! : null;
}
