/**
 * A fee still held in US cents (the `feeUsdCents` of an order placed while wallets were USD, 2026-11-06
 * to the EGP conversion of 0217) in piastres, at the conversion rate. Pure.
 *
 * cents x rate = piastres: $0.03 at 53.9007 is 1.617 EGP = 162 piastres. Rounded UP to a whole piastre, so the
 * seller is never charged less than the fee the snapshot promised. The rate is `billing_settings.egp_conversion_rate`,
 * a numeric(12,4) string: it is read in 1/10000 units, so no float touches the result. Null when the rate is
 * missing or not positive: the caller charges nothing and leaves the order for a later run.
 */
export function legacyFeeUsdCentsToPiastres(usdCents: number, rate: string | number | null | undefined): number | null {
  if (!Number.isInteger(usdCents) || usdCents < 0) return null;
  const value = rate == null ? Number.NaN : Number(rate);
  if (!Number.isFinite(value) || value <= 0) return null;
  const units = Math.round(value * 10_000);
  return Math.ceil((usdCents * units) / 10_000);
}
