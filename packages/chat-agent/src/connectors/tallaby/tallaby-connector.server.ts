import type { StoreConnector } from "../store-connector.types";
import { readStore, storeCurrency, storeDelivery, storeInfo } from "./tallaby-info.server";
import { findStoreProducts, readStoreProducts, type StoreScope } from "./tallaby-products.server";

/**
 * A store on Tallaby, for one message. The ids come from the request host's
 * store, never from the client. The store is read once and only if a method
 * needs it; a store that isn't this seller's, or isn't live, throws.
 */
export function createTallabyConnector(ids: { sellerId: string; storeId: string; locale: "ar" | "en" }): StoreConnector {
  const load = async () => {
    const store = await readStore(ids.sellerId, ids.storeId);
    if (!store) throw new Error("store_chat: no such store");
    const scope: StoreScope = { ...ids, currency: storeCurrency(store) };
    return { store, scope };
  };
  let loaded: ReturnType<typeof load> | undefined;
  const open = () => (loaded ??= load());

  return {
    findProducts: async (query) => findStoreProducts((await open()).scope, query),
    productsByIds: async (productIds) => readStoreProducts((await open()).scope, productIds),
    info: async () => {
      const { store, scope } = await open();
      return storeInfo(scope, store);
    },
    delivery: async (text) => {
      const { store, scope } = await open();
      return storeDelivery(scope, store, text);
    },
  };
}
