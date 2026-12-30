import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeReceiver } from "./send.testing";

/** The worker's decisions without a database; webhooks.integration.test.ts runs the real queries. */
const state = vi.hoisted(() => ({
  execute: [] as unknown[],
  statements: [] as unknown[],
  updates: [] as Record<string, unknown>[],
  data: {} as Record<string, unknown> | null | Error,
}));

vi.mock("@workspace/db", async () => {
  const orm = await import("drizzle-orm");
  const schema = await import("@workspace/db/schema");
  const update = () => ({
    set: (values: Record<string, unknown>) => {
      state.updates.push(values);
      const where = Object.assign(Promise.resolve([]), { returning: async () => [{ failingSince: null }] });
      return { where: () => where };
    },
  });
  return {
    ...orm,
    ...schema,
    db: {
      execute: async (statement: unknown) => {
        state.statements.push(statement);
        const next = state.execute.shift() ?? [];
        if (next instanceof Error) throw next;
        return next;
      },
      update,
    },
  };
});
vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));
vi.mock("./payload.server", () => ({
  buildWebhookData: async () => {
    if (state.data instanceof Error) throw state.data;
    return state.data;
  },
}));

const { claimWebhookEvents, dispatchWebhookEvents } = await import("./worker.server");
const { encryptWebhookSecret } = await import("./webhooks.server");

const STORE = "11111111-1111-4111-8111-111111111111";
const HOOK = "22222222-2222-4222-8222-222222222222";
const ORDER = "33333333-3333-4333-8333-333333333333";
const sqlOf = (statement: unknown) => new PgDialect().sqlToQuery(statement as SQL).sql.replace(/\s+/g, " ");

const claimed = (values: object = {}) => ({
  id: "44444444-4444-4444-8444-444444444444",
  webhook_id: HOOK,
  seller_id: "55555555-5555-4555-8555-555555555555",
  store_id: STORE,
  type: "order.created",
  resource_id: ORDER,
  data: null,
  attempts: 1,
  created_at: "2026-12-03 09:30:00.123456+00",
  url: "https://hooks.example.com/in",
  secret_encrypted: encryptWebhookSecret("s", STORE, HOOK),
  include_customer: false,
  store_deleted: false,
  seller_status: "approved",
  webhook_created_at: "2027-03-01 09:00:00+00",
  plan: "pro",
  plan_expires_at: null,
  plan_grace_until: null,
  ...values,
});

beforeEach(() => {
  process.env.INTEGRATIONS_ENCRYPTION_KEY = "ab".repeat(32);
  state.execute = [];
  state.statements = [];
  state.updates = [];
  state.data = { id: ORDER };
});

describe("claiming", () => {
  it("locks due rows with SKIP LOCKED, a few per seller, orders first, only of webhooks that are on", async () => {
    await claimWebhookEvents();
    const sql = sqlOf(state.statements[0]);
    expect(sql).toContain("FOR UPDATE SKIP LOCKED");
    expect(sql).toContain("w.disabled_at IS NULL");
    expect(sql).toContain("e.status = 'pending' AND e.next_attempt_at <= now()");
    expect(sql).toContain("attempts = e.attempts + 1");
    expect(sql).toContain("PARTITION BY seller_id ORDER BY is_product");
    expect(sql).toMatch(/ORDER BY place, is_product/);
  });

  it("takes rows of a dead process back before it claims", async () => {
    state.execute = [[{ id: "x" }], []];
    expect(await dispatchWebhookEvents()).toMatchObject({ available: true, requeued: 1, claimed: 0 });
    expect(sqlOf(state.statements[0])).toMatch(/status = 'sending' AND claimed_at < now\(\)/);
  });

  it("does nothing before migration 0198, and survives a broken database", async () => {
    state.execute = [Object.assign(new Error("Failed query"), { cause: { code: "42P01" } })];
    expect(await dispatchWebhookEvents()).toMatchObject({ available: false, claimed: 0 });
    state.execute = [new Error("down")];
    expect(await dispatchWebhookEvents()).toMatchObject({ available: true, claimed: 0 });
  });
});

