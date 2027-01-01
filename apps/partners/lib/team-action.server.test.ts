import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthUnreachable } from "./auth/unreachable.lib";

const now = vi.hoisted(() => ({ user: "login" as string | null, outage: false, member: null as object | null }));
vi.mock("./auth/session.server", () => ({
  freshUserId: async () => {
    if (now.outage) throw new AuthUnreachable();
    return now.user;
  },
  sessionUserId: async () => {
    throw new Error("an employee's action asks Supabase");
  },
}));
vi.mock("@workspace/lib/partners/server", () => ({ getPartner: async () => null }));
vi.mock("@workspace/lib/sales/server", () => ({ getTeamMember: async () => now.member }));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));

import { refresh } from "next/cache";
import { teamAction } from "./team-action.server";

const active = { id: "member", role: "specialist", status: "active" };
const run = () => teamAction("test", "invites.send", async (id, login) => ({ done: id, login }));

describe("teamAction", () => {
  beforeEach(() => {
    vi.stubEnv("REDIS_CACHE_URL", "");
    vi.clearAllMocks();
    Object.assign(now, { user: "login", outage: false, member: active });
  });

  it("hands over the id of the session's record, and the login beside it", async () => {
    expect(await run()).toEqual({ done: "member", login: "login" });
  });

  it.each([
    ["signed_out", { user: null }],
    ["unavailable", { outage: true }],
    // Never on the team, or its switch is off: one answer.
    ["team_closed", { member: null }],
    ["team_paused", { member: { ...active, status: "paused" } }],
    ["team_closed", { member: { ...active, status: "ended" } }],
  ])("answers %s", async (error, state) => {
    Object.assign(now, state);
    expect(await run()).toEqual({ error });
    // A paused person's page says why; a closed one is gone, so the words come first.
    expect(vi.mocked(refresh).mock.calls.length).toBe(error === "team_paused" ? 1 : 0);
  });

  it("answers instead of throwing", async () => {
    expect(await teamAction("test", "invites.send", async () => Promise.reject(new Error("database")))).toEqual({ error: "generic" });
  });
});
