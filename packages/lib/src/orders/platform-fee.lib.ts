/**
 * Tallaby platform fee (PLAN.md §13, P6-01; flat fee since 2026-10-18).
 *
 * fee = a flat fee per seller per order, shipping excluded, capped at the
 * eligible subtotal: EGP 2 on the Free plan, nothing on Basic and Pro (EGP
 * pricing, docs/plans/egp-pricing.md; it was EGP 5 before). A live USD wallet
 * is charged the USD fee instead. Pure and integer-based: every amount here is
 * in piastres (1 EGP = 100).
 */

import { FREE_ORDER_FEE_PIASTRES } from '../billing/egp-prices.lib'
import {
  FREE_ORDER_FEE_USD_CENTS,
  isPaidActive,
  usdCentsToPiastres,
  type PlanDates,
} from '../billing/billing.lib'
import { allocateDiscountAcrossLines } from './coupon-scope.lib'

/** No percentage: the fee is the flat minimum (owner decision, 2026-10-18). */
export const STANDARD_FEE_RATE_BPS = 0
/** The EGP fee per order on Free (EGP 2, owner 2026-12-22). The plan id `flat_5` below is a stored key (sellers.fee_plan, order snapshots) and keeps its name. */
export const STANDARD_FEE_MIN_PIASTRES = FREE_ORDER_FEE_PIASTRES
/** No-fee days, counted from the seller's first store's created_at (0067). */
export const FEE_TRIAL_DAYS = 7

/** One plan today (D1); per-service fees are designed later. The id `flat_5` predates the EGP 2 fee and stays, since it is stored. */
export const FEE_PLANS = {
  flat_5: { rateBps: STANDARD_FEE_RATE_BPS, minPiastres: STANDARD_FEE_MIN_PIASTRES },
} as const satisfies Record<string, { rateBps: number; minPiastres: number }>

export type FeePlanId = keyof typeof FEE_PLANS

export const STANDARD_FEE_PLAN: FeePlanId = 'flat_5'

/**
 * Unknown or missing fee plans, including the retired 'standard_2pct_min5',
 * fall back to the standard plan.
 */
export function resolveFeePlan (plan: string | null | undefined): FeePlanId {
  const id = plan?.trim().toLowerCase()
  return id && Object.hasOwn(FEE_PLANS, id) ? (id as FeePlanId) : STANDARD_FEE_PLAN
}

/** EGP decimal (number or numeric string) → integer piastres. */
export function toPiastres (value: number | string | null | undefined): number {
  const amount = Number(value ?? 0)
  return Number.isFinite(amount) ? Math.round(amount * 100) : 0
}

/** Fee for one seller's part of an order, before trial or exemption. */
export function computePlatformFeePiastres (
  eligibleSubtotalPiastres: number,
  plan: FeePlanId = STANDARD_FEE_PLAN,
): number {
  if (!(eligibleSubtotalPiastres > 0)) return 0
  const { rateBps, minPiastres } = FEE_PLANS[plan]
  // Math.round is half-up for positive amounts.
  const pct = Math.round((eligibleSubtotalPiastres * rateBps) / 10_000)
  return Math.min(eligibleSubtotalPiastres, Math.max(minPiastres, pct))
}

/**
 * D2: the fee base is what the seller actually sold for, i.e. the line totals
 * after the seller's own coupon. Tallaby-funded discounts never reduce line
 * totals, so they don't reduce the base either. Shipping is not in lines.
 */
export function eligibleSubtotalForSeller (lines: ReadonlyArray<{ total: number | string }>): number {
  return lines.reduce((sum, line) => sum + Math.max(0, toPiastres(line.total)), 0)
}

/** Splits the fee across lines by their totals; the parts add up exactly. */
export function allocateFeeAcrossLines (feePiastres: number, linePiastres: number[]): number[] {
  return allocateDiscountAcrossLines(feePiastres / 100, linePiastres.map((value) => value / 100))
    .map(toPiastres)
}

/** The same split with no cap at the totals: a foreign order's lines are in another currency. */
function allocateForeignFee (feePiastres: number, linePiastres: number[]): number[] {
  const total = linePiastres.reduce((sum, value) => sum + value, 0)
  if (feePiastres <= 0 || total <= 0) return linePiastres.map(() => 0)
  let remaining = feePiastres
  return linePiastres.map((value, index) => {
    if (index === linePiastres.length - 1) return remaining
    const share = Math.min(remaining, Math.round((feePiastres * value) / total))
    remaining -= share
    return share
  })
}

/** When the USD wallet is live (0136), the fee is in US cents by plan (owner, 2026-11-03). */
export type FeeBilling = { usdLive: boolean; marketRate: number | null }

export type SellerFeeProfile = PlanDates & {
  feePlan?: string | null
  feeTrialStartedAt?: string | Date | null
  feeTrialEndsAt?: string | Date | null
  isCommissionExempt?: boolean | null
}

function toTime (value: string | Date | null | undefined): number | null {
  if (value == null) return null
  const time = new Date(value).getTime()
  return Number.isNaN(time) ? null : time
}

/** D4: the trial covers orders created inside [started, ends). */
export function isTrialActive (seller: SellerFeeProfile, at: Date = new Date()): boolean {
  const start = toTime(seller.feeTrialStartedAt)
  const end = toTime(seller.feeTrialEndsAt)
  if (start == null || end == null) return false
  const now = at.getTime()
  return now >= start && now < end
}

