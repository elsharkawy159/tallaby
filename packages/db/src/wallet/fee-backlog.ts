import { sql } from "drizzle-orm";

import type { db as dbType } from "../drizzle/database";
import { logServerError } from "../log";
import { chargeBacklogOrderFee } from "./credit-seller-on-delivery";
import {
  BACKLOG_PAID_PAYMENT_STATUSES,
  summarizeFeeBacklog,
  type FeeBacklogCounts,
  type FeeBacklogPlanRow,
  type FeeBacklogWindow,
} from "./fee-backlog.lib";
import { readFeeOnDeliverySwitch } from "./fee-switch";
import { STORE_WALLET_REFERENCE_TYPES } from "./store-wallet";

type Tx = Parameters<Parameters<typeof dbType.transaction>[0]>[0];
type Queryable = typeof dbType | Tx;

export const FEE_BACKLOG_BATCH_SIZE = 500;

export type FeeBacklogResult = {
  /**
   * True when the switch was on: at the start (nothing was read or charged),
   * or turned back on mid-run (the run stopped at that order; what was
   * charged before stays charged, nothing after it is).
   */
  refusedSwitchOn: boolean;
  /**
   * True when `window.to` is later than the switch's `changed_at` (the
   * switch-off time), or that time is unknown: nothing was read or charged.
   */
  refusedWindowAfterSwitchOff: boolean;
  /** The switch row's `changed_at` as read at the start (null when there is no row). */
  switchChangedAt: string | null;
  dryRun: boolean;
  window: FeeBacklogWindow;
  /** What the selection found to charge (before any write), per order status. */
  plan: { byStatus: Record<string, FeeBacklogCounts>; total: FeeBacklogCounts };
  /** Apply only: orders that posted at least one entry, entries posted, orders that posted nothing, failures. */
  charged: number;
  entries: number;
  unchanged: number;
  failed: number;
};

type Candidate = FeeBacklogPlanRow & { id: string; created_at: string };

/** Returned by an order's transaction when the switch is back on: nothing was posted. */
const SWITCH_ON = Symbol("fee_on_delivery_on");

const list = (values: readonly string[]) => sql.join(values.map((value) => sql`${value}`), sql`, `);

/**
 * One page of orders created in [from, to) that still owe a fee, oldest
 * first, with what each would pay. The rules mirror `postOrderFees("backlog")`
 * (fee-backlog.lib.ts): not a test order, not an unpaid card order, not an
 * unconfirmed manual link; per seller, every line has a fee snapshot, the USD
 * fee is above zero (no Pro, trial or exempt), the part isn't held, the wallet
 * is USD (or not created yet, which starts in USD), no fee entry exists under
 * the `order:<id>` claim and no legacy sale row. Line statuses don't matter.
 * Read-only; `chargeBacklogOrderFee` checks everything again under a lock.
 */
async function nextCandidates(
  q: Queryable,
  window: FeeBacklogWindow,
  after: Pick<Candidate, "id" | "created_at"> | null,
  limit: number
): Promise<Candidate[]> {
  const held = sql`(o.metadata -> 'feeHolds' -> (oi.seller_id::text))`;
  const rows = await q.execute<Candidate>(sql`
    SELECT o.id, o.created_at::text AS created_at, coalesce(o.status::text, 'pending') AS status,
           p.parts, p.fee_cents, p.inactive_parts
      FROM orders o
      CROSS JOIN LATERAL (
        SELECT count(*)::int AS parts,
               coalesce(sum(s.fee), 0)::int AS fee_cents,
               (count(*) FILTER (WHERE NOT s.wallet_active))::int AS inactive_parts
          FROM (
            SELECT oi.seller_id,
                   max(coalesce((oi.metadata -> 'platformFee' ->> 'feeUsdCents')::numeric, 0)) AS fee,
                   coalesce((SELECT w.status::text = 'active' FROM seller_wallet w WHERE w.seller_id = oi.seller_id), true) AS wallet_active
              FROM order_items oi
             WHERE oi.order_id = o.id
             GROUP BY oi.seller_id
            HAVING bool_and(oi.metadata -> 'platformFee' IS NOT NULL AND jsonb_typeof(oi.metadata -> 'platformFee') <> 'null')
               AND max(coalesce((oi.metadata -> 'platformFee' ->> 'feeUsdCents')::numeric, 0)) > 0
               AND bool_and(CASE WHEN jsonb_typeof(${held}) = 'array' THEN jsonb_array_length(${held}) = 0 ELSE true END)
          ) s
         WHERE NOT EXISTS (
                 SELECT 1 FROM seller_wallet w
                  WHERE w.seller_id = s.seller_id AND coalesce(w.currency, 'EGP') <> 'USD'
               )
           AND NOT EXISTS (
                 SELECT 1 FROM wallet_transactions t
                  WHERE t.seller_id = s.seller_id
                    AND t.type = 'fee'
                    AND t.reference_type = ${STORE_WALLET_REFERENCE_TYPES.order}
                    AND t.reference_id = o.id::text
               )
           AND NOT EXISTS (
                 SELECT 1 FROM wallet_transactions t
                  WHERE t.seller_id = s.seller_id
                    AND t.order_id = o.id
                    AND t.type = 'sale'
                    AND t.reference_type IS NULL
               )
      ) p
     WHERE o.created_at >= ${window.from}::timestamptz
       AND o.created_at < ${window.to}::timestamptz
       ${after ? sql`AND (o.created_at, o.id) > (${after.created_at}::timestamptz, ${after.id}::uuid)` : sql``}
       AND o.is_test = false
       AND coalesce(o.status::text, 'pending') <> 'payment_processing'
       AND coalesce(o.metadata -> 'manualOrder' ->> 'awaitingCustomer', 'false') <> 'true'
       AND (
             coalesce(o.payment_method, '') <> 'online_payment'
          OR o.paid_at IS NOT NULL
          OR coalesce(o.payment_status::text, '') IN (${list(BACKLOG_PAID_PAYMENT_STATUSES)})
       )
       AND p.parts > 0
     ORDER BY o.created_at, o.id
     LIMIT ${limit}
  `);
  return [...rows].map((row) => ({
    ...row,
    parts: Number(row.parts),
    fee_cents: Number(row.fee_cents),
    inactive_parts: Number(row.inactive_parts),
  }));
}

