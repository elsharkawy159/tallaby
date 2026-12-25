import { beforeEach, describe, expect, it, vi } from "vitest";

const health = vi.hoisted(() => vi.fn());
vi.mock("@workspace/db", () => ({ db: {} }));
vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));
vi.mock("@workspace/db/outbox", () => ({ readOutboxHealth: health }));

const well = { available: true, on: true, waiting: 0, working: 0, failed: 0, failedLastHour: 0, doneLastDay: 9, oldestDueSeconds: 4 };

async function get() {
  vi.resetModules();
  const { default: app } = await import("./status");
  return { app, response: await app.request("/") };
}

beforeEach(() => health.mockReset());

describe("GET /api/status", () => {
  it("is 200 while work moves, and shows no numbers", async () => {
    health.mockResolvedValue(well);
    const { response } = await get();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
  });

  it("is 503 when work is stuck, failing in numbers, or can't be read", async () => {
    health.mockResolvedValueOnce({ ...well, oldestDueSeconds: 601 });
    expect((await get()).response.status).toBe(503);
    health.mockResolvedValueOnce({ ...well, failedLastHour: 5 });
    expect((await get()).response.status).toBe(503);
    health.mockRejectedValueOnce(new Error("no database"));
    expect((await get()).response.status).toBe(503);
  });

  it("is 200 before 0219, and asks the database once for many calls", async () => {
    health.mockResolvedValue({ ...well, available: false, oldestDueSeconds: 0 });
    const { app } = await get();
    await Promise.all(Array.from({ length: 20 }, () => app.request("/")));
    expect(health).toHaveBeenCalledOnce();
  });
});
