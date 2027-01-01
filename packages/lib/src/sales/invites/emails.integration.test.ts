import { createHash, randomUUID } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createPartners } from "../../../../db/src/testing/auth-users";
import { addCalendarDays, cairoDate } from "../../emails/seller-insights.lib";
import { salesFixtures } from "../testing";

/**
 * The emails of invites (F-202d, 0252): the way out, and emptying what is old. Sending itself
 * is tested in the backend. Skipped when TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
vi.mock("../../stores/platform-switches.server", async (original) => ({ ...(await original<object>()), isSwitchOn: async () => true }));

describe.skipIf(!TEST_DATABASE_URL)("emails of invites (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let e: typeof import("./emails.server");
  let i: typeof import("./invites.server");
  const { makeLogin, makeEmployee, loadSignUp, makeMerchant, cleanUp } = salesFixtures(() => d);
  const senders: string[] = [];
  const hashes: string[] = [];

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    await loadSignUp();
    e = await import("./emails.server");
    i = await import("./invites.server");
  }, 120_000);
  afterEach(async () => {
    await d.db.delete(d.merchantInvites).where(inArray(d.merchantInvites.senderId, senders));
    await d.db.execute(sql`DELETE FROM merchant_invite_links WHERE invite_id NOT IN (SELECT id FROM merchant_invites)`);
    await d.db.delete(d.merchantInviteOptOuts).where(inArray(d.merchantInviteOptOuts.emailHash, hashes));
    await d.db.delete(d.merchantInviteStopLinks).where(inArray(d.merchantInviteStopLinks.emailHash, hashes));
  });
  afterAll(() => cleanUp(), 120_000);

  const hash = (text: string) => createHash("sha256").update(text).digest("hex");
  const address = () => {
    const email = `shop-${randomUUID()}@example.test`;
    hashes.push(hash(email));
    return email;
  };
  async function partner() {
    const login = await makeLogin();
    await createPartners(login.id);
    await d.db.update(d.partners).set({ termsAcceptedAt: new Date().toISOString() }).where(eq(d.partners.id, login.id));
    senders.push(login.id);
    return { kind: "partner" as const, id: login.id };
  }
  const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  const row = async (id: string) => (await d.db.select().from(d.merchantInvites).where(eq(d.merchantInvites.id, id)))[0]!;
  const linksOf = (id: string) => d.db.select().from(d.merchantInviteLinks).where(eq(d.merchantInviteLinks.inviteId, id));
  const send = (sender: Awaited<ReturnType<typeof partner>>, email: string) => i.createInvite(sender, { channel: "email", email, merchantName: "Hoda Ali", locale: "ar" });
  /** The invite as the backend takes it, with its links. */
  async function mailed(email: string) {
    const made = await send(await partner(), email);
    if (!made.ok) throw new Error(made.error);
    const mail = (await e.takeInviteMail(100)).find((one) => one.inviteId === made.inviteId)!;
    const links = (await e.prepareInviteMail(mail))!;
    await e.finishInviteMail(mail);
    return { inviteId: made.inviteId, ...links };
  }

  it("the way out stops every invite to that address, also a later one; twice gives the same answer", async () => {
    const email = address();
    const { inviteId, stopToken } = await mailed(email);
    expect(await d.db.select().from(d.merchantInviteOptOuts).where(eq(d.merchantInviteOptOuts.emailHash, hash(email)))).toEqual([]);
    expect([await e.stopInvites(stopToken), await e.stopInvites(stopToken)]).toEqual([true, true]);
    const later = await send(await partner(), email.toUpperCase());
    expect(await row((later as { inviteId: string }).inviteId)).toMatchObject({ state: "not_delivered" });
    // The invite they have still opens a store, if they change their mind.
    expect((await row(inviteId)).state).toBe("sent");
    // It still works after the address was emptied.
    await d.db.update(d.merchantInvites).set({ email: null }).where(eq(d.merchantInvites.id, inviteId));
    expect(await e.stopInvites(stopToken)).toBe(true);
  });

  it("another word is one answer: no", async () => {
    const { token } = await mailed(address());
    for (const wrong of ["", "x", "a".repeat(43), token, `${token}'`]) expect(await e.stopInvites(wrong)).toBe(false);
  });

  it("while a partner works here nothing of theirs goes out and it all stays as it is; what waits goes on when they left", async () => {
    const p = await partner();
    const taken = async (inviteId: string) => (await e.takeInviteMail(100)).find((one) => one.inviteId === inviteId);
    const due = (inviteId: string) => d.db.update(d.merchantInvites).set({ nextEmailAt: null }).where(eq(d.merchantInvites.id, inviteId));
    const made = async () => ((await send(p, address())) as { inviteId: string }).inviteId;
    const [waits, reminded] = [await made(), await made()];
    const first = (await taken(reminded))!;
    const { token } = (await e.prepareInviteMail(first))!;
    await e.finishInviteMail(first);
    await d.db.update(d.merchantInvites).set({ sentAt: daysAgo(8) }).where(eq(d.merchantInvites.id, reminded));
    await due(waits);

    const today = cairoDate(new Date());
    // Paused, and on the last day: still works here, as for the banner.
    const member = await makeEmployee({ userId: p.id, linkedAt: new Date().toISOString(), status: "paused" });
    const set = (values: object) => d.db.update(d.salesMembers).set(values).where(eq(d.salesMembers.id, member.id));
    for (const values of [{ status: "active" }, { status: "paused" }, { status: "ended", endedOn: today }]) {
      await set(values);
      for (const [id, state] of [[waits, "queued"], [reminded, "sent"]] as const) {
        await due(id);
        const mail = (await taken(id))!;
        const links = (await linksOf(id)).length;
        expect(await e.prepareInviteMail(mail), `${values.status} ${state}`).toBeNull();
        expect(await row(id)).toMatchObject({ state, emailTries: mail.tries - 1, remindedAt: null, endedAt: null, notDeliveredReason: null });
        expect(await linksOf(id)).toHaveLength(links);
        expect(await taken(id), "asked again tomorrow, not every minute").toBeUndefined();
      }
    }
    expect((await i.listInvites(p, { page: 1, state: null })).rows.map(({ state }) => state)).toEqual(["invited", "invited"]);
    expect(await i.readInvite(token), "one that went out keeps its link").toMatchObject({ state: "open" });

    await set({ status: "ended", endedOn: addCalendarDays(today, -1) });
    for (const [id, kind] of [[waits, "invite"], [reminded, "reminder"]] as const) {
      await due(id);
      const mail = (await taken(id))!;
      expect(mail).toMatchObject({ kind });
      expect(await e.prepareInviteMail(mail)).toMatchObject({ token: expect.any(String) });
    }
  });

  it("a late word that it failed ends an invite only before it was opened", async () => {
    const [sent, opened] = [await mailed(address()), await mailed(address())];
    const queued = ((await send(await partner(), address())) as { inviteId: string }).inviteId;
    expect(await i.readInvite(opened.token)).toMatchObject({ state: "open" });
    for (const id of [queued, sent.inviteId, opened.inviteId]) await e.endInviteByProvider(id, "failed");
    for (const id of [queued, sent.inviteId]) expect(await row(id)).toMatchObject({ state: "not_delivered", notDeliveredReason: "failed" });
    expect(await row(opened.inviteId)).toMatchObject({ state: "opened", notDeliveredReason: null, endedAt: null });
    expect(await i.readInvite(opened.token)).toMatchObject({ state: "open" });
  });

  it("only the newest try of a worker may write a link, and no link ends another", async () => {
    const made = await send(await partner(), address());
    const id = (made as { inviteId: string }).inviteId;
    const mine = async () => (await e.takeInviteMail(100)).find((one) => one.inviteId === id)!;
    const slow = await mine();
    expect(await mine()).toBeUndefined();
    await d.db.update(d.merchantInvites).set({ nextEmailAt: null }).where(eq(d.merchantInvites.id, id));
    const second = await mine();
    // Nobody knows what became of the first one, so it is the same email to the provider.
    expect(second).toMatchObject({ reference: slow.reference, tries: 2 });
    const links = await e.prepareInviteMail(second);
    expect(await e.prepareInviteMail(slow)).toBeNull();
    await e.failInviteMail(slow, "x");
    expect(await row(id)).toMatchObject({ state: "queued", emailRef: second.reference });
    expect((await linksOf(id)).map((one) => one.tokenHash)).toEqual([hash(links!.token)]);
  });

  describe("emptying", () => {
    const EMPTY = { email: null, merchantName: null, businessName: null, phone: null, notes: null, industry: null, website: null, socialLinks: null };
    async function old(values: Partial<typeof d.merchantInvites.$inferInsert>) {
      const employee = await makeEmployee();
      senders.push(employee.id);
      const email = address();
      const [saved] = await d.db
        .insert(d.merchantInvites)
        .values({ senderKind: "employee", senderId: employee.id, channel: "email", email, emailHash: hash(email), merchantName: "Hoda Ali", businessName: "Hoda Shop", phone: "010", notes: "Calls back", industry: "fashion", website: "https://shop.test/", socialLinks: "https://instagram.com/hoda", state: "sent", sentAt: daysAgo(200), expiresAt: daysAgo(-1), ...values })
        .returning();
      return saved!;
    }

    it("empties what is known of the person 90 days after the end, whatever the end was", async () => {
      const gone = [
        await old({ expiresAt: daysAgo(91) }),
        await old({ state: "cancelled", endedAt: daysAgo(91) }),
        await old({ state: "not_delivered", notDeliveredReason: "bounced", endedAt: daysAgo(91) }),
        await old({ state: "registered", registeredAt: daysAgo(91), merchantAccountId: randomUUID() }),
      ];
      const kept = [
        await old({ expiresAt: daysAgo(89) }),
        await old({}),
        await old({ state: "cancelled", endedAt: daysAgo(89), expiresAt: daysAgo(95) }),
        await old({ state: "registered", registeredAt: daysAgo(10), merchantAccountId: randomUUID(), expiresAt: daysAgo(95) }),
      ];
      expect(await e.emptyOldInvites()).toBeGreaterThanOrEqual(4);
      for (const { updatedAt, ...before } of gone) {
        const { updatedAt: changed, ...after } = await row(before.id);
        expect(after).toEqual({ ...before, ...EMPTY });
        expect(changed).not.toBe(updatedAt);
      }
      for (const before of kept) expect(await row(before.id)).toEqual(before);
      expect(await e.emptyOldInvites()).toBe(0);
    });

    it("its links go with it, also when a deleted account emptied the rest before", async () => {
      const gone = [await old({ expiresAt: daysAgo(91) }), await old({ expiresAt: daysAgo(91), ...EMPTY })];
      const kept = await old({ expiresAt: daysAgo(89) });
      await d.db.insert(d.merchantInviteLinks).values([...gone, kept].flatMap(({ id }) => [1, 2].map(() => ({ inviteId: id, tokenHash: hash(randomUUID()) }))));
      await e.emptyOldInvites();
      expect([...(await linksOf(gone[0]!.id)), ...(await linksOf(gone[1]!.id))]).toEqual([]);
      expect(await linksOf(kept.id)).toHaveLength(2);
    });

    it("a WhatsApp note loses the name 90 days after it was made, whatever happened since", async () => {
      const { id: senderId } = await partner();
      const note = async (days: number, values = {}) => {
        const [saved] = await d.db.insert(d.merchantInvites).values({ senderKind: "partner", senderId, channel: "whatsapp", merchantName: "Hoda Ali", state: "sent", sentAt: daysAgo(days), createdAt: daysAgo(days), ...values }).returning();
        return saved!.id;
      };
      const gone = [await note(91), await note(91, { state: "cancelled", endedAt: daysAgo(1) }), await note(91, { state: "registered", registeredAt: daysAgo(1), merchantAccountId: randomUUID() })];
      const kept = await note(89);
      await e.emptyOldInvites();
      for (const id of gone) expect((await row(id)).merchantName).toBeNull();
      expect((await row(kept)).merchantName).toBe("Hoda Ali");
    });

    it("the address also goes from the records of its emails", async () => {
      const [past, open] = [await old({ expiresAt: daysAgo(91) }), await old({})];
      const resendId = `qa-${randomUUID()}`;
      const ids = [resendId, `${resendId}-2`].flatMap((id) => [id, `${id}-lost`]);
      const add = async (invite: typeof past, resendEmailId: string) => {
        const [saved] = await d.db
          .insert(d.emailDeliveries)
          .values({ emailType: "merchant_invite", referenceId: randomUUID(), recipient: invite.email!, resendEmailId, status: "bounced", errorMessage: `no ${invite.email}`, metadata: { inviteId: invite.id } })
          .returning();
        await d.db.insert(d.emailEvents).values({ eventId: randomUUID(), resendEmailId, type: "email.sent", payload: { data: { to: [invite.email] } } });
        // An email whose answer was lost has no record: only its tag says whose it is.
        await d.db.insert(d.emailEvents).values({ eventId: randomUUID(), resendEmailId: `${resendEmailId}-lost`, type: "email.sent", payload: { data: { to: [invite.email], tags: { invite_id: invite.id } } } });
        return saved!.id;
      };
      const [erased, kept] = [await add(past, resendId), await add(open, `${resendId}-2`)];
      try {
        await e.emptyOldInvites();
        const all = JSON.stringify([
          await d.db.select().from(d.emailDeliveries).where(inArray(d.emailDeliveries.id, [erased, kept])),
          await d.db.select().from(d.emailEvents).where(inArray(d.emailEvents.resendEmailId, ids)),
        ]);
        expect(all).not.toContain(past.email);
        expect(all.split(open.email!)).toHaveLength(5);
      } finally {
        await d.db.delete(d.emailEvents).where(inArray(d.emailEvents.resendEmailId, ids));
        await d.db.delete(d.emailDeliveries).where(inArray(d.emailDeliveries.id, [erased, kept]));
      }
    });

    it("a step that fails is logged, and every other one does its work", async () => {
      const employee = await makeEmployee();
      const [ids, events, merchants] = [[] as string[], [] as string[], [] as string[]];
      const request = async (values: Partial<typeof d.salesMerchantRequests.$inferInsert>) => {
        const [saved] = await d.db.insert(d.salesMerchantRequests).values({ memberId: employee.id, merchant: "Hoda Shop", reason: "Visited", merchantKey: address(), ...values }).returning();
        return async () => (await d.db.select().from(d.salesMerchantRequests).where(eq(d.salesMerchantRequests.id, saved!.id)))[0]!;
      };
      /** One thing to do for each step, in their order: whether it is done. */
      async function work(): Promise<Record<string, () => Promise<boolean>>> {
        const email = address();
        const merchant = await makeMerchant({ email });
        merchants.push(merchant);
        await d.db.execute(sql`INSERT INTO seller_account_deletions (seller_id, email, purge_after) VALUES (${merchant}, ${email}, now() + interval '30 days')`);
        const by = randomUUID();
        await d.db.update(d.merchantAcquisitions).set({ conflictMemberId: employee.id, conflictSource: "employee_link", conflictDecidedAt: sql`now()`, conflictDecidedBy: by, conflictDecisionReason: "Hoda said so" }).where(eq(d.merchantAcquisitions.merchantAccountId, merchant));
        await d.db.insert(d.merchantAcquisitionEvents).values({ merchantAccountId: merchant, fromKind: "none", toKind: "employee", toMemberId: employee.id, credited: [], madeBy: "admin", actorId: by, reason: "Hoda said so", doubleRewardReason: "Hoda said so" });
        await d.db.insert(d.salesCredits).values({ memberId: employee.id, merchantAccountId: merchant, merchantName: "Hoda Shop", kind: "paying", eventAt: new Date().toISOString(), month: "2027-01", state: "rejected", reason: "Hoda said so" });
        const [decision] = await d.db.insert(d.salesCaseDecisions).values({ kind: "left", merchantAccountId: merchant, subjectId: employee.id, reason: "Hoda said so", decidedBy: by }).returning();
        const [past, theirs, linked, mailed] = [await old({ expiresAt: daysAgo(91) }), await old({ email, emailHash: hash(email) }), await old({ expiresAt: daysAgo(91), ...EMPTY }), await old({ expiresAt: daysAgo(91), ...EMPTY })];
        const [named, waiting, answered] = [await request({ merchantKey: email }), await request({ createdAt: daysAgo(181) }), await request({ state: "refused", answer: "Not theirs", decidedBy: by, decidedAt: daysAgo(91) })];
        await d.db.insert(d.merchantInviteLinks).values({ inviteId: linked.id, tokenHash: hash(randomUUID()) });
        const [known, lost] = [`qa-${randomUUID()}`, `qa-${randomUUID()}`];
        events.push(known, lost);
        const [mail] = await d.db.insert(d.emailDeliveries).values({ emailType: "merchant_invite", referenceId: randomUUID(), recipient: address(), resendEmailId: known, status: "sent", metadata: { inviteId: mailed.id } }).returning();
        ids.push(mail!.id);
        await d.db.insert(d.emailEvents).values({ eventId: randomUUID(), resendEmailId: lost, type: "email.sent", payload: { data: { to: [address()], tags: { invite_id: mailed.id } } } });
        return {
          "old invites": async () => (await row(past.id)).email === null,
          "a deleted merchant's invites": async () => (await row(theirs.id)).email === null,
          "requests for them": async () => (await named()).merchant === null,
          "decisions about them": async () => (await d.db.select().from(d.salesCaseDecisions).where(eq(d.salesCaseDecisions.id, decision!.id)))[0]!.reason === null,
          "why a claim to them was refused": async () => (await d.db.select().from(d.merchantAcquisitions).where(eq(d.merchantAcquisitions.merchantAccountId, merchant)))[0]!.conflictDecisionReason === "[removed]",
          "why they were moved": async () => (await d.db.select().from(d.merchantAcquisitionEvents).where(eq(d.merchantAcquisitionEvents.merchantAccountId, merchant))).every((event) => event.reason === "[removed]" && event.doubleRewardReason === "[removed]"),
          "why a credit was taken back": async () => (await d.db.select().from(d.salesCredits).where(and(eq(d.salesCredits.merchantAccountId, merchant), eq(d.salesCredits.kind, "paying")))).every((credit) => credit.reason === "[removed]"),
          "requests of 180 days": async () => (await waiting()).state === "expired",
          "answers of 90 days": async () => (await answered()).answer === null,
          links: async () => (await linksOf(linked.id)).length === 0,
          "addresses in records": async () => (await d.db.select().from(d.emailDeliveries).where(eq(d.emailDeliveries.id, mail!.id)))[0]!.recipient === "erased",
          "addresses in events": async () => (await d.db.select().from(d.emailEvents).where(eq(d.emailEvents.resendEmailId, lost)))[0]!.payload === null,
        };
      }
      const { countTodoForAdmin, listTodoForAdmin } = await import("../../admin/todo.server");
      const waiting = async () => (await listTodoForAdmin("sales_cleanup", 10)).map(({ id, since }) => [id, typeof since]);
      const printed = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        await e.emptyOldInvites();
        const steps = Object.keys(await work());
        await e.emptyOldInvites();
        expect(printed).not.toHaveBeenCalled();
        expect(await waiting()).toEqual([]);
        for (const [at, step] of steps.entries()) {
          const done = await work();
          let query = 0;
          const execute = d.db.execute.bind(d.db);
          const broken = vi.spyOn(d.db, "execute").mockImplementation(((text: Parameters<typeof execute>[0]) => (query++ === at ? Promise.reject(new Error("hoda@shop.test is broken")) : execute(text))) as typeof d.db.execute);
          const emptied = await e.emptyOldInvites().finally(() => broken.mockRestore());
          expect(emptied, step).toBe(at ? 1 : 0);
          // The team sees it, once for all of them, until a whole run works again.
          expect([await waiting(), await countTodoForAdmin(["sales_cleanup"])], step).toEqual([[["sales_cleanup", "string"]], { sales_cleanup: 1 }]);
          const left = [];
          for (const [name, isDone] of Object.entries(done)) if (!(await isDone())) left.push(name);
          expect(left).toEqual([step]);
          expect(printed, step).toHaveBeenCalledTimes(1);
          expect(JSON.stringify(printed.mock.calls)).not.toContain("hoda@");
          printed.mockClear();
          await e.emptyOldInvites();
          expect(await waiting(), step).toEqual([]);
        }
      } finally {
        printed.mockRestore();
        await d.db.delete(d.emailEvents).where(inArray(d.emailEvents.resendEmailId, events));
        await d.db.delete(d.emailDeliveries).where(inArray(d.emailDeliveries.id, ids));
        for (const merchant of merchants) await d.db.execute(sql`DELETE FROM seller_account_deletions WHERE seller_id = ${merchant}`);
      }
    });

    it("finishes a deleted merchant whose details stayed that day; one who came back keeps theirs", async () => {
      const people = [];
      for (const status of ["pending", "cancelled"]) {
        const email = address();
        const merchant = await makeMerchant({ email });
        await d.db.execute(sql`INSERT INTO seller_account_deletions (seller_id, email, purge_after, status) VALUES (${merchant}, ${email}, now() + interval '30 days', ${status})`);
        people.push({ merchant, invite: await old({ email, emailHash: hash(email) }) });
      }
      try {
        await e.emptyOldInvites();
        const [gone, back] = people;
        expect(await row(gone!.invite.id)).toMatchObject(EMPTY);
        expect(await row(back!.invite.id)).toEqual(back!.invite);
      } finally {
        for (const { merchant } of people) await d.db.execute(sql`DELETE FROM seller_account_deletions WHERE seller_id = ${merchant}`);
      }
    });
  });
});
