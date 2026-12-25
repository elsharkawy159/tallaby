// Deliberately NOT "use server": read only by Server Components on the admin
// home and Wallets › Credits. Wallet and top-up money, so nothing here is Data-Cached (CLAUDE.md rule 8).

import { db } from '@workspace/db'
import { sql } from 'drizzle-orm'
import { ledgerAmountEgpSql, topUpCreditEgpSql } from '@workspace/lib/admin'
import { getAdminUser } from '@/actions/auth'
import { runLimited, toNumber } from './analytics.lib'
import { topUpCredit } from './overview.lib'
import { notInternalSeller, periodBounds, rows } from './overview.server'
import type {
  OverviewAdminCredit,
  OverviewCredits,
  OverviewPeriod,
  OverviewRecentTopUp,
  OverviewTopUpProvider,
  OverviewWalletLeader
} from './overview.types'

/** A seller's name: the seller row, then the user (`sellers.id = users.id`). */
const SELLER_NAME = sql`coalesce(nullif(se.display_name, ''), nullif(se.business_name, ''), nullif(us.full_name, ''), us.email, 'Seller')`

/** The seller's oldest live store, for rows that carry no store of their own. */
const FIRST_STORE = (sellerColumn: string) => sql`(SELECT s2.name FROM stores s2
  WHERE s2.seller_id = ${sql.raw(sellerColumn)} AND s2.deleted_at IS NULL ORDER BY s2.created_at LIMIT 1)`

/** What a succeeded top-up put in the wallet, in EGP (an old USD credit at the conversion rate). */
const TOP_UP_CREDIT_EGP = sql.raw(topUpCreditEgpSql('u'))
/** Manual dashboard wallet changes (adjustStoreWalletByAdmin in packages/lib/src/admin/overrides.server.ts). */
const ADMIN_CREDIT = sql`t.type = 'adjustment' AND t.reference_type = 'admin'`

const PAID_SINCE = sql`EXISTS (SELECT 1 FROM seller_wallet_top_ups p
  WHERE p.seller_id = t.seller_id AND p.status = 'succeeded' AND p.created_at > t.created_at)`

function toAdminCredit (row: Record<string, unknown>): OverviewAdminCredit {
  return {
    id: String(row.id),
    sellerId: String(row.seller_id),
    sellerName: String(row.seller_name),
    storeName: row.store_name ? String(row.store_name) : null,
    amount: toNumber(row.amount),
    currency: String(row.currency),
    reason: row.reason ? String(row.reason) : null,
    adminName: row.admin_name ? String(row.admin_name) : null,
    createdAt: new Date(String(row.created_at)).toISOString(),
    walletBalance: row.wallet == null ? null : toNumber(row.wallet),
    walletCurrency: row.wallet_currency ? String(row.wallet_currency) : 'EGP',
    paidSince: row.paid_since === true
  }
}

/** Top-ups started in the period, by method. */
export async function getTopUpProviders (period: OverviewPeriod): Promise<OverviewTopUpProvider[]> {
  await getAdminUser()

  const bounds = periodBounds(period)
  const [result] = await runLimited([
    () => db.execute(sql`
      WITH ${bounds}
      SELECT u.provider,
        count(*) FILTER (WHERE u.status = 'succeeded')::int AS succeeded,
        coalesce(sum(u.amount) FILTER (WHERE u.status = 'succeeded'), 0)::numeric(14,2)::text AS paid,
        coalesce(sum(${TOP_UP_CREDIT_EGP}) FILTER (WHERE u.status = 'succeeded'), 0)::numeric(14,2)::text AS credited,
        count(*) FILTER (WHERE u.status = 'failed')::int AS failed,
        count(*) FILTER (WHERE u.status IN ('pending', 'processing'))::int AS pending
      FROM seller_wallet_top_ups u, b
      WHERE u.created_at >= b.s AND u.created_at < b.e AND ${notInternalSeller('u.seller_id')}
      GROUP BY u.provider
      ORDER BY 2 DESC, count(*) DESC
    `)
  ])

  return rows(result).map((row) => ({
    provider: String(row.provider),
    succeeded: toNumber(row.succeeded),
    paid: toNumber(row.paid),
    credited: toNumber(row.credited),
    failed: toNumber(row.failed),
    pending: toNumber(row.pending)
  }))
}

