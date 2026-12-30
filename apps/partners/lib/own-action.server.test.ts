import { beforeEach, describe, expect, it, vi } from "vitest";

const now = vi.hoisted(() => ({ token: "a" as string | null, supabase: "a" as string | null, partner: null as object | null }));
vi.mock("./auth/session.server", () => ({ sessionUserId: async () => now.token, freshUserId: async () => now.supabase }));
vi.mock("@workspace/lib/partners/server", () => ({ getPartner: async () => now.partner }));
vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));

import { ownAction } from "./own-action.server";

const active = { status: "active", termsAccepted: true };
const run = (options?: Parameters<typeof ownAction>[2]) => ownAction("test", async (id) => ({ done: id }), options);

describe("ownAction", () => {
  beforeEach(() => {
    vi.stubEnv("REDIS_CACHE_URL", "");
    Object.assign(now, { token: "a", supabase: "a", partner: active });
  });

  it("hands over the id of the session", async () => {
    expect(await run()).toEqual({ done: "a" });
  });

  it("refuses without a session, and before joining or after closing", async () => {
    for (const partner of [null, { ...active, termsAccepted: false }, { ...active, status: "closed" }]) {
      now.partner = partner;
      expect(await run({ whenSuspended: "allow" })).toEqual({ error: "signed_out" });
    }
    Object.assign(now, { token: null, partner: active });
    expect(await run()).toEqual({ error: "signed_out" });
  });

  it("a fresh one refuses a session that was signed out elsewhere", async () => {
    now.supabase = null;
    expect(await run()).toEqual({ done: "a" });
    expect(await run({ fresh: true })).toEqual({ error: "signed_out" });
  });

  it("refuses a suspended partner unless the change says it is fine", async () => {
    now.partner = { ...active, status: "suspended" };
    expect(await run()).toEqual({ error: "suspended" });
    expect(await run({ whenSuspended: "allow" })).toEqual({ done: "a" });
  });

  it("answers instead of throwing", async () => {
    expect(await ownAction("test", async () => Promise.reject(new Error("database")))).toEqual({ error: "generic" });
  });
});
