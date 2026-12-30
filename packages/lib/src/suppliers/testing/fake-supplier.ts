import type { SupplierAdapter, SupplierOrderRequest, SupplierOrderState, SupplierProduct } from "../supplier.types";

/** Test-only: a supplier kept in memory (F-99). `state` says what it answers and records what it was asked. */
export type FakeSupplierState = {
  products: Map<string, SupplierProduct>;
  orders: Map<string, SupplierOrderState>;
  sent: SupplierOrderRequest[];
  calls: string[];
  currency: string;
  send: "ok" | "refuse" | "timeout_after_saving" | "throw" | "slow";
  login: "ok" | "invalid_login" | "unavailable";
};

export const FAKE_PASSWORD = "fake-supplier-password";

export function fakeProduct(id: string, values: Partial<SupplierProduct> = {}): SupplierProduct {
  return {
    id,
    name: `Lamp ${id}`,
    options: [],
    descriptionHtml: "<p>A lamp.</p>",
    imageUrls: [`https://images.fake.test/${id}.jpg`],
    minPricePiastres: 45000,
    builtInProfitPiastres: 9000,
    currency: "EGP",
    available: true,
    ...values,
  };
}

export function createFakeSupplier(): { adapter: SupplierAdapter; state: FakeSupplierState } {
  const state: FakeSupplierState = { products: new Map(), orders: new Map(), sent: [], calls: [], currency: "EGP", send: "ok", login: "ok" };
  const answer = <T>(name: string, data: () => T) => {
    state.calls.push(name);
    return state.login === "ok" ? { ok: true as const, data: data() } : { ok: false as const, error: state.login };
  };
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  const adapter: SupplierAdapter = {
    provider: "taager",
    imageHosts: ["images.fake.test"],
    async connect(input) {
      const { username, password } = input as { username: string; password: string };
      return answer("connect", () => ({ secret: { username, password }, accountId: "acc-1", accountName: "Mona's account", currency: state.currency }));
    },
    async searchProducts(_secret, query) {
      return answer("searchProducts", () => ({
        products: [...state.products.values()].filter((product) => product.name.includes(query.text ?? "")),
        nextCursor: null,
      }));
    },
    async getProducts(_secret, ids) {
      return answer("getProducts", () => ids.flatMap((id) => state.products.get(id) ?? []));
    },
    async deliveryPrices() {
      return answer("deliveryPrices", () => [{ governorate: "Cairo", pricePiastres: 5000 }]);
    },
    async sendOrder(_secret, order) {
      state.calls.push("sendOrder");
      state.sent.push(order);
      if (state.send === "slow") await wait(700);
      if (state.send === "throw") throw new Error(`socket hang up ${order.phone}`);
      if (state.send === "refuse") return { result: "refused", reason: "The address is not covered" };
      const supplierOrderId = `T-${order.reference}`;
      state.orders.set(supplierOrderId, { code: 1, text: "Received", status: "assigned", reason: null });
      return state.send === "timeout_after_saving" ? { result: "unknown" } : { result: "sent", supplierOrderId, orderNumber: "TG-1001" };
    },
    async getOrder(_secret, supplierOrderId) {
      return answer("getOrder", () => state.orders.get(supplierOrderId) ?? null);
    },
  };
  return { adapter, state };
}
