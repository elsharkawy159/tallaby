import { randomUUID } from "node:crypto";
import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createAuthUsers, createPartners } from "../../../db/src/testing/auth-users";
import { FEE_TRIAL_DAYS } from "../orders/platform-fee.lib";
import { cairoToday } from "../products/preorder.lib";

/**
 * What a partner sees of their merchants and money (F-202a) against a Postgres
 * with 0242 applied. Skipped when TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

type AppDb = typeof import("@workspace/db");
type MerchantOptions = {
  name?: string;
  signedUpAt?: Date;
  createdAt?: Date;
  excluded?: boolean;
  plan?: string;
  planExpiresAt?: Date;
  site?: "draft" | "published";
};

describe.skipIf(!TEST_DATABASE_URL)("partner reports (integration)", { timeout: 60_000 }, () => {
  const tag = randomUUID().slice(0, 6);
  const people: string[] = [];
  let d: AppDb;
  let r: typeof import("./reports.server");

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    r = await import("./reports.server");
  }, 120_000);

  afterAll(async () => {
    if (!people.length) return;
    await d.db.update(d.sellers).set({ referredBySellerId: null }).where(inArray(d.sellers.id, people));
    await d.db.delete(d.sellerSubdomainRedirects).where(inArray(d.sellerSubdomainRedirects.sellerId, people));
    await d.db.delete(d.users).where(inArray(d.users.id, people));
  }, 120_000);

  const DAY = 86_400_000;
  const ago = (days: number) => new Date(Date.now() - days * DAY);
  /** The moment a Cairo clock shows `time` on `day`. */
  const cairo = async (day: string, time: string) => {
    const [row] = await d.db.execute<{ at: string }>(sql`SELECT to_char((${`${day} ${time}`}::timestamp AT TIME ZONE 'Africa/Cairo') AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS at`);
    return new Date(row!.at);
  };

  async function makePartner() {
    const id = randomUUID();
    await createAuthUsers(id);
    await createPartners(id);
    return id;
  }

  async function makeMerchant(partnerId: string, o: MerchantOptions = {}) {
    const id = randomUUID();
    await createAuthUsers(id);
    await d.db.insert(d.users).values({ id, isGuest: false });
    people.push(id);
    const sub = `pr-${tag}-${people.length}`;
    const signedUpAt = o.signedUpAt ?? new Date();
    await d.db.execute(sql`
      INSERT INTO sellers (id, business_name, display_name, slug, subdomain, support_email, support_phone, status, referred_by_seller_id, referred_at, created_at, referral_excluded_at, plan, plan_expires_at)
      VALUES (${id}, ${sub}, ${sub}, ${sub}, ${sub}, ${`${sub}@secret.test`}, '01055554444', 'approved', ${partnerId}, ${signedUpAt.toISOString()}, ${(o.createdAt ?? signedUpAt).toISOString()},
        ${o.excluded ? new Date().toISOString() : null}, ${o.plan ?? "free"}, ${o.planExpiresAt?.toISOString() ?? null})`);
    // The database opens the main store with the account.
    await d.db.update(d.stores).set({ ...(o.name !== undefined && { name: o.name }), siteStatus: o.site ?? "draft" }).where(eq(d.stores.sellerId, id));
    return id;
  }

  /** A succeeded top-up and, unless `amount` is null, its commission. */
  async function pay(partnerId: string, merchantId: string, paid: string, amount: string | null, o: { at?: Date; name?: string; cancelled?: string } = {}) {
    const at = (o.at ?? new Date()).toISOString();
    const [topUp] = await d.db.insert(d.sellerWalletTopUps).values({ sellerId: merchantId, amount: paid, provider: "kashier", status: "succeeded", createdAt: at }).returning();
    if (amount === null) return;
    await d.db.insert(d.referralCommissions).values({
      referrerSellerId: partnerId,
      referredSellerId: merchantId,
      merchantAccountId: merchantId,
      merchantName: o.name ?? "Saved name",
      topUpId: topUp!.id,
      topUpAmount: paid,
      amount,
      createdAt: at,
      ...(o.cancelled !== undefined && { status: "reversed", reversedAt: at, reversalReason: o.cancelled }),
    });
  }

  const everything = async (partnerId: string) => ({
    overview: await r.getPartnerOverview(partnerId, 30),
    merchants: await r.listPartnerMerchants(partnerId, { page: 1 }),
    commissions: await r.listPartnerCommissions(partnerId, { page: 1 }),
    choices: await r.listCommissionChoices(partnerId),
  });

  it("partner A never sees partner B's merchants or commissions", async () => {
    const [a, b] = [await makePartner(), await makePartner()];
    const mine = await makeMerchant(a, { name: "Mine" });
    const theirs = await makeMerchant(b, { name: "Theirs" });
    await pay(a, mine, "500.00", "100.00");
    await pay(b, theirs, "900.00", "180.00");
    await pay(b, theirs, "300.00", "60.00", { cancelled: "Not a real merchant" });

    const seen = await everything(a);
    expect(JSON.stringify(seen)).not.toContain(theirs);
    expect(seen.merchants.rows.map(({ id, name, totalPaid, commission }) => [id, name, totalPaid, commission])).toEqual([[mine, "Mine", "500.00", "100.00"]]);
    expect(seen.merchants).toMatchObject({ total: 1, found: 1, counts: { all: 1, active: 1 } });
    expect(seen.commissions.rows.map(({ merchantName, paid, amount }) => [merchantName, paid, amount])).toEqual([["Mine", "500.00", "100.00"]]);
    expect(seen.choices.merchants).toEqual([{ id: mine, name: "Mine" }]);
    // Theirs is cancelled, mine is not.
    expect(seen.choices.cancelled).toBe(false);
    expect(seen.overview).toMatchObject({ signUps: 1, converted: 1, activeMerchants: 1, earnedAllTime: "100.00", earnedThisMonth: "100.00", available: "100.00", followUp: [] });
    expect(seen.overview.days.at(-1)).toMatchObject({ signUps: 1, firstPayments: 1 });
    // Asking for the other partner's merchant by id, by an unknown id and by no id at all.
    for (const merchantId of [theirs, randomUUID(), "' OR 1=1"]) {
      expect(await r.listPartnerCommissions(a, { merchantId, page: 1 })).toEqual({ rows: [], total: 0 });
    }
    expect(await r.listPartnerCommissions(a, { merchantId: mine, page: 1 })).toMatchObject({ total: 1 });
  });

  it("returns no email, and no phone without the merchant's permission", async () => {
    const a = await makePartner();
    const id = await makeMerchant(a, { name: "Glow" });
    await pay(a, id, "500.00", "100.00");
    const { merchants, ...rest } = await everything(a);
    expect(JSON.stringify({ merchants, ...rest })).not.toMatch(/@|secret\.test|01055554444/);
    expect(Object.keys(merchants.rows[0]!).sort()).toEqual(
      ["commission", "earningDaysLeft", "id", "name", "notCounted", "percent", "phone", "plan", "published", "signedUpAt", "source", "stage", "totalPaid", "trialEndsAt"].sort(),
    );
    expect(merchants.rows[0]!.phone).toBeNull();
  });

  it("counts a sign-up at 00:30 Cairo in that Cairo day", async () => {
    const a = await makePartner();
    const today = cairoToday();
    // Still the day before in UTC.
    const id = await makeMerchant(a, { name: "Night", signedUpAt: await cairo(today, "00:30") });
    await pay(a, id, "500.00", "100.00", { at: await cairo(today, "00:40") });
    const { days, signUps, months, earnedThisMonth } = await r.getPartnerOverview(a, 7);
    expect(days).toHaveLength(7);
    expect(days.at(-1)).toEqual({ day: today, signUps: 1, firstPayments: 1 });
    expect(signUps).toBe(1);
    expect(months).toHaveLength(12);
    expect(months.at(-1)).toEqual({ month: today.slice(0, 7), earned: "100.00" });
    expect(earnedThisMonth).toBe("100.00");
  });

  it("puts a commission of the first minutes of a Cairo month in that month", async () => {
    const a = await makePartner();
    const id = await makeMerchant(a, { name: "Edge" });
    const month = `${cairoToday().slice(0, 7)}`;
    await pay(a, id, "100.00", "20.00", { at: await cairo(`${month}-01`, "00:10") });
    await pay(a, id, "200.00", "40.00", { at: new Date((await cairo(`${month}-01`, "00:00")).getTime() - 60_000) });
    const { months } = await r.getPartnerOverview(a, 7);
    expect(months.slice(-2).map(({ earned }) => earned)).toEqual(["40.00", "20.00"]);
    const inMonth = await r.listPartnerCommissions(a, { month, page: 1 });
    expect(inMonth.rows.map(({ amount }) => amount)).toEqual(["20.00"]);
    expect((await r.listCommissionChoices(a)).months).toEqual(months.slice(-2).map((row) => row.month).reverse());
  });

  it("keeps a deleted merchant's commission in the list with its name", async () => {
    const a = await makePartner();
    const id = await makeMerchant(a, { name: "Gone" });
    await pay(a, id, "500.00", "100.00", { name: "Gone store" });
    await d.db.execute(sql`DELETE FROM auth.users WHERE id = ${id}`);
    const seen = await everything(a);
    expect(seen.commissions.rows).toMatchObject([{ merchantName: "Gone store", amount: "100.00", status: "earned" }]);
    expect(seen.choices.merchants).toEqual([{ id, name: "Gone store" }]);
    expect((await r.listPartnerCommissions(a, { merchantId: id, page: 1 })).total).toBe(1);
    expect(seen.merchants).toMatchObject({ rows: [], total: 0 });
    expect(seen.overview).toMatchObject({ earnedAllTime: "100.00", available: "100.00", isNew: false });
  });

  it("shows a fake account as not counted and leaves it out of every number", async () => {
    const a = await makePartner();
    const id = await makeMerchant(a, { name: "Fake", excluded: true, signedUpAt: ago(1) });
    await pay(a, id, "500.00", "100.00", { cancelled: "Same phone" });
    const { overview, merchants, commissions } = await everything(a);
    expect(merchants.rows).toMatchObject([{ id, notCounted: true, commission: "0.00" }]);
    expect(merchants.total).toBe(1);
    expect(Object.values(merchants.counts)).toEqual([0, 0, 0, 0, 0]);
    // A stage lists only what its count says.
    expect(await r.listPartnerMerchants(a, { stage: "active", page: 1 })).toMatchObject({ rows: [], total: 0 });
    expect(overview).toMatchObject({ signUps: 0, converted: 0, activeMerchants: 0, earnedAllTime: "0.00", available: "0.00", followUp: [], isNew: false });
    expect(overview.days.every((day) => day.signUps === 0 && day.firstPayments === 0)).toBe(true);
    expect(commissions.rows).toMatchObject([{ status: "reversed", reason: "Same phone" }]);
  });

  it("search treats % as a character", async () => {
    const a = await makePartner();
    for (const name of ["Sale 50% off", "Under_score", "Back\\slash", "Plain"]) await makeMerchant(a, { name });
    const found = async (search: string) => (await r.listPartnerMerchants(a, { search, page: 1 })).rows.map(({ name }) => name);
    expect(await found("%")).toEqual(["Sale 50% off"]);
    expect(await found("_")).toEqual(["Under_score"]);
    expect(await found("\\")).toEqual(["Back\\slash"]);
    expect(await found("  pLAIN ")).toEqual(["Plain"]);
    expect(await found("nothing")).toEqual([]);
    expect((await r.listPartnerMerchants(a, { search: "plain", page: 1 })).counts).toMatchObject({ all: 1, on_trial: 1 });
    expect(await found("")).toHaveLength(4);
  });

  it("works out each merchant's stage, plan and money", async () => {
    const a = await makePartner();
    // Their last day of it.
    const trial = await makeMerchant(a, { name: "Trial", signedUpAt: ago(FEE_TRIAL_DAYS - 1) });
    const ended = await makeMerchant(a, { name: "Ended", signedUpAt: ago(20) });
    const active = await makeMerchant(a, { name: "Active", signedUpAt: ago(100), plan: "pro", planExpiresAt: ago(-10), site: "published" });
    const quiet = await makeMerchant(a, { name: "Quiet", signedUpAt: ago(400), plan: "basic", planExpiresAt: ago(70) });
    await pay(a, active, "1199.00", "239.80", { at: ago(90) });
    await pay(a, active, "300.00", null, { at: ago(80) });
    await pay(a, quiet, "499.00", "99.80", { at: ago(100) });

    const { rows, counts, total } = await r.listPartnerMerchants(a, { page: 1 });
    expect(rows.map(({ id, stage }) => [id, stage])).toEqual([[trial, "on_trial"], [ended, "trial_ended"], [active, "active"], [quiet, "quiet"]]);
    expect(counts).toEqual({ all: 4, on_trial: 1, trial_ended: 1, active: 1, quiet: 1 });
    expect(total).toBe(4);
    expect(rows[2]).toMatchObject({ plan: "pro", published: true, totalPaid: "1499.00", commission: "239.80" });
    // Its plan is over.
    expect(rows[3]).toMatchObject({ plan: "free", published: false, earningDaysLeft: 0 });
    expect(await r.listPartnerMerchants(a, { stage: "quiet", page: 1 })).toMatchObject({ total: 1, rows: [{ id: quiet }], counts });

    const overview = await r.getPartnerOverview(a, 30);
    expect(overview).toMatchObject({ signUps: 2, converted: 0, activeMerchants: 1, isNew: false });
    expect(overview.followUp.map(({ name }) => name)).toEqual(["Trial", "Ended"]);
  });

  it("doesn't follow up a merchant who signed up today", async () => {
    const a = await makePartner();
    await makeMerchant(a, { name: "Today" });
    expect(await r.getPartnerOverview(a, 30)).toMatchObject({ signUps: 1, followUp: [] });
  });

  it("follows up the 5 newest by sign-up, whatever their stage, and without their ids", async () => {
    const a = await makePartner();
    const quiet = await makeMerchant(a, { name: "Quiet", createdAt: ago(200), signedUpAt: ago(1) });
    await pay(a, quiet, "499.00", "99.80", { at: ago(100) });
    for (const days of [9, 7, 8, 11, 10]) await makeMerchant(a, { name: `Ended ${days}`, signedUpAt: ago(days) });
    const { followUp } = await r.getPartnerOverview(a, 7);
    expect(followUp.map(({ name }) => name)).toEqual(["Quiet", "Ended 7", "Ended 8", "Ended 9", "Ended 10"]);
    expect(Object.keys(followUp[0]!)).not.toContain("id");
  });

  it("says when a search matches outside the chosen stage", async () => {
    const a = await makePartner();
    await makeMerchant(a, { name: "Rose trial" });
    await makeMerchant(a, { name: "Fake one", excluded: true });
    const list = async (search: string, stage?: "active") => {
      const { total, found } = await r.listPartnerMerchants(a, { search, stage, page: 1 });
      return { total, found };
    };
    expect(await list("rose", "active")).toEqual({ total: 0, found: 1 });
    // An account that isn't counted is in no stage, and still found.
    expect(await list("fake", "active")).toEqual({ total: 0, found: 1 });
    expect(await list("fake")).toEqual({ total: 1, found: 1 });
    expect(await list("nobody", "active")).toEqual({ total: 0, found: 0 });
  });

  it("says what a reopened account gave up", async () => {
    const a = await makePartner();
    const id = await makeMerchant(a, { name: "Before closing" });
    await pay(a, id, "3500.00", "700.00");
    await d.db.update(d.partners).set({ forfeited: "300.00" }).where(eq(d.partners.id, a));
    expect(await r.getPartnerOverview(a, 7)).toMatchObject({ earnedAllTime: "700.00", available: "400.00", forfeited: "300.00" });
  });

  it("conversion is of those who signed up in the range", async () => {
    const a = await makePartner();
    const now = await makeMerchant(a, { name: "Now", signedUpAt: ago(2) });
    await makeMerchant(a, { name: "Idle", signedUpAt: ago(10) });
    const before = await makeMerchant(a, { name: "Before", signedUpAt: ago(50) });
    await pay(a, now, "300.00", "60.00", { at: ago(1) });
    await pay(a, before, "300.00", "60.00", { at: ago(40) });
    await pay(a, before, "300.00", "60.00", { at: ago(1) });
    expect(await r.getPartnerOverview(a, 7)).toMatchObject({ signUps: 1, converted: 1 });
    const month = await r.getPartnerOverview(a, 30);
    expect(month).toMatchObject({ signUps: 2, converted: 1 });
    // Only a merchant's first commission is a first payment.
    expect(month.days.reduce((sum, day) => sum + day.firstPayments, 0)).toBe(1);
    expect(month.days.reduce((sum, day) => sum + day.signUps, 0)).toBe(2);
  });

  it("a partner with nothing yet is new, with empty lists and full periods", async () => {
    const a = await makePartner();
    const { overview, merchants, commissions, choices } = await everything(a);
    expect(overview).toMatchObject({ isNew: true, signUps: 0, converted: 0, earnedAllTime: "0.00", available: "0.00" });
    expect([overview.months.length, overview.days.length]).toEqual([12, 30]);
    expect([merchants.total, commissions.total, choices]).toEqual([0, 0, { months: [], merchants: [], cancelled: false }]);
  });

  it("shows a balance below zero as it is", async () => {
    const a = await makePartner();
    const id = await makeMerchant(a, { name: "Below" });
    await pay(a, id, "3000.00", "600.00", { cancelled: "Fake" });
    await d.db.insert(d.referralPayouts).values({ referrerSellerId: a, amount: "600.00", method: "vodafone_cash", destination: {}, status: "paid", reference: "x", reviewedAt: new Date().toISOString() });
    expect(await r.getPartnerOverview(a, 7)).toMatchObject({ available: "-600.00", earnedAllTime: "0.00", isNew: false });
  });

  it("filters commissions by state and keeps a merchant's newest name", async () => {
    const a = await makePartner();
    const id = await makeMerchant(a, { name: "New name" });
    await pay(a, id, "100.00", "20.00", { name: "Old name", at: ago(2) });
    await pay(a, id, "200.00", "40.00", { name: "Old name", cancelled: "Not a real merchant" });
    expect((await r.listCommissionChoices(a)).cancelled).toBe(true);
    const amounts = async (status: "earned" | "reversed") => (await r.listPartnerCommissions(a, { status, page: 1 })).rows.map(({ amount, merchantName }) => [merchantName, amount]);
    expect(await amounts("earned")).toEqual([["New name", "20.00"]]);
    expect(await amounts("reversed")).toEqual([["New name", "40.00"]]);
  });

  it("with 200 merchants: 25 a page, and at most 6 queries for the overview", async () => {
    const a = await makePartner();
    await d.db.execute(sql`
      WITH ids AS (SELECT gen_random_uuid() AS id, n FROM generate_series(1, 200) n),
      logins AS (INSERT INTO auth.users (id, email, aud, role) SELECT id, 'bulk-' || id || '@example.test', 'authenticated', 'authenticated' FROM ids RETURNING id)
      SELECT count(*) FROM logins`);
    const ids = (await d.db.execute<{ id: string }>(sql`SELECT id FROM auth.users WHERE email LIKE 'bulk-%' ORDER BY id`)).map(({ id }) => id);
    people.push(...ids);
    try {
      await d.db.execute(sql`INSERT INTO public.users (id, is_guest) SELECT id, false FROM auth.users WHERE email LIKE 'bulk-%' ON CONFLICT DO NOTHING`);
      await d.db.execute(sql`
        INSERT INTO sellers (id, business_name, display_name, slug, subdomain, support_email, status, referred_by_seller_id, referred_at, created_at)
        SELECT id, 'Bulk', 'Bulk', 'b-' || id, 'b' || left(replace(id::text, '-', ''), 20), 'x@secret.test', 'approved', ${a}, now() - n * interval '1 day', now() - n * interval '1 day'
        FROM (SELECT id, row_number() OVER (ORDER BY id) AS n FROM auth.users WHERE email LIKE 'bulk-%') u`);
      await pay(a, ids[0]!, "500.00", "100.00");

      const unsafe = vi.spyOn(d.db.$client, "unsafe");
      const overview = await r.getPartnerOverview(a, 30);
      const queries = unsafe.mock.calls.length;
      unsafe.mockRestore();
      expect(queries).toBeGreaterThan(0);
      expect(queries).toBeLessThanOrEqual(6);
      expect(overview.followUp).toHaveLength(5);

      const [first, last, beyond] = await Promise.all([1, 8, 9_999].map((page) => r.listPartnerMerchants(a, { page })));
      expect([first!.rows.length, first!.total]).toEqual([25, 200]);
      expect(new Set([...first!.rows, ...last!.rows].map(({ id }) => id)).size).toBe(50);
      // A page past the end is the last one.
      expect(beyond!.rows).toEqual(last!.rows);
    } finally {
      await d.db.execute(sql`DELETE FROM auth.users WHERE email LIKE 'bulk-%'`);
    }
  });

  it("the pages of commissions don't repeat or skip a row", async () => {
    const a = await makePartner();
    const id = await makeMerchant(a, { name: "Busy" });
    const at = ago(1);
    for (let i = 0; i < 27; i++) await pay(a, id, "100.00", "20.00", { at });
    const [one, two] = await Promise.all([1, 2].map((page) => r.listPartnerCommissions(a, { page })));
    expect([one!.rows.length, two!.rows.length, two!.total]).toEqual([25, 2, 27]);
    expect(new Set([...one!.rows, ...two!.rows].map((row) => row.id)).size).toBe(27);
    expect((await r.listPartnerCommissions(a, { page: 50 })).rows).toEqual(two!.rows);
    const rows = await d.db.select().from(d.referralCommissions).where(eq(d.referralCommissions.referrerSellerId, a));
    expect(rows).toHaveLength(27);
  });

  describe("payouts and closing", () => {
    const BANK = { method: "bank", holderName: "Omar Ali", bankName: "CIB", accountNumber: "EG380019000500000000263180002" };
    const WALLET = { method: "vodafone_cash", holderName: "Omar Ali", phone: "01012345678" };
    let switchBefore: (typeof d.platformSwitches.$inferSelect)[] = [];
    const openPartners = (enabled: boolean) => d.db.insert(d.platformSwitches).values({ key: "partners_open", enabled }).onConflictDoUpdate({ target: d.platformSwitches.key, set: { enabled } });

    beforeAll(async () => {
      switchBefore = await d.db.select().from(d.platformSwitches).where(eq(d.platformSwitches.key, "partners_open"));
      await openPartners(true);
    });
    afterAll(async () => {
      await d.db.delete(d.platformSwitches).where(eq(d.platformSwitches.key, "partners_open"));
      if (switchBefore.length) await d.db.insert(d.platformSwitches).values(switchBefore);
    });

    const payout = (partnerId: string, amount: string, o: Partial<typeof d.referralPayouts.$inferInsert> = {}) =>
      d.db.insert(d.referralPayouts).values({ referrerSellerId: partnerId, amount, method: "bank", destination: BANK, ...o });

    it("shows only the partner's own requests, newest first, and no full account or ID number", async () => {
      const [a, b] = [await makePartner(), await makePartner()];
      await pay(a, await makeMerchant(a), "10000.00", "2000.00");
      await payout(a, "600.00", { status: "paid", reference: "REF-1", createdAt: ago(9).toISOString(), reviewedAt: ago(8).toISOString() });
      await payout(a, "700.00", { status: "rejected", rejectionReason: "Wrong account", createdAt: ago(5).toISOString(), reviewedAt: ago(4).toISOString() });
      await payout(a, "500.00", { method: "vodafone_cash", destination: WALLET });
      await payout(b, "900.00", { status: "paid", reference: "REF-B", reviewedAt: ago(1).toISOString() });
      await d.db.insert(d.users).values({ id: a, isGuest: false });
      await d.db.insert(d.identityChecks).values({ userId: a, source: "partners", legalName: "Omar Ali", idType: "national_id", idNumber: "29801010123456", status: "rejected", rejectionReason: "Not readable" });
      await d.db.update(d.partners).set({ payoutDestination: BANK }).where(eq(d.partners.id, a));

      const seen = await r.getPartnerPayouts(a, "secret");
      expect(seen.history.map(({ amount, status, destination, reference, reason }) => [amount, status, destination, reference, reason])).toEqual([
        ["500.00", "requested", "•••••••5678", null, null],
        ["700.00", "rejected", "CIB •••• 0002", null, "Wrong account"],
        ["600.00", "paid", "CIB •••• 0002", "REF-1", null],
      ]);
      expect(seen).toMatchObject({
        available: 90_000,
        requested: 50_000,
        block: "open_request",
        // Paid before, so the ID isn't needed any more.
        identityNeeded: false,
        identity: { state: "rejected", reason: "Not readable", idLast4: "3456" },
        saved: { method: "bank", holderName: "Omar Ali", bankName: "CIB", masked: "CIB •••• 0002" },
      });
      expect(JSON.stringify(seen)).not.toMatch(/29801010123456|EG38001900|01012345678|REF-B/);
    });

    it("asks for the ID only while the check is on, and says what is missing", async () => {
      const a = await makePartner();
      expect(await r.getPartnerPayouts(a, "secret")).toMatchObject({ available: 0, block: "below_minimum", identityNeeded: true, saved: null, history: [] });
      await pay(a, await makeMerchant(a), "2500.00", "500.00");
      expect(await r.getPartnerPayouts(a, "secret")).toMatchObject({ available: 50_000, block: "id_required" });
      await openPartners(false);
      try {
        expect(await r.getPartnerPayouts(a, "secret")).toMatchObject({ block: null, identityNeeded: false });
      } finally {
        await openPartners(true);
      }
      await d.db.update(d.partners).set({ status: "suspended" }).where(eq(d.partners.id, a));
      expect(await r.getPartnerPayouts(a, "secret")).toMatchObject({ block: "suspended" });
    });

    it("says what closing gives up, what is still asked for, and whether there is a store", async () => {
      const a = await makePartner();
      const merchant = await makeMerchant(a);
      expect(await r.getClosing(a)).toEqual({ lost: 0, open: 0, hasStore: false });
      await pay(a, merchant, "5000.00", "1000.00");
      await payout(a, "600.00");
      expect(await r.getClosing(a)).toEqual({ lost: 40_000, open: 60_000, hasStore: false });
      // Below zero there is nothing to lose.
      await d.db.update(d.referralCommissions).set({ status: "reversed", reversedAt: ago(0).toISOString(), reversalReason: "Not a real merchant" }).where(eq(d.referralCommissions.referrerSellerId, a));
      expect(await r.getClosing(a)).toMatchObject({ lost: 0, open: 60_000 });
      await createPartners(merchant);
      expect(await r.getClosing(merchant)).toMatchObject({ hasStore: true });
    });
  });
});
