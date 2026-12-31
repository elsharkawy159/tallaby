import { beforeEach, describe, expect, it, vi } from "vitest";
import { partnerInviteSchema, teamInviteSchema, type InviteErrorCode, type InviteSender } from "@workspace/lib/sales/invites";

const now = vi.hoisted(() => ({ user: "a" as string | null, partner: null as object | null, member: null as object | null, refuse: null as string | null }));
const calls = vi.hoisted(() => ({ createInvite: vi.fn(), cancelInvite: vi.fn() }));
vi.mock("@/lib/auth/session.server", () => ({ sessionUserId: async () => now.user, freshUserId: async () => now.user }));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));
vi.mock("@workspace/lib/partners/server", () => ({ getPartner: async () => now.partner }));
vi.mock("@workspace/lib/sales/server", () => ({ getTeamMember: async () => now.member, ...calls }));

import { refresh } from "next/cache";
import { cancelMerchantInvite, cancelTeamInvite, inviteMerchant, inviteMerchantAsTeam } from "./invites";

const partner = { status: "active", termsAccepted: true };
const member = { id: "member-1", role: "specialist", status: "active" };
const email = { channel: "email" as const, email: "shop@example.test", locale: "ar" as const };
const fromTeam = { email: "shop@example.test", locale: "ar" as const };

describe("inviting a merchant", () => {
  beforeEach(() => {
    vi.stubEnv("REDIS_CACHE_URL", "");
    vi.clearAllMocks();
    // The real schemas decide what is let in, as in createInvite.
    calls.createInvite.mockImplementation(async (sender: InviteSender, input: unknown) => {
      const read = (sender.kind === "partner" ? partnerInviteSchema : teamInviteSchema).safeParse(input);
      if (!read.success) return { ok: false, error: "invalid", fields: read.error.issues.map(({ path }) => path.join(".")) };
      return now.refuse ? { ok: false, error: now.refuse } : { ok: true, inviteId: "secret-id" };
    });
    calls.cancelInvite.mockResolvedValue({ ok: true });
    Object.assign(now, { user: "a", partner, member, refuse: null });
  });

  it("the sender comes from the session, an id in the input is refused", async () => {
    expect(await inviteMerchant(email)).toEqual({ error: null });
    expect(calls.createInvite).toHaveBeenLastCalledWith({ kind: "partner", id: "a" }, email);
    expect(await inviteMerchantAsTeam(fromTeam)).toEqual({ error: null });
    expect(calls.createInvite).toHaveBeenLastCalledWith({ kind: "employee", id: "member-1" }, fromTeam);
    for (const extra of [{ senderId: "b" }, { sender: { kind: "employee", id: "b" } }, { id: "b" }, { partnerId: "b" }]) {
      expect(await inviteMerchant({ ...email, ...extra })).toMatchObject({ error: "invalid" });
      expect(await inviteMerchantAsTeam({ ...fromTeam, ...extra })).toMatchObject({ error: "invalid" });
    }
    expect(new Set(calls.createInvite.mock.calls.map(([sender]) => sender.id))).toEqual(new Set(["a", "member-1"]));
  });

  it("the page never gets the id of what was saved", async () => {
    expect(JSON.stringify([await inviteMerchant(email), await inviteMerchantAsTeam(fromTeam)])).not.toContain("secret-id");
  });

  it("a suspended partner and a paused employee can't invite or cancel", async () => {
    now.partner = { ...partner, status: "suspended" };
    now.member = { ...member, status: "paused" };
    expect([await inviteMerchant(email), await cancelMerchantInvite("x")]).toEqual([{ error: "suspended" }, { error: "suspended" }]);
    expect([await inviteMerchantAsTeam(fromTeam), await cancelTeamInvite("x")]).toEqual([{ error: "team_paused" }, { error: "team_paused" }]);
    expect([calls.createInvite, calls.cancelInvite].flatMap((call) => call.mock.calls)).toEqual([]);
  });

  it("nobody invites signed out, or as an employee they aren't", async () => {
    now.member = null;
    expect(await inviteMerchantAsTeam(fromTeam)).toEqual({ error: "team_closed" });
    now.user = null;
    expect([await inviteMerchant(email), await inviteMerchantAsTeam(fromTeam)]).toEqual([{ error: "signed_out" }, { error: "signed_out" }]);
    expect(calls.createInvite).not.toHaveBeenCalled();
  });

  it("a refusal never takes the open window away: it says why first", async () => {
    for (const reason of ["not_open", "not_allowed", "works_here", "invited_recently"] satisfies InviteErrorCode[]) {
      now.refuse = reason;
      expect([await inviteMerchant(email), await inviteMerchantAsTeam(fromTeam)]).toEqual([{ error: reason }, { error: reason }]);
    }
    calls.cancelInvite.mockResolvedValue({ ok: false, error: "not_open_invite" });
    expect(await cancelMerchantInvite("x")).toEqual({ error: "not_open_invite" });
    expect(refresh).not.toHaveBeenCalled();
    now.refuse = null;
    await inviteMerchant(email);
    expect(refresh, "the list has one more").toHaveBeenCalledTimes(1);
  });

  it("a partner never hears an answer that is for employees", async () => {
    for (const reason of ["already_on_tallaby", "team_invited", "opted_out", "bounced"] satisfies InviteErrorCode[]) {
      now.refuse = reason;
      expect(await inviteMerchant(email)).toEqual({ error: "generic" });
      expect(await inviteMerchantAsTeam(fromTeam)).toEqual({ error: reason });
    }
  });

  it("cancels only for who is signed in", async () => {
    expect([await cancelMerchantInvite("x"), await cancelTeamInvite("x")]).toEqual([{ error: null }, { error: null }]);
    expect(calls.cancelInvite.mock.calls).toEqual([
      [{ kind: "partner", id: "a" }, "x"],
      [{ kind: "employee", id: "member-1" }, "x"],
    ]);
    calls.cancelInvite.mockResolvedValue({ ok: false, error: "not_open_invite" });
    expect(await cancelMerchantInvite("x")).toEqual({ error: "not_open_invite" });
  });

  it("stops after sixty tries in ten minutes, each account by itself", async () => {
    now.user = "many";
    for (let index = 0; index < 60; index++) expect(await inviteMerchant(email)).toEqual({ error: null });
    expect(await inviteMerchant(email)).toEqual({ error: "rate_limited" });
    now.user = "other";
    expect(await inviteMerchant(email)).toEqual({ error: null });
  });
});
