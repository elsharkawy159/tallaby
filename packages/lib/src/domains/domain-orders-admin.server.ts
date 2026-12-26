/**
 * Admin › Domains › Bought domains (ROADMAP.md F-133h): recent name.com orders
 * with price, cost and margin, and a "retry now" for an open order. Callers
 * check the admin's permission first. Server-only.
 */
import { and, db, desc, domainOrders, eq, inArray, sellers, sql } from "@workspace/db";

import { OPEN_DOMAIN_ORDER_STATUSES } from "./domain-orders.lib";

export type AdminDomainOrderRow = {
  id: string;
  kind: string;
  domain: string;
  status: string;
  pricePiastres: number;
  costCents: number;
  totalPaidCents: number | null;
  errorCode: string | null;
  attempts: number;
  sellerId: string | null;
  sellerName: string | null;
  storeId: string | null;
  createdAt: string;
};

const UNDEFINED_TABLE = "42P01";

/** The latest orders, open ones first; an empty list while 0222 isn't applied. */
export async function listDomainOrdersForAdmin(limit = 50): Promise<AdminDomainOrderRow[]> {
  try {
    return await db
      .select({
        id: domainOrders.id,
        kind: domainOrders.kind,
        domain: domainOrders.domain,
        status: domainOrders.status,
        pricePiastres: domainOrders.pricePiastres,
        costCents: domainOrders.costCents,
        totalPaidCents: domainOrders.totalPaidCents,
        errorCode: domainOrders.errorCode,
        attempts: domainOrders.attempts,
        sellerId: domainOrders.sellerId,
        sellerName: sellers.displayName,
        storeId: domainOrders.storeId,
        createdAt: domainOrders.createdAt,
      })
      .from(domainOrders)
      .leftJoin(sellers, eq(sellers.id, domainOrders.sellerId))
      .orderBy(
        sql`CASE WHEN ${domainOrders.status} IN ('charged', 'registering', 'unknown', 'connecting', 'connect_failed') THEN 0 ELSE 1 END`,
        desc(domainOrders.createdAt),
      )
      .limit(Math.min(Math.max(limit, 1), 200));
  } catch (error) {
    const code = (error as { code?: string; cause?: { code?: string } })?.cause?.code ?? (error as { code?: string })?.code;
    if (code === UNDEFINED_TABLE) return [];
    throw error;
  }
}

/** Makes an open registration due now; the next cron run (or the caller) moves it. Null when not open. */
export async function makeDomainOrderDue(orderId: string): Promise<{ id: string; domain: string } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return null;
  const [row] = await db
    .update(domainOrders)
    .set({ nextAttemptAt: new Date().toISOString(), updatedAt: new Date().toISOString() })
    .where(and(eq(domainOrders.id, orderId), eq(domainOrders.kind, "register"), inArray(domainOrders.status, [...OPEN_DOMAIN_ORDER_STATUSES])))
    .returning({ id: domainOrders.id, domain: domainOrders.domain });
  return row ?? null;
}
