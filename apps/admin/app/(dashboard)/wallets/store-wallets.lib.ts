/** Labels and formatting for the seller (store) wallet screens. Pure. */
import { dateTime, money } from "@/components/admin-ui/format";
import { statusMeta } from "@/components/admin-ui/status";
import { STORE_TOP_UP_PROVIDERS, STORE_TOP_UP_STATUSES, STORE_WALLET_STATUSES } from "@workspace/lib/admin";

export const ENTRY_TYPE_LABELS: Record<string, string> = {
  sale: "Sale",
  fee: "Platform fee",
  top_up: "Top-up",
  service_charge: "Service charge",
  withdrawal: "Payout",
  adjustment: "Adjustment",
  refund: "Refund",
  fee_reversal: "Fee reversal",
};

export const entryTypeLabel = (type: string) => ENTRY_TYPE_LABELS[type] ?? type.replaceAll("_", " ");

export const TOP_UP_PROVIDER_LABELS: Record<string, string> = {
  vodafone_cash: "Vodafone Cash",
  instapay: "InstaPay",
  e_cash: "e& Cash",
  orange_cash: "Orange Cash",
  we_pay: "WE Cash",
  kashier: "Kashier (card)",
  paymob: "Paymob (card)",
};

export const topUpProviderLabel = (provider: string) => TOP_UP_PROVIDER_LABELS[provider] ?? provider;

export const ENTRY_TYPE_OPTIONS = Object.entries(ENTRY_TYPE_LABELS).map(([value, label]) => ({ value, label }));
// Built from the values the reads accept, so a filter can never offer one they drop.
export const TOP_UP_STATUS_OPTIONS = STORE_TOP_UP_STATUSES.map((value) => ({ value, label: statusMeta("topUp", value).label }));
export const TOP_UP_PROVIDER_OPTIONS = STORE_TOP_UP_PROVIDERS.map((value) => ({ value, label: topUpProviderLabel(value) }));
export const WALLET_STATUS_OPTIONS = STORE_WALLET_STATUSES.map((value) => ({ value, label: statusMeta("wallet", value).label }));
export const BALANCE_OPTIONS = [
  { value: "negative", label: "Below zero" },
  { value: "zero", label: "Zero" },
  { value: "positive", label: "Above zero" },
];
export const DIRECTION_OPTIONS = [
  { value: "credit", label: "Credits (money in)" },
  { value: "debit", label: "Debits (money out)" },
];
export const CHECK_OPTIONS = [{ value: "mismatch", label: "Doesn't match the ledger" }];

/** Signed EGP; numeric text from Postgres. No value counts as 0. */
export const egp = (value: string | number | null | undefined) => money(value ?? 0);

/** A signed amount in its own currency: "250 EGP", or "-0.03 USD" for a ledger row from the USD period (2026-11-06 to the EGP conversion). Anything but USD is EGP (old rows have no currency). */
export const walletMoney = (value: string | number | null | undefined, currency: string | null | undefined) =>
  money(value ?? 0, currency === "USD" ? "USD" : "EGP");

/** What a USD-period top-up put in the wallet, or null when the wallet got the EGP paid (every top-up since 0217). */
export const topUpCreditLabel = (row: { creditAmount: string | null; creditCurrency: string | null }) =>
  row.creditAmount && row.creditCurrency ? walletMoney(row.creditAmount, row.creditCurrency) : null;

/** Red below zero, green above. */
export const signClass = (value: string | number | null | undefined) => {
  const n = Number(value ?? 0);
  return n < 0 ? "text-destructive-foreground" : n > 0 ? "text-success" : "text-muted-foreground";
};

/** The kit's `dateTime`, under the name other pages already import. */
export const cairoDateTime = dateTime;

export const shortId = (id: string | null | undefined) => (id ? id.slice(0, 8) : "—");
