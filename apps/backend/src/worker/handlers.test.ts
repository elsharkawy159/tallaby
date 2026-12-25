import type { ClaimedOutboxRow } from "@workspace/db/outbox";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  order: [] as { storeId: string | null; status: string | null }[],
  confirmation: vi.fn(),
  status: vi.fn(),
  placed: vi.fn(),
  whatsapp: vi.fn(),
  digital: vi.fn(),
  links: vi.fn(),
  refund: vi.fn(),
  bosta: vi.fn(),
}));
vi.mock("@workspace/db", () => ({
  db: { select: () => ({ from: () => ({ where: () => ({ limit: async () => m.order }) }) }) },
  eq: vi.fn(),
  orders: {},
}));
vi.mock("@workspace/lib/digital", () => ({ fulfillDigitalOrderItems: m.digital }));
vi.mock("@workspace/lib/shipping/bosta-ship", () => ({ tryAutoShipOrderWithBosta: m.bosta }));
vi.mock("@workspace/lib/orders/test-order", () => ({ isTestOrder: vi.fn(async () => false) }));
vi.mock("../lib/emails/customer-emails", () => ({ sendDigitalDelivery: m.links, sendRefundIssued: m.refund }));
vi.mock("../lib/emails/order-event-emails", () => ({
  sendOrderConfirmation: m.confirmation,
  sendOrderStatusEmails: m.status,
  sendSellerOrderPlaced: m.placed,
}));
vi.mock("../lib/whatsapp-order", () => ({ queueOrderWhatsApp: m.whatsapp }));

const { handleOutboxRow, sendOutcome } = await import("./handlers");
const { PermanentJobError } = await import("./outbox.lib");

const STORE = "22222222-2222-4222-8222-222222222222";
const row = (values: Partial<ClaimedOutboxRow> = {}): ClaimedOutboxRow => ({
  id: "row-1",
  kind: "order-confirmation-email",
  refId: "11111111-1111-4111-8111-111111111111",
  sellerId: "seller-1",
  storeId: STORE,
  payload: {},
  attempts: 1,
  claims: 1,
  ...values,
});

beforeEach(() => {
  vi.clearAllMocks();
  m.order = [{ storeId: STORE, status: "confirmed" }];
});

describe("sendOutcome", () => {
  it("is null once anything went out, now or before", () => {
    expect(sendOutcome([{ status: "sent", emailId: "e" }, { status: "skipped", reason: "paused" }])).toBeNull();
    expect(sendOutcome([{ status: "duplicate" }])).toBeNull();
  });

  it("says why nothing went out", () => {
    expect(sendOutcome([{ status: "skipped", reason: "paused" }, { status: "skipped", reason: "paused" }])).toBe("paused");
    expect(sendOutcome([null])).toBe("nothing_to_send");
  });

  it("tries again when the settings could not be read, which is not a no", () => {
    expect(() => sendOutcome([{ status: "skipped", reason: "check_failed" }])).toThrow("could not be read");
  });

  it("waits for a send another process has not finished", () => {
    expect(() => sendOutcome([{ status: "duplicate", inProgress: true }])).toThrow("being sent");
  });
});

describe("handleOutboxRow", () => {
  it("does nothing for a row that names another store than its order", async () => {
    m.order = [{ storeId: "33333333-3333-4333-8333-333333333333", status: "confirmed" }];
    await expect(handleOutboxRow(row(), "order-confirmation-email")).rejects.toBeInstanceOf(PermanentJobError);
    expect(m.confirmation).not.toHaveBeenCalled();
  });

  it("does nothing for a deleted order", async () => {
    m.order = [];
    expect(await handleOutboxRow(row(), "digital-delivery")).toBe("order_deleted");
    expect(m.digital).not.toHaveBeenCalled();
  });

  it("refuses a payload it doesn't understand, for good", async () => {
    await expect(handleOutboxRow(row({ payload: { event: "exploded" } }), "order-whatsapp")).rejects.toBeInstanceOf(PermanentJobError);
    await expect(handleOutboxRow(row({ payload: { digitalOrderIds: [] } }), "digital-delivery-email")).rejects.toBeInstanceOf(PermanentJobError);
    expect(m.whatsapp).not.toHaveBeenCalled();
  });

  it("tries WhatsApp again only when queuing broke, not when a setting says no", async () => {
    const send = (result: unknown) => {
      m.whatsapp.mockResolvedValueOnce(result);
      return handleOutboxRow(row({ payload: { event: "order_placed" } }), "order-whatsapp");
    };
    expect(await send({ queued: true, id: "m" })).toBeNull();
    expect(await send({ queued: false, reason: "duplicate" })).toBeNull();
    expect(await send({ queued: false, reason: "muted" })).toBe("muted");
    for (const reason of ["error", "settings_unavailable"]) await expect(send({ queued: false, reason })).rejects.toThrow("could not be queued");
  });

  it("sends nothing the order has already moved past", async () => {
    m.order = [{ storeId: STORE, status: "delivered" }];
    expect(await handleOutboxRow(row({ payload: { event: "shipped", cancelledBy: "seller" } }), "order-status-email")).toBe("order_moved_on");
    expect(await handleOutboxRow(row({ payload: { event: "order_out_for_delivery" } }), "order-whatsapp")).toBe("order_moved_on");
    m.order = [{ storeId: STORE, status: "cancelled" }];
    expect(await handleOutboxRow(row(), "order-confirmation-email")).toBe("order_moved_on");
    for (const send of [m.status, m.whatsapp, m.confirmation]) expect(send).not.toHaveBeenCalled();
  });

  it("uses the order's own store for Bosta, and leaves refusals to the seller", async () => {
    m.bosta.mockResolvedValueOnce({ ok: false, error: "phone" });
    expect(await handleOutboxRow(row(), "bosta-auto-ship")).toBe("phone");
    expect(m.bosta).toHaveBeenCalledWith(STORE, row().refId, "seller-1");
  });

  it("passes the refund's own amount on", async () => {
    m.refund.mockResolvedValueOnce({ status: "sent", emailId: "e" });
    expect(await handleOutboxRow(row({ payload: { method: "wallet", amount: 120.5 } }), "refund-email")).toBeNull();
    expect(m.refund).toHaveBeenCalledWith(row().refId, { method: "wallet", amount: 120.5 });
  });
});
