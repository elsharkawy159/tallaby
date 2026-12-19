import { describe, expect, it } from 'vitest'
import { FREE_ORDER_FEE_USD_CENTS } from '../billing/billing.lib'
import { computeSellerPlatformFee } from './platform-fee.lib'

/** The order fee by effective plan after the USD switch: Free $0.03, Growth and Pro nothing (owner, 2026-12-19). */
describe('order fee by plan (Growth plan)', () => {
  const at = new Date('2026-12-19T12:00:00.000Z')
  const billing = { usdLive: true, marketRate: 50 }
  const lines = [{ total: '500.00' }]
  const fee = (seller: Parameters<typeof computeSellerPlatformFee>[0]) => computeSellerPlatformFee(seller, lines, at, billing)

  it('charges a Free seller 3 cents', () => {
    const result = fee({ plan: 'free' })
    expect(result.snapshot.feeUsdCents).toBe(FREE_ORDER_FEE_USD_CENTS)
    expect(result.feePiastres).toBe(150)
  })

  it('charges an active Growth seller nothing, like Pro', () => {
    const growth = fee({ plan: 'growth', planExpiresAt: '2027-01-19T00:00:00Z' })
    const pro = fee({ plan: 'pro', planExpiresAt: '2027-01-19T00:00:00Z' })
    expect(growth.feePiastres).toBe(0)
    expect(growth.snapshot.feeUsdCents).toBe(0)
    expect(growth.snapshot.pro).toBe(true)
    expect(pro.feePiastres).toBe(0)
    expect(pro.snapshot.feeUsdCents).toBe(0)
  })

  it('keeps Growth free of the fee during grace and charges once grace ends', () => {
    const grace = { plan: 'growth', planExpiresAt: '2026-12-18T00:00:00Z', planGraceUntil: '2026-12-21T00:00:00Z' }
    expect(fee(grace).feePiastres).toBe(0)
    expect(fee({ ...grace, planGraceUntil: '2026-12-19T00:00:00Z' }).snapshot.feeUsdCents).toBe(FREE_ORDER_FEE_USD_CENTS)
  })
})