/**
 * Charges the `fee_on_delivery` backlog once (owner, 2026-12-01; PLAN.md
 * §13.3): every order created in `window` (switch on → switch off) that never
 * paid its fee pays it now, whatever its status, as placement would have
 * charged it. Refuses to do anything while the switch is still on, or when
 * `window.to` is later than the switch-off time (`changed_at`). Each order's
 * transaction reads the switch again and posts nothing if it is back on; the
 * run then stops with `refusedSwitchOn`.
 *
 * `dryRun` (the default) only reads: counts and USD cents per order status.
 * With `dryRun: false` each order runs in its own transaction (a savepoint
 * when `q` is a transaction) through `chargeBacklogOrderFee`; a failure is
 * logged as `[fee]` and the run goes on. Idempotent: the `order:<id>` claim
 * means a re-run charges nothing new.
 */
export async function chargeFeeOnDeliveryBacklog(
  q: Queryable,
  { window, dryRun = true, batchSize = FEE_BACKLOG_BATCH_SIZE }: { window: FeeBacklogWindow; dryRun?: boolean; batchSize?: number }
): Promise<FeeBacklogResult> {
  const result: FeeBacklogResult = {
    refusedSwitchOn: false,
    refusedWindowAfterSwitchOff: false,
    switchChangedAt: null,
    dryRun,
    window,
    plan: summarizeFeeBacklog([]),
    charged: 0,
    entries: 0,
    unchanged: 0,
    failed: 0,
  };
  const feeSwitch = await readFeeOnDeliverySwitch(q);
  result.switchChangedAt = feeSwitch.changedAt;
  if (feeSwitch.on) {
    result.refusedSwitchOn = true;
    return result;
  }
  // The window ends at the switch-off time, never later: an order created
  // after it was charged at placement (or its placement fee failed and was
  // logged), and is not this run's to charge.
  const switchOffAt = feeSwitch.changedAt === null ? Number.NaN : new Date(feeSwitch.changedAt).getTime();
  if (Number.isNaN(switchOffAt) || new Date(window.to).getTime() > switchOffAt) {
    result.refusedWindowAfterSwitchOff = true;
    return result;
  }

  const planned: FeeBacklogPlanRow[] = [];
  let after: Candidate | null = null;
  outer: for (;;) {
    const page = await nextCandidates(q, window, after, batchSize);
    if (page.length === 0) break;
    planned.push(...page);
    if (!dryRun) {
      for (const order of page) {
        try {
          const posted = await q.transaction(async (tx) =>
            (await readFeeOnDeliverySwitch(tx as Tx)).on ? SWITCH_ON : chargeBacklogOrderFee(tx as Tx, order.id, window)
          );
          if (posted === SWITCH_ON) {
            result.refusedSwitchOn = true;
            break outer;
          }
          if (posted > 0) {
            result.charged += 1;
            result.entries += posted;
          } else {
            result.unchanged += 1;
          }
        } catch (error) {
          result.failed += 1;
          logServerError("fee", "backlog fee failed", { orderId: order.id }, error);
        }
      }
    }
    after = page[page.length - 1]!;
    if (page.length < batchSize) break;
  }
  result.plan = summarizeFeeBacklog(planned);
  return result;
}
