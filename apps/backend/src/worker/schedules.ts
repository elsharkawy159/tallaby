/**
 * Every job that runs on a clock, in one place (docs/plans/redis-bullmq.md
 * §7.4). The worker calls the app's own `/api/cron/<name>` route with
 * CRON_SECRET, so no business logic lives here. Times are UTC.
 *
 * A new cron route must be listed here or in `NOT_SCHEDULED`:
 * schedules.test.ts fails otherwise, so a job can't be forgotten again.
 */

export type ScheduleApp = "storefront" | "dashboard" | "admin";
/** Moved one group at a time (`SCHEDULES`); `money` last. */
export type ScheduleGroup = "cleanup" | "regular" | "money";

export type Schedule = {
  name: string;
  app: ScheduleApp;
  group: ScheduleGroup;
  /** Five fields: minute, hour, day, month, weekday. */
  pattern: string;
  /** The route's own time limit. */
  timeoutSeconds: number;
  attempts: number;
  retryDelaySeconds: number;
};

const cleanup = { group: "cleanup", attempts: 3, retryDelaySeconds: 300, timeoutSeconds: 300 } as const;
const regular = { group: "regular", attempts: 3, retryDelaySeconds: 120, timeoutSeconds: 300 } as const;
/** Every one is guarded in SQL against running twice; one retry covers a restart. */
const money = { group: "money", attempts: 2, retryDelaySeconds: 600, timeoutSeconds: 300 } as const;
/** Comes back by itself within a minute or ten: a retry would only pile up. */
const frequent = { group: "regular", attempts: 1, retryDelaySeconds: 0 } as const;

export const SCHEDULES: readonly Schedule[] = [
  { name: "mate-questions-cleanup", app: "dashboard", pattern: "55 1 * * *", ...cleanup },
  { name: "ai-messages-cleanup", app: "dashboard", pattern: "5 2 * * *", ...cleanup },
  { name: "store-chat-cleanup", app: "dashboard", pattern: "15 2 * * *", ...cleanup },
  { name: "form-submissions-retention", app: "storefront", pattern: "30 3 * * *", ...cleanup },
  { name: "checkout-leads", app: "storefront", pattern: "45 3 * * *", ...cleanup },
  { name: "store-build-intakes", app: "storefront", pattern: "50 3 * * *", ...cleanup },
  { name: "product-trash", app: "storefront", pattern: "0 4 * * *", ...cleanup },
  { name: "customer-uploads", app: "storefront", pattern: "40 4 * * *", ...cleanup },

  { name: "seller-push", app: "dashboard", pattern: "* * * * *", timeoutSeconds: 60, ...frequent },
  // An admin alert older than an hour is dropped, so this can't be a daily job.
  { name: "admin-push", app: "admin", pattern: "* * * * *", timeoutSeconds: 60, ...frequent },
  { name: "storefront-ui-languages", app: "dashboard", pattern: "*/10 * * * *", timeoutSeconds: 300, ...frequent },
  // Every 10 minutes, so a campaign leaves near its chosen time and one a deploy interrupted goes on.
  { name: "email-campaigns", app: "storefront", pattern: "*/10 * * * *", timeoutSeconds: 300, ...frequent },
  // Paid cart reminders (F-158): the seller chooses hours, so ten minutes late is fine.
  { name: "cart-reminders", app: "storefront", pattern: "*/10 * * * *", timeoutSeconds: 300, ...frequent },
  { name: "exchange-rate", app: "dashboard", pattern: "5 */3 * * *", ...regular },
  { name: "seller-setup-reminders", app: "storefront", pattern: "10 * * * *", ...regular },
  { name: "top-up-reminders", app: "dashboard", pattern: "50 * * * *", ...regular },
  // Buy a domain (F-133g): finish bought-domain orders; each step claims its order, so a skipped run only delays one.
  { name: "domain-orders", app: "dashboard", pattern: "*/2 * * * *", timeoutSeconds: 110, ...frequent },
  { name: "custom-domains", app: "storefront", pattern: "0 3 * * *", ...regular },
  { name: "bosta-sync", app: "dashboard", pattern: "15 4 * * *", ...regular },
  // ShipBlu never repeats a lost message, and sends none for lost or damaged parcels (F-210).
  { name: "shipblu-sync", app: "dashboard", pattern: "40 */3 * * *", ...regular },
  { name: "fee-trial-reminders", app: "storefront", pattern: "0 7 * * *", ...regular },
  { name: "stock-alerts", app: "storefront", pattern: "0 9 * * *", ...regular },
  { name: "abandoned-carts", app: "storefront", pattern: "0 17 * * *", ...regular },

  { name: "tallaby-pay-release", app: "storefront", pattern: "35 * * * *", ...money },
  { name: "welcome-gifts", app: "storefront", pattern: "15 5 * * *", ...money },
  { name: "plan-renewals", app: "dashboard", pattern: "20 5 * * *", ...money },
  { name: "manual-order-links", app: "dashboard", pattern: "35 5 * * *", ...money },
  // Domain renewals from the store wallet (F-133g): one renewal order per domain and period (unique index).
  { name: "domain-renewals", app: "dashboard", pattern: "45 5 * * *", ...money },
];

/** Cron routes that nothing calls on a clock, and why. */
export const NOT_SCHEDULED: Readonly<Record<string, string>> = {
  "google-sheets": "no daily export (owner, 2026-12-25); sellers export from the app's page",
  "aged-order-fees": "manual-order-links runs the same work",
  "seller-first-week": "seller-setup-reminders runs the same work",
};

const GROUPS: readonly ScheduleGroup[] = ["cleanup", "regular", "money"];

/** `SCHEDULES=cleanup,regular` → those groups; empty = none. An unknown name stops the worker rather than skip jobs quietly. */
export function schedulesOf(setting: string | undefined): Schedule[] {
  const names = (setting ?? "").split(",").map((name) => name.trim()).filter(Boolean);
  const unknown = names.filter((name) => !GROUPS.includes(name as ScheduleGroup));
  if (unknown.length) throw new Error(`SCHEDULES has an unknown group: ${unknown.join(", ")} (use ${GROUPS.join(", ")})`);
  return SCHEDULES.filter((schedule) => names.includes(schedule.group));
}

/** Longest time between two runs, for "has it stopped?". Reads only the shapes used above. */
export function intervalMinutes(pattern: string): number {
  const [minute = "*", hour = "*"] = pattern.split(" ");
  const step = (field: string) => Number(/^\*\/(\d+)$/.exec(field)?.[1] ?? 0);
  if (minute === "*") return 1;
  if (step(minute)) return step(minute);
  if (hour === "*") return 60;
  if (step(hour)) return step(hour) * 60;
  return 24 * 60;
}
