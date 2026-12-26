// Not "use server": Server Components call these reads, and each checks the admin itself.

import { adminAuditLog, db, refunds, sellers, tallabyPaySales, users, walletTransactions } from "@workspace/db";
import { and, asc, eq, sql } from "drizzle-orm";
import type { getOrderById } from "@/actions/orders";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";

/** One order with its items, addresses, payments and shipments, as `getOrderById` reads it. */
export type OrderDetail = NonNullable<Awaited<ReturnType<typeof getOrderById>>["data"]>;
export type OrderItemDetail = OrderDetail["orderItems"][number];

/** Money that moved because of the order: fees on the sellers' wallets, the Tallaby Pay sale, refunds. */
export async function getOrderMoney(orderId: string) {
  await getCurrentAdminUser();
  const [wallet, sales, refunded] = await Promise.all([
    db
      .select({
        id: walletTransactions.id,
        sellerId: walletTransactions.sellerId,
        sellerName: sql<string>`coalesce(nullif(${sellers.displayName}, ''), ${sellers.businessName})`,
        type: walletTransactions.type,
        amount: walletTransactions.amount,
        currency: walletTransactions.currency,
        createdAt: walletTransactions.createdAt,
      })
      .from(walletTransactions)
      .innerJoin(sellers, eq(sellers.id, walletTransactions.sellerId))
      .where(eq(walletTransactions.orderId, orderId))
      .orderBy(asc(walletTransactions.createdAt), asc(walletTransactions.id)),
    db
      .select({
        id: tallabyPaySales.id,
        purpose: tallabyPaySales.purpose,
        reference: tallabyPaySales.easykashRef,
        gross: tallabyPaySales.gross,
        fee: tallabyPaySales.fee,
        net: tallabyPaySales.net,
        status: tallabyPaySales.status,
        releaseAt: tallabyPaySales.releaseAt,
      })
      .from(tallabyPaySales)
      .where(eq(tallabyPaySales.orderId, orderId))
      .orderBy(asc(tallabyPaySales.createdAt)),
    db
      .select({
        id: refunds.id,
        amount: refunds.amount,
        reason: refunds.reason,
        refundMethod: refunds.refundMethod,
        status: refunds.status,
        createdAt: refunds.createdAt,
      })
      .from(refunds)
      .where(eq(refunds.orderId, orderId))
      .orderBy(asc(refunds.createdAt)),
  ]);
  return { wallet, sales, refunds: refunded };
}

export type OrderMoney = Awaited<ReturnType<typeof getOrderMoney>>;

/** What our team changed on the order. */
export async function getOrderAudit(orderId: string) {
  await getCurrentAdminUser();
  return db
    .select({
      id: adminAuditLog.id,
      action: adminAuditLog.action,
      before: adminAuditLog.before,
      after: adminAuditLog.after,
      createdAt: adminAuditLog.createdAt,
      actorName: sql<string | null>`coalesce(${users.fullName}, ${users.email})`,
    })
    .from(adminAuditLog)
    .leftJoin(users, eq(users.id, adminAuditLog.actorId))
    .where(and(eq(adminAuditLog.targetType, "order"), eq(adminAuditLog.targetId, orderId)))
    .orderBy(asc(adminAuditLog.createdAt))
    .limit(100);
}

export type OrderAuditRow = Awaited<ReturnType<typeof getOrderAudit>>[number];
