import { describe, expect, it } from "vitest";
import {
  AWAITING_PREP_ORDER_STATUSES,
  isAwaitingPrep,
  isSellerHandledLine,
  progressIndex,
  resolveSellerOrderFlow,
  resolveSellerOrderStage,
  shownOrderStage,
  type SellerOrderFlowInput,
} from "./order-flow.lib";

const base: SellerOrderFlowInput = {
  orderStatus: "pending",
  paymentStatus: "pending",
  isDigitalOnly: false,
  allLinesOwned: true,
  sellerFulfilled: true,
  shipment: null,
  walletPaid: false,
  isTest: false,
};

const flow = (patch: Partial<SellerOrderFlowInput>) => resolveSellerOrderFlow({ ...base, ...patch });

describe("test orders (F-76)", () => {
  it("are view-only at every stage: no confirm, ship, cancel or correction", () => {
    for (const orderStatus of ["pending", "confirmed", "delivered", "cancelled", "returned"]) {
      const result = flow({ orderStatus, isTest: true });
      expect(result.readOnly).toBe("test");
      expect(result.actions).toEqual([]);
      expect(result.corrections).toEqual([]);
      expect(result.primary).toBeNull();
    }
  });

  it("leave real orders unchanged", () => {
    expect(flow({ isTest: false }).readOnly).toBeNull();
    expect(flow({ isTest: null }).actions).toContain("confirm");
  });
});

describe("digital-only orders (F-108f)", () => {
  const shown = (orderStatus: string, paymentStatus: string, isDigitalOnly = true) =>
    shownOrderStage({ flow: flow({ orderStatus, paymentStatus, isDigitalOnly }), isDigitalOnly, paymentStatus });

  it("are never to ship or out for delivery, whatever the order says", () => {
    for (const orderStatus of ["pending", "payment_processing", "confirmed", "shipping_soon", "shipped", "out_for_delivery"]) {
      for (const paymentStatus of ["pending", "paid"]) {
        expect(["new", "awaiting_payment"]).toContain(flow({ orderStatus, paymentStatus, isDigitalOnly: true }).stage);
      }
    }
  });

  it("show waiting for payment, confirmed, then delivered", () => {
    expect(shown("pending", "pending")).toBe("awaiting_payment");
    expect(shown("payment_processing", "pending")).toBe("awaiting_payment");
    expect(shown("confirmed", "paid")).toBe("confirmed");
    expect(shown("delivered", "paid")).toBe("delivered");
    expect(shown("cancelled", "paid")).toBe("cancelled");
  });

  it("leave an order with something to ship as it was", () => {
    expect(shown("confirmed", "paid", false)).toBe("to_ship");
    expect(shown("out_for_delivery", "pending", false)).toBe("out_for_delivery");
    expect(shown("pending", "pending", false)).toBe("new");
  });
});

describe("isAwaitingPrep", () => {
  const counts = (patch: Partial<SellerOrderFlowInput>) => {
    const input = { ...base, ...patch };
    return isAwaitingPrep(input.orderStatus, resolveSellerOrderStage(input));
  };

  it("lists only pending and confirmed", () => {
    expect(AWAITING_PREP_ORDER_STATUSES).toEqual(["pending", "confirmed"]);
  });

  it("counts pending and confirmed orders, paid or not, and a missing status as pending", () => {
    expect(counts({ orderStatus: "pending" })).toBe(true);
    expect(counts({ orderStatus: "pending", paymentStatus: "paid" })).toBe(true);
    expect(counts({ orderStatus: "confirmed" })).toBe(true);
    expect(counts({ orderStatus: null })).toBe(true);
  });

  it.each([
    "payment_processing",
    "shipping_soon",
    "shipped",
    "out_for_delivery",
    "delivered",
    "cancelled",
    "refund_requested",
    "refunded",
    "returned",
  ])("leaves out %s", (orderStatus) => {
    expect(counts({ orderStatus })).toBe(false);
  });

  it("follows the shipment: still counted before it leaves, not after", () => {
    const shipment = (status: string) => ({ status, ownedBySeller: true });
    expect(counts({ orderStatus: "confirmed", shipment: shipment("pending") })).toBe(true);
    expect(counts({ orderStatus: "confirmed", shipment: shipment("assigned") })).toBe(true);
    for (const status of ["out_for_delivery", "failed", "delivered", "returned", "cancelled"]) {
      expect(counts({ orderStatus: "confirmed", shipment: shipment(status) }), status).toBe(false);
    }
  });
});