describe("many at once", () => {
  const rows = (count: number, seller: string) => Array.from({ length: count }, (_, i) => claimed({ id: `${seller}-${i}`, seller_id: seller }));

  it("sends a whole pass at the same time, so slow receivers cost one time limit and not many", async () => {
    const receiver = fakeReceiver();
    receiver.status = "hang";
    state.execute = [[], Array.from({ length: 10 }, (_, i) => rows(5, `seller${i}`)).flat()];
    const started = Date.now();
    const pass = await dispatchWebhookEvents({ ...receiver.transport, timeoutMs: 150 });
    expect(pass.retried).toBe(50);
    expect(Date.now() - started).toBeLessThan(600);
  });

  it("says when to start again at once: a full pass, or a seller who used all their places", async () => {
    const more = async (list: unknown[]) => {
      state.execute = [[], list];
      return (await dispatchWebhookEvents(fakeReceiver().transport)).more;
    };
    expect(await more([])).toBe(false);
    expect(await more(rows(4, "a"))).toBe(false);
    expect(await more(rows(5, "a"))).toBe(true);
    expect(await more(Array.from({ length: 50 }, (_, i) => rows(1, `s${i}`)).flat())).toBe(true);
  });
});

describe("sending", () => {
  const run = async (row: object, receiver = fakeReceiver()) => {
    state.execute = [[], [claimed(row)]];
    return { pass: await dispatchWebhookEvents(receiver.transport), receiver };
  };

  it("posts the payload with the event's own id and time", async () => {
    const { pass, receiver } = await run({});
    expect(pass.delivered).toBe(1);
    expect(JSON.parse(receiver.requests[0]!.body)).toEqual({
      id: "44444444-4444-4444-8444-444444444444",
      type: "order.created",
      createdAt: "2026-12-03T09:30:00.123Z",
      storeId: STORE,
      data: { id: ORDER },
    });
    expect(state.updates[0]).toMatchObject({ status: "delivered", responseStatus: 200 });
  });

  it("sends nothing for a deleted store, a blocked seller or an item that is gone", async () => {
    for (const row of [{ store_deleted: true }, { seller_status: "suspended" }, { seller_status: null }]) {
      const { pass, receiver } = await run(row);
      expect(pass.skipped).toBe(1);
      expect(receiver.requests).toHaveLength(0);
    }
    state.data = null;
    expect((await run({})).pass.skipped).toBe(1);
  });

  it("drops the events of a plan without webhooks (F-204), but not of a webhook from before the locks", async () => {
    const receiver = fakeReceiver();
    const ended = { plan: "pro", plan_expires_at: "2020-01-01 00:00:00+00", plan_grace_until: "2020-01-08 00:00:00+00" };
    for (const plan of [{ plan: "free" }, { plan: "basic" }, ended]) {
      state.execute = [[], [claimed(plan)]];
      expect(await dispatchWebhookEvents(receiver.transport)).toMatchObject({ skipped: 1, delivered: 0 });
      expect(state.updates.at(-1)).toMatchObject({ status: "skipped", error: "plan_required" });
    }
    expect(receiver.requests).toHaveLength(0);
    state.execute = [[], [claimed({ plan: "free", webhook_created_at: "2026-12-01 09:00:00+00" })]];
    expect(await dispatchWebhookEvents(receiver.transport)).toMatchObject({ delivered: 1 });
  });

  it("retries a failed answer, and fails for good after the 7th try", async () => {
    expect((await run({}, fakeReceiver({ status: 500 }))).pass).toMatchObject({ retried: 1, failed: 0 });
    state.updates = [];
    expect((await run({ attempts: 7 }, fakeReceiver({ status: 500 }))).pass).toMatchObject({ retried: 0, failed: 1 });
    expect(state.updates[0]).toMatchObject({ status: "failed", error: "http_error" });
  });

  it("doesn't blame the webhook for a fault of ours", async () => {
    state.data = new Error("database");
    const { pass, receiver } = await run({});
    expect(pass.retried).toBe(1);
    expect(receiver.requests).toHaveLength(0);
    // Only the event changes, not the webhook's failing_since.
    expect(state.updates).toHaveLength(1);
    expect(state.updates[0]).toMatchObject({ error: "internal" });
  });
});
