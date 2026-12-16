"use server";

import {
  orderOutcome,
  parseCustomerKey,
  parseCustomersListFilters,
  type CustomerNote,
  type CustomerOrderOutcome,
  type StoreCustomer,
} from "@workspace/lib/customers";
import {
  getStoreCustomer,
  listFilteredStoreCustomers,
  listStoreCustomerNotes,
  saveStoreCustomerNote,
} from "@workspace/lib/customers/server";
import { setCustomerMuted } from "@workspace/lib/order-messages/server";
import { isAccessError, requireOrdersStoreAccess } from "@/lib/auth/require-seller.server";

/**
 * Orders › Customers drawer (ROADMAP.md F-01b). Takes an explicit storeId,
 * re-checked against the session's seller (requireStore); the query is scoped
 * by that seller again. Never cached.
 */

export type CustomerOrderItem = {
  id: string;
  orderNumber: string;
  createdAt: string;
  totalAmount: string;
  paymentMethod: string;
  outcome: CustomerOrderOutcome;
};

export type CustomerOrdersResult =
  | { success: true; orders: CustomerOrderItem[] }
  | { success: false; error: "notFound" | "generic" };

export async function loadCustomerOrders(input: { storeId: string; key: string }): Promise<CustomerOrdersResult> {
  try {
    const key = String(input?.key ?? "");
    if (!parseCustomerKey(key)) return { success: false, error: "notFound" };
    const { seller, store } = await requireOrdersStoreAccess(String(input?.storeId ?? ""), "customers.view");
    const result = await getStoreCustomer(seller.sellerId, store.id, key);
    if (!result) return { success: false, error: "notFound" };
    return {
      success: true,
      orders: result.orders.map((o) => ({
        id: o.orderId,
        orderNumber: o.orderNumber,
        createdAt: o.createdAt,
        totalAmount: o.totalAmount,
        paymentMethod: o.paymentMethod,
        outcome: orderOutcome(o),
      })),
    };
  } catch (error) {
    if (isAccessError(error)) return { success: false, error: "notFound" };
    console.error("[customers] load orders failed");
    return { success: false, error: "generic" };
  }
}

export type ExportCustomersResult =
  | { success: true; customers: StoreCustomer[]; notes: Record<string, CustomerNote> }
  | { success: false };

/**
 * Every customer matching the page's filters, for the .xlsx export (F-01d).
 * Filters from the client are parsed again; the store is checked against the
 * session's seller and the query is scoped by that seller again.
 */
export async function exportFilteredCustomers(input: { storeId: string; filters: unknown }): Promise<ExportCustomersResult> {
  try {
    const { seller, store } = await requireOrdersStoreAccess(String(input?.storeId ?? ""), "customers.view");
    const filters = parseCustomersListFilters((input?.filters ?? {}) as Parameters<typeof parseCustomersListFilters>[0]);
    const [customers, notes] = await Promise.all([
      listFilteredStoreCustomers(seller.sellerId, store.id, filters),
      listStoreCustomerNotes(seller.sellerId, store.id),
    ]);
    return { success: true, customers, notes: Object.fromEntries(notes) };
  } catch (error) {
    if (!isAccessError(error)) console.error("[customers] export failed");
    return { success: false };
  }
}

export type SaveCustomerNoteResult =
  | { success: true; value: CustomerNote }
  | { success: false; error: "notFound" | "generic" };

/**
 * Saves the note and tags of one customer (F-01c, table from 0121). Empty
 * note and no tags remove the row. The store is checked for writing against
 * the session's seller, and the query is scoped by that seller again.
 */
export async function saveCustomerNote(input: {
  storeId: string;
  key: string;
  note: string;
  tags: string[];
}): Promise<SaveCustomerNoteResult> {
  try {
    const key = String(input?.key ?? "");
    if (!parseCustomerKey(key)) return { success: false, error: "notFound" };
    const { seller, store } = await requireOrdersStoreAccess(String(input?.storeId ?? ""), "customers.manage", { forWrite: true });
    const result = await saveStoreCustomerNote(seller.sellerId, {
      storeId: store.id,
      key,
      note: input?.note,
      tags: input?.tags,
      userId: seller.userId,
    });
    if (!result.saved) return { success: false, error: "notFound" };
    return { success: true, value: result.value };
  } catch (error) {
    if (isAccessError(error)) return { success: false, error: "notFound" };
    console.error("[customers] save note failed");
    return { success: false, error: "generic" };
  }
}

/**
 * Stops or resumes order messages (email and WhatsApp) to one customer of the
 * store (F-127, 0202). The store is checked for writing against the session's
 * seller, and again in the lib.
 */
export async function setCustomerMessages(input: { storeId: string; key: string; on: boolean }): Promise<{ success: boolean }> {
  try {
    const { seller, store } = await requireOrdersStoreAccess(String(input?.storeId ?? ""), "customers.manage", { forWrite: true });
    const saved = await setCustomerMuted(seller.sellerId, {
      storeId: store.id,
      key: String(input?.key ?? ""),
      muted: input?.on !== true,
      userId: seller.userId,
    });
    return { success: saved };
  } catch (error) {
    if (!isAccessError(error)) console.error("[customers] save messages switch failed");
    return { success: false };
  }
}
