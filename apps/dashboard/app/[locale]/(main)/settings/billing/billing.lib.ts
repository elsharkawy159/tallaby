import { addPeriod } from "@workspace/lib/billing";
import { PLAN_INTERVALS, type PlanInterval } from "@workspace/lib/billing/plan-prices";
import { formatDate } from "@/lib/i18n/format";

export const BILLING_TABS = ["overview", "invoices", "details"] as const;
export type BillingTab = (typeof BILLING_TABS)[number];

export function parseBillingTab(value: string | string[] | undefined): BillingTab {
  return BILLING_TABS.find((tab) => tab === value) ?? "overview";
}

export const billingTabHref = (tab: BillingTab) => (tab === "overview" ? "/settings/billing" : `/settings/billing?tab=${tab}`);

export const invoiceHref = (entryId: string) => `/print/invoice/${entryId}`;

/** A day on an invoice, in Cairo like its number. */
export const invoiceDate = (value: string | Date | null, locale: string) =>
  formatDate(value, locale, { dateStyle: "medium", timeZone: "Africa/Cairo" });

/** A readable, stable number for one wallet charge: its Cairo day and the start of its id. */
export function invoiceNumber(entry: { id: string; createdAt: string | null }): string {
  const day = entry.createdAt ? new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date(entry.createdAt)) : "";
  return ["TLB", day.replaceAll("-", ""), entry.id.slice(0, 8).toUpperCase()].filter(Boolean).join("-");
}

/** The period a plan charge paid for, from its ledger metadata. Null for any other charge. */
export function planChargePeriod(metadata: unknown): { interval: PlanInterval; start: Date; end: Date } | null {
  const { interval, periodStart } = (metadata ?? {}) as { interval?: unknown; periodStart?: unknown };
  const known = PLAN_INTERVALS.find((value) => value === interval);
  const start = typeof periodStart === "string" ? new Date(periodStart) : null;
  if (!known || !start || Number.isNaN(start.getTime())) return null;
  return { interval: known, start, end: addPeriod(start, known) };
}
