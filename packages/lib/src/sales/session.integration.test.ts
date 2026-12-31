import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { addCalendarDays, cairoDate } from "../emails/seller-insights.lib";
import { salesFixtures } from "./testing";

/**
 * Employees on the partner site and their invitation (F-202d) against a Postgres with 0250
 * applied. Skipped when TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

// The switch is one row that every suite shares, and the backend sends the email: both are made up here.
type Outcome = "sent" | "not_sent" | "sending" | "unknown";
const world = vi.hoisted(() => ({ open: true, asked: [] as string[], sent: [] as { memberId: string; invitationId: string }[], answer: "sent" as Outcome, onSend: null as null | ((ids: { memberId: string; invitationId: string }) => Promise<void>) }));
vi.mock("../stores/platform-switches.server", async (original) => ({
  ...(await original<object>()),
  isSwitchOn: async (key: string) => {
    world.asked.push(key);
    return world.open;
  },
}));
vi.mock("../orders/notify", async (original) => ({
  ...(await original<object>()),
  sendSalesInvitationEmail: async (input: { memberId: string; invitationId: string }) => {
    world.sent.push(input);
    await world.onSend?.(input);
    return world.answer;
  },
}));

describe.skipIf(!TEST_DATABASE_URL)("employees on the partner site (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let s: typeof import("./server");
  const { makeLogin, makeAdmin, makeEmployee, cleanUp } = salesFixtures(() => d);
  let runner: string;
  const today = cairoDate(new Date());
  const refused = (error: string) => ({ ok: false, error });

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    s = await import("./server");
    runner = (await makeAdmin("sales.manage")).id;
  }, 120_000);
  beforeEach(() => {
    Object.assign(world, { open: true, asked: [], sent: [], answer: "sent", onSend: null });
  });
  afterAll(() => cleanUp(), 120_000);

  async function linked(values: Parameters<typeof makeEmployee>[0] = {}) {
    const { id: userId } = await makeLogin();
    return makeEmployee({ userId, linkedAt: new Date().toISOString(), ...values });
  }

  describe("getTeamMember", () => {
    it("answers who they are, and nothing else of the record", async () => {
      const row = await linked({ role: "manager", phone: "01012345678" });
      expect(await s.getTeamMember(row.userId!)).toEqual({ id: row.id, name: "Mona Ali", role: "manager", status: "active", code: row.referralCode, managerId: null, joinedOn: "2026-01-01", endedOn: null, employed: true });
    });

    it("while the switch is off an employee sees the same as anybody else", async () => {
      const row = await linked();
      world.open = false;
      expect(await s.getTeamMember(row.userId!)).toBeNull();
      expect(world.asked).toEqual(["sales_team_open"]);
    });

    it("somebody who doesn't work here costs one lookup, and no question about the switch", async () => {
      expect(await s.getTeamMember(randomUUID())).toBeNull();
      expect(world.asked).toEqual([]);
    });

    it("a paused person keeps an answer that says so", async () => {
      const row = await linked({ status: "paused" });
      expect(await s.getTeamMember(row.userId!)).toMatchObject({ status: "paused" });
    });

    it("ended 90 days ago: still answered; ended 91 days ago: no access", async () => {
      const last = addCalendarDays(today, -90);
      const recent = await linked({ status: "ended", endedOn: last });
      expect(await s.getTeamMember(recent.userId!)).toMatchObject({ status: "ended", endedOn: last, employed: false });
      const old = await linked({ status: "ended", endedOn: addCalendarDays(today, -91) });
      expect(await s.getTeamMember(old.userId!)).toBeNull();
    });
  });

  const invited = (values: Parameters<typeof makeEmployee>[0] = {}) => makeEmployee({ status: "invited", ...values });
  const revisionOf = async (memberId: string) => {
    const seen = await s.getPerson(runner, memberId);
    return seen.ok ? seen.revision : "";
  };
  const send = async (memberId: string, actorId = runner) => s.sendTeamInvitation(actorId, { memberId, revision: await revisionOf(memberId) });
  const minutesPass = (memberId: string, minutes: number) => d.db.execute(sql`UPDATE sales_invitations SET updated_at = updated_at - make_interval(mins => ${minutes}) WHERE member_id = ${memberId}`);

  describe("sendTeamInvitation", () => {
    const rows = (memberId: string) => d.db.select().from(d.adminAuditLog).where(and(eq(d.adminAuditLog.targetId, memberId), sql`${d.adminAuditLog.action} LIKE 'sales_member_invitation%'`)).orderBy(d.adminAuditLog.createdAt);

    it("the invitation can't be sent twice within ten minutes, and the log holds no address", async () => {
      const { id, email } = await invited();
      expect(await send(id)).toEqual({ ok: true });
      expect(await send(id)).toEqual(refused("sent_recently"));
      expect(world.sent).toEqual([{ memberId: id, invitationId: expect.any(String) }]);
      const log = await rows(id);
      expect(log.map((row) => row.action)).toEqual(["sales_member_invitation_asked", "sales_member_invitation_sent"]);
      expect(JSON.stringify(log)).not.toContain(email);
      await minutesPass(id, 9);
      expect(await send(id)).toEqual(refused("sent_recently"));
      await minutesPass(id, 1);
      expect(await send(id)).toEqual({ ok: true });
      expect(world.sent[1]!.invitationId).not.toBe(world.sent[0]!.invitationId);
    });

    it("two admins at once send one email, and the second hears that it is still being sent", async () => {
      const { id } = await invited();
      let second: unknown;
      world.onSend = async () => {
        world.onSend = null;
        second = await send(id);
      };
      expect(await send(id)).toEqual({ ok: true });
      expect(second).toEqual(refused("still_sending"));
      const other = (await invited()).id;
      const answers = await Promise.all([send(other), send(other)]);
      expect(answers.filter((answer) => answer.ok)).toHaveLength(1);
      expect(world.sent.filter((one) => one.memberId === other)).toHaveLength(1);
    });

    it("one that didn't go out can be sent again at once, under a new id", async () => {
      const { id } = await invited();
      world.answer = "not_sent";
      expect(await send(id)).toEqual(refused("not_sent"));
      world.answer = "sent";
      expect(await send(id)).toEqual({ ok: true });
      expect(await send(id)).toEqual(refused("sent_recently"));
      expect(new Set(world.sent.map((one) => one.invitationId)).size).toBe(2);
      expect((await rows(id)).map((row) => row.action.replace("sales_member_invitation_", ""))).toEqual(["asked", "failed", "asked", "sent"]);
    });

    it("one that may have gone out says so, and waits ten minutes", async () => {
      const { id } = await invited();
      world.answer = "unknown";
      expect(await send(id)).toEqual(refused("maybe_sent"));
      world.answer = "sent";
      expect(await send(id)).toEqual(refused("maybe_sent"));
      expect((await rows(id)).map((row) => row.action).at(-1)).toBe("sales_member_invitation_unknown");
      await minutesPass(id, 10);
      expect(await send(id)).toEqual({ ok: true });
      expect(world.sent[1]!.invitationId).not.toBe(world.sent[0]!.invitationId);
    });

    it("while the backend still sends it, it is never reported as sent", async () => {
      const { id } = await invited();
      world.answer = "sending";
      expect(await send(id)).toEqual(refused("still_sending"));
      expect(await send(id)).toEqual(refused("still_sending"));
      expect(world.sent).toHaveLength(1);
      expect((await rows(id)).map((row) => row.action)).toEqual(["sales_member_invitation_asked"]);
      // Its process died: after ten minutes it can be sent again.
      await minutesPass(id, 10);
      world.answer = "sent";
      expect(await send(id)).toEqual({ ok: true });
    });

    it("a corrected address gets its own email at once, whatever happened to the first", async () => {
      for (const answer of ["sent", "unknown", "not_sent", "sending"] as const) {
        const { id, email } = await invited();
        world.answer = answer;
        await send(id);
        await s.updateMember(runner, { memberId: id, email: `right-${email}` });
        world.answer = "sent";
        expect(await send(id)).toEqual({ ok: true });
        expect(await send(id)).toEqual(refused("sent_recently"));
      }
    });

    it("nobody waits for the email to change the team", async () => {
      const { id } = await invited();
      world.onSend = async () => {
        expect(await s.setMemberStatus(runner, { memberId: id, status: "paused" })).toMatchObject({ ok: true });
      };
      expect(await send(id)).toEqual({ ok: true });
    });

    it("refuses a person somebody saved since the page was opened", async () => {
      const { id, email } = await invited();
      const revision = await revisionOf(id);
      await s.updateMember(runner, { memberId: id, email: `new-${email}` });
      expect(await s.sendTeamInvitation(runner, { memberId: id, revision })).toEqual(refused("changed"));
      expect(world.sent).toEqual([]);
    });

    it("refuses while the switch is off, and sends nothing", async () => {
      const { id } = await invited();
      world.open = false;
      expect(await send(id)).toEqual(refused("team_closed"));
      expect(world.sent).toEqual([]);
      expect(await rows(id)).toEqual([]);
    });

    it("refuses who may not, the admin's own record, and people it isn't for", async () => {
      const { id } = await invited();
      expect(await send(id, (await makeAdmin()).id)).toEqual(refused("not_allowed"));
      const admin = await makeAdmin("sales.manage");
      expect(await send((await invited({ email: admin.email.toLowerCase() })).id, admin.id)).toEqual(refused("own_account"));
      expect(await send((await invited({ status: "ended", endedOn: "2026-02-01" })).id)).toEqual(refused("ended"));
      expect(await send((await linked()).id)).toEqual(refused("has_login"));
      // Their login was deleted: an admin checks the email first (`inviteMemberAgain`).
      expect(await send((await makeEmployee({ linkedAt: new Date().toISOString() })).id)).toEqual(refused("login_deleted"));
      expect(await send(randomUUID())).toEqual(refused("not_found"));
      expect(await send("x")).toEqual(refused("not_found"));
      expect(world.sent).toEqual([]);
    });
  });

  /** Sends the invitation and answers the token of its email, as the backend makes it. */
  async function tokenFor(memberId: string): Promise<string> {
    let token = "";
    world.onSend = async (ids) => {
      const made = await s.makeInvitationToken(ids);
      if (typeof made === "object") token = made.token;
    };
    await send(memberId);
    world.onSend = null;
    expect(token).toMatch(/^[\w-]{43}$/);
    return token;
  }

  describe("makeInvitationToken", () => {
    it("makes one token per invitation, only for the newest one, and saves only its hash", async () => {
      const { id } = await invited();
      const token = await tokenFor(id);
      const [first] = world.sent;
      expect(await s.makeInvitationToken(first!)).toBe("sent");
      const [row] = await d.db.select().from(d.salesInvitations).where(eq(d.salesInvitations.memberId, id));
      expect(JSON.stringify(row)).not.toContain(token);
      expect(Date.parse(row!.expiresAt!) - Date.now()).toBeGreaterThan(13.9 * 86_400_000);
      expect(Date.parse(row!.expiresAt!) - Date.now()).toBeLessThan(14.1 * 86_400_000);
      expect(await s.makeInvitationToken({ memberId: id, invitationId: randomUUID() })).toBe("replaced");
    });

    it("asked twice while the first is still sending: no second token", async () => {
      const { id } = await invited();
      world.answer = "sending";
      world.onSend = async (ids) => {
        expect(await s.makeInvitationToken(ids)).toEqual({ token: expect.any(String) });
        expect(await s.makeInvitationToken(ids)).toBe("sending");
      };
      await send(id);
    });

    it("an address corrected in between gets none: the email would go to the wrong one", async () => {
      const { id, email } = await invited();
      world.onSend = async (ids) => {
        await s.updateMember(runner, { memberId: id, email: `right-${email}` });
        expect(await s.makeInvitationToken(ids)).toBe("replaced");
      };
      await send(id);
    });
  });

  describe("linkAtSignIn", () => {
    /** An address with a login and a record that waits for it. */
    async function waiting({ password = true, confirmed = true, ...values }: { password?: boolean; confirmed?: boolean } & Parameters<typeof makeEmployee>[0] = {}) {
      const login = await makeLogin({ confirmed });
      if (password) await d.db.execute(sql`UPDATE auth.users SET encrypted_password = 'hash' WHERE id = ${login.id}`);
      const { id } = await invited({ email: login.email.toLowerCase(), ...values });
      return { login, id };
    }
    const link = (login: { id: string; email: string }, proof: Parameters<typeof s.linkAtSignIn>[2]) => s.linkAtSignIn(login.id, login.email, proof);

    it("links for a new password, only while the switch is on", async () => {
      const { login, id } = await waiting();
      world.open = false;
      expect(await link(login, "new_password")).toBeNull();
      expect(await s.getSalesMember(login.id)).toBeNull();
      world.open = true;
      expect(await link(login, "new_password")).toMatchObject({ id, status: "active" });
    });

    it("links for Google when the login has no password, which somebody else could know", async () => {
      const google = await waiting({ password: false });
      expect(await link(google.login, "google")).toMatchObject({ id: google.id });
      const both = await waiting();
      expect(await link(both.login, "google")).toBeNull();
      expect(await s.getSalesMember(both.login.id)).toBeNull();
    });

    it("links for the token of the invitation, once", async () => {
      const { login, id } = await waiting();
      const token = await tokenFor(id);
      expect(await link(login, { invitation: "a".repeat(43) })).toBeNull();
      expect(await link(login, { invitation: token })).toMatchObject({ id, status: "active" });
      expect(await d.db.select().from(d.salesInvitations).where(eq(d.salesInvitations.memberId, id))).toEqual([]);
      // Opened again by the same person: they are in already.
      expect(await link(login, { invitation: token })).toMatchObject({ id });
      // Their login is deleted and an admin opens the record again: the old email opens nothing.
      await d.db.execute(sql`DELETE FROM auth.users WHERE id = ${login.id}`);
      await s.inviteMemberAgain(runner, { memberId: id });
      const heir = await makeLogin({ email: login.email });
      expect(await link(heir, { invitation: token })).toBeNull();
    });

    it("a token that is too old, or replaced by a newer invitation, links nothing", async () => {
      const { login, id } = await waiting();
      const first = await tokenFor(id);
      await minutesPass(id, 10);
      const second = await tokenFor(id);
      expect(await link(login, { invitation: first })).toBeNull();
      await d.db.execute(sql`UPDATE sales_invitations SET expires_at = now() - interval '1 second' WHERE member_id = ${id}`);
      expect(await link(login, { invitation: second })).toBeNull();
      expect(await s.getSalesMember(login.id)).toBeNull();
    });

    it("somebody else signed in opens the link: neither of them is linked", async () => {
      const { login, id } = await waiting();
      const token = await tokenFor(id);
      const other = await waiting();
      expect(await link(other.login, { invitation: token })).toBeNull();
      expect(await s.getSalesMember(other.login.id)).toBeNull();
      expect(await link(login, { invitation: token })).toMatchObject({ id });
    });

    it("never links an email that isn't confirmed, or isn't the login's", async () => {
      const { login } = await waiting({ confirmed: false });
      expect(await link(login, "new_password")).toBeNull();
      const other = await makeLogin();
      expect(await s.linkAtSignIn(other.id, login.email, "new_password")).toBeNull();
      expect(await s.getSalesMember(other.id)).toBeNull();
    });

    it("a paused person is linked and stays paused; one who left is not", async () => {
      const paused = await waiting({ status: "paused" });
      expect(await link(paused.login, "new_password")).toMatchObject({ status: "paused" });
      const gone = await waiting({ status: "ended", endedOn: "2026-02-01" });
      expect(await link(gone.login, "new_password")).toBeNull();
    });
  });
});