describe("resolveSellerOrderFlow", () => {
  it("a new cash-on-delivery order is confirmed or cancelled", () => {
    expect(flow({})).toMatchObject({ stage: "new", primary: "confirm", actions: ["confirm", "cancel"] });
  });

  it("a confirmed order ships without a rider", () => {
    expect(flow({ orderStatus: "confirmed" })).toMatchObject({
      stage: "to_ship",
      primary: "ship",
      actions: ["ship", "cancel"],
    });
  });

  it("a prepaid pending order skips confirmation and can't be cancelled here", () => {
    expect(flow({ paymentStatus: "paid" })).toMatchObject({
      stage: "to_ship",
      actions: ["ship"],
      prepaid: true,
    });
  });

  it("a partly wallet-paid order can't be cancelled here", () => {
    expect(flow({ walletPaid: true }).actions).toEqual(["confirm"]);
  });

  it("an assigned rider shipment is still to ship", () => {
    expect(flow({ orderStatus: "shipped", shipment: { status: "assigned", ownedBySeller: true } })).toMatchObject({
      stage: "to_ship",
      primary: "ship",
    });
  });

  it("out for delivery is delivered, failed or returned", () => {
    expect(flow({ orderStatus: "out_for_delivery", shipment: { status: "out_for_delivery", ownedBySeller: true } }).actions).toEqual([
      "deliver",
      "fail",
      "return",
    ]);
  });

  it("a failed attempt is retried or returned", () => {
    expect(flow({ orderStatus: "out_for_delivery", shipment: { status: "failed", ownedBySeller: true } })).toMatchObject({
      stage: "failed",
      actions: ["ship", "return"],
    });
  });

  it("final stages have no next step, so bulk moves skip them", () => {
    for (const orderStatus of ["delivered", "cancelled", "returned", "refunded"]) {
      expect(flow({ orderStatus })).toMatchObject({ primary: null, actions: [] });
    }
  });

  it("a closed order can always move to another status", () => {
    expect(flow({ orderStatus: "delivered", shipment: { status: "delivered", ownedBySeller: true } }).corrections).toEqual([
      "reopen",
      "ship",
      "return",
      "cancel",
    ]);
    expect(flow({ orderStatus: "returned", shipment: { status: "returned", ownedBySeller: true } }).corrections).toEqual([
      "reopen",
      "ship",
      "deliver",
      "cancel",
    ]);
    expect(flow({ orderStatus: "cancelled" }).corrections).toEqual(["reopen", "ship", "deliver", "return"]);
  });

  it("a prepaid closed order can't be cancelled here", () => {
    expect(flow({ orderStatus: "delivered", paymentStatus: "paid" }).corrections).not.toContain("cancel");
  });

  it("open orders and refunds have no corrections", () => {
    expect(flow({}).corrections).toEqual([]);
    expect(flow({ orderStatus: "refunded" }).corrections).toEqual([]);
    expect(flow({ allLinesOwned: false, orderStatus: "delivered" }).corrections).toEqual([]);
  });

  it("is read-only when another seller, Tallaby or a digital order is involved", () => {
    expect(flow({ allLinesOwned: false }).readOnly).toBe("multi_seller");
    expect(flow({ sellerFulfilled: false }).readOnly).toBe("tallaby");
    expect(flow({ shipment: { status: "assigned", ownedBySeller: false } }).readOnly).toBe("tallaby");
    expect(flow({ isDigitalOnly: true }).readOnly).toBe("digital");
    expect(flow({ allLinesOwned: false }).actions).toEqual([]);
  });

  it("waits on online payment", () => {
    expect(flow({ orderStatus: "payment_processing" })).toMatchObject({ stage: "awaiting_payment", actions: [] });
  });
});

describe("carrier-managed shipments", () => {
  it("a Bosta delivery offers no manual moves, at any stage", () => {
    const bosta = (status: string) => ({ status, ownedBySeller: true, carrierManaged: true });
    expect(flow({ orderStatus: "shipping_soon", shipment: bosta("assigned") })).toMatchObject({
      stage: "to_ship",
      primary: null,
      actions: [],
      carrierManaged: true,
    });
    expect(flow({ orderStatus: "out_for_delivery", shipment: bosta("out_for_delivery") }).actions).toEqual([]);
  });

  it("a seller shipment keeps its moves", () => {
    expect(flow({ orderStatus: "shipped", shipment: { status: "assigned", ownedBySeller: true } })).toMatchObject({
      actions: ["ship", "cancel"],
      carrierManaged: false,
    });
  });
});

