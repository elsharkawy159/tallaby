"use server";

import {
  isAccessError,
  requireOrdersView,
  resolveSharedOrders,
  resolveSharedStore,
  type StoreAccessContext,
} from "@/lib/auth/require-seller.server";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { listFilteredOrderIds } from "./orders-list.query";
import { loadOrderRowContext, loadStoreOrderRowContext } from "./orders-row-context.data";
import { loadOrderSummaries, loadSellerOrders } from "./orders.query";
import type { OrderSummary, SellerOrderRow } from "./orders.types";
import { isOrderId, parseOrdersFilters, resolveOrdersChannel } from "./orders-view.lib";

/**
 * Actions on the whole filtered list, not just the page on screen (ROADMAP.md
 * F-43g). The seller comes from the session. Filters from the client are parsed
 * again here, and client ids only match the seller's own orders.
 *
 * Staff (F-09d): a store shared with the user is read with the OWNER's account
 * and that store only (orders.view), in the same SQL; the owner path is unchanged.
 */

/** Most orders "select all" picks; bulk moves run 50 at a time from the browser. */
const SELECT_ALL_MAX = 5000;
/** Most orders one export call returns; the browser asks in chunks. */
const EXPORT_CHUNK_MAX = 200;

type RawFilters = Parameters<typeof parseOrdersFilters>[0];

/**
 * The client's filters, parsed again. Its store is kept only when it is one of
 * the session seller's stores, else the sidebar's active store, as the page lists.
 */
async function parseFilters(filters: unknown) {
  const parsed = parseOrdersFilters((filters ?? {}) as RawFilters);
  const { stores, selected } = await getSellerStores();
  const channel = resolveOrdersChannel(parsed.channel, stores.map((s) => s.id), selected?.id ?? null);
  return { ...parsed, channel };
}

/** Who reads the list: a staff member of the store the filters name, or (null) the owner path. */
async function sharedListStore(filters: unknown): Promise<StoreAccessContext | null> {
  return resolveSharedStore(parseOrdersFilters((filters ?? {}) as RawFilters).channel, "orders.view");
}

const staffContext = (access: StoreAccessContext) => loadStoreOrderRowContext(access.seller.sellerId, access.store);

/** Groups order ids by the shared store they are in, keeping the asked order within each group. */
function byStore(ids: readonly string[], shared: Map<string, StoreAccessContext>) {
  const groups = new Map<string, { access: StoreAccessContext; ids: string[] }>();
  for (const id of ids) {
    const access = shared.get(id);
    if (!access) continue;
    const group = groups.get(access.store.id) ?? { access, ids: [] };
    group.ids.push(id);
    groups.set(access.store.id, group);
  }
  return [...groups.values()];
}

const failure = (error: unknown, label: string) => {
  if (!isAccessError(error)) console.error(`[orders-list] ${label} failed`, error);
  return { success: false as const };
};

/** Every filtered order id: the export asks for its rows in chunks. */
export async function listFilteredOrderIdsAction(
  filters: unknown,
): Promise<{ success: true; ids: string[] } | { success: false }> {
  try {
    const shared = await sharedListStore(filters);
    if (shared) {
      const parsed = { ...parseOrdersFilters((filters ?? {}) as RawFilters), channel: shared.store.id };
      return { success: true, ids: await listFilteredOrderIds(shared.seller.sellerId, parsed) };
    }
    const { sellerId } = await requireOrdersView();
    return { success: true, ids: await listFilteredOrderIds(sellerId, await parseFilters(filters)) };
  } catch (error) {
    return failure(error, "list ids");
  }
}

/** "Select all": the filtered orders with what bulk moves read. */
export async function selectFilteredOrdersAction(
  filters: unknown,
): Promise<{ success: true; orders: OrderSummary[]; capped: boolean } | { success: false }> {
  try {
    const shared = await sharedListStore(filters);
    if (shared) {
      const sellerId = shared.seller.sellerId;
      const parsed = { ...parseOrdersFilters((filters ?? {}) as RawFilters), channel: shared.store.id };
      const ids = await listFilteredOrderIds(sellerId, parsed, SELECT_ALL_MAX + 1);
      return {
        success: true,
        orders: await loadOrderSummaries(sellerId, ids.slice(0, SELECT_ALL_MAX), await staffContext(shared), {
          storeId: shared.store.id,
        }),
        capped: ids.length > SELECT_ALL_MAX,
      };
    }
    const { sellerId } = await requireOrdersView();
    const ids = await listFilteredOrderIds(sellerId, await parseFilters(filters), SELECT_ALL_MAX + 1);
    const context = await loadOrderRowContext(sellerId);
    return {
      success: true,
      orders: await loadOrderSummaries(sellerId, ids.slice(0, SELECT_ALL_MAX), context),
      capped: ids.length > SELECT_ALL_MAX,
    };
  } catch (error) {
    return failure(error, "select all");
  }
}

/** Rows for the .xlsx export, in the order asked. */
export async function loadOrdersForExportAction(
  ids: unknown,
): Promise<{ success: true; orders: SellerOrderRow[] } | { success: false }> {
  try {
    const wanted = Array.isArray(ids) ? ids.filter(isOrderId).slice(0, EXPORT_CHUNK_MAX) : [];
    // Customer details: orders.view and customers.view (spec T9).
    const shared = await resolveSharedOrders(wanted, "orders.view");
    if (shared) {
      const groups = byStore(wanted, shared);
      for (const { access } of groups) {
        if (!access.actor.permissions.includes("customers.view")) return { success: false };
      }
      const rows = (
        await Promise.all(
          groups.map(async ({ access, ids: storeIds }) =>
            loadSellerOrders(access.seller.sellerId, storeIds, await staffContext(access), {
              withRisks: false,
              storeId: access.store.id,
            }),
          ),
        )
      ).flat();
      const byId = new Map(rows.map((row) => [row.id, row]));
      return { success: true, orders: wanted.flatMap((id) => byId.get(id) ?? []) };
    }
    const { sellerId } = await requireOrdersView();
    const context = await loadOrderRowContext(sellerId);
    return { success: true, orders: await loadSellerOrders(sellerId, wanted, context, { withRisks: false }) };
  } catch (error) {
    return failure(error, "export");
  }
}

/**
 * One order for the open panel, when a refresh took it off the page (it moved
 * to another tab). Null when it isn't this seller's.
 */
export async function loadOrderRowAction(id: unknown): Promise<SellerOrderRow | null> {
  try {
    if (!isOrderId(id)) return null;
    const access = (await resolveSharedOrders([id], "orders.view"))?.get(id);
    if (access) {
      const [row] = await loadSellerOrders(access.seller.sellerId, [id], await staffContext(access), {
        storeId: access.store.id,
      });
      return row ?? null;
    }
    const { sellerId } = await requireOrdersView();
    const [row] = await loadSellerOrders(sellerId, [id], await loadOrderRowContext(sellerId));
    return row ?? null;
  } catch (error) {
    failure(error, "load order");
    return null;
  }
}
