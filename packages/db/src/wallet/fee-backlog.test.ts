import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The fee-on-delivery backlog runner (owner, 2026-12-01) without a database:
 * the selection query and the per-order charge are fakes. The real query runs
 * in fee-backlog.integration.test.ts.
 */

const mocks = vi.hoisted(() => ({
  switchState: { on: false, changedAt: "2026-12-01T10:00:00.000Z" as string | null },
  charge: vi.fn(async (_tx: unknown, _orderId: string, _window: unknown) => 1),
}));

vi.mock("./fee-switch", () => ({ readFeeOnDeliverySwitch: vi.fn(async () => mocks.switchState) }));
vi.mock("./credit-seller-on-delivery", () => ({ chargeBacklogOrderFee: mocks.charge }));
vi.mock("../log", () => ({ logServerError: vi.fn() }));

import { logServerError } from "../log";
import { chargeFeeOnDeliveryBacklog } from "./fee-backlog";

const WINDOW = { from: "2026-11-26T20:28:50.000Z", to: "2026-12-01T10:00:00.000Z" };

const row = (n: number, status = "delivered", parts = 1) => ({
  id: `order-${n}`,
  created_at: `2026-11-27 00:00:0${n}+00`,
  status,
  parts,
  fee_cents: 3 * parts,
  inactive_parts: 0,
});

function fakeDb(pages: Array<Array<ReturnType<typeof row>>>) {
  const queue = [...pages];
  const q = {
    execute: vi.fn(async () => queue.shift() ?? []),
    transaction: vi.fn(async (fn: (tx: unknown) => unknown) => fn({})),
  };
  return q as unknown as Parameters<typeof chargeFeeOnDeliveryBacklog>[0] & typeof q;
}

beforeEach(() => {
  mocks.switchState = { on: false, changedAt: "2026-12-01T10:00:00.000Z" };
  mocks.charge.mockReset();
  mocks.charge.mockResolvedValue(1);
  vi.mocked(logServerError).mockClear();
});

describe("chargeFeeOnDeliveryBacklog", () => {
  it("refuses to read or charge anything while the switch is still on", async () => {
    mocks.switchState = { on: true, changedAt: "2026-11-26T20:28:50.000Z" };
    const q = fakeDb([[row(1)]]);
    const result = await chargeFeeOnDeliveryBacklog(q, { window: WINDOW, dryRun: false });
    expect(result.refusedSwitchOn).toBe(true);
    expect(result.plan.total.orders).toBe(0);
    expect(q.execute).not.toHaveBeenCalled();
    expect(mocks.charge).not.toHaveBeenCalled();
  });

  it("is a dry run by default: counts per status, no transaction, no charge", async () => {
    const q = fakeDb([[row(1), row(2, "cancelled", 2), row(3)]]);
    const result = await chargeFeeOnDeliveryBacklog(q, { window: WINDOW });
    expect(result.dryRun).toBe(true);
    expect(result.plan.byStatus).toEqual({
      cancelled: { orders: 1, entries: 2, usdCents: 6, inactiveWalletEntries: 0 },
      delivered: { orders: 2, entries: 2, usdCents: 6, inactiveWalletEntries: 0 },
    });
    expect(result.plan.total).toEqual({ orders: 3, entries: 4, usdCents: 12, inactiveWalletEntries: 0 });
    expect(q.transaction).not.toHaveBeenCalled();
    expect(mocks.charge).not.toHaveBeenCalled();
    expect(result).toMatchObject({ charged: 0, entries: 0, unchanged: 0, failed: 0 });
  });

  it("applies each order in its own transaction with the window, and counts the outcome", async () => {
    mocks.charge.mockResolvedValueOnce(2).mockResolvedValueOnce(0).mockResolvedValueOnce(1);
    const q = fakeDb([[row(1), row(2), row(3)]]);
    const result = await chargeFeeOnDeliveryBacklog(q, { window: WINDOW, dryRun: false });
    expect(result).toMatchObject({ refusedSwitchOn: false, dryRun: false, charged: 2, entries: 3, unchanged: 1, failed: 0 });
    expect(q.transaction).toHaveBeenCalledTimes(3);
    expect(mocks.charge.mock.calls.map((c) => [c[1], c[2]])).toEqual([
      ["order-1", WINDOW],
      ["order-2", WINDOW],
      ["order-3", WINDOW],
    ]);
  });

  it("logs a failed order as [fee] and goes on with the rest", async () => {
    mocks.charge.mockRejectedValueOnce(new Error("wallet")).mockResolvedValueOnce(1);
    const q = fakeDb([[row(1), row(2)]]);
    const result = await chargeFeeOnDeliveryBacklog(q, { window: WINDOW, dryRun: false });
    expect(result).toMatchObject({ charged: 1, failed: 1 });
    expect(logServerError).toHaveBeenCalledWith("fee", "backlog fee failed", { orderId: "order-1" }, expect.any(Error));
  });

  it("pages through full batches until a short page", async () => {
    const q = fakeDb([[row(1), row(2)], [row(3), row(4)], [row(5)]]);
    const result = await chargeFeeOnDeliveryBacklog(q, { window: WINDOW, dryRun: false, batchSize: 2 });
    expect(result.plan.total.orders).toBe(5);
    expect(result.charged).toBe(5);
    expect(q.execute).toHaveBeenCalledTimes(3);
  });
});
