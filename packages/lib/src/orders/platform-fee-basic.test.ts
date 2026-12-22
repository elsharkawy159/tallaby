import { describe, expect, it } from 'vitest'
import { FREE_ORDER_FEE_PIASTRES } from '../billing/billing.lib'
import { computeSellerPlatformFee } from './platform-fee.lib'

/** The order fee by effective plan, EGP only (docs/plans/egp-pricing.md): EGP 2 on Free, nothing on Basic and Pro. */
describe('order fee by plan', () => {
  const at = new Date('2026-12-19T12:00:00.000Z')
  const lines = [{ total: '500.00' }]
  const fee = (seller: Parameters<typeof computeSellerPlatformFee>[0]) => computeSellerPlatformFee(seller, lines, at)

  it('charges a Free seller EGP 2 and writes an EGP snapshot with no USD amount', () => {
    const result = fee({ plan: 'free' })
    expect(FREE_ORDER_FEE_PIASTRES).toBe(200)
    expect(result.feePiastres).toBe(FREE_ORDER_FEE_PIASTRES)
    expect(result.lineFeesPiastres).toEqual([200])
    expect(result.snapshot.minPiastres).toBe(200)
    expect(result.snapshot.currency).toBe('EGP')
    expect(result.snapshot).not.toHaveProperty('feeUsdCents')
    expect(result.snapshot).not.toHaveProperty('rate')
  })

  it('charges an active Basic or Pro seller nothing and marks the snapshot paid', () => {
    const basic = fee({ plan: 'basic', planExpiresAt: '2027-01-19T00:00:00Z' })
    expect(basic.feePiastres).toBe(0)
    expect(basic.snapshot.pro).toBe(true)
    expect(fee({ plan: 'pro', planExpiresAt: '2027-01-19T00:00:00Z' }).feePiastres).toBe(0)
    // An open-ended grant (no end date) is paid as well.
    expect(fee({ plan: 'basic' }).feePiastres).toBe(0)
  })

  it('keeps Basic free of the fee during grace, and charges EGP 2 once the plan has lapsed', () => {
    const grace = { plan: 'basic', planExpiresAt: '2026-12-18T00:00:00Z', planGraceUntil: '2026-12-21T00:00:00Z' }
    expect(fee(grace).feePiastres).toBe(0)
    expect(fee({ ...grace, planGraceUntil: '2026-12-19T00:00:00Z' }).feePiastres).toBe(FREE_ORDER_FEE_PIASTRES)
    expect(fee({ plan: 'pro', planExpiresAt: '2026-12-01T00:00:00Z' }).feePiastres).toBe(FREE_ORDER_FEE_PIASTRES)
  })

  it('still caps the fee at a tiny order and charges nothing on an empty one', () => {
    expect(computeSellerPlatformFee({ plan: 'free' }, [{ total: '1.50' }], at).feePiastres).toBe(150)
    expect(computeSellerPlatformFee({ plan: 'free' }, [{ total: 0 }], at).feePiastres).toBe(0)
  })

  it('charges trial and exempt sellers nothing', () => {
    expect(
      computeSellerPlatformFee({ feeTrialStartedAt: '2026-12-15T00:00:00Z', feeTrialEndsAt: '2026-12-22T00:00:00Z' }, lines, at).feePiastres,
    ).toBe(0)
    expect(computeSellerPlatformFee({ isCommissionExempt: true }, lines, at).feePiastres).toBe(0)
  })
})
