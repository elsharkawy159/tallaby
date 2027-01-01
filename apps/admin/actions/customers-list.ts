"use server";

import { unstable_rethrow } from "next/navigation";
import { db } from "@workspace/db";
import {
  carts,
  orders,
  sellerCustomDomains,
  sellers,
  stores,
  userAddresses,
  users,
} from "@workspace/db";
import {
  and,
  asc,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lt,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { isSavedAddress } from "@workspace/lib/shipping/contact-address/server";
import { customDomainPublicHostSql } from "@workspace/lib/storefront/server";
import {
  customerCountsByAccount,
  type CustomerAccount,
  type CustomersView,
} from "@/app/(dashboard)/customers/customers.lib";
import { CUSTOMER_ORDER_TOTALS, averageSale, customerAccountCondition, customerCountsSql, customerOrderRows } from "@/app/(dashboard)/customers/customers.query";
import type { CustomerStats } from "@/app/(dashboard)/customers/customers.types";
import type { LastSignIn } from "@/app/(dashboard)/sellers/[id]/seller-facts.lib";
import { getAdminUser } from "./auth";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Lifetime spend above which a customer counts as "high value" (EGP). */
const HIGH_VALUE_THRESHOLD = 1000;
const NEW_CUSTOMER_DAYS = 30;

export type AdminCustomersSortId =
  | "createdAt"
  | "fullName"
  | "totalOrders"
  | "totalSpent"
  | "lastOrderDate"
  | "lastLoginAt";

export interface AdminCustomersQuery {
  limit?: number;
  offset?: number;
  view?: CustomersView;
  search?: string;
  /** "store" (first order, or with no orders first cart, on a storefront) | "marketplace" | "none" (no orders) */
  origin?: string[];
  /** Only customers who came from this store (see originStoreId). */
  storeId?: string;
  /** "verified" | "unverified" */
  verification?: string[];
  /** "active" | "suspended" */
  accountStatus?: string[];
  /** Registered customers when missing. */
  account?: CustomerAccount;
  createdFrom?: string;
  createdTo?: string;
  sort?: { id: AdminCustomersSortId; desc: boolean } | null;
}

function daysAgoIso(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString();
}

/**
 * Customers are shoppers only: users with role 'customer' (registered or
 * guest checkout accounts) that do not own a seller account. Sellers, admins
 * and drivers are listed elsewhere.
 */
const isCustomer = sql`${users.role} = 'customer' AND NOT EXISTS (SELECT 1 FROM ${sellers} WHERE ${sellers.id} = ${users.id})`;

/**
 * Where the customer came from: the store of their first order, or, with no
 * orders yet (guests and sign-ups who only filled a cart), the store of their
 * first cart. NULL = marketplace, or no orders and no store cart.
 */
const originStoreId = sql<string | null>`(
  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM ${orders} o WHERE o.user_id = ${users.id}) THEN (
      SELECT o.store_id FROM ${orders} o WHERE o.user_id = ${users.id}
      ORDER BY o.created_at ASC, o.id ASC LIMIT 1
    )
    ELSE (
      SELECT c.store_id FROM ${carts} c WHERE c.user_id = ${users.id}
      ORDER BY c.created_at ASC, c.id ASC LIMIT 1
    )
  END
)`;

/** The store's active custom domain, if any (for its storefront link). */
// Nested sql keeps the table name on outer columns; a no-join select strips it from a bare field (outer-column.test.ts).
const storeActiveDomain = sql<string | null>`${sql`(
  SELECT ${customDomainPublicHostSql()} FROM ${sellerCustomDomains}
  WHERE ${sellerCustomDomains.storeId} = ${stores.id} AND ${sellerCustomDomains.status} = 'active'
  ORDER BY ${sellerCustomDomains.verifiedAt} DESC NULLS LAST LIMIT 1
)`}`;

/**
 * The last sign-in is Supabase Auth's: nothing writes `users.last_login_at`.
 * Guests have no row there. Its sort keeps the id older links use, `lastLoginAt`.
 */
const lastSignInAt = sql<string | null>`au.last_sign_in_at`;

function lastSignInOf(row: { hasAccount: boolean; lastSignInAt: string | null }): LastSignIn {
  if (!row.hasAccount) return { state: "unknown" };
  return row.lastSignInAt ? { state: "known", at: new Date(row.lastSignInAt).toISOString() } : { state: "never" };
}

/** One set-based aggregate instead of 2 queries per customer. */
function orderAggregates() {
  return db
    .select({
      userId: customerOrderRows.userId,
      totalOrders: CUSTOMER_ORDER_TOTALS.orders.as("total_orders"),
      totalSpent: CUSTOMER_ORDER_TOTALS.spent.as("total_spent"),
      sales: CUSTOMER_ORDER_TOTALS.sales.as("sales"),
      lastOrderDate: sql<string>`max(${customerOrderRows.createdAt})`.as(
        "last_order_date"
      ),
    })
    .from(customerOrderRows)
    .groupBy(customerOrderRows.userId)
    .as("customer_order_agg");
}

/** Server-side filtered, sorted and paginated customers list. */
export async function getAdminCustomers(query: AdminCustomersQuery = {}) {
  try {
    await getAdminUser();

    const limit = Math.min(query.limit || 20, 100);
    const offset = query.offset || 0;
    const agg = orderAggregates();
    const totalOrders = sql<number>`coalesce(${agg.totalOrders}, 0)`;
    const totalSpent = sql<number>`coalesce(${agg.totalSpent}, 0)`;

    const conditions: SQL[] = [isCustomer];

    switch (query.view) {
      case "high-value":
        conditions.push(sql`${totalSpent} > ${HIGH_VALUE_THRESHOLD}`);
        break;
      case "new":
        conditions.push(gte(users.createdAt, daysAgoIso(NEW_CUSTOMER_DAYS)));
        break;
      case "unverified":
        conditions.push(sql`coalesce(${users.isVerified}, false) = false`);
        break;
      case "suspended":
        conditions.push(eq(users.isSuspended, true));
        break;
    }

    const origin = new Set(query.origin ?? []);
    const originConditions: SQL[] = [];
    if (origin.has("store")) originConditions.push(sql`${originStoreId} IS NOT NULL`);
    if (origin.has("marketplace")) {
      originConditions.push(sql`(${totalOrders} > 0 AND ${originStoreId} IS NULL)`);
    }
    if (origin.has("none")) originConditions.push(sql`${totalOrders} = 0`);
    if (originConditions.length && originConditions.length < 3) {
      conditions.push(or(...originConditions)!);
    }
    if (query.storeId && UUID_RE.test(query.storeId)) {
      conditions.push(sql`${originStoreId} = ${query.storeId}`);
    }

    const verification = new Set(query.verification ?? []);
    if (verification.size === 1) {
      conditions.push(
        verification.has("verified")
          ? eq(users.isVerified, true)
          : sql`coalesce(${users.isVerified}, false) = false`
      );
    }

    const accountStatus = new Set(query.accountStatus ?? []);
    if (accountStatus.size === 1) {
      conditions.push(
        accountStatus.has("suspended")
          ? eq(users.isSuspended, true)
          : sql`coalesce(${users.isSuspended}, false) = false`
      );
    }

    const account = customerAccountCondition(query.account);
    if (account) conditions.push(account);

    if (query.createdFrom) {
      conditions.push(gte(users.createdAt, query.createdFrom));
    }
    if (query.createdTo) conditions.push(lt(users.createdAt, query.createdTo));

    const search = query.search?.trim();
    if (search) {
      const pattern = `%${search}%`;
      conditions.push(
        or(
          ilike(users.fullName, pattern),
          ilike(users.email, pattern),
          ilike(users.phone, pattern),
          sql`${users.id}::text = ${search}`
        )!
      );
    }

    const where = conditions.length ? and(...conditions) : undefined;
    const sortColumn = {
      createdAt: users.createdAt,
      fullName: users.fullName,
      totalOrders,
      totalSpent,
      lastOrderDate: agg.lastOrderDate,
      lastLoginAt: lastSignInAt,
    }[query.sort?.id ?? "createdAt"];
    const direction = query.sort?.desc === false ? asc : desc;

    const rows = await db
      .select({
        user: users,
        totalOrders,
        totalSpent,
        sales: agg.sales,
        lastOrderDate: agg.lastOrderDate,
        originStoreId,
        hasAccount: sql<boolean>`au.id IS NOT NULL`,
        lastSignInAt,
      })
      .from(users)
      .leftJoin(agg, eq(agg.userId, users.id))
      .leftJoin(sql`auth.users au`, sql`au.id = ${users.id}`)
      .where(where)
      .orderBy(sql`${direction(sortColumn)} nulls last`, desc(users.id))
      .limit(limit)
      .offset(offset);

    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .leftJoin(agg, eq(agg.userId, users.id))
      .where(where);

    // Addresses for this page only (display phone fallback + quick view).
    const ids = rows.map((row) => row.user.id);
    const addresses = ids.length
      ? await db
          .select()
          .from(userAddresses)
          .where(and(inArray(userAddresses.userId, ids), isSavedAddress))
          .orderBy(desc(userAddresses.isDefault), desc(userAddresses.createdAt))
      : [];
    const storeIds = [
      ...new Set(rows.map((row) => row.originStoreId).filter((id): id is string => Boolean(id))),
    ];
    const originStores = storeIds.length
      ? await db
          .select({
            id: stores.id,
            name: stores.name,
            subdomain: stores.subdomain,
            siteStatus: stores.siteStatus,
            sellerId: stores.sellerId,
            domain: storeActiveDomain,
          })
          .from(stores)
          .where(inArray(stores.id, storeIds))
      : [];
    const storeById = new Map(originStores.map((store) => [store.id, store]));

    const addressesByUser = new Map<string, typeof addresses>();
    for (const address of addresses) {
      const list = addressesByUser.get(address.userId) ?? [];
      list.push(address);
      addressesByUser.set(address.userId, list);
    }

    return {
      success: true as const,
      data: rows.map((row) => ({
        ...row.user,
        totalOrders: Number(row.totalOrders ?? 0),
        totalSpent: Number(row.totalSpent ?? 0),
        averageOrder: averageSale(Number(row.totalSpent ?? 0), Number(row.sales ?? 0)),
        lastOrderDate: row.lastOrderDate ?? null,
        lastSignIn: lastSignInOf(row),
        originStore: row.originStoreId
          ? (storeById.get(row.originStoreId) ?? null)
          : null,
        addresses: addressesByUser.get(row.user.id) ?? [],
      })),
      totalCount: Number(countRow?.count ?? 0),
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Error fetching admin customers:", error);
    return {
      success: false as const,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/** Numbers for the header cards and, per kind of account, the tab counts. */
export async function getCustomerListStats() {
  try {
    await getAdminUser();

    const result = await db.execute(sql`
      with customers as (
        select ${users.id} as id, ${users.isVerified} as is_verified, ${users.isSuspended} as is_suspended,
               ${users.isGuest} as is_guest, ${users.createdAt} as created_at,
               ${originStoreId} as origin_store_id
        from ${users}
        where ${isCustomer}
      ),
      spend as (
        select o.user_id,
               ${CUSTOMER_ORDER_TOTALS.spent} as spent,
               ${CUSTOMER_ORDER_TOTALS.sales} as sales
        from ${orders} o
        join customers c on c.id = o.user_id
        group by o.user_id
      )
      select
        (select json_agg(n) from (${customerCountsSql({
          highValue: HIGH_VALUE_THRESHOLD,
          newSince: daysAgoIso(NEW_CUSTOMER_DAYS),
        })}) n) as counts,
        (select count(*)::int from customers c join spend s on s.user_id = c.id
          where c.origin_store_id is not null) as from_stores,
        (select count(distinct c.origin_store_id)::int from customers c
          join spend s on s.user_id = c.id) as origin_store_count,
        (select coalesce(sum(spent), 0)::float from spend) as revenue,
        (select coalesce(sum(sales), 0)::int from spend) as sales,
        (select count(*)::int from spend where sales > 0) as spenders,
        (select count(*)::int from spend) as buyers
    `);

    const rows = Array.isArray(result)
      ? result
      : ((result as { rows?: Array<Record<string, unknown>> }).rows ?? []);
    const row = (rows[0] ?? {}) as Record<string, unknown>;
    const revenue = Number(row.revenue ?? 0);
    const spenders = Number(row.spenders ?? 0);
    const buyers = Number(row.buyers ?? 0);

    const data: CustomerStats = {
      counts: customerCountsByAccount(typeof row.counts === "string" ? JSON.parse(row.counts) : row.counts),
      customersFromStores: Number(row.from_stores ?? 0),
      originStoreCount: Number(row.origin_store_count ?? 0),
      buyers,
      spenders,
      averageSpendPerCustomer: averageSale(revenue, spenders),
      averageOrderValue: averageSale(revenue, Number(row.sales ?? 0)),
    };
    return { success: true as const, data };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Error fetching customer stats:", error);
    return {
      success: false as const,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
