/**
 * Admin › Billing (ROADMAP.md F-55f, F-56): billing on or off, whether and when
 * the one-way EGP conversion ran (0217), the market rate, Pro counts and one
 * audited settings write (the fixed rate). There is no switch and no conversion
 * button here: billing_switch_to_egp is run by SQL in a maintenance window with
 * the owner's approval. Callers check the admin session first. Never cached.
 */
import { billingSettings, db, desc, eq, exchangeRates, sql } from "@workspace/db";
import { getBillingState, updateBillingSettings } from "../billing/billing.server";
import type { BillingState } from "../billing/billing.lib";
import { billingSettingsSchema } from "./billing-admin.lib";
import type { AdminResult } from "./admin.lib";
import { AdminActorError, assertAdminActor, writeAdminAudit, type Queryable } from "./guard.server";

const RATE_HISTORY_ROWS = 10;

export type ProPlanCounts = {
  /** Basic inside a period they paid for (not granted by an Admin). */
  basicPaid: number;
  /** Pro inside a period they paid for. */
  paid: number;
  /** Paid Pro past the end of the period, in the days of grace: nothing was paid for this month. */
  inGrace: number;
  /** Free from an Admin: never charged, not income. */
  adminGranted: number;
};

export type BillingOverview = {
  state: BillingState;
  /** When billing_switch_to_egp ran (`billing_settings.egp_converted_at`); null until it did. */
  egpConvertedAt: string | null;
  /** EGP per USD the conversion used; null until it ran. */
  conversionRate: number | null;
  /** The typed fixed rate, if any; `state.marketRate` already prefers it. Used by Admin AI-cost estimates and tallaby.com only. */
  rateOverride: number | null;
  /** Newest first. */
  rates: { id: string; marketRate: string; source: string; fetchedAt: string }[];
  pro: ProPlanCounts;
};

async function getProPlanCounts(q: Queryable): Promise<ProPlanCounts> {
  const [row] = await q.execute<{ basic_paid: number; paid: number; in_grace: number; admin_granted: number }>(sql`
    SELECT (count(*) FILTER (WHERE plan = 'basic' AND NOT plan_admin_granted AND plan_expires_at > now()))::int AS basic_paid,
           (count(*) FILTER (WHERE plan = 'pro' AND NOT plan_admin_granted AND plan_expires_at > now()))::int AS paid,
           (count(*) FILTER (WHERE plan = 'pro' AND NOT plan_admin_granted AND plan_expires_at <= now() AND plan_grace_until > now()))::int AS in_grace,
           (count(*) FILTER (WHERE plan IN ('basic', 'pro') AND plan_admin_granted AND (plan_expires_at IS NULL OR plan_expires_at > now())))::int AS admin_granted
      FROM sellers
     WHERE plan IN ('basic', 'pro')
  `);
  return {
    basicPaid: Number(row?.basic_paid ?? 0),
    paid: Number(row?.paid ?? 0),
    inGrace: Number(row?.in_grace ?? 0),
    adminGranted: Number(row?.admin_granted ?? 0),
  };
}

export async function getBillingOverview(q: Queryable = db): Promise<BillingOverview> {
  // One after another: the serverless DB pool is small.
  const state = await getBillingState();
  const [settings] = await q
    .select({
      egpConvertedAt: billingSettings.egpConvertedAt,
      conversionRate: billingSettings.egpConversionRate,
      rateOverride: billingSettings.rateOverride,
    })
    .from(billingSettings)
    .limit(1);
  const rates = await q
    .select({
      id: exchangeRates.id,
      marketRate: exchangeRates.marketRate,
      source: exchangeRates.source,
      fetchedAt: exchangeRates.fetchedAt,
    })
    .from(exchangeRates)
    .orderBy(desc(exchangeRates.fetchedAt))
    .limit(RATE_HISTORY_ROWS);
  const pro = await getProPlanCounts(q);
  return {
    state,
    egpConvertedAt: settings?.egpConvertedAt ?? null,
    conversionRate: settings?.conversionRate ? Number(settings.conversionRate) : null,
    rateOverride: settings?.rateOverride ? Number(settings.rateOverride) : null,
    rates,
    pro,
  };
}

export type BillingSettingsError = "not_admin" | "invalid_input" | "no_change";

/** The fixed rate, with one audit row, in one transaction. Can't touch billing on/off or the conversion. */
export async function updateBillingSettingsByAdmin(
  actorId: string,
  input: unknown,
  q: Queryable = db,
): Promise<AdminResult<{ auditId: string }, BillingSettingsError>> {
  const parsed = billingSettingsSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "invalid_input" };
  const { rateOverride } = parsed.data;

  try {
    const auditId = await q.transaction(async (tx) => {
      await assertAdminActor(tx, actorId);
      const [row] = await tx
        .select({
          rateOverride: billingSettings.rateOverride,
        })
        .from(billingSettings)
        .where(eq(billingSettings.id, true))
        .for("update");
      const before = {
        rateOverride: row?.rateOverride ? Number(row.rateOverride) : null,
      };
      const after = { rateOverride };
      if (JSON.stringify(before) === JSON.stringify(after)) return null;

      await updateBillingSettings({ rateOverride, updatedBy: actorId }, tx);
      return writeAdminAudit(tx, {
        actorId,
        sellerId: null,
        targetType: "billing_settings",
        targetId: "billing",
        action: "update_billing_settings",
        before,
        after,
        reason: "Admin edit",
      });
    });
    if (!auditId) return { success: false, error: "no_change" };
    return { success: true, data: { auditId } };
  } catch (error) {
    if (error instanceof AdminActorError) return { success: false, error: "not_admin" };
    throw error;
  }
}
