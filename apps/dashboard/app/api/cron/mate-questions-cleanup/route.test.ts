import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@workspace/db", () => ({
  db: { execute },
  sql: (strings: TemplateStringsArray, ...values: unknown[]) => ({ strings, values }),
}));

import { MATE_CLEANUP_BATCH, MATE_CLEANUP_MAX_BATCHES } from "@/lib/mate/mate-cleanup.server";
import { GET, POST } from "./route";

const request = (secret = "") =>
  new Request("https://dashboard.tallaby.com/api/cron/mate-questions-cleanup", {
    headers: { authorization: `Bearer ${secret}` },
  });

const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: String(i) }));

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", "cron-only");
  execute.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("mate questions cleanup cron", () => {
  it("rejects a wrong or missing secret before touching the database", async () => {
    expect((await GET(request("wrong"))).status).toBe(401);
    expect((await POST(request())).status).toBe(401);
    vi.stubEnv("CRON_SECRET", "");
    expect((await GET(request(""))).status).toBe(401);
    expect(execute).not.toHaveBeenCalled();
  });

  it("answers migration_missing when 0204 is not applied", async () => {
    execute.mockRejectedValueOnce(Object.assign(new Error("query failed"), { cause: { code: "42P01" } }));
    const response = await GET(request("cron-only"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ deleted: 0, reason: "migration_missing" });
  });

  it("deletes in batches until a short batch", async () => {
    execute.mockResolvedValueOnce(rows(MATE_CLEANUP_BATCH)).mockResolvedValueOnce(rows(12));
    expect(await (await GET(request("cron-only"))).json()).toEqual({ deleted: MATE_CLEANUP_BATCH + 12 });
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it("stops at the batch cap", async () => {
    execute.mockResolvedValue(rows(MATE_CLEANUP_BATCH));
    expect(await (await GET(request("cron-only"))).json()).toEqual({ deleted: MATE_CLEANUP_BATCH * MATE_CLEANUP_MAX_BATCHES });
    expect(execute).toHaveBeenCalledTimes(MATE_CLEANUP_MAX_BATCHES);
  });

  it("answers 500 on any other error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    execute.mockRejectedValueOnce(Object.assign(new Error("boom"), { code: "57014" }));
    expect((await GET(request("cron-only"))).status).toBe(500);
  });
});
