import { randomInt, randomUUID } from "node:crypto";
import { inspect } from "node:util";
import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { addCalendarDays, cairoDate } from "../../emails/seller-insights.lib";
import { salesFixtures } from "../testing";
import { hashOf } from "../token.server";
import { HAND_STATUSES, type LeadStatus, type LeadViewer } from "./leads.lib";

/** Leads and who may reach them (F-202d, 0258), with real rows. Skipped when TEST_DATABASE_URL is unset. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

const open = vi.hoisted(() => ({ team: true }));
vi.mock("../../stores/platform-switches.server", async (original) => {
  const real = await original<typeof import("../../stores/platform-switches.server")>();
  return { ...real, isSwitchOn: async (...args: Parameters<typeof real.isSwitchOn>) => (args[0] === "sales_team_open" ? open.team : real.isSwitchOn(...args)) };
});

/** The codes of the database errors that reached our code: with a unique violation Postgres logs the phone or email itself. */
const errors = vi.hoisted(() => [] as (string | undefined)[]);
vi.mock("../../partners/partners.server", async (original) => {
  const real = await original<typeof import("../../partners/partners.server")>();
  return {
    ...real,
    pgCode: (error: unknown) => {
      const code = real.pgCode(error);
      errors.push(code);
      return code;
    },
  };
});

