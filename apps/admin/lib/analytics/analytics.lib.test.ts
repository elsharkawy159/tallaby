import { describe, expect, it } from 'vitest'
import { compactNumber, niceTicks, tickIndexes } from './chart.lib'
import { buildBuyerKpis, fillBuyerPoints, stockState } from './buyers.lib'
import { cardConversion, resolveOverviewPeriod, topUpCredit } from './overview.lib'

describe('chart axis', () => {
  it('keeps neighbouring ticks apart (the old axis printed 700, 1k, 1k)', () => {
    const labels = niceTicks(1427.84, 'egp').map(compactNumber)
    expect(new Set(labels).size).toBe(labels.length)
    expect([700, 1050, 1400, 12_000, 999_950, 1_500_000].map(compactNumber)).toEqual(['700', '1.1k', '1.4k', '12k', '1M', '1.5M'])
  })

  it('always covers the maximum, with whole steps for counts', () => {
    for (const max of [0.4, 1, 3, 7, 31, 117, 999, 167_057.1]) {
      for (const unit of ['egp', 'count'] as const) {
        const ticks = niceTicks(max, unit)
        expect(ticks[0]).toBe(0)
        expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(max)
        expect(ticks.length).toBeLessThanOrEqual(6)
        if (unit === 'count') expect(ticks.every(Number.isInteger)).toBe(true)
      }
    }
    expect(niceTicks(0, 'egp')).toEqual([0, 1])
  })

  it('spreads x labels from the first to the last bucket', () => {
    expect(tickIndexes(3, 7)).toEqual([0, 1, 2])
    expect(tickIndexes(30, 4)).toEqual([0, 10, 19, 29])
    expect(tickIndexes(0, 4)).toEqual([])
  })
})

describe('buyers', () => {
  it('splits new and returning, and divides by the buyers of the same window', () => {
    const kpis = buildBuyerKpis({ buyers_cur: 10, new_buyers_cur: 8, revenue_cur: '1000.00', buyers_prev: 0, new_buyers_prev: 0, revenue_prev: '0.00' })
    expect(kpis.returningBuyers.current).toBe(2)
    expect(kpis.revenuePerBuyer).toMatchObject({ current: 100, previous: 0 })
  })

  it('zero-fills the buckets', () => {
    const period = resolveOverviewPeriod('3d', new Date('2026-11-26T10:00:00Z'))
    expect(fillBuyerPoints(period, [{ i: 1, new_buyers: 2, returning_buyers: '1' }])).toEqual([
      { label: 'Nov 24', new: 0, returning: 0 },
      { label: 'Nov 25', new: 2, returning: 1 },
      { label: 'Nov 26', new: 0, returning: 0 }
    ])
  })
})

describe('stockState', () => {
  it('never calls an untracked product out of stock', () => {
    expect([null, 0, 1, 10, 11].map(stockState)).toEqual(['untracked', 'out', 'low', 'low', 'in'])
  })
})

describe('top-ups', () => {
  it('counts card conversion over Kashier and Paymob only', () => {
    expect(cardConversion([
      { provider: 'kashier', succeeded: 6, failed: 3, pending: 24 },
      { provider: 'paymob', succeeded: 1, failed: 0, pending: 1 },
      { provider: 'instapay', succeeded: 8, failed: 2, pending: 0 }
    ])).toEqual({ succeeded: 7, started: 35, percent: 20 })
    expect(cardConversion([{ provider: 'instapay', succeeded: 1, failed: 0, pending: 0 }])).toBeNull()
  })

  it('shows the EGP paid when the top-up has no separate credit', () => {
    expect(topUpCredit(200, null, null)).toEqual({ credited: 200, creditCurrency: 'EGP' })
    expect(topUpCredit(270, '5.00', 'USD')).toEqual({ credited: 5, creditCurrency: 'USD' })
  })
})
