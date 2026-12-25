import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const log = vi.hoisted(() => vi.fn());
vi.mock("../log", () => ({ logServerError: log }));

const { enqueueOutbox, isInOutbox, resetOutboxBackoffForTests } = await import("./outbox.server");
const { outboxDedupeKey } = await import("./outbox.types");

const ORDER = "11111111-1111-4111-8111-111111111111";
const LINK_A = "aaaaaaaa-0000-4000-8000-000000000000";
const LINK_B = "bbbbbbbb-0000-4000-8000-000000000000";

type Tx = Parameters<typeof enqueueOutbox>[0];

/** A transaction whose statements answer from `replies`, in order; an Error is thrown. */
function fakeTx(...replies: (unknown[] | Error)[]) {
  const execute = vi.fn(async () => {
    const reply = replies.shift() ?? [];
    if (reply instanceof Error) throw reply;
    return reply;
  });
  const transaction = vi.fn(async (work: (tx: unknown) => Promise<unknown>) => work({ execute }));
  return { tx: { execute, transaction } as unknown as Tx, execute, transaction };
}

const missingTable = () => Object.assign(new Error("Failed query"), { cause: { code: "42P01" } });

beforeEach(() => {
  resetOutboxBackoffForTests();
  log.mockClear();
});
afterEach(() => vi.useRealTimers());

describe("outboxDedupeKey", () => {
  it("is one name per order and kind, and per event where an order has several", () => {
    expect(outboxDedupeKey({ kind: "order-confirmation-email", refId: ORDER })).toBe(`order-confirmation-email:${ORDER}`);
    const shipped = outboxDedupeKey({ kind: "order-whatsapp", refId: ORDER, payload: { event: "order_shipped" } });
    const placed = outboxDedupeKey({ kind: "order-whatsapp", refId: ORDER, payload: { event: "order_placed" } });
    expect(shipped).not.toBe(placed);
  });

  it("names one set of download links whatever their order", () => {
    const key = (digitalOrderIds: string[]) => outboxDedupeKey({ kind: "digital-delivery-email", refId: ORDER, payload: { digitalOrderIds } });
    expect(key([LINK_A, LINK_B])).toBe(key([LINK_B, LINK_A]));
    expect(key([LINK_A])).not.toBe(key([LINK_B]));
  });
});

describe("enqueueOutbox", () => {
  const job = { kind: "order-confirmation-email", refId: ORDER } as const;

  it("writes nothing while the switch is off or has no row", async () => {
    for (const rows of [[], [{ enabled: false }], [{ enabled: null }]]) {
      const { tx, execute, transaction } = fakeTx(rows);
      expect(await enqueueOutbox(tx, [job])).toBe(false);
      expect(execute).toHaveBeenCalledOnce();
      expect(transaction).not.toHaveBeenCalled();
    }
    expect(log).not.toHaveBeenCalled();
  });

  it("writes in a savepoint once the switch is on", async () => {
    const { tx, execute, transaction } = fakeTx([{ enabled: true }], []);
    expect(await enqueueOutbox(tx, [job])).toBe(true);
    expect(transaction).toHaveBeenCalledOnce();
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it("answers false instead of failing the caller's transaction", async () => {
    const { tx } = fakeTx([{ enabled: true }], new Error("disk full"));
    expect(await enqueueOutbox(tx, [job])).toBe(false);
    expect(log).toHaveBeenCalledOnce();
  });

  it("stops asking for a minute when the table isn't there yet", async () => {
    vi.useFakeTimers();
    expect(await enqueueOutbox(fakeTx([{ enabled: true }], missingTable()).tx, [job])).toBe(false);
    const quiet = fakeTx([{ enabled: true }], []);
    expect(await enqueueOutbox(quiet.tx, [job])).toBe(false);
    expect(quiet.execute).not.toHaveBeenCalled();
    expect(await isInOutbox(quiet.tx, job)).toBe(false);
    vi.advanceTimersByTime(61_000);
    expect(await enqueueOutbox(fakeTx([{ enabled: true }], []).tx, [job])).toBe(true);
  });
});
