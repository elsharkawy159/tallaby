import { describe, expect, it } from 'vitest'
import { FREE_ORDER_FEE_PIASTRES, FREE_ORDER_FEE_USD_CENTS } from '../billing/billing.lib'
import { computeSellerPlatformFee } from './platform-fee.lib'

/** The order fee by effective plan after the USD switch: Free $0.03, Basic and Pro nothing (owner, 2026-12-19). */
describe('order fee by plan (Basic plan)', () => {
  const at = new Date('2026-12-19T12:00:00.000Z')
  const billing = { usdLive: true, marketRate: 50 }
  const lines = [{ total: '500.00' }]
  const fee = (seller: Parameters<typeof computeSellerPlatformFee>[0]) => computeSellerPlatformFee(seller, lines, at, billing)

  it('charges a Free seller 3 cents', () => {
    const result = fee({ plan: 'free' })
    expect(result.snapshot.feeUsdCents).toBe(FREE_ORDER_FEE_USD_CENTS)
    expect(result.feePiastres).toBe(150)
  })

  it('charges an active Basic seller nothing, like Pro', () => {
    const basic = fee({ plan: 'basic', planExpiresAt: '2027-01-19T00:00:00Z' })
    const pro = fee({ plan: 'pro', planExpiresAt: '2027-01-19T00:00:00Z' })
    expect(basic.feePiastres).toBe(0)
    expect(basic.snapshot.feeUsdCents).toBe(0)
    expect(basic.snapshot.pro).toBe(true)
    expect(pro.feePiastres).toBe(0)
    expect(pro.snapshot.feeUsdCents).toBe(0)
  })

  it('keeps Basic free of the fee during grace and charges once grace ends', () => {
    const grace = { plan: 'basic', planExpiresAt: '2026-12-18T00:00:00Z', planGraceUntil: '2026-12-21T00:00:00Z' }
    expect(fee(grace).feePiastres).toBe(0)
    expect(fee({ ...grace, planGraceUntil: '2026-12-19T00:00:00Z' }).snapshot.feeUsdCents).toBe(FREE_ORDER_FEE_USD_CENTS)
  })
})

/** The EGP wallet path (no USD billing): EGP 2 on Free, nothing on Basic and Pro (docs/plans/egp-pricing.md). */
describe('order fee by plan on the EGP wallet', () => {
  const at = new Date('2026-12-19T12:00:00.000Z')
  const lines = [{ total: '500.00' }]
  const fee = (seller: Parameters<typeof computeSellerPlatformFee>[0]) => computeSellerPlatformFee(seller, lines, at)

  it('charges a Free seller EGP 2', () => {
    const result = fee({ plan: 'free' })
    expect(FREE_ORDER_FEE_PIASTRES).toBe(200)
    expect(result.feePiastres).toBe(FREE_ORDER_FEE_PIASTRES)
    expect(result.lineFeesPiastres).toEqual([200])
    expect(result.snapshot.minPiastres).toBe(200)
  })

  it('charges an active Basic or Pro seller nothing', () => {
    expect(fee({ plan: 'basic', planExpiresAt: '2027-01-19T00:00:00Z' }).feePiastres).toBe(0)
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

  it('does not change the USD wallet: Free still pays 3 cents', () => {
    const usd = computeSellerPlatformFee({ plan: 'free' }, lines, at, { usdLive: true, marketRate: 50 })
    expect(usd.snapshot.feeUsdCents).toBe(FREE_ORDER_FEE_USD_CENTS)
    expect(usd.feePiastres).toBe(150)
  })
})
