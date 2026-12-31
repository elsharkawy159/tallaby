import { randomUUID } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { addCalendarDays, cairoDate } from "../emails/seller-insights.lib";
import { salesFixtures } from "./testing";

/**
 * Employees on the partner site and their invitation (F-202d) against a Postgres with 0247
 * applied. Skipped when TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

// The switch is one row that every suite shares, and the backend sends the email: both are made up here.
const world = vi.hoisted(() => ({ open: true, asked: [] as string[], sent: [] as { memberId: string; invitationId: string }[], answer: { success: true } as { success: boolean }, onSend: null as null | (() => Promise<void>) }));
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
    await world.onSend?.();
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
    Object.assign(world, { open: true, asked: [], sent: [], answer: { success: true }, onSend: null });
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

  describe("sendTeamInvitation", () => {
    const rows = (memberId: string) => d.db.select().from(d.adminAuditLog).where(and(eq(d.adminAuditLog.targetId, memberId), sql`${d.adminAuditLog.action} LIKE 'sales_member_invitation%'`)).orderBy(desc(d.adminAuditLog.createdAt));
    const invited = (values: Parameters<typeof makeEmployee>[0] = {}) => makeEmployee({ status: "invited", ...values });

    it("the invitation can't be sent twice within ten minutes", async () => {
      const { id, email } = await invited();
      expect(await s.sendTeamInvitation(runner, id)).toEqual({ ok: true });
      expect(await s.sendTeamInvitation(runner, id)).toEqual(refused("sent_recently"));
      expect(world.sent).toEqual([{ memberId: id, invitationId: expect.any(String) }]);
      const log = await rows(id);
      expect(log).toMatchObject([{ action: "sales_member_invitation_sent", actorId: runner }]);
      expect(JSON.stringify(log)).not.toContain(email);

      // The log is append-only, so the clock moves instead.
      const later = await d.db.transaction(async (tx) => {
        await tx.execute(sql`ALTER TABLE admin_audit_log DISABLE TRIGGER USER`);
        await tx.execute(sql`UPDATE admin_audit_log SET created_at = now() - interval '10 minutes 1 second' WHERE target_id = ${id}`);
        await tx.execute(sql`ALTER TABLE admin_audit_log ENABLE TRIGGER USER`);
      }).then(() => s.sendTeamInvitation(runner, id));
      expect(later).toEqual({ ok: true });
      expect(world.sent[1]!.invitationId).not.toBe(world.sent[0]!.invitationId);
    });

    it("two admins at once send one email", async () => {
      const { id } = await invited();
      const answers = await Promise.all([s.sendTeamInvitation(runner, id), s.sendTeamInvitation(runner, id)]);
      expect(answers).toEqual(expect.arrayContaining([{ ok: true }, refused("sent_recently")]));
      expect(world.sent).toHaveLength(1);
    });

    it("one that didn't go out can be tried again at once, under the same id, so it can't arrive twice", async () => {
      const { id } = await invited();
      world.answer = { success: false };
      expect(await s.sendTeamInvitation(runner, id)).toEqual(refused("not_sent"));
      world.answer = { success: true };
      expect(await s.sendTeamInvitation(runner, id)).toEqual({ ok: true });
      expect(await s.sendTeamInvitation(runner, id)).toEqual(refused("sent_recently"));
      expect(new Set(world.sent.map((one) => one.invitationId)).size).toBe(1);
      expect((await rows(id)).map((row) => row.action)).toEqual(["sales_member_invitation_sent", "sales_member_invitation_failed", "sales_member_invitation_sent"]);
    });

    it("nobody waits for the email to change the team", async () => {
      const { id } = await invited();
      world.onSend = async () => {
        expect(await s.setMemberStatus(runner, { memberId: id, status: "paused" })).toMatchObject({ ok: true });
      };
      expect(await s.sendTeamInvitation(runner, id)).toEqual({ ok: true });
    });

    it("refuses while the switch is off, and sends nothing", async () => {
      const { id } = await invited();
      world.open = false;
      expect(await s.sendTeamInvitation(runner, id)).toEqual(refused("team_closed"));
      expect(world.sent).toEqual([]);
      expect(await rows(id)).toEqual([]);
    });

    it("refuses who may not, the admin's own record, and people it isn't for", async () => {
      const { id } = await invited();
      expect(await s.sendTeamInvitation((await makeAdmin()).id, id)).toEqual(refused("not_allowed"));
      const admin = await makeAdmin("sales.manage");
      expect(await s.sendTeamInvitation(admin.id, (await invited({ email: admin.email.toLowerCase() })).id)).toEqual(refused("own_account"));
      expect(await s.sendTeamInvitation(runner, (await invited({ status: "ended", endedOn: "2026-02-01" })).id)).toEqual(refused("ended"));
      expect(await s.sendTeamInvitation(runner, (await linked()).id)).toEqual(refused("has_login"));
      // Their login was deleted: an admin checks the email first (`inviteMemberAgain`).
      expect(await s.sendTeamInvitation(runner, (await makeEmployee({ linkedAt: new Date().toISOString() })).id)).toEqual(refused("login_deleted"));
      expect(await s.sendTeamInvitation(runner, randomUUID())).toEqual(refused("not_found"));
      expect(await s.sendTeamInvitation(runner, "x")).toEqual(refused("not_found"));
      expect(world.sent).toEqual([]);
    });
  });

  describe("linkAtSignIn", () => {
    it("links the record that waits for a confirmed email, only while the switch is on", async () => {
      const login = await makeLogin();
      const { id } = await makeEmployee({ status: "invited", email: login.email.toLowerCase() });
      world.open = false;
      await s.linkAtSignIn(login.id, login.email);
      expect(await s.getSalesMember(login.id)).toBeNull();
      world.open = true;
      await s.linkAtSignIn(login.id, login.email);
      expect(await s.getTeamMember(login.id)).toMatchObject({ id, status: "active" });
    });

    it("never links an email that isn't confirmed, or isn't the login's", async () => {
      const unconfirmed = await makeLogin({ confirmed: false });
      await makeEmployee({ status: "invited", email: unconfirmed.email.toLowerCase() });
      await s.linkAtSignIn(unconfirmed.id, unconfirmed.email);
      expect(await s.getSalesMember(unconfirmed.id)).toBeNull();
      const other = await makeLogin();
      await s.linkAtSignIn(other.id, unconfirmed.email);
      expect(await s.getSalesMember(other.id)).toBeNull();
    });
  });
});