export type PlatformFeeSnapshot = {
  plan: FeePlanId
  rateBps: number
  minPiastres: number
  eligiblePiastres: number
  feePiastres: number
  trial: boolean
  exempt: boolean
  computedAt: string
  /** USD wallet only: what the wallet is charged, and the rate behind feePiastres. */
  feeUsdCents?: number
  rate?: number
  /** A paid plan (Basic or Pro) applied, so no order fee. Named `pro` from before Basic; stored snapshots keep the key. */
  pro?: boolean
}

export type SellerPlatformFee = {
  feePiastres: number
  /** Same order as the input lines. */
  lineFeesPiastres: number[]
  /** Effective rate as a fraction, for `order_items.commission_rate` (display only). */
  effectiveRate: number
  snapshot: PlatformFeeSnapshot
}

/** The fee for one seller's lines of one order, with its audit snapshot. */
export function computeSellerPlatformFee (
  seller: SellerFeeProfile,
  lines: ReadonlyArray<{ total: number | string }>,
  at: Date = new Date(),
  billing?: FeeBilling,
  /** The order's currency isn't EGP: line totals can't cap an EGP or USD fee (F-61). */
  foreignOrder = false,
): SellerPlatformFee {
  const linePiastres = lines.map((line) => Math.max(0, toPiastres(line.total)))
  const eligiblePiastres = linePiastres.reduce((sum, value) => sum + value, 0)
  const plan = resolveFeePlan(seller.feePlan)
  const exempt = seller.isCommissionExempt === true
  const trial = isTrialActive(seller, at)
  const usd = billing?.usdLive === true && billing.marketRate != null
  // No order fee on any paid plan (Basic or Pro, owner 2026-12-19).
  const pro = usd && isPaidActive(seller, at)
  const feeUsdCents = usd && !exempt && !trial && !pro && eligiblePiastres > 0 ? FREE_ORDER_FEE_USD_CENTS : 0
  // The line amounts stay in EGP for order reports; the wallet is charged feeUsdCents.
  // On a foreign order the amounts are in another currency, so nothing is capped at them.
  const cap = foreignOrder ? Number.MAX_SAFE_INTEGER : eligiblePiastres
  // EGP wallet: Free pays the flat fee, a paid plan (Basic or Pro) nothing, same as the USD branch.
  const paidEgp = !usd && isPaidActive(seller, at)
  const feePiastres = usd
    ? Math.min(cap, usdCentsToPiastres(feeUsdCents, billing!.marketRate!))
    : exempt || trial || paidEgp
      ? 0
      : eligiblePiastres > 0
        ? computePlatformFeePiastres(cap, plan)
        : 0

  return {
    feePiastres,
    lineFeesPiastres: foreignOrder
      ? allocateForeignFee(feePiastres, linePiastres)
      : allocateFeeAcrossLines(feePiastres, linePiastres),
    effectiveRate:
      eligiblePiastres > 0 && !foreignOrder ? Math.round((feePiastres / eligiblePiastres) * 10_000) / 10_000 : 0,
    snapshot: {
      plan,
      rateBps: FEE_PLANS[plan].rateBps,
      minPiastres: FEE_PLANS[plan].minPiastres,
      eligiblePiastres,
      feePiastres,
      trial,
      exempt,
      computedAt: at.toISOString(),
      ...(usd && { feeUsdCents, rate: billing!.marketRate!, pro }),
    },
  }
}

export type OrderLineFee = {
  commissionAmount: string
  commissionRate: number
  sellerEarning: string
  platformFee: PlatformFeeSnapshot
}

/**
 * The fee for every line of an order: lines are grouped per seller, each
 * seller is charged on its own part (D22), and the result keeps the input
 * order. Sellers missing from `profiles` are charged the standard fee.
 */
export function computeOrderLineFees (
  lines: ReadonlyArray<{ sellerId: string; total: number | string }>,
  profiles: ReadonlyMap<string, SellerFeeProfile>,
  at: Date = new Date(),
  billing?: FeeBilling,
  /**
   * The order's currency isn't EGP (F-61). `commissionAmount` stays what the
   * wallet is charged, and `sellerEarning` stays the line's total in the order's
   * currency, since a fee in another currency can't be taken out of it.
   */
  foreignOrder = false,
): OrderLineFee[] {
  const groups = new Map<string, number[]>()
  lines.forEach((line, index) => {
    const group = groups.get(line.sellerId)
    if (group) group.push(index)
    else groups.set(line.sellerId, [index])
  })

  const result = new Array<OrderLineFee>(lines.length)
  for (const [sellerId, indexes] of groups) {
    const fee = computeSellerPlatformFee(profiles.get(sellerId) ?? {}, indexes.map((i) => lines[i]!), at, billing, foreignOrder)
    indexes.forEach((lineIndex, position) => {
      const total = Math.max(0, toPiastres(lines[lineIndex]!.total))
      const lineFee = fee.lineFeesPiastres[position] ?? 0
      result[lineIndex] = {
        commissionAmount: (lineFee / 100).toFixed(2),
        commissionRate: fee.effectiveRate,
        sellerEarning: ((foreignOrder ? total : total - lineFee) / 100).toFixed(2),
        platformFee: fee.snapshot,
      }
    })
  }
  return result
}