/** Admin wallet changes of the period, plus every old USD 5 credit. */
export async function getAdminCredits (period: OverviewPeriod): Promise<OverviewCredits> {
  await getAdminUser()

  const bounds = periodBounds(period)
  const [creditResult, fiveResult] = await runLimited([
    () => db.execute(sql`
      WITH ${bounds}
      SELECT t.id, t.seller_id, t.amount::text AS amount, coalesce(t.currency, 'EGP') AS currency,
        t.metadata->>'reason' AS reason, t.created_at,
        ${SELLER_NAME} AS seller_name,
        coalesce(st.name, ${FIRST_STORE('t.seller_id')}) AS store_name,
        coalesce(nullif(au.full_name, ''), au.email) AS admin_name,
        sw.balance::text AS wallet, sw.currency AS wallet_currency,
        ${PAID_SINCE} AS paid_since
      FROM wallet_transactions t
      CROSS JOIN b
      LEFT JOIN sellers se ON se.id = t.seller_id
      LEFT JOIN users us ON us.id = t.seller_id
      LEFT JOIN stores st ON st.id = t.store_id
      LEFT JOIN users au ON au.id = t.created_by
      LEFT JOIN seller_wallet sw ON sw.seller_id = t.seller_id
      WHERE ${ADMIN_CREDIT} AND t.created_at >= b.s AND t.created_at < b.e
      ORDER BY t.created_at DESC
      LIMIT 10
    `),
    // Every USD 5 credit, all time (given in the USD period, kept as history), with the counts over all of them.
    () => db.execute(sql`
      WITH five AS (
        SELECT t.id, t.seller_id, t.amount, t.currency, t.metadata, t.created_at, t.store_id, t.created_by,
          ${PAID_SINCE} AS paid_since
        FROM wallet_transactions t
        WHERE ${ADMIN_CREDIT} AND t.currency = 'USD' AND t.amount = 5
      ),
      totals AS (
        SELECT count(DISTINCT seller_id)::int AS sellers,
          count(DISTINCT seller_id) FILTER (WHERE paid_since)::int AS paid_sellers
        FROM five
      )
      SELECT totals.sellers, totals.paid_sellers,
        f.id, f.seller_id, f.amount::text AS amount, f.currency,
        f.metadata->>'reason' AS reason, f.created_at,
        ${SELLER_NAME} AS seller_name,
        coalesce(st.name, ${FIRST_STORE('f.seller_id')}) AS store_name,
        coalesce(nullif(au.full_name, ''), au.email) AS admin_name,
        sw.balance::text AS wallet, sw.currency AS wallet_currency,
        f.paid_since
      FROM totals
      LEFT JOIN five f ON true
      LEFT JOIN sellers se ON se.id = f.seller_id
      LEFT JOIN users us ON us.id = f.seller_id
      LEFT JOIN stores st ON st.id = f.store_id
      LEFT JOIN users au ON au.id = f.created_by
      LEFT JOIN seller_wallet sw ON sw.seller_id = f.seller_id
      ORDER BY f.created_at DESC
      LIMIT 50
    `)
  ])

  const fiveRows = rows(fiveResult)
  const five = fiveRows[0] ?? {}
  return {
    credits: rows(creditResult).map(toAdminCredit),
    fiveDollar: {
      sellers: toNumber(five.sellers),
      paidSince: toNumber(five.paid_sellers),
      // With no $5 credit at all, the one totals row carries no credit.
      credits: fiveRows.filter((row) => row.id != null).map(toAdminCredit)
    }
  }
}

/** The latest succeeded top-ups of the period. */
export async function getRecentTopUps (period: OverviewPeriod): Promise<OverviewRecentTopUp[]> {
  await getAdminUser()

  const bounds = periodBounds(period)
  const [result] = await runLimited([
    () => db.execute(sql`
      WITH ${bounds}
      SELECT u.id, u.seller_id, u.provider, u.amount::text AS paid, u.credit_amount::text AS credited,
        u.credit_currency, u.created_at,
        ${SELLER_NAME} AS seller_name,
        coalesce(st.name, ${FIRST_STORE('u.seller_id')}) AS store_name,
        NOT EXISTS (SELECT 1 FROM seller_wallet_top_ups p
          WHERE p.seller_id = u.seller_id AND p.status = 'succeeded'
            AND (p.created_at, p.id) < (u.created_at, u.id)) AS first
      FROM seller_wallet_top_ups u
      CROSS JOIN b
      LEFT JOIN sellers se ON se.id = u.seller_id
      LEFT JOIN users us ON us.id = u.seller_id
      LEFT JOIN stores st ON st.id = u.store_id
      WHERE u.status = 'succeeded' AND u.created_at >= b.s AND u.created_at < b.e
        AND ${notInternalSeller('u.seller_id')}
      ORDER BY u.created_at DESC
      LIMIT 8
    `)
  ])

  return rows(result).map((row) => ({
    id: String(row.id),
    sellerId: String(row.seller_id),
    sellerName: String(row.seller_name),
    storeName: row.store_name ? String(row.store_name) : null,
    provider: String(row.provider),
    paid: toNumber(row.paid),
    ...topUpCredit(toNumber(row.paid), row.credited, row.credit_currency),
    createdAt: new Date(String(row.created_at)).toISOString(),
    first: row.first === true
  }))
}

/** The five largest positive store wallets right now (a wallet still in USD is ranked at the conversion rate). */
export async function getLargestWallets (): Promise<OverviewWalletLeader[]> {
  await getAdminUser()

  const [result] = await runLimited([
    () => db.execute(sql`
      SELECT sw.seller_id, sw.balance::text AS balance, sw.currency,
        ${SELLER_NAME} AS seller_name,
        ${FIRST_STORE('sw.seller_id')} AS store_name,
        EXISTS (SELECT 1 FROM seller_wallet_top_ups p
          WHERE p.seller_id = sw.seller_id AND p.status = 'succeeded') AS paid
      FROM seller_wallet sw
      LEFT JOIN sellers se ON se.id = sw.seller_id
      LEFT JOIN users us ON us.id = sw.seller_id
      WHERE sw.balance > 0
      ORDER BY ${sql.raw(ledgerAmountEgpSql('sw.balance', 'sw.currency'))} DESC
      LIMIT 5
    `)
  ])

  return rows(result).map((row) => ({
    sellerId: String(row.seller_id),
    sellerName: String(row.seller_name),
    storeName: row.store_name ? String(row.store_name) : null,
    balance: toNumber(row.balance),
    currency: String(row.currency),
    paidTopUp: row.paid === true
  }))
}
