/**
 * What a webhook sends about an order or product (ROADMAP.md F-17c): built when
 * it is sent, through the services behind REST, so a receiver gets exactly what
 * `GET /v1/orders/{id}` or `GET /v1/products/{id}` answers at that moment.
 * Orders carry the customer's details only when the webhook was created with
 * that choice. Server only.
 */
import type { AgentScope } from "../agents/scopes.lib";
import { AgentProductError, agentGetProduct } from "../products/agent-products.server";
import { loadApiStore, type StoreApiContext } from "../store-api/context.server";
import { StoreApiError } from "../store-api/errors.lib";
import { getOrder } from "../store-api/server";
import { toApiProduct } from "./product-view.lib";
import type { WebhookDeliveryType } from "./webhooks.lib";

export type WebhookEventSource = {
  type: WebhookDeliveryType;
  sellerId: string;
  storeId: string;
  resourceId: string | null;
  data: Record<string, unknown> | null;
  includeCustomer: boolean;
};

/** The `data` of the payload, or null when the order or product is no longer there (nothing to send). */
export async function buildWebhookData(event: WebhookEventSource): Promise<Record<string, unknown> | null> {
  if (event.type === "product.deleted") return event.data ?? (event.resourceId ? { id: event.resourceId } : null);
  if (!event.resourceId) return null;

  const scopes: AgentScope[] = event.includeCustomer ? ["store.read", "customers.read"] : ["store.read"];
  const ctx: StoreApiContext = {
    sellerId: event.sellerId,
    storeId: event.storeId,
    userId: event.sellerId,
    scopes,
    locale: "en",
    source: "api",
    grantId: null,
  };
  try {
    if (event.type === "order.created" || event.type === "order.updated") return await getOrder(ctx, { orderId: event.resourceId });
    const store = await loadApiStore(ctx);
    const product = await agentGetProduct(
      { sellerId: event.sellerId, userId: event.sellerId, sellerStatus: store.sellerStatus ?? "pending", storeId: event.storeId },
      event.resourceId,
    );
    // In Trash by now: `product.deleted` says so.
    return product.inTrash ? null : toApiProduct(product, store.currency);
  } catch (error) {
    if ((error instanceof StoreApiError || error instanceof AgentProductError) && error.code === "not_found") return null;
    throw error;
  }
}
