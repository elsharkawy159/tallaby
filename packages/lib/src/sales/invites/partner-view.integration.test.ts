import { createHash, randomUUID } from "node:crypto";
import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createPartners } from "../../../../db/src/testing/auth-users";
import { salesFixtures } from "../testing";
import type { InviteErrorCode } from "./invites.lib";

/**
 * A partner's email invite reads "Invited" whatever became of its email (F-202d, ruling I-13):
 * nothing they can see or do may tell one case from another. Skipped when TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
vi.mock("../../stores/platform-switches.server", async (original) => ({ ...(await original<object>()), isSwitchOn: async () => true }));

/** What becomes of the email of each case. `unsent`: the invites have no key at the provider, so no round takes it. */
const CASES = ["free", "opened", "account", "opted_out", "bounced_before", "other_partner", "bounces_later", "complains_later", "refused", "outage", "unsent"] as const;
type Case = (typeof CASES)[number];
/** The worker's rounds that were over: none yet, all of them, and also the provider's later word. */
const STAGES = ["before a round", "after the rounds", "after a late bounce"] as const;

describe.skipIf(!TEST_DATABASE_URL)("a partner's invites look the same (integration)", { timeout: 120_000 }, () => {
  let d: typeof import("@workspace/db");
  let e: typeof import("./emails.server");
  let i: typeof import("./invites.server");
  const { makeLogin, loadSignUp, makeMerchant, cleanUp } = salesFixtures(() => d);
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
  const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  async function partner() {
    const login = await makeLogin();
    await createPartners(login.id);
    await d.db.update(d.partners).set({ termsAcceptedAt: daysAgo(0) }).where(eq(d.partners.id, login.id));
    senders.push(login.id);
    return { kind: "partner" as const, id: login.id };
  }
  type Sender = Awaited<ReturnType<typeof partner>>;
  const send = (sender: Sender, email: string) => i.createInvite(sender, { channel: "email", email, merchantName: "Hoda Ali", locale: "ar" });
  const change = (ids: string[], values: Partial<Record<keyof typeof d.merchantInvites.$inferInsert, unknown>>) => d.db.update(d.merchantInvites).set(values as object).where(inArray(d.merchantInvites.id, ids));

  /** One invite of each case by one partner, brought to `stage`. */
  async function invites(stage: (typeof STAGES)[number]) {
    const [p, other] = [await partner(), await partner()];
    const emails = Object.fromEntries(CASES.map((name) => [name, `shop-${randomUUID()}@example.test`])) as Record<Case, string>;
    hashes.push(...Object.values(emails).map(hash));
    await makeMerchant({ email: emails.account });
    await d.db.insert(d.merchantInviteOptOuts).values({ emailHash: hash(emails.opted_out) });
    const back = await send(other, emails.bounced_before);
    await change([(back as { inviteId: string }).inviteId], { state: "not_delivered", notDeliveredReason: "bounced", sentAt: daysAgo(40), endedAt: daysAgo(40), createdAt: daysAgo(40) });
    await send(other, emails.other_partner);

    const ids = {} as Record<Case, string>;
    for (const name of CASES) {
      const answer = await send(p, emails[name]);
      expect(answer, name).toEqual({ ok: true, inviteId: expect.any(String) });
      ids[name] = (answer as { inviteId: string }).inviteId;
    }
    const all = Object.values(ids);
    if (stage !== "before a round") {
      const caseOf = new Map(CASES.map((name) => [ids[name], name]));
      await change([ids.unsent], { nextEmailAt: daysAgo(-1) });
      for (let round = 0; round < 11; round++) {
        await change(all.filter((id) => id !== ids.unsent), { nextEmailAt: null });
        for (const mail of await e.takeInviteMail(100)) {
          const name = caseOf.get(mail.inviteId);
          const links = name && (await e.prepareInviteMail(mail));
          if (!links || name === "outage") continue;
          if (name === "refused") await e.failInviteMail(mail, links.token);
          else await e.finishInviteMail(mail);
          if (name === "opened") await i.readInvite(links.token);
        }
      }
    }
    if (stage === "after a late bounce") {
      await e.endInviteByProvider(ids.bounces_later, "bounced");
      await e.endInviteByProvider(ids.complains_later, "complained");
    }
    const saved = await d.db.select().from(d.merchantInvites).where(inArray(d.merchantInvites.id, all));
    return { p, ids, all, emails, saved: Object.fromEntries(CASES.map((name) => [name, saved.find(({ id }) => id === ids[name])!])) as Record<Case, (typeof saved)[number]> };
  }

  /** Everything a list tells, once for all rows: they differ in nothing but what the partner typed and when. */
  async function seen(p: Sender, state: string, half: "waiting" | "ended") {
    const whole = await i.listInvites(p, { page: 1, state: null });
    const alike = whole.rows.map(({ id, email, createdAt, expiresAt, ...rest }) => ({ ...rest, days: Math.round((Date.parse(expiresAt!) - Date.parse(createdAt)) / 86_400_000), known: Boolean(id && email) }));
    expect(alike).toEqual(Array(CASES.length).fill({ channel: "email", merchantName: "Hoda Ali", locale: "ar", source: null, state, sentAt: null, remindedAt: null, registeredAt: null, days: 60, known: true }));
    expect(JSON.stringify(whole.rows)).not.toMatch(/reason|account|opted|bounce|token|hash|cancelledAt|endedAt|openedAt/i);
    const counts = { waiting: half === "waiting" ? CASES.length : 0, ended: half === "ended" ? CASES.length : 0 };
    expect(whole).toMatchObject({ total: CASES.length, counts });
    for (const group of ["waiting", "ended"] as const) expect(await i.listInvites(p, { page: 1, state: group })).toMatchObject({ total: counts[group], counts });
    for (const filter of ["invited", "cancelled", "expired", "queued", "sent", "opened", "unconfirmed", "not_delivered"] as const) {
      expect((await i.listInvites(p, { page: 1, state: filter })).total, filter).toBe(filter === state ? CASES.length : 0);
    }
  }
  const forAll = async <T>(all: string[], run: (id: string) => Promise<T>) => {
    const answers: T[] = [];
    for (const id of all) answers.push(await run(id));
    return answers;
  };
  const same = (answer: { ok: true } | { ok: false; error: InviteErrorCode }) => Array(CASES.length).fill(answer);
  const emptied = async (ids: string[]) => (await d.db.select().from(d.merchantInvites).where(inArray(d.merchantInvites.id, ids))).map(({ email, merchantName }) => email === null && merchantName === null);

  it("the cases are what they are called", async () => {
    const { saved } = await invites("after a late bounce");
    expect(Object.fromEntries(CASES.map((name) => [name, `${saved[name].state} ${saved[name].notDeliveredReason ?? ""}`.trim()]))).toEqual({
      free: "sent", opened: "opened", account: "not_delivered account", opted_out: "not_delivered opted_out", bounced_before: "not_delivered bounced", other_partner: "not_delivered other_partner",
      bounces_later: "not_delivered bounced", complains_later: "not_delivered bounced", refused: "not_delivered failed", outage: "queued", unsent: "queued",
    });
  });

  describe.each(STAGES)("%s", (stage) => {
    it("the list, the counts, the filter, cancelling, cancelling twice and inviting again", async () => {
      const { p, all, emails, saved } = await invites(stage);
      await seen(p, "invited", "waiting");
      const again = () => forAll(Object.values(emails), (email) => send(p, email));
      expect(await again()).toEqual(same({ ok: false, error: "invited_recently" }));

      expect(await forAll(all, (id) => i.cancelInvite(p, id))).toEqual(same({ ok: true }));
      await seen(p, "cancelled", "ended");
      expect(await forAll(all, (id) => i.cancelInvite(p, id))).toEqual(same({ ok: false, error: "not_open_invite" }));
      // Why one wasn't delivered stays known: the next sender's answer depends on it.
      for (const name of CASES) {
        const [now] = await d.db.select().from(d.merchantInvites).where(eq(d.merchantInvites.id, saved[name].id));
        const { state, notDeliveredReason, endedAt } = saved[name];
        expect(now, name).toMatchObject(state === "not_delivered" ? { state, notDeliveredReason, endedAt } : { state: "cancelled", notDeliveredReason: null });
      }
      // The provider's word comes after the cancel.
      for (const id of all) await e.endInviteByProvider(id, "bounced");
      await seen(p, "cancelled", "ended");
      expect(await again()).toEqual(same({ ok: false, error: "invited_recently" }));
      await change(all, { createdAt: daysAgo(29.9) });
      expect(await again()).toEqual(same({ ok: false, error: "invited_recently" }));
      await change(all, { createdAt: daysAgo(30.1) });
      expect((await again()).map(({ ok }) => ok)).toEqual(Array(CASES.length).fill(true));
    });

    it("after the end, and emptying", async () => {
      const { p, all } = await invites(stage);
      // As if all of it had happened 61 days earlier.
      const earlier = (column: string) => sql.raw(`${column} - interval '61 days'`);
      await change(all, { createdAt: earlier("created_at"), expiresAt: earlier("expires_at"), sentAt: earlier("sent_at"), endedAt: earlier("ended_at") });
      await seen(p, "expired", "ended");
      expect(await forAll(all, (id) => i.cancelInvite(p, id))).toEqual(same({ ok: false, error: "not_open_invite" }));
      await change(all, { expiresAt: daysAgo(89) });
      await e.emptyOldInvites();
      expect(await emptied(all)).toEqual(Array(CASES.length).fill(false));
      await change(all, { expiresAt: daysAgo(91) });
      await e.emptyOldInvites();
      expect(await emptied(all)).toEqual(Array(CASES.length).fill(true));
    });

    it("emptying after a cancel counts from the cancel", async () => {
      const { p, all } = await invites(stage);
      await forAll(all, (id) => i.cancelInvite(p, id));
      await change(all, { cancelledAt: daysAgo(89) });
      await e.emptyOldInvites();
      expect(await emptied(all)).toEqual(Array(CASES.length).fill(false));
      await change(all, { cancelledAt: daysAgo(91) });
      await e.emptyOldInvites();
      expect(await emptied(all)).toEqual(Array(CASES.length).fill(true));
    });
  });

  it("a merchant who signs up shows as signed up, also when the invite was cancelled in between", async () => {
    const { p, ids, emails } = await invites("after the rounds");
    await i.cancelInvite(p, ids.opened);
    const merchantAccountId = await makeMerchant({ email: emails.free });
    const { useInvite } = await import("./claims.server");
    for (const inviteId of [ids.free, ids.opened]) await d.db.transaction((tx) => useInvite(tx, { inviteId, merchantAccountId }));
    const { rows } = await i.listInvites(p, { page: 1, state: "registered" });
    expect(rows.map(({ id }) => id).sort()).toEqual([ids.free, ids.opened].sort());
    expect((await i.listInvites(p, { page: 1, state: null })).counts).toEqual({ waiting: CASES.length - 2, ended: 2 });
    expect(await i.cancelInvite(p, ids.free)).toEqual({ ok: false, error: "not_open_invite" });
  });
});
