import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { PgDialect } from 'drizzle-orm/pg-core'
import type { SQL } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { COUNTED_EGP_ORDER, COUNTED_ORDER } from './counted-order.lib'

const text = (condition: SQL) => {
  const query = new PgDialect().sqlToQuery(condition)
  expect(query.params).toEqual([])
  return query.sql.replace(/\s+/g, ' ')
}

const COUNTED = "(NOT o.is_test AND o.status NOT IN ('cancelled', 'refunded', 'returned') " +
  "AND (o.status <> 'payment_processing' OR o.payment_status IS NOT DISTINCT FROM 'paid'))"

describe('counted orders', () => {
  it('leaves out tests, ended orders and online orders that are not paid', () => {
    expect(text(COUNTED_ORDER)).toBe(COUNTED)
  })

  it('adds the EGP rule for money', () => {
    expect(text(COUNTED_EGP_ORDER)).toBe(`(${COUNTED} AND coalesce(o.currency, 'EGP') = 'EGP')`)
  })

  it('is the only copy of the rule in the analytics queries', () => {
    for (const file of ['overview.server.ts', 'overview-money.server.ts', 'analytics.server.ts']) {
      const source = readFileSync(join(__dirname, file), 'utf8')
      expect(source, file).not.toMatch(/'refunded'|NOT IN \$\{/)
    }
  })
})