describe.skipIf(!TEST_DATABASE_URL)("leads (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let s: typeof import("../server");
  const { makeLogin, makeAdmin, makeEmployee, makeMerchant, cleanUp } = salesFixtures(() => d);
  const printed: unknown[][] = [];
  const today = cairoDate(new Date());
  let admin: LeadViewer;

  type Person = { id: string; viewer: LeadViewer };
  async function person(values: Parameters<typeof makeEmployee>[0] = {}): Promise<Person> {
    const login = await makeLogin();
    const row = await makeEmployee({ userId: login.id, linkedAt: "2026-01-01", email: login.email, ...values });
    return { id: row.id, viewer: { kind: "member", userId: login.id } };
  }
  /** A manager with two specialists, and a stranger with a manager of their own. */
  async function teams() {
    const [manager, other] = [await person({ role: "manager" }), await person({ role: "manager" })];
    const [mona, ali, stranger] = [await person({ managerId: manager.id }), await person({ managerId: manager.id }), await person({ managerId: other.id })];
    return { manager, other, mona, ali, stranger };
  }

  const phone = () => `010${String(randomInt(1e8)).padStart(8, "0")}`;
  const made: string[] = [];
  /** A lead as the table keeps it. */
  async function lead(values: Partial<(typeof d)["salesLeads"]["$inferInsert"]> = {}) {
    const email = `lead-${randomUUID()}@example.test`;
    const [row] = await d.db.insert(d.salesLeads).values({ businessName: "Hoda Shop", email, emailKey: email, ...values }).returning();
    made.push(row!.id);
    return row!;
  }
  const read = async (id: string) => (await d.db.select().from(d.salesLeads).where(eq(d.salesLeads.id, id)))[0]!;
  const history = (id: string) => d.db.select().from(d.salesLeadActivities).where(eq(d.salesLeadActivities.leadId, id)).orderBy(d.salesLeadActivities.id);
  const listed = async (viewer: LeadViewer, filter: object = {}) => (await s.listLeads(viewer, { page: 1, ...filter })).rows.map((row) => row.id).sort();
  const created = <T extends { ok: boolean }>(answer: T) => {
    if (!answer.ok) throw new Error(inspect(answer));
    const { leadId } = answer as unknown as { leadId: string };
    made.push(leadId);
    return leadId;
  };

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    s = await import("../server");
    admin = { kind: "admin", userId: (await makeAdmin("sales.manage")).id };
    for (const method of ["log", "info", "warn", "error", "debug"] as const) vi.spyOn(console, method).mockImplementation((...args) => void printed.push(args));
  }, 120_000);
  beforeEach(() => {
    open.team = true;
  });
  afterAll(async () => {
    vi.restoreAllMocks();
    if (made.length) await d.db.delete(d.salesLeads).where(inArray(d.salesLeads.id, made));
    await cleanUp();
  }, 120_000);

  describe("one open lead per phone and per email", () => {
    it("whoever has it, and says only whether it is within reach", async () => {
      const { mona, ali, manager } = await teams();
      errors.length = 0;
      const number = phone();
      const leadId = created(await s.createLead(mona.viewer, { businessName: "Hoda Shop", phone: number, email: "" }));
      expect(await read(leadId)).toMatchObject({ ownerMemberId: mona.id, createdBy: mona.id, status: "new", phone: number, phoneKey: `2${number}`, email: null, importId: null });

      const again = { contactName: "Hoda", phone: `+20 ${number.slice(1)}` };
      expect(await s.createLead(mona.viewer, again)).toEqual({ ok: false, error: "is_lead", whose: "yours", leadId });
      expect(await s.createLead(manager.viewer, again)).toEqual({ ok: false, error: "is_lead", whose: "yours", leadId });
      expect(await s.createLead(admin, again)).toEqual({ ok: false, error: "is_lead", whose: "yours", leadId });
      expect(await s.createLead(ali.viewer, again), "never whose").toEqual({ ok: false, error: "is_lead", whose: "another" });

      const email = `Hoda-${randomUUID()}@Example.test`;
      created(await s.createLead(mona.viewer, { contactName: "Hoda", email }));
      expect(await s.createLead(ali.viewer, { contactName: "Hoda", email: email.toUpperCase() })).toMatchObject({ error: "is_lead", whose: "another" });

      // One that is closed is no longer in the way.
      expect(await s.setLeadStatus(mona.viewer, { leadId, status: "not_interested" })).toMatchObject({ ok: true });
      const second = created(await s.createLead(ali.viewer, again));
      // And can't come back while the other is open (ruling L-1).
      expect(await s.setLeadStatus(mona.viewer, { leadId, status: "interested" })).toEqual({ ok: false, error: "is_lead", whose: "another" });
      expect(await s.logContact(mona.viewer, { leadId, kind: "call", text: "Again", status: "contacted" })).toMatchObject({ error: "is_lead" });
      expect((await history(leadId)).map((row) => row.kind), "nothing of the refused ones stays").toEqual(["status"]);
      const change = await s.updateLead(mona.viewer, { leadId, seenAt: (await read(leadId)).updatedAt, city: "Giza" });
      expect(change, "a closed one can still be edited").toMatchObject({ ok: true });
      const third = await lead({ ownerMemberId: mona.id });
      expect(await s.updateLead(mona.viewer, { leadId: third.id, seenAt: third.updatedAt, phone: number })).toEqual({ ok: false, error: "is_lead", whose: "another" });
      await d.db.delete(d.salesLeads).where(eq(d.salesLeads.id, second));
      expect(await s.setLeadStatus(mona.viewer, { leadId, status: "interested" })).toMatchObject({ ok: true });
      expect(errors, "no refusal was an error of the database, which would log the contact").toEqual([]);
    });

    it("also for two at the same moment", async () => {
      const { mona, ali, stranger } = await teams();
      errors.length = 0;
      const [number, email] = [phone(), `twice-${randomUUID()}@example.test`];
      const answers = await Promise.all([
        ...[mona, ali, stranger].map((who) => s.createLead(who.viewer, { businessName: "Shop", phone: number })),
        ...[mona, ali, stranger].map((who) => s.createLead(who.viewer, { businessName: "Shop", email })),
      ]);
      for (const three of [answers.slice(0, 3), answers.slice(3)]) {
        const won = three.filter((answer) => answer.ok);
        expect(won).toHaveLength(1);
        created(won[0]!);
        expect(three.filter((answer) => !answer.ok).map((answer) => (answer as { error: string }).error)).toEqual(["is_lead", "is_lead"]);
      }
      expect(errors).toEqual([]);
    });

    it("and for two saves at the same moment", async () => {
      const { mona, ali } = await teams();
      for (let round = 0; round < 5; round++) {
        const number = phone();
        const both = await Promise.all([mona, ali].map(async ({ id, viewer }) => {
          const mine = await lead({ ownerMemberId: id });
          return s.updateLead(viewer, { leadId: mine.id, seenAt: mine.updatedAt, phone: number });
        }));
        expect(both.filter((answer) => answer.ok)).toHaveLength(1);
        expect(both.find((answer) => !answer.ok)).toEqual({ ok: false, error: "is_lead", whose: "another" });
      }
    });
  });

  it("an existing merchant is refused by the email; a merchant's phone only marks the lead (ruling L-3)", async () => {
    const { mona } = await teams();
    const [email, number] = [`merchant-${randomUUID()}@example.test`, phone()];
    await makeMerchant({ email, phone: number });
    expect(await s.createLead(mona.viewer, { businessName: "Shop", email: ` ${email.toUpperCase()}` })).toEqual({ ok: false, error: "is_merchant" });
    expect(await s.createLead(admin, { businessName: "Shop", email })).toEqual({ ok: false, error: "is_merchant" });
    const mine = await lead({ ownerMemberId: mona.id });
    expect(await s.updateLead(mona.viewer, { leadId: mine.id, seenAt: mine.updatedAt, email })).toEqual({ ok: false, error: "is_merchant" });

    const answer = await s.createLead(mona.viewer, { businessName: "Shop", phone: number });
    expect(answer).toMatchObject({ ok: true, phoneOfMerchant: true });
    expect(await s.getLead(mona.viewer, created(answer))).toMatchObject({ phoneOfMerchant: true });
    expect(await s.getLead(mona.viewer, mine.id)).toMatchObject({ phoneOfMerchant: false });
  });

  describe("who reaches a lead", () => {
    it("a specialist reads, changes and counts only their own; a manager their team's and its unassigned; an outsider gets not found", async () => {
      const { manager, other, mona, ali, stranger } = await teams();
      const outsiders = [
        await person({ status: "paused", role: "manager" }),
        await person({ status: "ended", endedOn: "2026-06-01" }),
        { id: "", viewer: { kind: "member", userId: (await makeLogin()).id } as LeadViewer },
        { id: "", viewer: { kind: "member", userId: "no-id" } as LeadViewer },
        // An admin without the permission, a member who says they are one, and an admin who says they are a member.
        { id: "", viewer: { kind: "admin", userId: (await makeAdmin()).id } as LeadViewer },
        { id: "", viewer: { kind: "admin", userId: mona.viewer.userId } as LeadViewer },
        { id: "", viewer: { kind: "member", userId: admin.userId } as LeadViewer },
      ];
      const city = `City ${randomUUID().slice(0, 8)}`;
      const all = {
        monas: (await lead({ city, ownerMemberId: mona.id })).id,
        alis: (await lead({ city, ownerMemberId: ali.id })).id,
        managers: (await lead({ city, ownerMemberId: manager.id })).id,
        teams: (await lead({ city, teamManagerId: manager.id })).id,
        strangers: (await lead({ city, ownerMemberId: stranger.id })).id,
        otherTeams: (await lead({ city, teamManagerId: other.id })).id,
        nobodys: (await lead({ city })).id,
        paused: (await lead({ city, ownerMemberId: outsiders[0]!.id })).id,
        left: (await lead({ city, ownerMemberId: outsiders[1]!.id, status: "paid" })).id,
      };
      const reach: [string, LeadViewer, string[]][] = [
        ["specialist", mona.viewer, [all.monas]],
        ["manager", manager.viewer, [all.monas, all.alis, all.managers, all.teams]],
        ["other manager", other.viewer, [all.strangers, all.otherTeams]],
        ["admin", admin, Object.values(all)],
        ...outsiders.map(({ viewer }, i): [string, LeadViewer, string[]] => [`outsider ${i}`, viewer, []]),
      ];
      for (const [name, viewer, theirs] of reach) {
        const list = await s.listLeads(viewer, { city, page: 1 });
        expect(list.rows.map((row) => row.id).sort(), name).toEqual([...theirs].sort());
        expect(list.total, name).toBe(theirs.length);
        expect(Object.values(list.counts).reduce((sum, count) => sum + count, 0), name).toBe(theirs.length);
        for (const leadId of Object.values(all)) {
          const reached = theirs.includes(leadId);
          expect((await s.getLead(viewer, leadId)) !== null, `${name} reads`).toBe(reached);
          if (reached) continue;
          const before = await read(leadId);
          for (const refused of [
            await s.updateLead(viewer, { leadId, seenAt: before.updatedAt, city: "Mine now" }),
            await s.setLeadStatus(viewer, { leadId, status: "interested" }),
            await s.logContact(viewer, { leadId, kind: "note", text: "Mine now" }),
          ]) expect(refused, name).toEqual({ ok: false, error: "not_found" });
          expect(await read(leadId), name).toEqual(before);
          expect(await history(leadId), name).toEqual([]);
        }
      }
      expect(await s.getLead(admin, randomUUID())).toBeNull();
      expect(await s.getLead(admin, "no-id")).toBeNull();
      expect(await s.setLeadStatus(admin, { leadId: randomUUID(), status: "new" })).toEqual({ ok: false, error: "not_found" });
      for (const { viewer } of outsiders) {
        expect(await s.createLead(viewer, { businessName: "Shop", phone: phone() })).toEqual({ ok: false, error: "not_allowed" });
        expect(await s.assignLeads(viewer, { leadIds: [all.monas], to: null })).toEqual({ ok: false, error: "not_allowed" });
      }
    });

    it("nobody of the team while the sales team is closed; admins still do", async () => {
      const { mona } = await teams();
      const mine = await lead({ ownerMemberId: mona.id });
      open.team = false;
      expect(await s.getLead(mona.viewer, mine.id)).toBeNull();
      expect((await s.listLeads(mona.viewer, { page: 1 })).total).toBe(0);
      expect(await s.setLeadStatus(mona.viewer, { leadId: mine.id, status: "interested" })).toEqual({ ok: false, error: "not_found" });
      expect(await s.createLead(mona.viewer, { businessName: "Shop", phone: phone() })).toEqual({ ok: false, error: "not_allowed" });
      expect(await s.getLead(admin, mine.id)).not.toBeNull();
    });

    it("somebody who starts tomorrow reaches nothing until then, but leads can wait for them (ruling L-8)", async () => {
      const tomorrow = addCalendarDays(today, 1);
      for (const role of ["specialist", "manager"] as const) {
        const starts = await person({ role, joinedOn: tomorrow });
        const rep = await person({ managerId: role === "manager" ? starts.id : null });
        const [mine, other] = [await lead(), await lead({ ownerMemberId: rep.id })];
        expect(await s.assignLeads(admin, { leadIds: [mine.id], to: { memberId: starts.id } })).toMatchObject({ ok: true, moved: 1 });
        const before = await read(mine.id);
        expect(await s.listLeads(starts.viewer, { page: 1 })).toMatchObject({ rows: [], total: 0 });
        expect(await s.getLead(starts.viewer, mine.id)).toBeNull();
        expect(await s.updateLead(starts.viewer, { leadId: mine.id, seenAt: before.updatedAt, city: "Giza" })).toEqual({ ok: false, error: "not_found" });
        expect(await s.setLeadStatus(starts.viewer, { leadId: mine.id, status: "interested" })).toEqual({ ok: false, error: "not_found" });
        expect(await s.logContact(starts.viewer, { leadId: mine.id, kind: "call" })).toEqual({ ok: false, error: "not_found" });
        expect(await s.createLead(starts.viewer, { businessName: "Shop", phone: phone() })).toEqual({ ok: false, error: "not_allowed" });
        expect(await s.assignLeads(starts.viewer, { leadIds: [mine.id], to: { memberId: starts.id } })).toEqual({ ok: false, error: "not_allowed" });
        expect(await read(mine.id)).toEqual(before);

        // The day itself.
        await d.db.update(d.salesMembers).set({ joinedOn: today }).where(eq(d.salesMembers.id, starts.id));
        expect(await listed(starts.viewer)).toEqual((role === "manager" ? [mine.id, other.id] : [mine.id]).sort());
        expect(await s.getLead(starts.viewer, mine.id)).not.toBeNull();
        expect(await s.logContact(starts.viewer, { leadId: mine.id, kind: "call" })).toMatchObject({ ok: true });
      }
    });

    it("a new manager reaches the person's leads at once, the old one no longer", async () => {
      const { manager, other, mona } = await teams();
      const mine = await lead({ ownerMemberId: mona.id });
      expect(await s.updateMember(admin.userId, { memberId: mona.id, managerId: other.id })).toMatchObject({ ok: true });
      expect(await read(mine.id)).toEqual(mine);
      expect(await s.getLead(manager.viewer, mine.id)).toBeNull();
      expect(await s.getLead(other.viewer, mine.id)).not.toBeNull();
    });
  });

  it("invited, registered and paid can't be set or left by hand", async () => {
    const { mona, manager } = await teams();
    const mine = await lead({ ownerMemberId: mona.id });
    for (const viewer of [mona.viewer, manager.viewer, admin]) {
      for (const status of ["invited", "registered", "paid"] as const) {
        expect(await s.setLeadStatus(viewer, { leadId: mine.id, status })).toEqual({ ok: false, error: "system_status" });
        expect(await s.logContact(viewer, { leadId: mine.id, kind: "call", status })).toEqual({ ok: false, error: "system_status" });
        const system = await lead({ ownerMemberId: mona.id, status });
        for (const to of HAND_STATUSES) expect(await s.setLeadStatus(viewer, { leadId: system.id, status: to })).toEqual({ ok: false, error: "system_status" });
        expect(await s.logContact(viewer, { leadId: system.id, kind: "call", status: "interested" })).toEqual({ ok: false, error: "system_status" });
        // The contact itself can be recorded, and moves nothing.
        expect(await s.logContact(viewer, { leadId: system.id, kind: "call" })).toMatchObject({ ok: true });
        expect((await read(system.id)).status).toBe(status);
      }
    }
    expect(await read(mine.id)).toEqual(mine);
    expect(await s.setLeadStatus(admin, { leadId: mine.id, status: "won" as LeadStatus })).toEqual({ ok: false, error: "invalid", fields: ["status"] });
    for (const status of HAND_STATUSES) expect(await s.setLeadStatus(mona.viewer, { leadId: mine.id, status })).toMatchObject({ ok: true });
    expect((await history(mine.id)).map((row) => [row.fromValue, row.toValue, row.actorKind, row.actorId])).toEqual(
      HAND_STATUSES.slice(1).map((status, i) => [HAND_STATUSES[i], status, "member", mona.id]),
    );
  });

  it("a save after somebody else's is refused, and one's own answer carries the next save", async () => {
    const { mona, manager } = await teams();
    const mine = await lead({ ownerMemberId: mona.id, city: "Cairo", note: "Old", score: 40 });
    const seenAt = (await s.getLead(mona.viewer, mine.id))!.updatedAt;
    const first = await s.updateLead(manager.viewer, { leadId: mine.id, seenAt, city: "Giza" });
    expect(first).toMatchObject({ ok: true });
    expect(await s.updateLead(mona.viewer, { leadId: mine.id, seenAt, city: "Tanta", note: "New" })).toEqual({ ok: false, error: "changed" });
    expect(await read(mine.id), "what isn't given stays").toMatchObject({ city: "Giza", note: "Old", score: 40, businessName: "Hoda Shop" });
    const next = (first as { updatedAt: string }).updatedAt;
    expect(await s.updateLead(manager.viewer, { leadId: mine.id, seenAt: next, note: "", businessName: "هدى", contactName: "Hoda" })).toMatchObject({ ok: true });
    expect(await read(mine.id)).toMatchObject({ note: null, businessName: "هدى", searchWords: "هدي hoda" });
    // Two at the same moment: one wins.
    const { updatedAt } = await read(mine.id);
    const both = await Promise.all([mona, manager].map(({ viewer }, i) => s.updateLead(viewer, { leadId: mine.id, seenAt: updatedAt, score: i })));
    expect(both.map((answer) => (answer.ok ? "saved" : answer.error)).sort()).toEqual(["changed", "saved"]);
    // It must stay a lead.
    const seen = (await read(mine.id)).updatedAt;
    expect(await s.updateLead(mona.viewer, { leadId: mine.id, seenAt: seen, email: "" })).toEqual({ ok: false, error: "invalid", fields: ["phone", "email"] });
    expect(await s.updateLead(mona.viewer, { leadId: mine.id, seenAt: seen, businessName: null, contactName: "" })).toEqual({ ok: false, error: "invalid", fields: ["businessName", "contactName"] });
    expect(await s.updateLead(mona.viewer, { leadId: mine.id, seenAt: seen, status: "paid", ownerMemberId: manager.id } as never)).toMatchObject({ error: "invalid" });
  });

  it("every edit is in the history: who, and the names of the fields, never a value; the page never gets a hash", async () => {
    const { mona } = await teams();
    const mine = await lead({ ownerMemberId: mona.id, city: "Cairo" });
    const change = async (viewer: LeadViewer, changes: object) => expect(await s.updateLead(viewer, { leadId: mine.id, seenAt: (await read(mine.id)).updatedAt, ...changes })).toMatchObject({ ok: true });
    const [second, mobile] = [`second-${randomUUID()}@example.test`, phone()];
    await change(mona.viewer, { city: "Giza", businessName: "Hoda Shop", socialLinks: ["https://a.test/"] });
    await change(mona.viewer, { email: "", phone: mobile });
    await change(admin, { email: second });
    await change(mona.viewer, { email: second.toUpperCase() });
    await change(mona.viewer, { city: "Giza" });
    const rows = await history(mine.id);
    expect(rows.map((row) => [row.kind, [...row.changedFields!].sort(), row.emailHashBefore, row.actorKind, row.actorId])).toEqual([
      ["edit", ["city", "socialLinks"], null, "member", mona.id],
      ["edit", ["email", "phone"], hashOf(mine.emailKey!), "member", mona.id],
      ["edit", ["email"], "none", "admin", admin.userId],
      // The same address, typed in another way.
      ["edit", ["email"], null, "member", mona.id],
    ]);
    for (const value of ["Giza", "Cairo", mobile.slice(1), second, mine.email!]) expect(JSON.stringify(rows).toLowerCase()).not.toContain(value.toLowerCase());
    for (const viewer of [mona.viewer, admin]) {
      const seen = (await s.getLead(viewer, mine.id))!;
      expect(seen.history[2]).toMatchObject({ kind: "edit", fields: expect.arrayContaining(["email", "phone"]), text: null, from: null, to: null, by: { kind: "member", id: mona.id } });
      const text = JSON.stringify(seen);
      for (const secret of [hashOf(mine.emailKey!), "\"none\"", "emailHash"]) expect(text).not.toContain(secret);
    }
  });

  it("a lead's page names its invite only to who sent it, their manager and an admin", async () => {
    const { mona, manager, ali } = await teams();
    const outsider = randomUUID();
    const sent = async (senderId: string, senderKind = "employee") => {
      const email = `inv-${randomUUID()}@example.test`;
      const [row] = await d.db.insert(d.merchantInvites).values({ senderKind, senderId, channel: "email", email, emailHash: hashOf(email), state: "sent", sentAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 864e5).toISOString() }).returning({ id: d.merchantInvites.id });
      return row!.id;
    };
    const ids = { mona: await sent(mona.id), outsider: await sent(outsider), partner: await sent(mona.id, "partner") };
    try {
      const seen = async (viewer: LeadViewer, inviteId: string) => (await s.getLead(viewer, (await lead({ ownerMemberId: mona.id, inviteId })).id))!.inviteId;
      for (const viewer of [mona.viewer, manager.viewer, admin]) expect(await seen(viewer, ids.mona)).toBe(ids.mona);
      for (const viewer of [mona.viewer, manager.viewer]) for (const id of [ids.outsider, ids.partner]) expect(await seen(viewer, id)).toBeNull();
      expect(await seen(admin, ids.outsider)).toBe(ids.outsider);
      const alis = await lead({ ownerMemberId: ali.id, inviteId: ids.mona });
      expect((await s.getLead(ali.viewer, alis.id))!.inviteId, "a colleague's").toBeNull();
    } finally {
      await d.db.delete(d.merchantInvites).where(inArray(d.merchantInvites.id, Object.values(ids)));
    }
  });

  it("a lead's page says what became of its invite, only of one it names and only for the address the lead has now", async () => {
    const { mona, ali } = await teams();
    const sent: string[] = [];
    const seen = async (values: Partial<(typeof d)["merchantInvites"]["$inferInsert"]>, { to, viewer = mona.viewer }: { to?: string; viewer?: LeadViewer } = {}) => {
      const mine = await lead({ ownerMemberId: viewer === mona.viewer ? mona.id : ali.id });
      const email = to ?? mine.email!;
      const [invite] = await d.db.insert(d.merchantInvites).values({ senderKind: "employee", senderId: mona.id, channel: "email", email, emailHash: hashOf(email), state: "sent", expiresAt: new Date(Date.now() + 864e5).toISOString(), ...values }).returning({ id: d.merchantInvites.id });
      sent.push(invite!.id);
      await d.db.update(d.salesLeads).set({ inviteId: invite!.id }).where(eq(d.salesLeads.id, mine.id));
      return (await s.getLead(viewer, mine.id))!.inviteState;
    };
    try {
      expect(await seen({})).toBe("sent");
      expect(await seen({ state: "queued", sentAt: null })).toBe("queued");
      expect(await seen({ expiresAt: new Date(Date.now() - 864e5).toISOString() })).toBe("expired");
      expect(await seen({ state: "cancelled", endedAt: new Date().toISOString() })).toBe("cancelled");
      // An old one keeps only the hash of its address.
      expect(await seen({ state: "cancelled", email: null, endedAt: new Date().toISOString() })).toBe("cancelled");
      expect(await seen({}, { to: `before-${randomUUID()}@example.test` })).toBeNull();
      expect(await seen({}, { viewer: ali.viewer }), "a colleague's").toBeNull();
      expect((await s.getLead(mona.viewer, (await lead({ ownerMemberId: mona.id })).id))!.inviteState).toBeNull();
    } finally {
      await d.db.delete(d.merchantInvites).where(inArray(d.merchantInvites.id, sent));
    }
  });

  it("a day that has passed isn't a follow-up, but stays when it was there", async () => {
    const { mona } = await teams();
    const yesterday = addCalendarDays(today, -1);
    const mine = await lead({ ownerMemberId: mona.id, nextFollowUp: yesterday });
    expect(await s.logContact(mona.viewer, { leadId: mine.id, kind: "call", nextFollowUp: yesterday })).toEqual({ ok: false, error: "invalid", fields: ["nextFollowUp"] });
    expect(await s.updateLead(mona.viewer, { leadId: mine.id, seenAt: mine.updatedAt, nextFollowUp: addCalendarDays(today, -2) })).toMatchObject({ error: "invalid" });
    expect(await s.updateLead(mona.viewer, { leadId: mine.id, seenAt: mine.updatedAt, nextFollowUp: yesterday, city: "Giza" })).toMatchObject({ ok: true });
    expect(await s.logContact(mona.viewer, { leadId: mine.id, kind: "call", nextFollowUp: null })).toMatchObject({ ok: true });
    expect((await read(mine.id)).nextFollowUp).toBeNull();
  });

  describe("a contact", () => {
    it("its follow-up and its status are saved together", async () => {
      const { mona } = await teams();
      const mine = await lead({ ownerMemberId: mona.id });
      const day = addCalendarDays(today, 3);
      expect(await s.logContact(mona.viewer, { leadId: mine.id, kind: "whatsapp", text: " Call\r\nlater ", nextFollowUp: day, status: "follow_up" })).toMatchObject({ ok: true });
      const saved = await read(mine.id);
      expect(saved).toMatchObject({ status: "follow_up", nextFollowUp: day });
      expect(saved.lastContactedAt).not.toBeNull();
      expect((await history(mine.id)).map(({ kind, text, fromValue, toValue, actorId }) => [kind, text, fromValue, toValue, actorId])).toEqual([
        ["whatsapp", "Call\nlater", null, null, mona.id],
        ["status", null, "new", "follow_up", mona.id],
      ]);
    });

    it("or not at all", async () => {
      const { mona } = await teams();
      const mine = await lead({ ownerMemberId: mona.id });
      const stop = new Error("stop");
      await d.db
        .transaction(async (tx) => {
          // The status row is the last thing saved.
          await tx.execute(sql`ALTER TABLE sales_lead_activities ADD CONSTRAINT never CHECK (kind <> 'status') NOT VALID`);
          await expect(s.logContact(mona.viewer, { leadId: mine.id, kind: "call", text: "Spoke", nextFollowUp: today, status: "interested" }, tx)).rejects.toThrow("23514");
          const [row] = await tx.select().from(d.salesLeads).where(eq(d.salesLeads.id, mine.id));
          expect(row).toEqual(mine);
          expect(await tx.select().from(d.salesLeadActivities).where(eq(d.salesLeadActivities.leadId, mine.id))).toEqual([]);
          throw stop;
        })
        .catch((error) => {
          if (error !== stop) throw error;
        });
    });

    it("makes a new lead contacted by itself; a note doesn't, and needs its text (ruling L-6)", async () => {
      const { mona } = await teams();
      for (const kind of ["call", "whatsapp", "email", "meeting"] as const) {
        const mine = await lead({ ownerMemberId: mona.id });
        expect(await s.logContact(mona.viewer, { leadId: mine.id, kind })).toMatchObject({ ok: true, status: "contacted" });
        expect((await history(mine.id)).map((row) => row.kind)).toEqual([kind, "status"]);
      }
      const mine = await lead({ ownerMemberId: mona.id });
      expect(await s.logContact(mona.viewer, { leadId: mine.id, kind: "note", text: "  " })).toEqual({ ok: false, error: "invalid", fields: ["text"] });
      expect(await s.logContact(mona.viewer, { leadId: mine.id, kind: "note", text: "Asks for a price" })).toMatchObject({ ok: true, status: "new" });
      expect(await read(mine.id)).toMatchObject({ status: "new", lastContactedAt: null });
      const interested = await lead({ ownerMemberId: mona.id, status: "interested" });
      await s.logContact(mona.viewer, { leadId: interested.id, kind: "call" });
      expect((await read(interested.id)).status).toBe("interested");
      expect(await s.logContact(mona.viewer, { leadId: mine.id, kind: "system" as never, text: "x" })).toMatchObject({ error: "invalid", fields: ["kind"] });
    });
  });

  describe("giving leads to somebody", () => {
    it("an admin to anybody who works, a manager only inside their team, a specialist to nobody", async () => {
      const { manager, other, mona, ali, stranger } = await teams();
      const [first, second, foreign] = [await lead({ ownerMemberId: mona.id }), await lead({ teamManagerId: manager.id }), await lead({ ownerMemberId: stranger.id })];
      const ids = [first.id, second.id, foreign.id, randomUUID(), first.id];
      expect(await s.assignLeads(mona.viewer, { leadIds: [first.id], to: { memberId: mona.id } })).toEqual({ ok: false, error: "not_allowed" });
      expect(await s.assignLeads(manager.viewer, { leadIds: ids, to: { memberId: ali.id } })).toEqual({ ok: true, moved: 2, skipped: 2 });
      expect(await read(first.id)).toMatchObject({ ownerMemberId: ali.id, teamManagerId: null });
      expect((await read(foreign.id)).ownerMemberId).toBe(stranger.id);
      expect((await history(second.id)).map((row) => [row.kind, row.fromValue, row.toValue, row.actorId])).toEqual([["assignment", `team:${manager.id}`, `member:${ali.id}`, manager.id]]);
      expect(await s.assignLeads(manager.viewer, { leadIds: [first.id], to: { memberId: ali.id } }), "already theirs").toEqual({ ok: true, moved: 0, skipped: 1 });
      expect(await s.assignLeads(manager.viewer, { leadIds: [first.id], to: { teamManagerId: manager.id } })).toMatchObject({ moved: 1 });
      expect(await s.assignLeads(manager.viewer, { leadIds: [first.id], to: { memberId: manager.id } })).toMatchObject({ moved: 1 });
      for (const to of [{ memberId: stranger.id }, { teamManagerId: other.id }]) expect(await s.assignLeads(manager.viewer, { leadIds: [first.id], to })).toEqual({ ok: false, error: "assignee_invalid" });
      expect(await s.assignLeads(manager.viewer, { leadIds: [first.id], to: null }), "out of the team").toEqual({ ok: false, error: "not_allowed" });

      expect(await s.assignLeads(admin, { leadIds: [first.id, foreign.id], to: { memberId: stranger.id } })).toEqual({ ok: true, moved: 1, skipped: 1 });
      expect(await s.assignLeads(admin, { leadIds: [first.id], to: null })).toMatchObject({ moved: 1 });
      expect(await read(first.id)).toMatchObject({ ownerMemberId: null, teamManagerId: null });
      const paused = await person({ status: "paused" });
      for (const to of [{ memberId: paused.id }, { memberId: randomUUID() }, { teamManagerId: mona.id }]) expect(await s.assignLeads(admin, { leadIds: [first.id], to })).toEqual({ ok: false, error: "assignee_invalid" });
      expect(await s.assignLeads(admin, { leadIds: Array.from({ length: 501 }, () => randomUUID()), to: null })).toMatchObject({ error: "invalid" });
    });

    it("leaves the status and the merchant of a registered one", async () => {
      const { mona, ali, manager } = await teams();
      const merchantAccountId = randomUUID();
      const mine = await lead({ ownerMemberId: mona.id, status: "registered", merchantAccountId });
      expect(await s.assignLeads(manager.viewer, { leadIds: [mine.id], to: { memberId: ali.id } })).toMatchObject({ moved: 1 });
      expect(await read(mine.id)).toMatchObject({ status: "registered", merchantAccountId, ownerMemberId: ali.id });
    });
  });

  describe("somebody who leaves", () => {
    it("a leaver's open leads go to their team, in the same transaction; coming back gives nothing back", async () => {
      const { manager, mona } = await teams();
      const kept: LeadStatus[] = ["not_interested", "paid"];
      const rows = await Promise.all((["new", "interested", "invited", "registered", ...kept] as LeadStatus[]).map((status) => lead({ ownerMemberId: mona.id, status })));
      const stop = new Error("stop");
      await d.db.transaction(async (tx) => {
        expect(await s.setMemberStatus(admin.userId, { memberId: mona.id, status: "ended" }, tx)).toMatchObject({ ok: true });
        throw stop;
      }).catch((error) => {
        if (error !== stop) throw error;
      });
      expect((await read(rows[0]!.id)).ownerMemberId, "not without the end itself").toBe(mona.id);

      expect(await s.setMemberStatus(admin.userId, { memberId: mona.id, status: "ended" })).toMatchObject({ ok: true });
      for (const row of rows) {
        const closed = kept.includes(row.status as LeadStatus);
        expect(await read(row.id), row.status).toMatchObject({ status: row.status, ownerMemberId: closed ? mona.id : null, teamManagerId: closed ? null : manager.id });
        expect((await history(row.id)).map((one) => [one.kind, one.fromValue, one.toValue, one.actorKind, one.actorId])).toEqual(
          closed ? [] : [["assignment", `member:${mona.id}`, `team:${manager.id}`, "admin", admin.userId]],
        );
      }
      expect(await listed(mona.viewer)).toEqual([]);
      const [entry] = await d.db.select().from(d.adminAuditLog).where(eq(d.adminAuditLog.targetId, mona.id));
      expect(entry!.after).toMatchObject({ status: "ended", leadsFreed: 4 });

      // A closed one of theirs that is opened again goes to the team too.
      expect(await s.setLeadStatus(manager.viewer, { leadId: rows[4]!.id, status: "contacted" })).toMatchObject({ ok: true });
      expect(await read(rows[4]!.id)).toMatchObject({ ownerMemberId: null, teamManagerId: manager.id });
      expect((await history(rows[4]!.id)).map((row) => row.kind)).toEqual(["status", "assignment"]);

      expect(await s.bringBackMember(admin.userId, { memberId: mona.id, joinedOn: addCalendarDays(today, 1) })).toMatchObject({ ok: true });
      expect(await listed(mona.viewer)).toEqual([rows[5]!.id]);
    });

    it("a manager's team keeps its people's leads; what nobody owned goes to Admin", async () => {
      for (const go of ["left", "no longer a manager"]) {
        const { manager, mona } = await teams();
        const [monas, teamsOwn, own] = [await lead({ ownerMemberId: mona.id }), await lead({ teamManagerId: manager.id }), await lead({ ownerMemberId: manager.id })];
        expect(
          go === "left" ? await s.setMemberStatus(admin.userId, { memberId: manager.id, status: "ended" }) : await s.updateMember(admin.userId, { memberId: manager.id, role: "specialist" }),
        ).toMatchObject({ ok: true });
        expect((await read(monas.id)).ownerMemberId).toBe(mona.id);
        expect(await read(teamsOwn.id)).toMatchObject({ ownerMemberId: null, teamManagerId: null });
        expect((await history(teamsOwn.id)).map((row) => [row.fromValue, row.toValue])).toEqual([[`team:${manager.id}`, null]]);
        expect((await read(own.id)).ownerMemberId, go).toBe(go === "left" ? null : manager.id);
      }
    });

    it("what is saved while the end is being saved waits for it, and sees it", async () => {
      const { manager, mona } = await teams();
      const [given, closed] = [await lead({ teamManagerId: manager.id }), await lead({ ownerMemberId: mona.id, status: "not_interested" })];
      const during = await d.db.transaction(async (tx) => {
        expect(await s.setMemberStatus(admin.userId, { memberId: mona.id, status: "ended" }, tx)).toMatchObject({ ok: true });
        const waiting = [
          s.assignLeads(manager.viewer, { leadIds: [given.id], to: { memberId: mona.id } }),
          s.createLead(mona.viewer, { businessName: "Shop", phone: phone() }),
          s.setLeadStatus(manager.viewer, { leadId: closed.id, status: "contacted" }),
        ] as const;
        // Long enough for each to reach the row it waits for.
        await new Promise((resolve) => setTimeout(resolve, 500));
        return { waiting };
      });
      const [assigned, typed, reopened] = await Promise.all(during.waiting);
      expect(assigned).toEqual({ ok: false, error: "assignee_invalid" });
      expect(typed).toEqual({ ok: false, error: "not_allowed" });
      expect(reopened).toMatchObject({ ok: true });
      expect(await read(closed.id)).toMatchObject({ status: "contacted", ownerMemberId: null, teamManagerId: manager.id });
    });

    it("never keeps one that was given, typed or opened again at the same moment", async () => {
      for (let round = 0; round < 6; round++) {
        const { manager, mona } = await teams();
        const [given, closed] = [await lead({ teamManagerId: manager.id }), await lead({ ownerMemberId: mona.id, status: "not_interested" })];
        const [, , , typed] = await Promise.all([
          s.setMemberStatus(admin.userId, { memberId: mona.id, status: "ended" }),
          s.assignLeads(manager.viewer, { leadIds: [given.id], to: { memberId: mona.id } }),
          s.setLeadStatus(manager.viewer, { leadId: closed.id, status: "contacted" }),
          s.createLead(mona.viewer, { businessName: "Shop", phone: phone() }),
        ]);
        if (typed.ok) created(typed);
        const held = await d.db.select().from(d.salesLeads).where(eq(d.salesLeads.ownerMemberId, mona.id));
        expect(held.filter((row) => row.status !== "not_interested")).toEqual([]);
      }
    });
  });

  describe("a lead somebody else is saving", () => {
    /** Holds the lead in another transaction while `run` starts, until the promise it gets back is done. */
    async function held(leadId: string, run: (holder: Parameters<Parameters<typeof d.db.transaction>[0]>[0]) => Promise<void>) {
      await d.db.transaction(async (holder) => {
        await holder.select().from(d.salesLeads).where(eq(d.salesLeads.id, leadId)).for("update");
        await run(holder);
      });
    }

    it("for too long: try again, and nothing was saved", async () => {
      const { mona } = await teams();
      const mine = await lead({ ownerMemberId: mona.id });
      await held(mine.id, async () => {
        await d.db.transaction(async (tx) => {
          await tx.execute(sql`SET LOCAL lock_timeout = '150ms'`);
          expect(await s.logContact(mona.viewer, { leadId: mine.id, kind: "call", status: "interested" }, tx)).toEqual({ ok: false, error: "busy" });
          expect(await s.assignLeads(admin, { leadIds: [mine.id], to: null }, tx)).toEqual({ ok: false, error: "busy" });
          expect((await s.getLead(mona.viewer, mine.id, tx))!.history, "the caller's transaction goes on").toEqual([]);
        });
      });
      expect(await read(mine.id)).toEqual(mine);
    });

    it("a deadlock is tried once more", async () => {
      const { mona } = await teams();
      const mine = await lead({ ownerMemberId: mona.id });
      let saved!: ReturnType<typeof s.logContact>;
      await held(mine.id, async (holder) => {
        saved = s.logContact(mona.viewer, { leadId: mine.id, kind: "call" });
        // It has its member's row by now and waits for the lead; then each waits for the other, and Postgres stops the one that waited first.
        await new Promise((resolve) => setTimeout(resolve, 300));
        errors.length = 0;
        await holder.select().from(d.salesMembers).where(eq(d.salesMembers.id, mona.id)).for("update");
      });
      expect(await saved).toMatchObject({ ok: true, status: "contacted" });
      expect(errors).toContain("40P01");
      expect((await history(mine.id)).map((row) => row.kind)).toEqual(["call", "status"]);
    });

    it("a deadlock the caller's own locks cause: busy, and the caller's transaction goes on without the lead", async () => {
      const { mona } = await teams();
      const [mine, other] = [await lead({ ownerMemberId: mona.id }), await lead({ ownerMemberId: mona.id })];
      let waiting!: Promise<unknown>;
      let free!: () => void;
      const freed = new Promise<void>((resolve) => (free = resolve));
      let holds!: () => void;
      const holding = new Promise<void>((resolve) => (holds = resolve));
      const holder = d.db.transaction(async (tx) => {
        // The caller is the one Postgres stops, both times.
        await tx.execute(sql`SET LOCAL deadlock_timeout = '20s'`);
        await tx.select().from(d.salesLeads).where(eq(d.salesLeads.id, mine.id)).for("update");
        holds();
        await freed;
        waiting = tx.select().from(d.salesMembers).where(eq(d.salesMembers.id, mona.id)).for("update").execute();
        await waiting;
      });
      await holding;
      await d.db.transaction(async (tx) => {
        // Kept by the caller through both tries.
        await tx.select().from(d.salesMembers).where(eq(d.salesMembers.id, mona.id)).for("share");
        expect(await s.updateLead(mona.viewer, { leadId: other.id, seenAt: other.updatedAt, city: "Giza" }, tx)).toMatchObject({ ok: true });
        errors.length = 0;
        free();
        expect(await s.logContact(mona.viewer, { leadId: mine.id, kind: "call", status: "interested" }, tx)).toEqual({ ok: false, error: "busy" });
        expect(errors).toEqual(["40P01", "40P01"]);
        expect((await s.getLead(mona.viewer, other.id, tx))!.city).toBe("Giza");
      });
      await holder;
      expect(await read(mine.id)).toEqual(mine);
      expect(await history(mine.id)).toEqual([]);
      expect((await read(other.id)).city).toBe("Giza");
    });
  });

  it("an employee adds 50 a day by hand, refused ones not counted; imports and admins don't count", async () => {
    const { mona } = await teams();
    const values = (createdBy: string, createdAt?: string) => {
      const email = `day-${randomUUID()}@example.test`;
      return { businessName: "Shop", email, emailKey: email, ownerMemberId: mona.id, createdBy, createdAt };
    };
    const rows = await d.db.insert(d.salesLeads).values([
      ...Array.from({ length: 49 }, () => values(mona.id)), ...Array.from({ length: 5 }, () => values(admin.userId)), values(mona.id, "2026-12-01"),
    ]).returning({ id: d.salesLeads.id });
    made.push(...rows.map((row) => row.id));
    const both = await Promise.all([phone(), phone()].map((number) => s.createLead(mona.viewer, { businessName: "Shop", phone: number })));
    expect(both.map((answer) => (answer.ok ? "saved" : answer.error)).sort()).toEqual(["daily_limit", "saved"]);
    created(both.find((answer) => answer.ok)!);
    created(await s.createLead(admin, { businessName: "Shop", phone: phone() }));
  });

  describe("the list", () => {
    it("finds, filters, sorts and counts", async () => {
      const { mona, ali, manager } = await teams();
      const number = phone();
      const [a, b, c] = [
        await lead({ ownerMemberId: mona.id, businessName: "مكتبة الأمل", searchWords: "مكتبه الامل", phone: number, phoneKey: `2${number}`, city: "Cairo", industry: "books", score: 10, nextFollowUp: today, createdAt: "2026-12-03" }),
        await lead({ ownerMemberId: ali.id, businessName: "Hoda Shoes", searchWords: "hoda shoes", city: "Giza", status: "interested", score: 90, nextFollowUp: addCalendarDays(today, -1), createdAt: "2026-12-02" }),
        await lead({ teamManagerId: manager.id, businessName: "Nour", searchWords: "nour", status: "not_interested", nextFollowUp: addCalendarDays(today, -1), createdAt: "2026-12-01" }),
      ];
      const find = async (filter: object) => (await s.listLeads(manager.viewer, { page: 1, ...filter })).rows.map((row) => row.id);
      for (const [filter, ids] of [
        [{}, [a.id, b.id, c.id]],
        [{ search: "الام" }, [a.id]],
        [{ search: "أمل" }, []],
        [{ search: "مكتبة ال" }, [a.id]],
        [{ search: "SHO" }, [b.id]],
        [{ search: "hoes" }, []],
        [{ search: number }, [a.id]],
        [{ search: `+20${number.slice(1, 7)}` }, [a.id]],
        [{ search: b.email!.slice(0, 20).toUpperCase() }, [b.id]],
        [{ search: "%" }, []],
        [{ status: "interested" }, [b.id]],
        [{ ownerId: mona.id }, [a.id]],
        [{ ownerId: "none" }, [c.id]],
        [{ ownerId: "no-id" }, []],
        [{ industry: "books" }, [a.id]],
        [{ city: "giza " }, [b.id]],
        [{ due: "today" }, [a.id]],
        [{ due: "overdue" }, [b.id]],
        // Today and before, the oldest first: b is overdue, and c is closed.
        [{ due: "now", sort: "follow_up" }, [b.id, a.id]],
        [{ sort: "score" }, [b.id, a.id, c.id]],
        [{ sort: "follow_up", search: "" }, expect.arrayContaining([a.id, b.id, c.id])],
        [{ page: 99 }, [a.id, b.id, c.id]],
      ] as const) expect(await find(filter), JSON.stringify(filter)).toEqual(ids);
      const list = await s.listLeads(manager.viewer, { status: "interested", page: 1 });
      expect(list.total).toBe(1);
      expect(list.counts, "of every status, whatever is chosen").toMatchObject({ new: 1, interested: 1, not_interested: 1, paid: 0 });
      expect(list.rows[0]).toMatchObject({ owner: { id: ali.id, name: "Mona Ali" }, team: null, businessName: "Hoda Shoes", status: "interested" });
      // Somebody else's id finds nothing.
      expect(await listed(mona.viewer, { ownerId: ali.id })).toEqual([]);
    });
  });

  it("what is wrong in the list's filter is never an error", async () => {
    const { mona } = await teams();
    const mine = await lead({ ownerMemberId: mona.id, city: "Cairo", searchWords: "hoda shop" });
    // Left out: an order, a page, an empty field, and characters nobody sees.
    for (const filter of [
      { sort: "constructor" }, { sort: 5 }, { page: "x" }, { page: -3 }, { page: Number.NaN }, { page: 1e300 }, { page: null }, { city: "Cai\0ro" }, { search: "Hoda\0" },
      { status: "", ownerId: "", industry: "", city: "", due: "", sort: "", search: "" }, { unknown: 1 },
    ]) expect(await listed(mona.viewer, filter), JSON.stringify(filter)).toEqual([mine.id]);
    // It can't be any lead's: none.
    for (const filter of [{ status: "constructor" }, { status: ["new"] }, { industry: "guns" }, { industry: {} }, { due: "toString" }, { ownerId: "x\0" }, { ownerId: 5 }, { city: {} }, { city: "x".repeat(5000) }, { search: ["a"] }])
      expect(await s.listLeads(mona.viewer, { page: 1, ...filter } as never), JSON.stringify(filter).slice(0, 80)).toMatchObject({ rows: [], total: 0, counts: { new: 0 } });
    expect((await s.listLeads(mona.viewer, null as never)).total).toBe(0);
  });

  it("a page given as text, as in an address, is that page", async () => {
    const { mona } = await teams();
    for (let made = 0; made < 26; made++) await lead({ ownerMemberId: mona.id });
    const second = await s.listLeads(mona.viewer, { page: 2 });
    expect(second.rows).toHaveLength(1);
    expect((await s.listLeads(mona.viewer, { page: "2" } as never)).rows).toEqual(second.rows);
    for (const page of ["", "x", "0", "-1", [], {}, true]) expect((await s.listLeads(mona.viewer, { page } as never)).rows, String(page)).toHaveLength(25);
  });

  it("a lead's page has its history, with who did what", async () => {
    const { mona, manager, ali } = await teams();
    const mine = await lead({ ownerMemberId: mona.id, socialLinks: "https://a.test/\nhttps://b.test/" });
    await s.logContact(mona.viewer, { leadId: mine.id, kind: "call", text: "Spoke" });
    await s.assignLeads(admin, { leadIds: [mine.id], to: { teamManagerId: manager.id } });
    await s.assignLeads(manager.viewer, { leadIds: [mine.id], to: { memberId: ali.id } });
    const seen = (await s.getLead(ali.viewer, mine.id))!;
    expect(seen).toMatchObject({ id: mine.id, owner: { id: ali.id }, socialLinks: ["https://a.test/", "https://b.test/"], status: "contacted" });
    expect(seen.history.map(({ kind, text, by, from, to }) => ({ kind, text, by, from, to }))).toEqual([
      { kind: "assignment", text: null, by: { kind: "member", id: manager.id, name: "Mona Ali" }, from: { team: true, id: manager.id, name: "Mona Ali" }, to: { team: false, id: ali.id, name: "Mona Ali" } },
      // An employee isn't told which admin.
      { kind: "assignment", text: null, by: { kind: "admin", id: null, name: null }, from: { team: false, id: mona.id, name: "Mona Ali" }, to: { team: true, id: manager.id, name: "Mona Ali" } },
      { kind: "status", text: null, by: { kind: "member", id: mona.id, name: "Mona Ali" }, from: "new", to: "contacted" },
      { kind: "call", text: "Spoke", by: { kind: "member", id: mona.id, name: "Mona Ali" }, from: null, to: null },
    ]);
    expect((await s.getLead(admin, mine.id))!.history[1]!.by).toMatchObject({ kind: "admin", id: admin.userId });
  });

  it("no log or error holds a phone or an email", async () => {
    const { mona } = await teams();
    const [secretPhone, secretEmail] = [phone(), `secret-${randomUUID()}@example.test`];
    const input = { businessName: "Shop", phone: secretPhone, email: secretEmail };
    const holds = (value: unknown) => {
      const text = inspect(value, { depth: 20, showHidden: true, maxStringLength: null, maxArrayLength: null });
      return [secretEmail, secretPhone.slice(1)].some((secret) => text.toLowerCase().includes(secret));
    };
    printed.length = 0;
    const leadId = created(await s.createLead(mona.viewer, input));
    const answers = [
      await s.createLead(mona.viewer, input),
      await s.createLead(mona.viewer, { ...input, email: `${secretEmail} ${secretEmail}`, phone: `${secretPhone}${secretPhone}` }),
    ];
    const stop = new Error("stop");
    const errors: unknown[] = [];
    await d.db
      .transaction(async (tx) => {
        await tx.execute(sql`ALTER TABLE sales_leads ADD CONSTRAINT never CHECK (city IS DISTINCT FROM 'Nowhere') NOT VALID`);
        const failure = (run: () => Promise<unknown>) => run().then(() => null, (error: unknown) => error);
        const raw = await failure(() => tx.transaction((inner) => inner.update(d.salesLeads).set({ city: "Nowhere", email: secretEmail }).where(eq(d.salesLeads.id, leadId))));
        expect(holds(raw), "the test looks in the right place").toBe(true);
        const seenAt = (await tx.select().from(d.salesLeads).where(eq(d.salesLeads.id, leadId)))[0]!.updatedAt;
        errors.push(await failure(() => s.updateLead(mona.viewer, { leadId, seenAt, city: "Nowhere", phone: secretPhone }, tx)));
        errors.push(await failure(() => s.createLead(admin, { ...input, email: `x${secretEmail}`, phone: "", city: "Nowhere" }, tx)));
        await tx.execute(sql`ALTER TABLE sales_leads RENAME COLUMN phone_key TO gone`);
        errors.push(await failure(() => tx.transaction((inner) => s.listLeads(admin, { search: secretPhone, page: 1 }, inner))));
        errors.push(await failure(() => tx.transaction((inner) => s.getLead(admin, leadId, inner))));
        throw stop;
      })
      .catch((error) => {
        if (error !== stop) throw error;
      });
    for (const error of errors) expect(error).toBeInstanceOf(Error);
    for (const value of [...answers, ...errors, ...printed]) expect(holds(value)).toBe(false);
  });
});
