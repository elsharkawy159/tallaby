import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const cleanUp = vi.hoisted(() => vi.fn());
vi.mock("@workspace/chat-agent/cleanup", () => ({ cleanUpStoreChat: cleanUp }));

import { GET, POST } from "./route";

const request = (secret = "") => new Request("https://dashboard.tallaby.com/api/cron/store-chat-cleanup", { headers: { authorization: `Bearer ${secret}` } });

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", "cron-only");
  cleanUp.mockReset();
});
afterEach(() => vi.unstubAllEnvs());

describe("Tallaby Chat's daily job (F-206b)", () => {
  it("refuses a wrong or missing secret", async () => {
    expect((await GET(request("wrong"))).status).toBe(401);
    vi.stubEnv("CRON_SECRET", "");
    expect((await POST(request(""))).status).toBe(401);
    expect(cleanUp).not.toHaveBeenCalled();
  });

  it("answers with counts, is quiet before the migration, and reports any other error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const counts = { givenBack: 1, chats: 2, claims: 3 };
    cleanUp.mockResolvedValueOnce(counts);
    expect(await (await GET(request("cron-only"))).json()).toEqual(counts);
    cleanUp.mockRejectedValueOnce(Object.assign(new Error("query failed"), { cause: { code: "42P01" } }));
    expect(await (await GET(request("cron-only"))).json()).toEqual({ reason: "migration_missing" });
    cleanUp.mockRejectedValueOnce(new Error("boom"));
    expect((await GET(request("cron-only"))).status).toBe(500);
  });
});