describe("isSellerHandledLine", () => {
  it("every line is the seller's while Tallaby services are off", () => {
    expect(isSellerHandledLine("platform_fulfilled", false)).toBe(true);
    expect(isSellerHandledLine("seller_fulfilled", false)).toBe(true);
  });

  it("follows the product flag once Tallaby services are on", () => {
    expect(isSellerHandledLine("platform_fulfilled", true)).toBe(false);
    expect(isSellerHandledLine("seller_fulfilled", true)).toBe(true);
    expect(isSellerHandledLine(null, true)).toBe(true);
  });
});

describe("progressIndex", () => {
  it("places stages on the track", () => {
    expect(progressIndex("new")).toBe(0);
    expect(progressIndex("to_ship")).toBe(1);
    expect(progressIndex("failed")).toBe(2);
    expect(progressIndex("delivered")).toBe(3);
    expect(progressIndex("cancelled")).toBe(-1);
  });
});

describe("COD deposit (F-21)", () => {
  it("holds an order whose deposit isn't paid: only cancel, nothing ships", () => {
    for (const depositStatus of ["awaiting", "reported"]) {
      for (const orderStatus of ["pending", "confirmed"]) {
        const result = flow({ orderStatus, depositStatus });
        expect(result.stage).toBe("awaiting_deposit");
        expect(result.actions).toEqual(["cancel"]);
        expect(result.primary).toBe("cancel");
      }
    }
    expect(progressIndex("awaiting_deposit")).toBe(0);
    expect(isAwaitingPrep("pending", "awaiting_deposit")).toBe(false);
  });

  it("works as a normal COD order once the deposit is paid", () => {
    expect(flow({ depositStatus: "paid" })).toMatchObject({ stage: "new", actions: ["confirm", "cancel"] });
    expect(flow({ orderStatus: "confirmed", depositStatus: "paid" })).toMatchObject({ stage: "to_ship" });
  });

  it("follows the shipment and closed statuses first", () => {
    expect(resolveSellerOrderStage({ ...base, orderStatus: "cancelled", depositStatus: "awaiting" })).toBe("cancelled");
    expect(
      resolveSellerOrderStage({ ...base, depositStatus: "awaiting", shipment: { status: "out_for_delivery", ownedBySeller: true } }),
    ).toBe("out_for_delivery");
  });
});

describe("supplier orders (F-99)", () => {
  const shipment = (patch: Partial<NonNullable<SellerOrderFlowInput["shipment"]>> = {}) => ({ status: "assigned", ownedBySeller: true, carrierManaged: true, ...patch });

  it("the supplier moves an order it has, even before it gave a number", () => {
    for (const status of ["pending", "assigned", "delivered", "cancelled"]) {
      const result = flow({ orderStatus: "confirmed", supplier: "held", shipment: shipment({ status, carrierManaged: false }) });
      expect(result).toMatchObject({ primary: null, actions: [], corrections: [], carrierManaged: true, readOnly: null });
    }
  });

  it("the seller moves a sent order once the store disconnected", () => {
    expect(flow({ orderStatus: "confirmed", supplier: "released", shipment: shipment() })).toMatchObject({
      primary: "ship",
      actions: ["ship", "cancel"],
      carrierManaged: false,
    });
  });

  it("an order still to be sent can be confirmed or cancelled, not shipped", () => {
    expect(flow({ supplier: "unsent" })).toMatchObject({ primary: "confirm", actions: ["confirm", "cancel"] });
    expect(flow({ supplier: "unsent", orderStatus: "confirmed" })).toMatchObject({ stage: "to_ship", primary: null, actions: ["cancel"] });
    expect(flow({ supplier: "unsent", orderStatus: "cancelled" }).corrections).toEqual(["reopen", "return"]);
  });

  it("every other order works as before", () => {
    for (const orderStatus of ["pending", "confirmed", "delivered", "cancelled"]) {
      expect(flow({ orderStatus, supplier: "none" })).toEqual(flow({ orderStatus }));
    }
  });
});
