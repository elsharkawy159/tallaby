import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/push/push-alerts.server", () => ({ dispatchSellerPushes: vi.fn(async () => ({ enabled: true })) }));
vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));

import { POST } from "./route";

const CRON = "short-cron";
const DISPATCH = "d".repeat(64);

function call(token: string | null) {
  return POST(
    new NextRequest("https://dashboard.tallaby.com/api/cron/seller-push", {
      method: "POST",
      headers: token ? { authorization: `Bearer ${token}` } : {},
    }),
  );
}

describe("seller-push dispatcher auth", () => {
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", CRON);
    vi.stubEnv("SELLER_PUSH_DISPATCH_SECRET", DISPATCH);
  });
  afterEach(() => vi.unstubAllEnvs());

  it("accepts the cron secret, whatever its length (unchanged)", async () => {
    expect((await call(CRON)).status).toBe(200);
  });

  it("accepts the database trigger's dispatch secret", async () => {
    expect((await call(DISPATCH)).status).toBe(200);
  });

  it("refuses a missing or wrong token", async () => {
    expect((await call(null)).status).toBe(401);
    expect((await call("nope")).status).toBe(401);
  });

  it("ignores a dispatch secret shorter than 32 characters", async () => {
    vi.stubEnv("SELLER_PUSH_DISPATCH_SECRET", "too-short");
    expect((await call("too-short")).status).toBe(401);
  });

  it("refuses everything when no secret is set", async () => {
    vi.stubEnv("CRON_SECRET", "");
    vi.stubEnv("SELLER_PUSH_DISPATCH_SECRET", "");
    expect((await call("")).status).toBe(401);
  });
});
