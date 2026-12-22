/**
 * Admin money totals in one currency (docs/plans/egp-pricing.md). Wallets are EGP
 * since 0217, but the ledger keeps its USD rows from the USD period (2026-11-06
 * to the conversion). Admin KPIs add those rows up in EGP at `egp_conversion_rate`
 * (the rate the one-way conversion used), else at the old USD switch's
 * `conversion_rate` (while the conversion has not run, as before), else 1.
 * Pure: returns SQL text for column names that are fixed in code, never user input.
 */

/** One scalar: EGP per USD for a legacy USD ledger or credit row. */
export const LEGACY_USD_RATE_SQL =
  "coalesce((SELECT bs.egp_conversion_rate FROM billing_settings bs WHERE bs.id), (SELECT bs.conversion_rate FROM billing_settings bs WHERE bs.id), 1)";

const COLUMN = /^[a-z_]+(\.[a-z_]+)?$/;

/** `amount` in EGP: EGP rows (and rows with no currency) as they are, USD rows at the legacy rate. */
export function ledgerAmountEgpSql(amountColumn: string, currencyColumn: string): string {
  if (!COLUMN.test(amountColumn) || !COLUMN.test(currencyColumn)) throw new Error("Invalid column name");
  return `(${amountColumn} * CASE WHEN ${currencyColumn} = 'USD' THEN ${LEGACY_USD_RATE_SQL} ELSE 1 END)`;
}

/**
 * What a succeeded top-up put in the wallet, in EGP: the EGP paid (no VAT, wallets are EGP since 0217),
 * or for a top-up credited in USD during the USD period, that credit at the legacy rate.
 */
export function topUpCreditEgpSql(alias: string): string {
  if (!/^[a-z_]+$/.test(alias)) throw new Error("Invalid alias");
  return `(CASE WHEN ${alias}.credit_currency = 'USD' AND ${alias}.credit_amount IS NOT NULL THEN ${alias}.credit_amount * ${LEGACY_USD_RATE_SQL} ELSE ${alias}.amount END)`;
}
