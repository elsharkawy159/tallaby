import { cookies } from "next/headers";
import { PRINT_MAX_ORDERS } from "@/app/[locale]/print/orders/print-orders.lib";
import { requireOrdersStoreAccess } from "@/lib/auth/require-seller.server";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { getLiveStoreUrl } from "@/lib/stores/store-link.server";
import {
  countOrdersByTab,
  listFilteredOrderIds,
  listOrderIdsPage,
  listShipQueueIds,
  loadOrdersOverview,
} from "./orders-list.query";
import { VendorOrdersTable } from "./orders-chunks";
import { loadOrderRowContext, loadStoreOrderRowContext } from "./orders-row-context.data";
import { loadOrderSummaries, loadSellerOrders } from "./orders.query";
import {
  ORDERS_PAGE_SIZE_COOKIE,
  isOrderId,
  parseOrdersFilters,
  type OrdersListFilters,
  type OrdersTab,
  resolveOrdersChannel,
} from "./orders-view.lib";

/** Wassalha takes at most 500 orders per sheet. */
const SHIP_QUEUE_MAX = 500;

/**
 * A read started before an `await` that may throw: if the render fails first,
 * its rejection must not be reported as unhandled. Awaiting it still throws.
 */
function started<T>(promise: Promise<T>): Promise<T> {
  promise.catch(() => {});
  return promise;
}

export async function VendorOrdersData({
  storeId,
  searchParams,
}: {
  /** The store in the address, already checked against the session's seller (loadStorePageAccess). */
  storeId: string;
  searchParams: Partial<Record<keyof OrdersListFilters | "order", string | string[] | undefined>>;
}) {
  // Locked orders (F-84) throw here, before any order is read: the page shows the top-up screen first.
  // The owner, or staff whose role has orders.view (F-09d); `seller` is the OWNER's account.
  const [access, cookieStore] = await Promise.all([requireOrdersStoreAccess(storeId, "orders.view"), cookies()]);
  const { sellerId } = access.seller;
  const staff = access.actor.kind === "staff";
  const parsed = parseOrdersFilters(searchParams, cookieStore.get(ORDERS_PAGE_SIZE_COOKIE)?.value);

  // Every read below starts as soon as its own inputs exist, not one stage after another.
  // Staff get this one store only, never the owner's other stores (F-09d).
  const contextP = started(staff ? loadStoreOrderRowContext(sellerId, access.store) : loadOrderRowContext(sellerId));
  // The store in the address (F-145d; stores are separate, owner 2026-11-29); an
  // old `?channel=` is ignored. resolveOrdersChannel keeps it only when it is one of the seller's stores.
  // getSellerStores is the same per-request read loadOrderRowContext makes (cache()).
  const channel = staff
    ? access.store.id
    : resolveOrdersChannel(storeId, (await getSellerStores()).stores.map((s) => s.id), null);
  const isStore = channel !== "all";
  const overviewP = started(loadOrdersOverview(sellerId, channel));

  const countsP = countOrdersByTab(sellerId, { ...parsed, channel });
  // A plain /orders opens on the new orders queue when there is one; a tab in
  // the URL lets the lists start without waiting for the counts.
  const tabP: Promise<OrdersTab> = parsed.tab
    ? Promise.resolve(parsed.tab)
    : countsP.then((counts) => (counts.new > 0 ? "new" : "all"));
  const filtersP = tabP.then((tab) => ({ ...parsed, channel, tab }));

  // The requested page, read with the counts; re-read below only when it is past the end.
  const requestedIdsP = started(filtersP.then((f) => listOrderIdsPage(sellerId, f, f.page, f.size)));
  const pageP = Promise.all([filtersP, countsP]).then(async ([f, counts]) => {
    const total = counts[f.tab];
    const pages = Math.max(1, Math.ceil(total / f.size));
    // A deleted last row or an old link can point past the end.
    const page = Math.min(f.page, pages);
    const ids = page === f.page ? await requestedIdsP : await listOrderIdsPage(sellerId, f, page, f.size);
    return { total, pages, page, ids };
  });
  const printIdsP = filtersP.then((f) => listFilteredOrderIds(sellerId, f, PRINT_MAX_ORDERS));

  // One store picked with Bosta or Wassalha set up: send its waiting orders in one go (BS-12, F-12c).
  const shipQueueP = Promise.all([filtersP, contextP]).then(async ([f, context]) => {
    const bosta = isStore && context.bostaStores.has(channel);
    const wassalha = isStore && context.wassalhaStores.has(channel);
    const hasQueue = (bosta || wassalha) && (f.tab === "all" || f.tab === "new" || f.tab === "to_ship");
    const queueIds = hasQueue ? await listShipQueueIds(sellerId, f, SHIP_QUEUE_MAX) : [];
    return { orders: await loadOrderSummaries(sellerId, queueIds, context), bosta, wassalha };
  });

  // `?order=<orders.id>` opens that order, on this page or not (header search, wallet, customers).
  // Only an order of the active store opens here; another store's order is not shown.
  const orderParam = Array.isArray(searchParams.order) ? searchParams.order[0] : searchParams.order;
  const requestedOrderId = isOrderId(orderParam) ? orderParam : null;
  const rowsP = Promise.all([pageP, contextP]).then(([{ ids }, context]) => {
    const offPage = requestedOrderId && !ids.includes(requestedOrderId) ? [requestedOrderId] : [];
    // Staff: an order of the owner's other stores is never read (F-09d).
    const scope = staff ? { storeId: channel } : undefined;
    return Promise.all([loadSellerOrders(sellerId, ids, context, scope), loadSellerOrders(sellerId, offPage, context, scope)]);
  });

  const [counts, overview, filters, { total, pages, page }, [rows, linkedRows], printIds, shipQueue] =
    await Promise.all([countsP, overviewP, filtersP, pageP, rowsP, printIdsP, shipQueueP]);
  const linked = linkedRows.filter((o) => channel === "all" || o.storeId === channel);
  const initialOrderId =
    requestedOrderId && (rows.some((o) => o.id === requestedOrderId) || linked.length > 0) ? requestedOrderId : null;

  // No order yet: a how-to for the first orders, on this store (owner, 2026-11-28).
  // getSellerStores returns only this seller's stores; the link is display only.
  const growthGuide =
    overview.orders === 0 && isStore
      ? // The share step needs a live store (F-145a): no link while it is offline.
        { storeId: channel, storeUrl: await getLiveStoreUrl(channel).catch(() => null) }
      : null;

  return (
    <VendorOrdersTable
      // A store switch in the sidebar starts fresh: no selection or open order of the last store.
      key={channel}
      growthGuide={growthGuide}
      rows={rows}
      total={total}
      pages={pages}
      counts={counts}
      overview={overview}
      filters={{ ...filters, page }}
      printIds={printIds}
      shipQueue={shipQueue}
      initialOrderId={initialOrderId}
      linkedOrder={linked[0] ?? null}
    />
  );
}
