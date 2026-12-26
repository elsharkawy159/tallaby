"use server";

import {
  db,
  sellers,
  users,
  userAddresses,
  orderItems,
  orders,
  products,
  stores,
  sellerCustomDomains,
} from "@workspace/db";
import { HEARD_ABOUT_US_SOURCES } from "@workspace/lib/sellers";

import {
  eq,
  and,
  desc,
  asc,
  count,
  countDistinct,
  max,
  sql,
  sum,
  inArray,
  type SQLWrapper,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { getCurrentAdminUser, validateAdminAccess } from "@/lib/auth/admin-auth";
import {
  applyInvalidation,
  invalidateSeller,
  invalidateSellerProducts,
  invalidateStorefront,
  mergeInvalidations,
  type CacheInvalidation,
} from "@workspace/cache";
import { ADMIN_DEFAULT_REASON, parseAiStoreBuild } from "@workspace/lib/admin";
import { COUNTED_EGP_ORDER, COUNTED_ORDER, aiStoreBuildSql, writeAdminAudit } from "@workspace/lib/admin/server";
import { listStores } from "@workspace/lib/stores/server";
import { sellerStatusUpdateSchema } from "./sellers.dto";
import { buildSellersWhere } from "./sellers.query";
import { getSellerWhatsAppMessages } from "./seller-message.server";
import { sellerTrialStatus } from "./seller-trial.lib";
import { sellerActivatedSql, sellerPendingManualTopUpSql, sellerTrialStateSql, sellersTrialColumns, billingLiveSql } from "./seller-trial.query";
import type {
  HeardAboutUsCount,
  Seller,
  SellerDetail,
  SellerStats,
  SellerStoreSummary,
} from "./sellers.types";

export type SellersSortId =
  | "joinDate"
  | "businessName"
  | "productCount"
  | "storeRating"
  | "walletBalance";

export interface SellersQuery {
  limit?: number;
  offset?: number;
  search?: string;
  status?: string[];
  /** "verified" | "unverified" */
  verification?: string[];
  /** "exempt" | "charged" */
  commission?: string[];
  /** "free" | "paid" */
  delivery?: string[];
  /** "negative" | "non_negative" store-wallet balance (PLAN.md P6-08) */
  wallet?: string[];
  /** HEARD_ABOUT_US_SOURCES values, or "unknown" for not answered yet (0099). */
  source?: string[];
  /** "published" | "not_published": has at least one published store website. */
  site?: string[];
  /** SELLER_TRIAL_STATES (seller-trial.lib.ts): the trial before a top-up. */
  trial?: string[];
  joinedFrom?: string;
  joinedTo?: string;
  sort?: { id: SellersSortId; desc: boolean } | null;
}

/** Server-side filtered, sorted and paginated sellers list. */
export async function getSellers(query: SellersQuery = {}) {
  try {
    await getCurrentAdminUser();

    const limit = Math.min(query.limit || 20, 100);
    const offset = query.offset || 0;
    const whereClause = buildSellersWhere(query);

    // sellers.productCount is a denormalized counter that drifts; count the
    // real products instead.
    const realProductCount = sql<number>`(
      select count(*)::int from ${products} where ${products.sellerId} = ${sellers.id}
    )`;
    const sortColumn = {
      joinDate: sellers.joinDate,
      businessName: sellers.businessName,
      productCount: realProductCount,
      storeRating: sellers.storeRating,
      walletBalance: sellers.walletBalance,
    }[query.sort?.id ?? "joinDate"];
    const direction = query.sort?.desc === false ? asc : desc;

    const sellersData = await db
      .select({
        id: sellers.id,
        businessName: sellers.businessName,
        displayName: sellers.displayName,
        slug: sellers.slug,
        description: sellers.description,
        logoUrl: sellers.logoUrl,
        bannerUrl: sellers.bannerUrl,
        taxId: sellers.taxId,
        registrationNumber: sellers.registrationNumber,
        status: sellers.status,
        verificationDetails: sellers.verificationDetails,
        returnPolicy: sellers.returnPolicy,
        shippingPolicy: sellers.shippingPolicy,
        isVerified: sellers.isVerified,
        approvedCategories: sellers.approvedCategories,
        supportEmail: sellers.supportEmail,
        supportPhone: sellers.supportPhone,
        feePlan: sellers.feePlan,
        feeTrialStartedAt: sellers.feeTrialStartedAt,
        isCommissionExempt: sellers.isCommissionExempt,
        freeDelivery: sellers.freeDelivery,
        feeStructure: sellers.feeStructure,
        taxInformation: sellers.taxInformation,
        storeRating: sellers.storeRating,
        positiveRatingPercent: sellers.positiveRatingPercent,
        totalRatings: sellers.totalRatings,
        productCount: realProductCount,
        fulfillmentOptions: sellers.fulfillmentOptions,
        payoutSchedule: sellers.payoutSchedule,
        lastPayoutDate: sellers.lastPayoutDate,
        lastPayoutAmount: sellers.lastPayoutAmount,
        walletBalance: sellers.walletBalance,
        walletCurrency: sql<string>`coalesce((SELECT w.currency FROM seller_wallet w WHERE w.seller_id = sellers.id), billing_wallet_currency())`,
        planExpiresAt: sellers.planExpiresAt,
        planGraceUntil: sellers.planGraceUntil,
        stripeAccountId: sellers.stripeAccountId,
        externalIds: sellers.externalIds,
        sellerLevel: sellers.sellerLevel,
        joinDate: sellers.joinDate,
        sellerMetrics: sellers.sellerMetrics,
        createdAt: sellers.createdAt,
        updatedAt: sellers.updatedAt,
        // SaaS account facts (docs/admin-saas.md §3.10).
        plan: sellers.plan,
        feeTrialEligible: sellers.feeTrialEligible,
        feeTrialEndsAt: sellers.feeTrialEndsAt,
        heardAboutUs: sellers.heardAboutUs,
        heardAboutUsOther: sellers.heardAboutUsOther,
        adminContactedAt: sellers.adminContactedAt,
        ownerName: users.fullName,
        ownerEmail: users.email,
        ownerPhone: users.phone,
        storeCount: sql<number>`(SELECT count(*)::int FROM stores st WHERE st.seller_id = ${sellers.id} AND st.deleted_at IS NULL)`,
        lastOrderAt: sql<string | null>`(SELECT max(oi.created_at)::text FROM order_items oi WHERE oi.seller_id = ${sellers.id})`,
        // The trial before a top-up (seller-trial.lib.ts), in this query: no per-row round trip.
        billingLive: sql<boolean>`${billingLiveSql}`,
        activated: sql<boolean>`${sellerActivatedSql(sellersTrialColumns)}`,
        hasPendingManualTopUp: sql<boolean>`${sellerPendingManualTopUpSql(sellers.id)}`,
      })
      .from(sellers)
      .leftJoin(users, eq(users.id, sellers.id))
      .where(whereClause)
      .orderBy(sql`${direction(sortColumn)} nulls last`, asc(sellers.id))
      .limit(limit)
      .offset(offset);

    const [countRow] = await db
      .select({ count: count() })
      .from(sellers)
      .leftJoin(users, eq(users.id, sellers.id))
      .where(whereClause);

    const storesBySeller = await loadSellerStores(sellersData.map((seller) => seller.id));
    // One rate read per page; the button opens WhatsApp synchronously, so the text is built here.
    const whatsAppMessages = await getSellerWhatsAppMessages(sellersData.map((seller) => seller.id));

    // Cast the JSON fields to proper types
    const now = new Date();
    const typedSellersData = sellersData.map(({ billingLive, activated, hasPendingManualTopUp, ...seller }) => ({
      ...seller,
      trial: sellerTrialStatus({
        billingLive: billingLive === true,
        activated: activated === true,
        hasPendingManualTopUp: hasPendingManualTopUp === true,
        createdAt: seller.createdAt,
        at: now,
      }),
      verificationDetails: seller.verificationDetails as Record<string, unknown> | null,
      approvedCategories: seller.approvedCategories as string[] | null,
      feeStructure: seller.feeStructure as Record<string, unknown> | null,
      taxInformation: seller.taxInformation as Record<string, unknown> | null,
      fulfillmentOptions: seller.fulfillmentOptions as string[] | null,
      externalIds: seller.externalIds as Record<string, unknown> | null,
      sellerMetrics: seller.sellerMetrics as Record<string, unknown> | null,
      isVerified: seller.isVerified ?? false,
      storeRating: seller.storeRating ?? 0,
      positiveRatingPercent: seller.positiveRatingPercent ?? 0,
      totalRatings: seller.totalRatings ?? 0,
      productCount: Number(seller.productCount ?? 0),
      isCommissionExempt: seller.isCommissionExempt ?? false,
      freeDelivery: seller.freeDelivery ?? false,
      payoutSchedule: seller.payoutSchedule ?? "biweekly",
      sellerLevel: seller.sellerLevel ?? "standard",
      walletBalance: seller.walletBalance ?? "0",
      joinDate: seller.joinDate ?? new Date().toISOString(),
      createdAt: seller.createdAt ?? new Date().toISOString(),
      updatedAt: seller.updatedAt ?? new Date().toISOString(),
      storeCount: Number(seller.storeCount ?? 0),
      stores: storesBySeller.get(seller.id) ?? [],
      whatsAppMessage: whatsAppMessages.get(seller.id) ?? null,
    }));

    return {
      success: true,
      data: typedSellersData,
      totalCount: Number(countRow?.count ?? 0),
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Error fetching sellers:", error);
    return { success: false, error: "Failed to fetch sellers" };
  }
}

/** Every live store of these sellers, primary first, with its active custom domain. */
async function loadSellerStores(sellerIds: string[]) {
  const bySeller = new Map<string, SellerStoreSummary[]>();
  if (!sellerIds.length) return bySeller;
  const rows = await db
    .select({
      id: stores.id,
      sellerId: stores.sellerId,
      name: stores.name,
      subdomain: stores.subdomain,
      siteStatus: stores.siteStatus,
      isPrimary: stores.isPrimary,
      storeCategory: stores.storeCategory,
      storeCategoryAr: stores.storeCategoryAr,
      // Nested sql keeps the table name on outer columns; a no-join select strips it from a bare field (outer-column.test.ts).
      domain: sql<string | null>`${sql`(
        SELECT cd.domain FROM ${sellerCustomDomains} cd
        WHERE cd.store_id = ${stores.id} AND cd.status = 'active'
        ORDER BY cd.created_at LIMIT 1
      )`}`,
      aiBuild: sql<unknown>`${aiStoreBuildSql(sql`${stores.id}`, sql`${stores.sellerId}`)}`,
    })
    .from(stores)
    .where(and(inArray(stores.sellerId, sellerIds), sql`${stores.deletedAt} IS NULL`))
    .orderBy(desc(stores.isPrimary), asc(stores.createdAt));
  for (const row of rows) {
    const list = bySeller.get(row.sellerId) ?? [];
    list.push({
      id: row.id,
      name: row.name,
      subdomain: row.subdomain,
      siteStatus: row.siteStatus,
      isPrimary: row.isPrimary,
      // The admin is in English: the English industry, else the Arabic one.
      industry: row.storeCategory?.trim() || row.storeCategoryAr?.trim() || null,
      domain: row.domain ?? null,
      aiBuild: parseAiStoreBuild(row.aiBuild),
    });
    bySeller.set(row.sellerId, list);
  }
  return bySeller;
}

/** Header KPIs, tab counts and the "heard about us" breakdown. One round trip. */
export async function getSellerStats(): Promise<{
  success: boolean;
  data?: SellerStats;
  error?: string;
}> {
  try {
    await getCurrentAdminUser();

    const today = sql`(date_trunc('day', now() AT TIME ZONE 'Africa/Cairo') AT TIME ZONE 'Africa/Cairo')`;
    const monthStart = sql`(date_trunc('month', now() AT TIME ZONE 'Africa/Cairo') AT TIME ZONE 'Africa/Cairo')`;
    const result = await db.execute(sql`
      SELECT
        (SELECT count(*)::int FROM ${sellers}) AS total,
        (SELECT count(*)::int FROM ${sellers} WHERE ${sellers.status} = 'approved') AS approved,
        (SELECT count(*)::int FROM ${sellers} WHERE ${sellers.status} = 'pending') AS pending,
        (SELECT count(*)::int FROM ${sellers} WHERE ${sellers.status} = 'suspended') AS suspended,
        (SELECT count(*)::int FROM ${sellers} WHERE ${sellers.createdAt} >= ${today}) AS new_today,
        (SELECT count(*)::int FROM ${sellers} WHERE ${sellers.createdAt} >= ${monthStart}) AS new_this_month,
        (SELECT count(DISTINCT st.seller_id)::int FROM ${stores} st
          WHERE st.deleted_at IS NULL AND st.site_status = 'published') AS with_published_site,
        (SELECT count(*)::int FROM ${stores} st WHERE st.deleted_at IS NULL) AS store_count,
        (SELECT count(DISTINCT oi.seller_id)::int FROM ${orderItems} oi JOIN ${orders} o ON o.id = oi.order_id
          WHERE o.created_at >= now() - interval '30 days' AND ${COUNTED_ORDER}) AS selling_30d,
        (SELECT count(*)::int FROM ${sellers}
          WHERE ${sellerTrialStateSql(sellersTrialColumns)} = 'in_trial') AS in_trial,
        (SELECT count(*)::int FROM ${sellers} WHERE coalesce(${sellers.walletBalance}, 0) < 0) AS negative_wallets,
        (SELECT count(*)::int FROM ${products}) AS products,
        (SELECT coalesce(json_object_agg(src, n), '{}'::json) FROM (
          SELECT coalesce(${sellers.heardAboutUs}, 'unknown') AS src, count(*)::int AS n
          FROM ${sellers} GROUP BY 1
        ) h) AS heard
    `);

    const rows = Array.isArray(result)
      ? result
      : ((result as { rows?: Array<Record<string, unknown>> }).rows ?? []);
    const row = (rows[0] ?? {}) as Record<string, unknown>;
    const heardRaw =
      typeof row.heard === "string"
        ? (JSON.parse(row.heard) as Record<string, number>)
        : ((row.heard ?? {}) as Record<string, number>);
    const heardAboutUs: HeardAboutUsCount[] = [...HEARD_ABOUT_US_SOURCES, "unknown" as const].map(
      (source) => ({ source, count: Number(heardRaw[source] ?? 0) }),
    );

    const stats: SellerStats = {
      totalSellers: Number(row.total ?? 0),
      activeSellers: Number(row.approved ?? 0),
      pendingSellers: Number(row.pending ?? 0),
      suspendedSellers: Number(row.suspended ?? 0),
      newSellersToday: Number(row.new_today ?? 0),
      newSellersThisMonth: Number(row.new_this_month ?? 0),
      sellersWithPublishedSite: Number(row.with_published_site ?? 0),
      totalStores: Number(row.store_count ?? 0),
      sellersSellingLast30Days: Number(row.selling_30d ?? 0),
      sellersInTrial: Number(row.in_trial ?? 0),
      negativeWallets: Number(row.negative_wallets ?? 0),
      totalProducts: Number(row.products ?? 0),
      heardAboutUs,
    };

    return { success: true, data: stats };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Error fetching seller stats:", error);
    return { success: false, error: "Failed to fetch seller statistics" };
  }
}

/**
 * The seller row plus every store of theirs on the storefront side: the store
 * profile (cached by subdomain) only resolves for an approved seller and
 * carries free delivery, and product pages carry the seller too. Read the
 * subdomains BEFORE a delete (the stores go with the seller).
 */
async function sellerStorefrontsInvalidation(sellerId: string): Promise<CacheInvalidation> {
  const stores = await listStores(sellerId).catch(() => []);
  return mergeInvalidations(
    invalidateSeller(sellerId),
    invalidateSellerProducts(sellerId),
    invalidateStorefront(stores.map((store) => store.subdomain)),
  );
}

/** Approve, suspend or reactivate a seller, with its audit row. The same status again changes nothing. */
export async function updateSellerStatus(
  sellerId: string,
  status: "pending" | "approved" | "suspended" | "restricted",
) {
  try {
    const admin = await validateAdminAccess("canManageUsers");

    const next = sellerStatusUpdateSchema.parse({ sellerId, status });

    const found = await db.transaction(async (tx) => {
      const [previous] = await tx
        .select({ status: sellers.status })
        .from(sellers)
        .where(eq(sellers.id, next.sellerId))
        .for("update");
      if (!previous) return false;
      if (previous.status === next.status) return true;
      await tx
        .update(sellers)
        .set({ status: next.status, updatedAt: new Date().toISOString() })
        .where(eq(sellers.id, next.sellerId));
      await writeAdminAudit(tx, {
        actorId: admin.id,
        sellerId: next.sellerId,
        targetType: "seller",
        targetId: next.sellerId,
        action: "set_seller_status",
        before: { status: previous.status },
        after: { status: next.status },
        reason: ADMIN_DEFAULT_REASON,
      });
      return true;
    });
    if (!found) return { success: false, error: "Seller not found" };

    revalidatePath("/sellers");
    await applyInvalidation(await sellerStorefrontsInvalidation(next.sellerId), {
      from: "admin",
      mode: "action",
    });
    return {
      success: true,
      message: `Seller status set to ${next.status}`,
    };
  } catch (error) {
    console.error("Error updating seller status:", error);
    return {
      success: false,
      error:
        error instanceof Error && error.message.startsWith("Insufficient")
          ? "Your admin role can't change a seller's status."
          : "Failed to update seller status",
    };
  }
}

/**
 * Record that an admin opened WhatsApp for this seller (0113). Every click
 * moves the time forward, so the row shows the latest contact.
 */
export async function markSellerContacted(sellerId: string) {
  try {
    const admin = await getCurrentAdminUser();

    const [updated] = await db
      .update(sellers)
      .set({
        adminContactedAt: sql`now()`,
        // The auth id may not have a public.users row; keep the FK valid.
        adminContactedBy: sql`(select ${users.id} from ${users} where ${users.id} = ${admin.id})`,
      })
      .where(eq(sellers.id, sellerId))
      .returning({ adminContactedAt: sellers.adminContactedAt });

    if (!updated) return { success: false, error: "Seller not found" };

    revalidatePath("/sellers");
    return { success: true, adminContactedAt: updated.adminContactedAt };
  } catch (error) {
    console.error("Error marking seller contacted:", error);
    return { success: false, error: "Failed to record the contact" };
  }
}

export async function getSellerDetail(
  sellerId: string
): Promise<{ success: boolean; data?: SellerDetail; error?: string }> {
  try {
    await getCurrentAdminUser();

    if (!/^[0-9a-f-]{36}$/i.test(sellerId)) {
      return { success: false, error: "Seller not found" };
    }

    const [seller] = await db
      .select()
      .from(sellers)
      .where(eq(sellers.id, sellerId))
      .limit(1);

    if (!seller) {
      return { success: false, error: "Seller not found" };
    }

    const [walletRow] = await db.execute<{ currency: string }>(
      sql`SELECT coalesce((SELECT w.currency FROM seller_wallet w WHERE w.seller_id = ${sellerId}), billing_wallet_currency()) AS currency`,
    );

    // Sales follow the shared rule (counted-order.server.ts), which reads `orders o`. An item
    // cancelled inside an order that goes on isn't a sale either.
    const o = alias(orders, "o");
    const live = sql`${orderItems.status} IS DISTINCT FROM 'cancelled'`;
    const sale = sql`(${COUNTED_ORDER} AND ${live})`;
    // A guest's account is called "Guest User": the name is the one on the order's address.
    const customerName = (onAddress: SQLWrapper) =>
      sql<string | null>`CASE WHEN ${users.isGuest} THEN coalesce(${onAddress}, 'Guest') ELSE coalesce(${users.fullName}, ${onAddress}) END`;
    const egpSale = sql`(${COUNTED_EGP_ORDER} AND ${live})`;

    const [
      ownerRows,
      productStatusRows,
      salesRows,
      customerRows,
      topProductRows,
      recentOrderRows,
    ] = await Promise.all([
      // The seller row shares its id with the owning user account.
      db
        .select({
          id: users.id,
          fullName: users.fullName,
          email: users.email,
          phone: users.phone,
          isSuspended: users.isSuspended,
          createdAt: users.createdAt,
        })
        .from(users)
        .where(eq(users.id, sellerId))
        .limit(1),

      db
        .select({ status: products.status, total: count() })
        .from(products)
        .where(eq(products.sellerId, sellerId))
        .groupBy(products.status),

      db
        .select({
          orders: countDistinct(orderItems.orderId),
          salesOrders: sql<number>`count(distinct ${orderItems.orderId}) filter (where ${sale})`,
          customers: sql<number>`count(distinct ${o.userId}) filter (where ${sale})`,
          itemsSold: sql<string>`sum(${orderItems.quantity}) filter (where ${sale})`,
          // EGP orders only, so a total never adds two currencies (F-61).
          grossSales: sql<string>`sum(${orderItems.total}) filter (where ${egpSale})`,
          commission: sql<string>`sum(${orderItems.commissionAmount}) filter (where ${egpSale})`,
          earnings: sql<string>`sum(${orderItems.sellerEarning}) filter (where ${egpSale})`,
          egpOrders: sql<number>`count(distinct ${orderItems.orderId}) filter (where ${egpSale})`,
          refundedItems: sql<number>`count(*) filter (where not ${o.isTest} and (${orderItems.isRefunded} or ${orderItems.isReturned}))`,
        })
        .from(orderItems)
        .innerJoin(o, eq(o.id, orderItems.orderId))
        .where(eq(orderItems.sellerId, sellerId)),

      db
        .select({
          id: users.id,
          fullName: customerName(sql`max(${userAddresses.fullName})`),
          email: sql<string | null>`CASE WHEN ${users.isGuest} THEN NULL ELSE ${users.email} END`,
          orders: countDistinct(orderItems.orderId),
          totalSpent: sum(orderItems.total),
          lastOrderAt: max(o.createdAt),
        })
        .from(orderItems)
        .innerJoin(o, eq(o.id, orderItems.orderId))
        .innerJoin(users, eq(users.id, o.userId))
        .leftJoin(userAddresses, eq(userAddresses.id, o.shippingAddressId))
        .where(and(eq(orderItems.sellerId, sellerId), egpSale))
        .groupBy(users.id, users.fullName, users.email, users.isGuest)
        .orderBy(desc(sum(orderItems.total)))
        .limit(5),

      db
        .select({
          productId: orderItems.productId,
          name: max(orderItems.productName),
          unitsSold: sum(orderItems.quantity),
          revenue: sum(orderItems.total),
        })
        .from(orderItems)
        .innerJoin(o, eq(o.id, orderItems.orderId))
        .where(and(eq(orderItems.sellerId, sellerId), egpSale))
        .groupBy(orderItems.productId)
        .orderBy(desc(sum(orderItems.total)))
        .limit(5),

      db
        .select({
          id: orders.id,
          orderNumber: orders.orderNumber,
          customerName: customerName(userAddresses.fullName),
          status: orders.status,
          total: sum(orderItems.total),
          currency: orders.currency,
          createdAt: orders.createdAt,
        })
        .from(orderItems)
        .innerJoin(orders, eq(orders.id, orderItems.orderId))
        .leftJoin(users, eq(users.id, orders.userId))
        .leftJoin(userAddresses, eq(userAddresses.id, orders.shippingAddressId))
        .where(eq(orderItems.sellerId, sellerId))
        .groupBy(
          orders.id,
          orders.orderNumber,
          users.fullName,
          users.isGuest,
          userAddresses.fullName,
          orders.status,
          orders.createdAt,
          orders.currency
        )
        .orderBy(desc(orders.createdAt))
        .limit(5),
    ]);

    const productCounts = {
      total: 0,
      active: 0,
      pending: 0,
      draft: 0,
      rejected: 0,
    };
    for (const row of productStatusRows) {
      productCounts[row.status] = row.total;
      productCounts.total += row.total;
    }

    const s = salesRows[0];
    const grossSales = Number(s?.grossSales ?? 0);

    const detail: SellerDetail = {
      seller: {
        ...seller,
        verificationDetails: seller.verificationDetails as Record<string, unknown> | null,
        approvedCategories: seller.approvedCategories as string[] | null,
        feeStructure: seller.feeStructure as Record<string, unknown> | null,
        taxInformation: seller.taxInformation as Record<string, unknown> | null,
        fulfillmentOptions: seller.fulfillmentOptions as string[] | null,
        externalIds: seller.externalIds as Record<string, unknown> | null,
        sellerMetrics: seller.sellerMetrics as Record<string, unknown> | null,
        isVerified: seller.isVerified ?? false,
        storeRating: seller.storeRating ?? 0,
        positiveRatingPercent: seller.positiveRatingPercent ?? 0,
        totalRatings: seller.totalRatings ?? 0,
        productCount: productCounts.total,
        isCommissionExempt: seller.isCommissionExempt ?? false,
        freeDelivery: seller.freeDelivery ?? false,
        payoutSchedule: seller.payoutSchedule ?? "biweekly",
        sellerLevel: seller.sellerLevel ?? "standard",
        walletBalance: seller.walletBalance ?? "0",
        walletCurrency: walletRow?.currency ?? "EGP",
        joinDate: seller.joinDate ?? seller.createdAt ?? "",
        createdAt: seller.createdAt ?? "",
        updatedAt: seller.updatedAt ?? "",
      } as Seller,
      owner: ownerRows[0] ?? null,
      products: productCounts,
      sales: {
        orders: Number(s?.orders ?? 0),
        salesOrders: Number(s?.salesOrders ?? 0),
        customers: Number(s?.customers ?? 0),
        itemsSold: Number(s?.itemsSold ?? 0),
        grossSales,
        commission: Number(s?.commission ?? 0),
        earnings: Number(s?.earnings ?? 0),
        refundedItems: Number(s?.refundedItems ?? 0),
        averageOrderValue: Number(s?.egpOrders ?? 0) > 0 ? grossSales / Number(s?.egpOrders) : 0,
      },
      topCustomers: customerRows.map((r) => ({
        id: r.id,
        fullName: r.fullName,
        email: r.email,
        orders: Number(r.orders),
        totalSpent: Number(r.totalSpent ?? 0),
        lastOrderAt: r.lastOrderAt,
      })),
      topProducts: topProductRows.map((r) => ({
        productId: r.productId,
        name: r.name ?? "Unnamed product",
        unitsSold: Number(r.unitsSold ?? 0),
        revenue: Number(r.revenue ?? 0),
      })),
      recentOrders: recentOrderRows.map((r) => ({
        id: r.id,
        orderNumber: r.orderNumber,
        customerName: r.customerName,
        status: r.status,
        total: Number(r.total ?? 0),
        currency: r.currency,
        createdAt: r.createdAt,
      })),
    };

    return { success: true, data: detail };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Error fetching seller detail:", error);
    return { success: false, error: "Failed to fetch seller" };
  }
}
