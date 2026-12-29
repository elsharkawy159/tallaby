import { aliasedTable, and, desc, eq, exists, inArray, ne, or, sql } from "drizzle-orm";
import { db, sellers, stores, walletTransactions } from "@workspace/db";
import { STORE_WALLET_REFERENCE_TYPES as REF } from "@workspace/db/wallet";
import { ENTRIES_PAGE_SIZE, parseEntryCursor } from "../../wallet/store-wallet.server";
import { parseBillingDetails, type BillingDetails } from "./billing.dto";

/**
 * Billing reads (F-195): always the session seller's own rows, passed in by the page, and never
 * cached (rule 8). An invoice is one wallet charge for something bought from Tallaby: a plan, AI
 * credits, campaign emails, a domain or an app's price. Per-order fees and per-use app charges
 * stay in Wallet › Transactions.
 */

const refunds = aliasedTable(walletTransactions, "refunds");

const isInvoice = (sellerId: string) =>
  and(
    eq(walletTransactions.sellerId, sellerId),
    eq(walletTransactions.type, "service_charge"),
    inArray(walletTransactions.referenceType, [REF.plan, REF.aiCredits, REF.emailPack, REF.storeApp, REF.domain, REF.domainRenewal]),
    or(
      ne(walletTransactions.referenceType, REF.storeApp),
      sql`${walletTransactions.metadata}->>'model' in ('monthly', 'one_time')`,
    ),
  );

const INVOICE_COLUMNS = {
  id: walletTransactions.id,
  amount: walletTransactions.amount,
  currency: walletTransactions.currency,
  description: walletTransactions.description,
  metadata: walletTransactions.metadata,
  createdAt: walletTransactions.createdAt,
  storeName: stores.name,
  /** A domain the registrar refused: the money went back to the wallet. */
  refunded: sql<boolean>`${exists(
    db
      .select({ one: sql`1` })
      .from(refunds)
      .where(
        and(
          eq(refunds.sellerId, walletTransactions.sellerId),
          inArray(refunds.referenceType, [REF.domainRefund, REF.domainRenewalRefund]),
          eq(refunds.referenceId, walletTransactions.referenceId),
        ),
      ),
  )}`,
};

const invoiceQuery = () =>
  db
    .select(INVOICE_COLUMNS)
    .from(walletTransactions)
    .leftJoin(stores, and(eq(stores.id, walletTransactions.storeId), eq(stores.sellerId, walletTransactions.sellerId)));

export type InvoiceRow = Awaited<ReturnType<typeof listInvoices>>[number];

/** Newest first, one row more than a page (it says there is an older page). */
export async function listInvoices(sellerId: string, before: string | null) {
  const cursor = parseEntryCursor(before);
  return invoiceQuery()
    .where(
      and(
        isInvoice(sellerId),
        cursor
          ? sql`(${walletTransactions.createdAt}, ${walletTransactions.id}) < (${cursor.at}::timestamptz, ${cursor.id}::uuid)`
          : undefined,
      ),
    )
    .orderBy(desc(walletTransactions.createdAt), desc(walletTransactions.id))
    .limit(ENTRIES_PAGE_SIZE + 1);
}

/** One invoice of this seller; null for another seller's entry or one that is not an invoice. */
export async function getInvoice(sellerId: string, entryId: string): Promise<InvoiceRow | null> {
  const [row] = await invoiceQuery().where(and(isInvoice(sellerId), eq(walletTransactions.id, entryId)));
  return row ?? null;
}

export async function loadBillingParty(
  sellerId: string,
): Promise<{ details: BillingDetails; businessName: string | null; email: string | null }> {
  const [row] = await db
    .select({ details: sellers.billingDetails, businessName: sellers.businessName, email: sellers.supportEmail })
    .from(sellers)
    .where(eq(sellers.id, sellerId));
  return { details: parseBillingDetails(row?.details), businessName: row?.businessName ?? null, email: row?.email ?? null };
}
