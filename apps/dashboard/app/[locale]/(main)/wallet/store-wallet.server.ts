import { cache } from "react";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db, orders, sellerWallet, sellers, stores, walletTransactions } from "@workspace/db";

/**
 * Store wallet reads for /wallet (PLAN.md §13.4, P6-06). Server-only and
 * always scoped to the session seller passed in by the page. Never cached:
 * wallet data is read fresh on every request (CLAUDE.md rule 8).
 */

export const ENTRY_FILTERS = ["all", "sales", "fees", "topups", "other"] as const;
export type EntryFilter = (typeof ENTRY_FILTERS)[number];

const FILTER_TYPES: Record<Exclude<EntryFilter, "all">, string[]> = {
  sales: ["sale"],
  fees: ["fee", "fee_reversal"],
  topups: ["top_up"],
  other: ["service_charge", "withdrawal", "adjustment", "refund"],
};

export function parseEntryFilter(value: string | string[] | undefined): EntryFilter {
  const v = Array.isArray(value) ? value[0] : value;
  return (ENTRY_FILTERS as readonly string[]).includes(v ?? "") ? (v as EntryFilter) : "all";
}

export type StoreWalletOverview = {
  balance: string;
  currency: string;
  status: string;
  negativeLimit: string | null;
  /** Sum of all entries; equals `balance` (shown so sellers can check it). */
  ledgerTotal: string;
  trial: { eligible: boolean; startedAt: string | null; endsAt: string | null };
};

export async function getStoreWalletOverview(sellerId: string): Promise<StoreWalletOverview | null> {
  const [row] = await db
    .select({
      balance: sql<string>`coalesce(${sellerWallet.balance}, 0)::text`,
      // A wallet row appears at the first ledger entry; until then it is what a new wallet would open in (0136), as on the dashboard home.
      currency: sql<string>`coalesce(${sellerWallet.currency}, billing_wallet_currency())`,
      status: sql<string>`coalesce(${sellerWallet.status}::text, 'active')`,
      negativeLimit: sellerWallet.negativeLimit,
      trialEligible: sellers.feeTrialEligible,
      trialStartedAt: sellers.feeTrialStartedAt,
      trialEndsAt: sellers.feeTrialEndsAt,
    })
    .from(sellers)
    .leftJoin(sellerWallet, eq(sellerWallet.sellerId, sellers.id))
    .where(eq(sellers.id, sellerId));
  if (!row) return null;

  const [totals] = await db
    .select({
      ledgerTotal: sql<string>`coalesce(sum(${walletTransactions.amount}), 0)::text`,
    })
    .from(walletTransactions)
    // Only this currency's entries: older EGP rows net to zero after the switch (0136).
    .where(and(eq(walletTransactions.sellerId, sellerId), sql`coalesce(${walletTransactions.currency}, 'EGP') = ${row.currency}`));

  return {
    balance: row.balance,
    currency: row.currency,
    status: row.status,
    negativeLimit: row.negativeLimit,
    ledgerTotal: totals?.ledgerTotal ?? "0",
    trial: { eligible: row.trialEligible, startedAt: row.trialStartedAt, endsAt: row.trialEndsAt },
  };
}

export type StoreWalletEntryRow = {
  /** The entry's own currency: older rows stay in EGP after the switch. */
  currency: string | null;
  id: string;
  type: string;
  amount: string;
  balanceAfter: string | null;
  description: string | null;
  createdAt: string | null;
  orderId: string | null;
  orderNumber: string | null;
  storeName: string | null;
  /** The entry's store, only when it is this seller's (the order link opens that store's orders, F-145d). */
  storeId: string | null;
};

export const ENTRIES_PAGE_SIZE = 25;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(\.\d{1,6})?([+-]\d{2}(:?\d{2})?|Z)?$/;

/** Cursor for the next page: the last row shown. Entries of one delivery share created_at. */
export function entryCursor(row: Pick<StoreWalletEntryRow, "createdAt" | "id">): string {
  return `${row.createdAt}|${row.id}`;
}

export function parseEntryCursor(value: string | null | undefined): { at: string; id: string } | null {
  const [at, id] = (value ?? "").split("|");
  // Postgres text timestamps ("2026-10-17 14:38:26.41+00"); anything else is ignored.
  return at && id && UUID_RE.test(id) && TIMESTAMP_RE.test(at) ? { at, id } : null;
}

/** Newest first, ENTRIES_PAGE_SIZE + 1 rows (the extra one says there is more). */
export async function listStoreWalletEntries(
  sellerId: string,
  /** `hideSales`: a seller who isn't activated (ROADMAP.md F-68) gets no sale entries and no order behind an entry. */
  options: { filter: EntryFilter; before?: string | null; hideSales?: boolean },
): Promise<StoreWalletEntryRow[]> {
  const conditions = [eq(walletTransactions.sellerId, sellerId)];
  if (options.hideSales) conditions.push(sql`${walletTransactions.type}::text <> 'sale'`);
  if (options.filter !== "all") {
    conditions.push(
      inArray(walletTransactions.type, FILTER_TYPES[options.filter] as (typeof walletTransactions.type.enumValues)[number][]),
    );
  }
  const cursor = parseEntryCursor(options.before);
  if (cursor) {
    conditions.push(sql`(${walletTransactions.createdAt}, ${walletTransactions.id}) < (${cursor.at}::timestamptz, ${cursor.id}::uuid)`);
  }

  const rows = await db
    .select({
      id: walletTransactions.id,
      type: sql<string>`${walletTransactions.type}::text`,
      amount: walletTransactions.amount,
      currency: walletTransactions.currency,
      balanceAfter: walletTransactions.balanceAfter,
      description: walletTransactions.description,
      createdAt: walletTransactions.createdAt,
      orderId: walletTransactions.orderId,
      orderNumber: orders.orderNumber,
      storeName: stores.name,
      storeId: stores.id,
    })
    .from(walletTransactions)
    .leftJoin(orders, eq(orders.id, walletTransactions.orderId))
    // The store must be this seller's (the 0060 trigger guarantees it; checked again here).
    .leftJoin(stores, and(eq(stores.id, walletTransactions.storeId), eq(stores.sellerId, sellerId)))
    .where(and(...conditions))
    .orderBy(desc(walletTransactions.createdAt), desc(walletTransactions.id))
    .limit(ENTRIES_PAGE_SIZE + 1);
  if (!options.hideSales) return rows;
  return rows.map((row) => ({
    ...row,
    orderId: null,
    orderNumber: null,
    description: row.orderId ? null : row.description,
  }));
}

/** The header's wallet box: the balance and its currency, read fresh (never cached across requests; React cache() shares it between the layout and the page of one request). */
export const getStoreWalletBalance = cache(async (sellerId: string): Promise<{ balance: number; currency: string } | null> => {
  const [row] = await db
    .select({
      balance: sql<string>`coalesce(${sellerWallet.balance}, 0)::text`,
      // A wallet row appears at the first ledger entry; until then it is what a new wallet would open in (0136), as on the dashboard home.
      currency: sql<string>`coalesce(${sellerWallet.currency}, billing_wallet_currency())`,
    })
    .from(sellers)
    .leftJoin(sellerWallet, eq(sellerWallet.sellerId, sellers.id))
    .where(eq(sellers.id, sellerId));
  return row ? { balance: Number(row.balance), currency: row.currency } : null;
});
