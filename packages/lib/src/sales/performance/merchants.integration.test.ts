import { randomInt, randomUUID } from "node:crypto";
import { drizzle } from "drizzle-orm/postgres-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { addCalendarDays, cairoDate } from "../../emails/seller-insights.lib";
import { FEE_TRIAL_DAYS } from "../../orders/platform-fee.lib";
import { cairoMonth } from "../month.lib";
import { salesFixtures } from "../testing";

/** The merchants of an employee and of a team (F-202d, phase 6) against a Postgres. Skipped when TEST_DATABASE_URL is unset. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

// The switch is one row that every suite shares.
const world = vi.hoisted(() => ({ open: true }));
vi.mock("../../stores/platform-switches.server", async (original) => ({ ...(await original<object>()), isSwitchOn: async () => world.open }));

describe.skipIf(!TEST_DATABASE_URL)("the merchants somebody brought (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let s: typeof import("../server");
  const { makeLogin, makeAdmin, makeEmployee, loadSignUp, makeMerchant, makePayment, setMinimum, clearMinimums, track, cleanUp } = salesFixtures(() => d);
  const today = cairoDate(new Date());
  const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  const notFound = { ok: false, error: "not_found" };
  const [orders, left]: [string[], string[]] = [[], []];
  let admin: string;

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    await loadSignUp();
    s = await import("../server");
    admin = (await makeAdmin("sales.manage")).id;
    // As Supabase has it; a test database may have been made without it.
    await d.db.execute(d.sql`ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS last_sign_in_at timestamptz`);
  }, 120_000);
  beforeEach(() => void (world.open = true));
  afterAll(async () => {
    if (orders.length) await d.db.delete(d.orders).where(d.inArray(d.orders.id, orders));
    if (left.length) await d.db.delete(d.sellerAccountDeletions).where(d.inArray(d.sellerAccountDeletions.sellerId, left));
    await cleanUp();
  }, 120_000);

  type Values = Parameters<typeof makeEmployee>[0];
  async function person(values: Values = {}) {
    const { id: userId } = await makeLogin();
    return { ...(await makeEmployee({ userId, linkedAt: new Date().toISOString(), ...values })), userId };
  }
  const manager = (values: Values = {}) => person({ role: "manager", ...values });

  type Shop = { name?: string; registeredAt?: string; phone?: string; email?: string; store?: "draft" | "published" | "none"; source?: string; method?: string };
  /** A merchant who signed up from this person's link, then changed by hand. */
  async function shop(memberId: string, { name, registeredAt, store = "draft", source, method, ...contact }: Shop = {}): Promise<string> {
    const id = await makeMerchant(contact);
    const { db, eq } = d;
    await db.update(d.merchantAcquisitions).set({ ownerKind: "employee", ownerMemberId: memberId, ownerPartnerId: null, source: source ?? "employee_link", method: method ?? "link", ...(registeredAt && { registeredAt }) }).where(eq(d.merchantAcquisitions.merchantAccountId, id));
    if (registeredAt) await db.update(d.sellers).set({ createdAt: registeredAt }).where(eq(d.sellers.id, id));
    await db.update(d.stores).set({ ...(name !== undefined && { name }), siteStatus: store === "published" ? "published" : "draft", ...(store === "none" && { deletedAt: new Date().toISOString() }) }).where(eq(d.stores.sellerId, id));
    return id;
  }
  const paid = (merchantAccountId: string, { creditedAt = ago(1), kind = "top_up" } = {}) =>
    d.db.insert(d.merchantFirstPayments).values({ merchantAccountId, merchantName: "Shop", amount: "4321.00", kind, creditedAt, topUpId: randomUUID(), rewardable: true });
  const credit = (memberId: string, merchantAccountId: string, state: "pending" | "approved" | "rejected") =>
    d.db.insert(d.salesCredits).values({ memberId, merchantAccountId, kind: "paying", state, month: cairoMonth(new Date()), eventAt: ago(1), ...(state === "approved" && { approvedAt: ago(0) }), ...(state === "rejected" && { reason: "quiet-reason" }) });
  async function leaves(sellerId: string, status = "pending") {
    left.push(sellerId);
    await d.db.insert(d.sellerAccountDeletions).values({ sellerId, email: "gone@example.test", purgeAfter: ago(-30), status });
  }

  async function product(sellerId: string, values: Partial<typeof d.products.$inferInsert> = {}): Promise<string> {
    const [category] = await d.db.select({ id: d.categories.id }).from(d.categories).limit(1);
    const [store] = await d.db.select({ id: d.stores.id }).from(d.stores).where(d.eq(d.stores.sellerId, sellerId)).limit(1);
    const [row] = await d.db.insert(d.products).values({ sellerId, storeId: store!.id, categoryId: category!.id, status: "active", quantity: "1", price: 100, images: [], sku: `SM-${randomUUID().slice(0, 12)}`, ...values } as never).returning({ id: d.products.id });
    return row!.id;
  }
  async function order(sellerId: string, productId: string, values: Partial<typeof d.orders.$inferInsert> = {}) {
    const id = randomUUID();
    orders.push(id);
    await d.db.insert(d.orders).values({ id, orderNumber: `SM-${id.slice(0, 8)}`, userId: sellerId, subtotal: "7654.00", totalAmount: "7654.00", status: "confirmed", paymentStatus: "pending", paymentMethod: "cash_on_delivery", ...values });
    await d.db.insert(d.orderItems).values({ orderId: id, productId, sellerId, sku: "SM", productName: "Scarf", quantity: 1, price: "7654.00", subtotal: "7654.00", total: "7654.00", commissionAmount: "0", commissionRate: "0", sellerEarning: "7654.00" } as never);
  }

  type Query = Parameters<typeof s.listSalesMerchants>[1];
  async function list(userId: string, query: Partial<Query> = {}) {
    const answer = await s.listSalesMerchants(userId, { scope: "own", page: 1, ...query });
    if (!answer.ok) throw new Error(answer.error);
    return answer;
  }
  const ids = async (userId: string, query: Partial<Query> = {}) => (await list(userId, query)).rows.map(({ merchantId }) => merchantId);
  const one = async (userId: string, query: Partial<Query> = {}) => (await list(userId, query)).rows[0]!;

  describe("one's own", () => {
    it("says what the work needs, and nothing of what was paid or sold", async () => {
      const p = await person();
      const phone = `010${String(randomInt(1e8)).padStart(8, "0")}`;
      const id = await shop(p.id, { name: "Hoda Shop", store: "published", registeredAt: ago(20), phone });
      await paid(id, { creditedAt: ago(3), kind: "subscription" });
      await credit(p.id, id, "pending");
      const kept = await product(id);
      await product(id, { deletedAt: ago(1) });
      await order(id, kept);
      await order(id, kept);
      await order(id, kept, { status: "cancelled" });
      await order(id, kept, { isTest: true });
      await order(id, kept, { status: "payment_processing" });
      const { rows, total, counts } = await list(p.userId);
      expect({ total, counts }).toEqual({ total: 1, counts: { all: 1, no_store: 0, trial: 0, no_payment: 0, paying: 1 } });
      expect(rows).toEqual([
        {
          merchantId: id, name: "Hoda Shop", deleted: false, stage: "paying", industry: null, registeredAt: expect.any(String), source: "employee_link",
          payment: "waiting", paidAt: expect.any(String), paidWith: "subscription",
          plan: "free", published: true, products: 1, orders: 2, lastActivityAt: expect.any(String),
          contact: { phone, email: expect.stringContaining("@") }, leadId: null, owner: null,
        },
      ]);
      expect(JSON.stringify(rows)).not.toMatch(/4321|7654|Scarf/);
    });

    it("never lists somebody else's or a partner's, and no id of theirs helps", async () => {
      const [mine, other] = [await person(), await person()];
      const hers = await shop(other.id);
      const ofPartner = await makeMerchant();
      await d.db.update(d.merchantAcquisitions).set({ ownerKind: "partner", ownerPartnerId: hers, ownerMemberId: null, source: "partner_link", method: "link" }).where(d.eq(d.merchantAcquisitions.merchantAccountId, ofPartner));
      const nobodys = await makeMerchant();
      const own = await shop(mine.id);
      expect(await ids(mine.userId)).toEqual([own]);
      expect(await ids(other.userId)).not.toContain(ofPartner);
      expect(await ids(other.userId)).not.toContain(nobodys);
      expect(await s.listSalesMerchants(mine.userId, { scope: "own", memberId: other.id, page: 1 })).toEqual(notFound);
      expect(await s.listSalesMerchants(mine.userId, { scope: "team", page: 1 })).toEqual(notFound);
      expect(await s.listSalesMerchants(mine.userId, { scope: "team", memberId: other.id, page: 1 })).toEqual(notFound);
    });

    it("is there for nobody who doesn't work here now", async () => {
      const people = [
        await person({ status: "paused" }),
        await person({ status: "ended", endedOn: addCalendarDays(today, -1) }),
        await person({ joinedOn: addCalendarDays(today, 3) }),
      ];
      for (const { id, userId } of people) {
        await shop(id);
        expect(await s.listSalesMerchants(userId, { scope: "own", page: 1 })).toEqual(notFound);
      }
      for (const userId of [(await makeLogin()).id, randomUUID(), "x"]) expect(await s.listSalesMerchants(userId, { scope: "own", page: 1 })).toEqual(notFound);
      const p = await person();
      world.open = false;
      expect(await s.listSalesMerchants(p.userId, { scope: "own", page: 1 })).toEqual(notFound);
    });

    it("a merchant who moved is in the second person's list only, without a word of where from", async () => {
      const [first, second] = [await person(), await person()];
      const id = await makeMerchant({ emp: first.referralCode });
      await paid(id);
      await credit(first.id, id, "approved");
      expect(await one(first.userId)).toMatchObject({ source: "employee_link", payment: "counted", paidWith: "top_up" });
      expect(await s.moveMerchant(admin, { merchantAccountId: id, memberId: second.id, credit: { registered: false, paying: false }, reason: "Another city" })).toMatchObject({ ok: true });
      expect(await ids(first.userId)).toEqual([]);
      const row = await one(second.userId);
      expect(row).toMatchObject({ merchantId: id, source: "admin", payment: "elsewhere", paidAt: null, paidWith: null, stage: "paying", owner: null });
      expect(JSON.stringify(row)).not.toContain(first.id);
    });

    it("a source that names a partner is never told, whatever the row says", async () => {
      const p = await person();
      await shop(p.id, { source: "partner_invite", method: "admin" });
      await shop(p.id, { source: "partner_link", method: "lead" });
      expect((await list(p.userId)).rows.map(({ source }) => source)).toEqual(["admin", "admin"]);
    });

    it("a payment that was refused says so without the reason", async () => {
      const p = await person();
      const id = await shop(p.id);
      await paid(id);
      await credit(p.id, id, "rejected");
      const row = await one(p.userId);
      expect(row.payment).toBe("rejected");
      expect(JSON.stringify(row)).not.toContain("quiet-reason");
      // Refused once and given again: the live one counts.
      await credit(p.id, id, "approved");
      expect((await one(p.userId)).payment).toBe("counted");
    });

    it("a payment under the smallest amount that counted that day is said to be one, never as none (ruling D-7)", async () => {
      const p = await person();
      const small = await shop(p.id, { registeredAt: ago(1) });
      const afterRaise = await shop(p.id, { registeredAt: ago(2) });
      const beforeRaise = await shop(p.id, { registeredAt: ago(3) });
      const failed = await shop(p.id, { registeredAt: ago(4) });
      await shop(p.id, { registeredAt: ago(5) });
      await setMinimum(ago(0.5), "500.00");
      try {
        await makePayment(small, { amount: "299.99", at: ago(0.9) });
        await makePayment(afterRaise, { amount: "400.00", at: ago(0.2) });
        await makePayment(beforeRaise, { amount: "400.00", at: ago(1) });
        const topUp = await makePayment(failed, { amount: "100.00", at: ago(1) });
        await d.db.update(d.sellerWalletTopUps).set({ status: "failed" }).where(d.eq(d.sellerWalletTopUps.id, topUp));
        const { rows, counts } = await list(p.userId);
        expect(rows.map(({ payment }) => payment === "below")).toEqual([true, true, false, false, false]);
        expect(rows.at(-1)!.payment).toBe("none");
        expect(rows[0]).toMatchObject({ stage: "trial", paidAt: null, paidWith: null });
        expect(counts.paying).toBe(0);
        expect(JSON.stringify(rows)).not.toMatch(/299\.99|400|500/);
        // A later one that counts is what is told.
        await paid(small);
        await credit(p.id, small, "pending");
        expect((await one(p.userId)).payment).toBe("waiting");
      } finally {
        await clearMinimums();
      }
    });

    it("a missing credit given by an admin leaves the source; one that came from somebody else has none", async () => {
      const [p, other] = [await person(), await person()];
      const give = (merchantAccountId: string, memberId: string, paying: boolean) => s.moveMerchant(admin, { merchantAccountId, memberId, credit: { registered: false, paying }, reason: "A missing credit" });
      const id = await makeMerchant({ emp: p.referralCode });
      await paid(id);
      expect(await give(id, p.id, true)).toMatchObject({ ok: true });
      expect(await one(p.userId)).toMatchObject({ source: "employee_link" });
      // There and back: who had them in between is never told.
      expect(await give(id, other.id, false)).toMatchObject({ ok: true });
      expect(await one(other.userId)).toMatchObject({ source: "admin" });
      expect(await give(id, p.id, false)).toMatchObject({ ok: true });
      expect(await one(p.userId)).toMatchObject({ source: "admin" });
    });
  });

  it("each stage, by the trial's own length", async () => {
    const p = await person();
    const made = {
      no_store: [await shop(p.id, { store: "none" })],
      trial: [await shop(p.id, { registeredAt: ago(FEE_TRIAL_DAYS - 0.1) })],
      no_payment: [await shop(p.id, { registeredAt: ago(FEE_TRIAL_DAYS + 0.1) })],
      paying: [await shop(p.id, { registeredAt: ago(30) }), await shop(p.id, { registeredAt: ago(31), store: "none" })],
    };
    for (const id of made.paying) await paid(id);
    const gone = await shop(p.id, { registeredAt: ago(40) });
    await leaves(gone);
    const counts = { all: 6, no_store: 1, trial: 1, no_payment: 1, paying: 2 };
    for (const [stage, expected] of Object.entries(made)) {
      const answer = await list(p.userId, { stage: stage as keyof typeof made });
      expect(answer.rows.map(({ merchantId }) => merchantId)).toEqual(expected);
      expect(answer.rows.every((row) => row.stage === stage)).toBe(true);
      expect(answer).toMatchObject({ total: expected.length, counts });
    }
    expect((await list(p.userId)).rows.at(-1)).toMatchObject({ merchantId: gone, stage: null });
  });

  it("a deleted merchant keeps no name, no contact and no fact of the store", async () => {
    const p = await person();
    const [asked, stayed] = [await shop(p.id, { name: "Quiet Name", store: "published", registeredAt: ago(2) }), await shop(p.id, { name: "Came Back", registeredAt: ago(3) })];
    await product(asked);
    await leaves(asked);
    await leaves(stayed, "cancelled");
    // The account is gone and the saved name isn't.
    const purged = track.merchant(randomUUID());
    await d.db.insert(d.merchantAcquisitions).values({ merchantAccountId: purged, merchantName: "Quiet Name", registeredAt: ago(4), source: "employee_link", method: "link", ownerKind: "employee", ownerMemberId: p.id });
    const { rows } = await list(p.userId);
    const nothing = { deleted: true, name: "", contact: null, leadId: null, industry: null, stage: null, plan: "free", published: false, products: 0, orders: 0, lastActivityAt: null };
    expect(rows).toEqual([expect.objectContaining({ merchantId: asked, ...nothing }), expect.objectContaining({ merchantId: stayed, deleted: false, name: "Came Back" }), expect.objectContaining({ merchantId: purged, ...nothing })]);
    expect(await ids(p.userId, { search: "quiet" })).toEqual([]);
  });

  it("the industry and the link are of this person's own lead, else of their own invite", async () => {
    const [p, other] = [await person(), await person()];
    const [fromLead, fromInvite, notTheirs] = [await shop(p.id, { registeredAt: ago(1) }), await shop(p.id, { registeredAt: ago(2) }), await shop(p.id, { registeredAt: ago(3) })];
    const lead = (ownerMemberId: string, merchantAccountId: string, industry: string) =>
      d.db.insert(d.salesLeads).values({ businessName: "Lead", email: "x@example.test", emailKey: `${randomUUID()}@example.test`, status: "registered", ownerMemberId, createdBy: admin, merchantAccountId, industry }).returning({ id: d.salesLeads.id });
    const invite = async (senderId: string, merchantAccountId: string, industry: string) => {
      const made = await s.createInvite({ kind: "employee", id: senderId }, { email: `i-${randomUUID()}@example.test`, locale: "ar", industry });
      if (!made.ok) throw new Error(made.error);
      await d.db.update(d.merchantInvites).set({ merchantAccountId, registeredAt: ago(0), state: "registered" }).where(d.eq(d.merchantInvites.id, made.inviteId));
    };
    const [row] = await lead(p.id, fromLead, "fashion");
    await invite(p.id, fromLead, "pets");
    await invite(p.id, fromInvite, "pets");
    await lead(other.id, notTheirs, "books");
    await invite(other.id, notTheirs, "books");
    expect((await list(p.userId)).rows.map(({ industry, leadId }) => ({ industry, leadId }))).toEqual([{ industry: "fashion", leadId: row!.id }, { industry: "pets", leadId: null }, { industry: null, leadId: null }]);
    // Two leads of one merchant: the one that won them, else the newest.
    const [second] = await lead(p.id, fromLead, "books");
    const shown = async () => (await list(p.userId)).rows[0]!.leadId;
    await d.db.update(d.salesLeads).set({ createdAt: ago(3) }).where(d.eq(d.salesLeads.id, row!.id));
    expect(await shown()).toBe(second!.id);
    await d.db.update(d.merchantAcquisitions).set({ leadId: row!.id }).where(d.eq(d.merchantAcquisitions.merchantAccountId, fromLead));
    expect(await shown()).toBe(row!.id);
  });

  it("the last activity is the newest of a sign-in, a product they added and an order", async () => {
    const p = await person();
    const id = await shop(p.id);
    const at = async () => new Date((await one(p.userId)).lastActivityAt!).getTime();
    await d.db.execute(d.sql`UPDATE auth.users SET last_sign_in_at = ${ago(9)}::timestamptz WHERE id = ${id}`);
    expect(Math.round((Date.now() - (await at())) / 86_400_000)).toBe(9);
    const made = await product(id);
    // A supplier's stock or an admin's edit changes a product too, and isn't theirs.
    await d.db.execute(d.sql`UPDATE products SET updated_at = now(), created_at = ${ago(6)}::timestamptz WHERE id = ${made}`);
    const byProduct = await at();
    expect(Math.round((Date.now() - byProduct) / 86_400_000)).toBe(6);
    await order(id, made, { createdAt: ago(-0.01) });
    expect(await at()).toBeGreaterThan(byProduct);
  });

  it("finds by name, phone and email, and only within reach", async () => {
    const [p, other] = [await person(), await person()];
    const phone = `0111${String(randomInt(1e7)).padStart(7, "0")}`;
    const email = `zeinab-${randomUUID()}@example.test`;
    const id = await shop(p.id, { name: "أزياء فاطمة 100%", phone, email });
    await shop(p.id, { name: "Plain" });
    await shop(other.id, { name: "أزياء فاطمة" });
    for (const search of ["ازياء", "فاطمه", "فاطمة أزياء", "100%", phone, phone.slice(0, 7), `+20 ${phone.slice(1)}`, email, email.slice(0, 20).toUpperCase()]) expect(await ids(p.userId, { search }), search).toEqual([id]);
    for (const search of ["%", "_", "nobody", phone.slice(2, 9), "' OR 1=1 --"]) expect(await ids(p.userId, { search }), search).toEqual([]);
    expect(await ids(p.userId, { search: "  " })).toHaveLength(2);
    expect(await list(p.userId, { search: "plain" })).toMatchObject({ total: 1, counts: { all: 1, trial: 1 } });
    // Its phone or email doesn't tell another employee that it exists.
    expect(await ids(other.userId, { search: phone })).toEqual([]);
    expect(await ids(other.userId, { search: email })).toEqual([]);
  });

  describe("a team's", () => {
    it("everybody of the team with who has them, without a contact", async () => {
      const boss = await manager();
      const [a, b] = [await person({ name: "Aya", managerId: boss.id }), await person({ name: "Basma", managerId: boss.id })];
      const phone = `0122${String(randomInt(1e7)).padStart(7, "0")}`;
      const [hers, his] = [await shop(a.id, { registeredAt: ago(1), name: "First", phone }), await shop(b.id, { registeredAt: ago(2) })];
      await shop((await person()).id);
      const own = await shop(boss.id);
      const team = await list(boss.userId, { scope: "team" });
      expect(team.rows.map(({ merchantId, owner, contact }) => ({ merchantId, owner, contact }))).toEqual([
        { merchantId: hers, owner: { memberId: a.id, name: "Aya" }, contact: null },
        { merchantId: his, owner: { memberId: b.id, name: "Basma" }, contact: null },
      ]);
      expect(await ids(boss.userId, { scope: "team", memberId: b.id })).toEqual([his]);
      expect(await ids(boss.userId)).toEqual([own]);
      // What isn't shown can't be tried out either.
      expect(await ids(boss.userId, { scope: "team", search: phone })).toEqual([]);
      expect(await ids(boss.userId, { scope: "team", search: "first" })).toEqual([hers]);
    });

    it("the payment is the credit of who has the merchant", async () => {
      const boss = await manager();
      const a = await person({ managerId: boss.id });
      const id = await shop(a.id);
      await paid(id);
      await credit(a.id, id, "approved");
      expect(await one(boss.userId, { scope: "team" })).toMatchObject({ merchantId: id, payment: "counted" });
    });

    it("nobody of another team, and the new manager sees who moved", async () => {
      const [first, second] = [await manager(), await manager()];
      const a = await person({ managerId: first.id });
      const id = await shop(a.id);
      const asked = (boss: string, memberId: string) => s.listSalesMerchants(boss, { scope: "team", memberId, page: 1 });
      expect(await asked(second.userId, a.id)).toEqual(notFound);
      expect(await asked(second.userId, randomUUID())).toEqual(notFound);
      expect(await asked(second.userId, "x")).toEqual(notFound);
      expect(await asked(first.userId, first.id)).toEqual(notFound);
      await d.db.update(d.salesMembers).set({ managerId: second.id }).where(d.eq(d.salesMembers.id, a.id));
      expect(await asked(first.userId, a.id)).toEqual(notFound);
      expect(await ids(second.userId, { scope: "team" })).toEqual([id]);
    });

    it("an empty team is empty, and a manager who is paused reads nothing", async () => {
      const boss = await manager();
      expect(await list(boss.userId, { scope: "team" })).toMatchObject({ rows: [], total: 0, counts: { all: 0 } });
      const paused = await manager({ status: "paused" });
      expect(await s.listSalesMerchants(paused.userId, { scope: "team", page: 1 })).toEqual(notFound);
    });
  });

  it("pages, the newest first, and a page past the end is the last one", async () => {
    const p = await person();
    await d.db.insert(d.merchantAcquisitions).values(
      Array.from({ length: 27 }, (_, i) => ({ merchantAccountId: track.merchant(randomUUID()), merchantName: "x", registeredAt: ago(i + 1), source: "employee_link", method: "link", ownerKind: "employee", ownerMemberId: p.id })),
    );
    const [first, second] = [await list(p.userId), await list(p.userId, { page: 2 })];
    expect([first.rows.length, second.rows.length, first.total]).toEqual([25, 2, 27]);
    const days = [...first.rows, ...second.rows].map(({ registeredAt }) => registeredAt);
    expect(days).toEqual([...days].sort().reverse());
    expect(await ids(p.userId, { page: 99 })).toEqual(second.rows.map(({ merchantId }) => merchantId));
    for (const page of [0, -1, 1.5, Number.NaN]) expect(await ids(p.userId, { page })).toHaveLength(25);
  });

  it("refuses what isn't a scope or a stage", async () => {
    const p = await person();
    expect(await s.listSalesMerchants(p.userId, { scope: "all" as never, page: 1 })).toEqual({ ok: false, error: "invalid", fields: ["scope"] });
    expect(await s.listSalesMerchants(p.userId, { scope: "own", stage: "x" as never, page: 1 })).toEqual({ ok: false, error: "invalid", fields: ["stage"] });
  });

  it("asks as many questions for twelve merchants as for one", async () => {
    const [small, large] = [await person(), await person()];
    for (let i = 0; i < 13; i++) await shop(i ? large.id : small.id);
    const queriesOf = async (userId: string) => {
      let queries = 0;
      const q = drizzle((d.db as unknown as { $client: never }).$client, { logger: { logQuery: () => void queries++ } });
      expect(await s.listSalesMerchants(userId, { scope: "own", page: 1 }, q as never)).toMatchObject({ ok: true });
      return queries;
    };
    expect(await queriesOf(large.userId)).toBe(await queriesOf(small.userId));
  });
});
