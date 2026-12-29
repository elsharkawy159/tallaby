/**
 * EGP prices in integer piastres (1 EGP = 100), owner decision 2026-12-22
 * (docs/plans/egp-pricing.md). They replace the USD constants in
 * `billing.lib.ts` once the write paths and the UI switch to EGP (tasks A2 and
 * C); until then the USD constants stay what a live USD wallet is charged.
 * Kept in its own file with no imports of `billing.lib`, so `platform-fee.lib`
 * can read the Free fee without pulling `billing.lib` in at load time.
 * `billing.lib` re-exports everything here, so callers import from `@workspace/lib/billing`. Pure.
 */

import { planPiastres } from "./plan-prices.lib";

/** Free plan: EGP 2 per order, taken from the store wallet. Basic and Pro pay no order fee. */
export const FREE_ORDER_FEE_PIASTRES = 200;
/** Smallest wallet top-up: EGP 300, enough for 150 Free orders (owner, 2026-12-29; it was EGP 200). */
export const TOP_UP_MIN_PIASTRES = 30_000;
/** Largest wallet top-up: EGP 20,000. */
export const TOP_UP_MAX_PIASTRES = 2_000_000;
/** The top-up amounts the dashboard offers as one-tap presets: EGP 300, 500, 1,000, 2,000 and 5,000. */
export const TOP_UP_PRESETS_PIASTRES = [30_000, 50_000, 100_000, 200_000, 500_000] as const;
/** Basic plan, per month: EGP 499 (a year is 10 months, `planPiastres`). */
export const BASIC_MONTHLY_PIASTRES = planPiastres("basic", "monthly");
/** Pro plan, per month: EGP 1,199 (a year is 10 months, `planPiastres`). */
export const PRO_MONTHLY_PIASTRES = planPiastres("pro", "monthly");
/** A pack of 100 AI credits (`CREDIT_PACK_CREDITS`) from the wallet: EGP 50. */
export const CREDIT_PACK_PIASTRES = 5_000;
/** A pack of 1,000 campaign emails (`EMAIL_PACK_EMAILS`) from the wallet: EGP 80. */
export const EMAIL_PACK_PIASTRES = 8_000;
/** The switched-off affiliate sign-up bonus (`REFERRAL_PROGRAM`) was earned from EGP 200 of top-ups. The live 20 % has no threshold. */
export const REFERRAL_QUALIFYING_TOP_UP_PIASTRES = 20_000;
/** The "Remove Tallaby badge" app, per month and store: EGP 50 (free with Pro). */
export const REMOVE_BRANDING_APP_PIASTRES = 5_000;
/** The customer-notifications app's order-status message pack, per order: EGP 0.50. */
export const CUSTOMER_NOTIFICATIONS_ORDER_STATUS_PIASTRES = 50;
/** The WhatsApp app's order-status message pack, per order: EGP 4. */
export const WHATSAPP_ORDER_STATUS_PIASTRES = 400;
