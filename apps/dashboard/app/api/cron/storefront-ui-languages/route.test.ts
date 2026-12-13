import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const runStorefrontUiFill = vi.hoisted(() => vi.fn());
vi.mock("@/lib/stores/storefront-ui-fill.server", () => ({ runStorefrontUiFill }));

import { GET, POST } from "./route";

const request = (secret = "") =>
  new Request("https://dashboard.tallaby.com/api/cron/storefront-ui-languages", {
    headers: { authorization: `Bearer ${secret}` },
  });

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", "cron-only");
  runStorefrontUiFill.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("storefront UI languages cron", () => {
  it("rejects a wrong or missing secret before running anything", async () => {
    expect((await GET(request("wrong"))).status).toBe(401);
    expect((await POST(request())).status).toBe(401);
    vi.stubEnv("CRON_SECRET", "");
    expect((await GET(request(""))).status).toBe(401);
    expect(runStorefrontUiFill).not.toHaveBeenCalled();
  });

  it("runs one fill within 250 s and answers its summary", async () => {
    const summary = { status: "ready", locale: "fr", sent: 10, written: 10, skipped: 0, calls: 1 };
    runStorefrontUiFill.mockResolvedValueOnce(summary);
    const response = await GET(request("cron-only"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(summary);
    expect(runStorefrontUiFill).toHaveBeenCalledWith({ budgetMs: 250_000 });
  });

  it("answers 500 when the run throws", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    runStorefrontUiFill.mockRejectedValueOnce(new Error("boom"));
    expect((await GET(request("cron-only"))).status).toBe(500);
  });
});
