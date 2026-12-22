/**
 * Admin › Billing (ROADMAP.md F-55f, F-56): the fixed-rate form's validation and
 * the checks the page shows. Pure. No tax switch: EGP top-ups have no VAT (owner, 2026-12-22).
 */
import { z } from "zod";
import { isPlausibleRate } from "../billing/billing.lib";

/** A fetched rate older than this gets a warning: the 3-hourly job has probably failed. */
export const RATE_STALE_HOURS = 12;

export const billingSettingsSchema = z.strictObject({
  /** EGP per USD; null = use the latest fetched rate. */
  rateOverride: z.number().refine(isPlausibleRate, "Enter a rate between 10 and 500").nullable(),
});

export type BillingSettingsInput = z.input<typeof billingSettingsSchema>;

/** Whole hours since the rate was fetched; null if none was ever fetched. */
export function rateAgeHours(fetchedAt: string | null, now: Date = new Date()): number | null {
  if (!fetchedAt) return null;
  return Math.floor((now.getTime() - new Date(fetchedAt).getTime()) / 3_600_000);
}

/** True when there is no fetched rate, or the last one is too old to trust. */
export function isRateStale(fetchedAt: string | null, now: Date = new Date()): boolean {
  const age = rateAgeHours(fetchedAt, now);
  return age === null || age >= RATE_STALE_HOURS;
}
