import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthUnreachable } from "./auth/unreachable.lib";

const now = vi.hoisted(() => ({ token: "a" as string | null, supabase: "a" as string | null, partner: null as object | null, outage: false }));
vi.mock("./auth/session.server", () => {
  const read = (key: "token" | "supabase") => async () => {
    if (now.outage) throw new AuthUnreachable();
    return now[key];
  };
  return { sessionUserId: read("token"), freshUserId: read("supabase") };
});
vi.mock("@workspace/lib/partners/server", () => ({ getPartner: async () => now.partner }));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));

import { ownAction } from "./own-action.server";

const active = { status: "active", termsAccepted: true };
const run = (options?: Parameters<typeof ownAction>[2]) => ownAction("test", async (id) => ({ done: id }), options);

describe("ownAction", () => {
  beforeEach(() => {
    vi.stubEnv("REDIS_CACHE_URL", "");
    Object.assign(now, { token: "a", supabase: "a", partner: active, outage: false });
  });

  it("hands over the id of the session", async () => {
    expect(await run()).toEqual({ done: "a" });
  });

  it("refuses without a session, before joining and after closing", async () => {
    for (const partner of [null, { ...active, termsAccepted: false }]) {
      now.partner = partner;
      expect(await run({ whenSuspended: "allow" })).toEqual({ error: "signed_out" });
    }
    // Closing clears the terms.
    now.partner = { status: "closed", termsAccepted: false };
    expect(await run({ whenSuspended: "allow" })).toEqual({ error: "closed" });
    Object.assign(now, { token: null, partner: active });
    expect(await run()).toEqual({ error: "signed_out" });
  });

  it("a fresh one refuses a session that was signed out elsewhere", async () => {
    now.supabase = null;
    expect(await run()).toEqual({ done: "a" });
    expect(await run({ fresh: true })).toEqual({ error: "signed_out" });
  });

  it("says it couldn't check when Supabase can't be asked", async () => {
    now.outage = true;
    for (const fresh of [true, false]) expect(await run({ fresh })).toEqual({ error: "unavailable" });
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
