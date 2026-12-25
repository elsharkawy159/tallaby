import type { ClaimedOutboxRow } from "@workspace/db/outbox";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const outbox = vi.hoisted(() => ({
  claimOutbox: vi.fn(),
  finishOutbox: vi.fn(async () => true),
  reclaimStaleOutbox: vi.fn(async () => 0),
  isMissingOutboxTable: vi.fn(() => false),
}));
const log = vi.hoisted(() => vi.fn());
vi.mock("@workspace/db", () => ({ db: {} }));
vi.mock("@workspace/db/log", () => ({ logServerError: log }));
vi.mock("@workspace/db/outbox", () => outbox);
vi.mock("./handlers", () => ({ handleOutboxRow: vi.fn() }));

const { decideOutcome, OUTBOX_CONCURRENCY, OUTBOX_TICK_MS, startDirectOutboxRunner } = await import("./run-outbox");
const { JOB_POLICIES, PermanentJobError } = await import("./outbox.lib");

const row = (values: Partial<ClaimedOutboxRow> = {}): ClaimedOutboxRow => ({
  id: "row-1",
  kind: "order-confirmation-email",
  refId: "order-1",
  sellerId: null,
  storeId: null,
  payload: {},
  attempts: 1,
  claims: 1,
  ...values,
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  outbox.claimOutbox.mockReset().mockResolvedValue([]);
});
afterEach(() => vi.useRealTimers());

describe("decideOutcome", () => {
  const max = JOB_POLICIES["order-confirmation-email"].maxAttempts;

  it("is done, with the reason when nothing was sent", async () => {
    expect(await decideOutcome(row(), async () => null)).toEqual({ status: "done", result: null });
    expect(await decideOutcome(row(), async () => "no_email")).toEqual({ status: "done", result: "no_email" });
  });

  it("tries a failure again, and gives up after the last try", async () => {
    const fail = async () => {
      throw new Error("Resend send failed");
    };
    expect(await decideOutcome(row({ attempts: 1 }), fail)).toMatchObject({ status: "retry", error: "Resend send failed" });
    expect(await decideOutcome(row({ attempts: max }), fail)).toEqual({ status: "failed", error: "Resend send failed" });
  });

  it("never repeats what can't succeed", async () => {
    const wrongStore = async () => {
      throw new PermanentJobError("the order is of another store");
    };
    expect(await decideOutcome(row(), wrongStore)).toMatchObject({ status: "failed" });
    expect(await decideOutcome(row({ kind: "something-newer" }), async () => null)).toMatchObject({ status: "failed" });
  });

  it("stops a row that keeps killing its process, without starting it", async () => {
    const handle = vi.fn(async () => null);
    expect(await decideOutcome(row({ attempts: max + 1 }), handle)).toMatchObject({ status: "failed" });
    expect(handle).not.toHaveBeenCalled();
  });

  it("gives up waiting for a call that hangs", async () => {
    const outcome = decideOutcome(row(), () => new Promise(() => {}));
    await vi.advanceTimersByTimeAsync(JOB_POLICIES["order-confirmation-email"].timeoutSeconds * 1000);
    expect(await outcome).toMatchObject({ status: "retry", error: "timed out after 20 s" });
  });
});

describe("the direct runner", () => {
  it("keeps doing other rows while one hangs, and never takes more than it can start", async () => {
    let release = () => {};
    const hanging = new Promise<string | null>((resolve) => {
      release = () => resolve(null);
    });
    const waiting = Array.from({ length: 12 }, (_, i) => row({ id: `row-${i}` }));
    outbox.claimOutbox.mockImplementation(async (_db: unknown, { limit }: { limit: number }) => {
      expect(limit).toBeLessThanOrEqual(OUTBOX_CONCURRENCY);
      return waiting.splice(0, limit);
    });
    const runner = startDirectOutboxRunner(async (r) => (r.id === "row-0" ? hanging : null));
    await vi.advanceTimersByTimeAsync(OUTBOX_TICK_MS);
    expect(waiting).toHaveLength(0);
    expect(outbox.finishOutbox).toHaveBeenCalledTimes(11);

    let stopped = false;
    const stop = runner.stop().then(() => {
      stopped = true;
    });
    await vi.advanceTimersByTimeAsync(1_000);
    expect(stopped).toBe(false);
    release();
    await stop;
    expect(outbox.finishOutbox).toHaveBeenCalledTimes(12);
  });

  it("looks once a minute, quietly, before the table exists", async () => {
    outbox.isMissingOutboxTable.mockReturnValue(true);
    outbox.reclaimStaleOutbox.mockRejectedValue(new Error("relation does not exist"));
    const runner = startDirectOutboxRunner();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(outbox.reclaimStaleOutbox).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(outbox.reclaimStaleOutbox).toHaveBeenCalledTimes(2);
    expect(log).not.toHaveBeenCalled();
    await runner.stop();
  });

  it("goes on after a pass that failed", async () => {
    outbox.isMissingOutboxTable.mockReturnValue(false);
    outbox.reclaimStaleOutbox.mockResolvedValue(0);
    outbox.claimOutbox.mockRejectedValueOnce(new Error("connection reset")).mockResolvedValueOnce([row()]);
    const runner = startDirectOutboxRunner(async () => null);
    await vi.advanceTimersByTimeAsync(OUTBOX_TICK_MS * 2);
    expect(log).toHaveBeenCalledOnce();
    expect(outbox.finishOutbox).toHaveBeenCalledOnce();
    await runner.stop();
  });
});
