import { describe, expect, it } from 'vitest'
import { calculateSellerEarning } from './product-pricing.lib'

const base = { commissionRate: 5, isCommissionExempt: false }

describe('calculateSellerEarning (platform fee, PLAN.md §13)', () => {
  it('takes the flat EGP 2 from a one-unit order', () => {
    expect(calculateSellerEarning(100, base)).toBe(98)
    expect(calculateSellerEarning(1000, base)).toBe(998)
    expect(calculateSellerEarning('251', base)).toBe(249)
  })

  it('a paid plan (Basic or Pro) pays no fee, a lapsed one pays like Free', () => {
    const until = new Date(Date.now() + 86_400_000).toISOString()
    expect(calculateSellerEarning(100, { ...base, plan: 'basic', planExpiresAt: until })).toBe(100)
    expect(calculateSellerEarning(100, { ...base, plan: 'pro', planExpiresAt: until })).toBe(100)
    const past = new Date(Date.now() - 86_400_000).toISOString()
    expect(calculateSellerEarning(100, { ...base, plan: 'pro', planExpiresAt: past })).toBe(98)
  })

  it('never goes below zero for prices under EGP 2', () => {
    expect(calculateSellerEarning(1.5, base)).toBe(0)
  })

  it('charges nothing when exempt or during the trial', () => {
    expect(calculateSellerEarning(1000, { ...base, isCommissionExempt: true })).toBe(1000)
    const day = 86_400_000
    expect(
      calculateSellerEarning(1000, {
        ...base,
        feeTrialStartedAt: new Date(Date.now() - day).toISOString(),
        feeTrialEndsAt: new Date(Date.now() + day).toISOString(),
      }),
    ).toBe(1000)
  })

  it('returns 0 without a price', () => {
    expect(calculateSellerEarning(undefined, base)).toBe(0)
    expect(calculateSellerEarning(0, base)).toBe(0)
  })
})
