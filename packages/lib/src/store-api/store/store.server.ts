import type { z } from "zod";
import { and, db, eq, orders, sellerCustomDomains, sql } from "@workspace/db";
import { loadBestSellers } from "../../analytics/store-sales.server";
import { loadWeeklyStoreStats } from "../../emails/seller-insights.server";
import { storeUrl } from "../../storefront";
import { customDomainPublicHostSql } from "../../storefront/custom-domains.server";
import { loadApiStore, requireScope, type StoreApiContext } from "../context.server";
import { cairoDayEnd, cairoMidnight } from "../days.server";
import { parseStoreApiInput } from "../errors.lib";
import { isoDateTime, money } from "../format.lib";
import { loadLowStock } from "../inventory/inventory.server";
import { orderStageSql, ownOrders } from "../orders/order-sql.server";
import { ORDER_STATUSES } from "../orders/orders.dto";
import { getOverviewInputSchema, type GetOverviewInput, type Overview, type storeInfoSchema } from "./store.dto";
import { overviewPeriod } from "./store.lib";

const BEST_PRODUCTS = 5;
const LOW_STOCK_ITEMS = 10;

/** The store's public facts. Scope: store.read. */
export async function getStoreInfo(ctx: StoreApiContext): Promise<z.infer<typeof storeInfoSchema>> {
  requireScope(ctx, "store.read");
  const store = await loadApiStore(ctx);
  const [domain] = await db
    .select({ host: customDomainPublicHostSql() })
    .from(sellerCustomDomains)
    .where(and(eq(sellerCustomDomains.storeId, store.id), eq(sellerCustomDomains.sellerId, ctx.sellerId), eq(sellerCustomDomains.status, "active")))
    .limit(1);
  const contact = (store.contact ?? {}) as Record<string, unknown>;
  const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);
  return {
    id: store.id,
    name: store.name,
    url: storeUrl(store.subdomain, domain?.host ?? null),
    subdomain: store.subdomain,
    customDomain: domain?.host ?? null,
    description: text(store.description),
    category: { ar: text(store.storeCategoryAr), en: text(store.storeCategory) },
    currency: store.currency,
    defaultLanguage: store.defaultLocale === "en" ? "en" : "ar",
    timeZone: "Africa/Cairo",
    status: store.status as z.infer<typeof storeInfoSchema>["status"],
    website: store.siteStatus as z.infer<typeof storeInfoSchema>["website"],
    contact: { phone: text(contact.phone), whatsapp: text(contact.whatsapp), email: text(contact.email) },
    createdAt: isoDateTime(store.createdAt),
  };
}

/**
 * Orders, sales, best products and low stock for a range of Cairo days, with the
 * definitions of the Reports page and the weekly email. Scope: store.read.
 */
export async function getOverview(ctx: StoreApiContext, input: GetOverviewInput = {}): Promise<Overview> {
  requireScope(ctx, "store.read");
  const asked = parseStoreApiInput(getOverviewInputSchema, input);
  const period = overviewPeriod(asked);
  // A lone `from` far back, or one after today, only shows once the defaults are in.
  parseStoreApiInput(getOverviewInputSchema, { from: period.from, to: period.to });
  const store = await loadApiStore(ctx);

  const [stats, byStatus, best, lowStock] = await Promise.all([
    loadWeeklyStoreStats(ctx.sellerId, [{ id: store.id, name: store.name, currency: store.currency }], {
      index: 0,
      start: period.from,
      lastDay: period.to,
      end: period.end,
      previousStart: period.previousStart,
    }),
    db
      .select({ status: orderStageSql, orders: sql<number>`count(*)::int` })
      .from(orders)
      .where(
        and(
          eq(orders.storeId, store.id),
          ownOrders(ctx.sellerId),
          eq(orders.isTest, false),
          sql`${orders.createdAt} >= ${cairoMidnight(period.from)}`,
          sql`${orders.createdAt} < ${cairoDayEnd(period.to)}`,
        ),
      )
      .groupBy(sql`1`),
    loadBestSellers(
      { sellerId: ctx.sellerId, storeId: store.id, start: cairoMidnight(period.from), end: cairoDayEnd(period.to), currency: store.currency, paidOnly: true },
      ctx.locale,
      BEST_PRODUCTS,
    ),
    loadLowStock(ctx, LOW_STOCK_ITEMS),
  ]);

  const totals = stats.get(store.id);
  const counts = new Map(byStatus.map((row) => [row.status, row.orders]));
  return {
    from: period.from,
    to: period.to,
    currency: store.currency,
    orders: totals?.orders.current ?? 0,
    sales: money((totals?.sales.current ?? 0) / 100),
    previous: { orders: totals?.orders.previous ?? 0, sales: money((totals?.sales.previous ?? 0) / 100) },
    ordersByStatus: ORDER_STATUSES.flatMap((status) => (counts.get(status) ? [{ status, orders: counts.get(status)! }] : [])),
    bestProducts: best.map((product) => ({
      productId: product.productId,
      title: product.title,
      units: product.units,
      orders: product.orders,
      sales: money(product.revenuePiastres / 100),
    })),
    lowStock,
  };
}
