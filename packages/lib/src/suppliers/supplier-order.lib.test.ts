import { describe, expect, it } from "vitest";
import {
  prepareSupplierOrder,
  supplierStanding,
  type SupplierLink,
  type SupplierOrderInput,
  type SupplierOrderLine,
} from "./supplier-order.lib";

const line = (values: Partial<SupplierOrderLine> = {}): SupplierOrderLine => ({
  productId: "p1",
  variantId: null,
  name: "Lamp",
  quantity: 2,
  totalPiastres: 90000,
  bundleProductIds: [],
  ...values,
});

const link = (values: Partial<SupplierLink> = {}): SupplierLink => ({
  supplierProductId: "S1",
  productId: "p1",
  variantId: null,
  provider: "taager",
  minPricePiastres: 45000,
  currency: "EGP",
  available: true,
  ...values,
});

const order = (values: Partial<SupplierOrderInput> = {}): SupplierOrderInput => ({
  status: "confirmed",
  paymentStatus: "pending",
  paymentMethod: "cash_on_delivery",
  depositStatus: null,
  walletPaid: false,
  isTest: false,
  deliveryMethod: "delivery",
  currency: "EGP",
  awaitingCustomer: false,
  selfHandled: false,
  extrasPiastres: 5000,
  totalPiastres: 95000,
  customerName: "Mona Ali",
  phone: "01000000000",
  address: "12 Nile St",
  governorate: "Cairo",
  lines: [line()],
  shipment: null,
  ...values,
});

const sent = (values: Partial<SupplierOrderInput> = {}, links = [link()]) => {
  const result = prepareSupplierOrder(order(values), links);
  return result.ok ? result : result.blocker.code;
};
const blocker = (values: Partial<SupplierOrderInput>, links = [link()]) => {
  const result = prepareSupplierOrder(order(values), links);
  return result.ok ? null : result.blocker;
};
const shipment = (values: Partial<NonNullable<SupplierOrderInput["shipment"]>> = {}) => ({
  carrier: "seller",
  status: "pending",
  externalId: null,
  externalState: null,
  riderId: null,
  ...values,
});

