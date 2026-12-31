import { listSellerBostaStores, listSellerStoresWith } from "@workspace/lib/integrations/server";
import { getSellerStores } from "@/lib/stores/current-store.server";
import type { OrderRowContext } from "./orders.query";

/** The session seller's stores and integrations, for building order rows. */
export async function loadOrderRowContext(sellerId: string): Promise<OrderRowContext> {
  const [{ stores }, bostaStores, wassalhaStores, shipbluStores] = await Promise.all([
    getSellerStores(),
    listSellerBostaStores(sellerId),
    listSellerStoresWith(sellerId, "wassalha"),
    listSellerStoresWith(sellerId, "shipblu"),
  ]);
  return { stores, bostaStores, wassalhaStores, shipbluStores };
}

/**
 * The row context of ONE store a staff member works in (F-09d): only that
 * store, and only its integrations, never the owner's other stores. `sellerId`
 * is the store owner's account.
 */
export async function loadStoreOrderRowContext(
  sellerId: string,
  store: { id: string; name: string; subdomain: string },
): Promise<OrderRowContext> {
  const [bosta, wassalha, shipblu] = await Promise.all([
    listSellerBostaStores(sellerId),
    listSellerStoresWith(sellerId, "wassalha"),
    listSellerStoresWith(sellerId, "shipblu"),
  ]);
  const bostaStore = bosta.get(store.id);
  return {
    stores: [{ id: store.id, name: store.name, subdomain: store.subdomain }],
    bostaStores: new Map(bostaStore ? [[store.id, bostaStore]] : []),
    wassalhaStores: new Set(wassalha.has(store.id) ? [store.id] : []),
    shipbluStores: new Set(shipblu.has(store.id) ? [store.id] : []),
  };
}
