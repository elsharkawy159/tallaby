import type { SupplierProvider } from "../integrations/registry";
import type { ShippingStatus } from "../shipping/shipment-status.lib";

/**
 * What the supplier engine asks of a supplier (ROADMAP.md F-99). Every
 * supplier is one adapter; nothing outside its own folder knows its API.
 * Amounts are integer piastres.
 */

export type SupplierCallError = "invalid_login" | "rate_limited" | "unavailable";
export type SupplierResult<T> = { ok: true; data: T } | { ok: false; error: SupplierCallError };

/** What a supplier needs on every call. Encrypted at rest; never logged. */
export type SupplierSecret = Record<string, string>;

/** One thing the supplier sells: a product, or one option of it with its own id. */
export type SupplierProduct = {
  id: string;
  name: string;
  /** Empty when it comes in one form only. */
  options: { name: string; value: string }[];
  descriptionHtml: string | null;
  imageUrls: string[];
  /** The lowest price the supplier accepts for one piece. */
  minPricePiastres: number;
  /** The seller's profit already inside that price. */
  builtInProfitPiastres: number;
  currency: string;
  available: boolean;
};

export type SupplierOrderRequest = {
  /** Our order id: what we ask for when an answer is lost. */
  reference: string;
  customerName: string;
  phone: string;
  address: string;
  governorate: string;
  city: string;
  note: string | null;
  /** `totalPiastres` is for the whole line, in whole pounds. */
  lines: { supplierProductId: string; quantity: number; totalPiastres: number }[];
  /** The cash the courier takes, in whole pounds. */
  collectPiastres: number;
  currency: string;
};

/**
 * `refused`: the supplier said no, so nothing was created and it can be sent
 * again. `unknown`: it may or may not exist there, so it is never sent again
 * by itself.
 */
export type SupplierSendResult =
  | { result: "sent"; supplierOrderId: string; orderNumber: string | null }
  | { result: "refused"; reason: string }
  | { result: "unknown" };

/**
 * Where an order stands at the supplier. `code` is the adapter's fixed number
 * for that status, 0 for one it doesn't recognise (its `status` is null then).
 */
export type SupplierOrderState = { code: number; text: string; status: ShippingStatus | null; reason: string | null };

export interface SupplierAdapter {
  provider: SupplierProvider;
  /** The only hosts product photos may be fetched from. */
  imageHosts: readonly string[];
  /** Checks what the seller typed and returns what to keep. */
  connect(input: unknown): Promise<SupplierResult<{ secret: SupplierSecret; accountId: string; accountName: string; currency: string }>>;
  searchProducts(
    secret: SupplierSecret,
    query: { text?: string; cursor: string | null },
  ): Promise<SupplierResult<{ products: SupplierProduct[]; nextCursor: string | null }>>;
  /** Ids the supplier no longer has are left out of a good answer. */
  getProducts(secret: SupplierSecret, ids: string[]): Promise<SupplierResult<SupplierProduct[]>>;
  deliveryPrices(secret: SupplierSecret): Promise<SupplierResult<{ governorate: string; pricePiastres: number }[]>>;
  sendOrder(secret: SupplierSecret, order: SupplierOrderRequest): Promise<SupplierSendResult>;
  /** `data: null` = the supplier has no such order. */
  getOrder(secret: SupplierSecret, supplierOrderId: string): Promise<SupplierResult<SupplierOrderState | null>>;
}