describe("prepareSupplierOrder", () => {
  it("sends a cash order with its line total and its whole cash", () => {
    expect(sent()).toEqual({
      ok: true,
      provider: "taager",
      lines: [{ supplierProductId: "S1", quantity: 2, totalPiastres: 90000 }],
      collectPiastres: 95000,
    });
  });

  it.each(["pending", "shipping_soon", null])("sends an order at %s", (status) => {
    expect(sent({ status })).toMatchObject({ ok: true });
  });

  it.each(["delivered", "cancelled", "shipped", "payment_processing", "returned"])("doesn't send an order at %s", (status) => {
    expect(sent({ status })).toBe("not_sendable");
  });

  it("doesn't send a test order, a pickup order or a refunded one", () => {
    expect(sent({ isTest: true })).toBe("not_sendable");
    expect(sent({ deliveryMethod: "pickup" })).toBe("not_sendable");
    expect(sent({ paymentStatus: "refunded" })).toBe("not_sendable");
  });

  it("doesn't send an order without a supplier product", () => {
    expect(sent({}, [])).toBe("not_sendable");
  });

  it("never lets the customer pay twice", () => {
    for (const values of [{ paymentStatus: "paid" }, { paymentStatus: "collected" }, { walletPaid: true }, { depositStatus: "paid" }]) {
      expect(sent(values)).toBe("already_paid");
    }
  });

  it("waits for a deposit and for an online payment", () => {
    expect(sent({ depositStatus: "awaiting" })).toBe("awaiting_deposit");
    expect(sent({ depositStatus: "reported" })).toBe("awaiting_deposit");
    expect(sent({ paymentMethod: "instapay" })).toBe("awaiting_payment");
    expect(sent({ paymentMethod: "cash" })).toMatchObject({ ok: true });
  });

  it("doesn't send a mixed order", () => {
    const own = line({ productId: "own", name: "Mug", totalPiastres: 10000 });
    expect(sent({ lines: [line(), own], totalPiastres: 105000 })).toBe("mixed");
    const red = line({ variantId: "red" });
    const blue = line({ variantId: "blue", totalPiastres: 10000 });
    expect(sent({ lines: [red, blue], totalPiastres: 105000 }, [link({ variantId: "red" })])).toBe("mixed");
    // Only the option the seller added: nothing here is the supplier's.
    expect(sent({ lines: [blue], totalPiastres: 15000 }, [link({ variantId: "red" })])).toBe("not_sendable");
    expect(sent({ lines: [line({ productId: "bundle", bundleProductIds: ["p1"] })] })).toBe("mixed");
    const other = link({ productId: "p2", supplierProductId: "S2", provider: "other" as never });
    expect(sent({ lines: [line(), line({ productId: "p2" })], totalPiastres: 185000 }, [link(), other])).toBe("mixed");
  });

  it("names the line under the supplier's lowest price", () => {
    expect(blocker({ lines: [line({ totalPiastres: 89900 })], totalPiastres: 94900 })).toEqual({
      code: "below_minimum",
      line: "Lamp",
      minimumPiastres: 45000,
    });
  });

  it("cuts lines down to whole pounds and still collects the whole total", () => {
    const lines = [line({ totalPiastres: 90050 }), line({ productId: "p2", totalPiastres: 90050 })];
    expect(sent({ lines, extrasPiastres: 4900, totalPiastres: 185000 }, [link(), link({ productId: "p2", supplierProductId: "S2" })])).toEqual({
      ok: true,
      provider: "taager",
      lines: [
        { supplierProductId: "S1", quantity: 2, totalPiastres: 90000 },
        { supplierProductId: "S2", quantity: 2, totalPiastres: 90000 },
      ],
      collectPiastres: 185000,
    });
  });

  it("checks the lowest price after cutting", () => {
    const values = { lines: [line({ totalPiastres: 90050 })], extrasPiastres: 4950, totalPiastres: 95000 };
    expect(sent(values, [link({ minPricePiastres: 45010 })])).toBe("below_minimum");
  });

  it("doesn't send a total with piastres, or one that doesn't add up", () => {
    expect(sent({ lines: [line({ totalPiastres: 90050 })], totalPiastres: 95050 })).toBe("piastres");
    expect(sent({ totalPiastres: 96000 })).toBe("total_mismatch");
    expect(sent({ totalPiastres: 94000 })).toBe("total_mismatch");
  });

  it("names what is sold out", () => {
    expect(blocker({}, [link({ available: false })])).toEqual({ code: "not_available", lines: ["Lamp"] });
  });

  it("doesn't mix currencies", () => {
    expect(sent({ currency: "SAR" })).toBe("currency");
  });

  it.each(["customerName", "phone", "address", "governorate"] as const)("needs the customer's %s", (field) => {
    expect(sent({ [field]: "  " })).toBe("address_incomplete");
  });

  it("never sends an order that has left or may have", () => {
    expect(sent({ shipment: shipment({ carrier: "taager", externalId: "T1" }) })).toBe("already_sent");
    expect(sent({ shipment: shipment({ carrier: "taager", externalState: "creating" }) })).toBe("already_sent");
    expect(sent({ shipment: shipment({ carrier: "taager", externalState: "unknown" }) })).toBe("unknown");
    expect(sent({ shipment: shipment({ riderId: "r1" }) })).toBe("already_sent");
    expect(sent({ shipment: shipment({ status: "assigned" }) })).toBe("already_sent");
    expect(sent({ shipment: shipment({ carrier: "bosta", externalState: "creating" }) })).toBe("already_sent");
    // On a Wassalha sheet: it may already be at the post office.
    expect(sent({ shipment: shipment({ carrier: "wassalha" }) })).toBe("already_sent");
    expect(sent({ shipment: shipment() })).toMatchObject({ ok: true });
  });

  it("never sends an order the seller took over", () => {
    expect(sent({ selfHandled: true })).toBe("self_handled");
  });
});

describe("supplierStanding", () => {
  const standing = (values: Partial<Parameters<typeof supplierStanding>[0]> = {}) =>
    supplierStanding({ shipment: null, connected: true, hasSupplierLine: true, selfHandled: false, ...values });

  it("is unsent while a connected store has a supplier line to send", () => {
    expect(standing()).toBe("unsent");
    expect(standing({ shipment: shipment() })).toBe("unsent");
  });

  it("is an ordinary order otherwise", () => {
    expect(standing({ hasSupplierLine: false })).toBe("none");
    expect(standing({ connected: false })).toBe("none");
    expect(standing({ selfHandled: true })).toBe("none");
    expect(standing({ shipment: shipment({ carrier: "bosta", externalId: "B1" }) })).toBe("none");
    // Already on its way by the seller's own hand.
    expect(standing({ shipment: shipment({ status: "out_for_delivery" }) })).toBe("none");
    expect(standing({ shipment: shipment({ riderId: "r1" }) })).toBe("none");
  });

  it("is held once sent, and released when the supplier is disconnected", () => {
    const sentShipment = shipment({ carrier: "taager", externalId: "T1", status: "assigned" });
    expect(standing({ shipment: sentShipment })).toBe("held");
    expect(standing({ shipment: sentShipment, hasSupplierLine: false })).toBe("held");
    expect(standing({ shipment: sentShipment, connected: false })).toBe("released");
  });

  it.each(["creating", "unknown"])("is held at %s whatever else happened", (externalState) => {
    const open = shipment({ carrier: "taager", externalState });
    expect(standing({ shipment: open, connected: false, selfHandled: true, hasSupplierLine: false })).toBe("held");
  });
});
