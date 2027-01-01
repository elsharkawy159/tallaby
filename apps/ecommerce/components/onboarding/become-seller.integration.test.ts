import { createHash, randomUUID } from "node:crypto";
import { eq, inArray, sql } from "@workspace/db";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createAuthUsers, createPartners } from "../../../../packages/db/src/testing/auth-users";
import { onboardingDefaults, toSubmission } from "./become-seller.dto";

/** The marketplace's own way to become a seller saves where they came from too (F-202d). Skipped without TEST_DATABASE_URL. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const mocks = vi.hoisted(() => ({ jar: {} as Record<string, string>, user: {} as { id: string; email: string; user_metadata: object }, updateUser: vi.fn(async (_: { data: object }) => ({ error: null })) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), unstable_cache: (work: unknown) => work, revalidateTag: vi.fn(), updateTag: vi.fn(), cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (name: string) => (name in mocks.jar ? { value: mocks.jar[name] } : undefined) }), headers: async () => new Headers() }));
vi.mock("@/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: mocks.user }, error: null }), updateUser: mocks.updateUser } }) }));

const TOUCH = { at: "2026-12-30T09:00:00.000Z", path: "/", utm: {}, ref: "google.com", ad: null };

describe.skipIf(!TEST_DATABASE_URL)("submitSellerApplication (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let submit: typeof import("./become-seller.server").submitSellerApplication;
  let employee: string;
  const merchants: string[] = [];

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    ({ submitSellerApplication: submit } = await import("./become-seller.server"));
    const [row] = await d.db
      .insert(d.salesMembers)
      .values({ email: `w-${randomUUID()}@example.test`, name: "Mona", role: "specialist", status: "active", employmentType: "part_time", hoursPerDay: "4", joinedOn: "2026-01-01", referralCode: `E1${String(Math.floor(Math.random() * 1e5)).padStart(5, "0")}` })
      .returning();
    employee = row!.id;
    mocks.jar = {};
  }, 120_000);
  beforeEach(async () => {
    const id = randomUUID();
    await createAuthUsers(id);
    await d.db.insert(d.users).values({ id, email: `qa-${id}@example.test`, isGuest: false, role: "customer" });
    mocks.user = { id, email: `qa-${id}@example.test`, user_metadata: {} };
    mocks.jar = {};
    mocks.updateUser.mockClear();
    merchants.push(id);
  });
  afterAll(async () => {
    await d.db.delete(d.salesCredits).where(inArray(d.salesCredits.merchantAccountId, merchants));
    await d.db.delete(d.merchantAcquisitions).where(inArray(d.merchantAcquisitions.merchantAccountId, merchants));
    await d.db.delete(d.salesMembers).where(eq(d.salesMembers.id, employee));
  });

  const apply = () =>
    submit(
      toSubmission({
        ...onboardingDefaults,
        businessName: `Nile ${mocks.user.id.slice(0, 8)}`,
        businessType: "individual",
        supportEmail: mocks.user.email,
        supportPhone: "01012345678",
        legalAddress: { street: "12 Tahrir Street", city: "Dokki", state: "GIZA", postalCode: "", country: "EG" },
        model: "seller_managed",
        services: { ...onboardingDefaults.services, delivery: { provider: "seller", planId: null, config: { mode: "own_riders" } } },
        details: { ...onboardingDefaults.details, estimatedSkus: "11_50", estimatedDailyOrders: "0_5", sizeCategory: "small", hasFragileProducts: false },
        acceptTerms: true,
      }),
    );
  const code = async () => (await d.db.select().from(d.salesMembers).where(eq(d.salesMembers.id, employee)))[0]!.referralCode;
  const saved = async () => (await d.db.select().from(d.merchantAcquisitions).where(eq(d.merchantAcquisitions.merchantAccountId, mocks.user.id)))[0];

  it("saves an employee's link with its credit", async () => {
    mocks.jar = { tallaby_emp: await code(), tallaby_src: JSON.stringify(TOUCH) };
    expect(await apply()).toMatchObject({ success: true });
    expect(await saved()).toMatchObject({ source: "employee_link", ownerMemberId: employee, referringSite: "google.com" });
    expect(await d.db.select().from(d.salesCredits).where(eq(d.salesCredits.merchantAccountId, mocks.user.id))).toHaveLength(1);
  });

  it("a partner's link wins, and the partner is still the referrer", async () => {
    const id = randomUUID();
    await createAuthUsers(id);
    await createPartners(id);
    const [partner] = await d.db.select().from(d.partners).where(eq(d.partners.id, id));
    mocks.jar = { tallaby_ref: partner!.referralCode, tallaby_emp: await code() };
    expect(await apply()).toMatchObject({ success: true });
    expect(await saved()).toMatchObject({ source: "partner_link", ownerPartnerId: id, conflictMemberId: employee });
    expect((await d.db.select().from(d.sellers).where(eq(d.sellers.id, mocks.user.id)))[0]).toMatchObject({ referredBySellerId: id });
  });

  it("the sign-up with a partner goes by the database's clock, as the partner's terms do", async () => {
    const id = randomUUID();
    await createAuthUsers(id);
    await createPartners(id);
    const [partner] = await d.db.select().from(d.partners).where(eq(d.partners.id, id));
    mocks.jar = { tallaby_ref: partner!.referralCode };
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 3_600_000 });
    try {
      expect(await apply()).toMatchObject({ success: true });
    } finally {
      vi.useRealTimers();
    }
    const [row] = await d.db.select({ near: sql<boolean>`${d.sellers.referredAt} BETWEEN now() - interval '5 minutes' AND now()` }).from(d.sellers).where(eq(d.sellers.id, mocks.user.id));
    expect(row).toEqual({ near: true });
  });

  it("both links, confirmed in another browser: the partner still wins, and the copy in the login goes", async () => {
    const id = randomUUID();
    await createAuthUsers(id);
    await createPartners(id);
    const [partner] = await d.db.select().from(d.partners).where(eq(d.partners.id, id));
    mocks.user.user_metadata = { signup_ref: partner!.referralCode, signup_origin: { emp: await code(), src: TOUCH } };
    expect(await apply()).toMatchObject({ success: true });
    expect((await d.db.select().from(d.sellers).where(eq(d.sellers.id, mocks.user.id)))[0]).toMatchObject({ referredBySellerId: id });
    expect(await saved()).toMatchObject({ source: "partner_link", ownerPartnerId: id, conflictMemberId: employee, referringSite: "google.com" });
    expect(await d.db.select().from(d.salesCredits).where(eq(d.salesCredits.merchantAccountId, mocks.user.id))).toEqual([]);
    expect(mocks.updateUser.mock.calls).toEqual([[{ data: { is_seller: true, signup_origin: null } }]]);
  });

  it("a partner's invite to their confirmed email makes the partner the referrer, also when the sign-up kept no link", async () => {
    const id = randomUUID();
    await createAuthUsers(id);
    await createPartners(id);
    const { email } = mocks.user;
    await d.db.execute(sql`UPDATE auth.users SET email_confirmed_at = now() WHERE id = ${mocks.user.id}`);
    const [invite] = await d.db
      .insert(d.merchantInvites)
      .values({ senderKind: "partner", senderId: id, channel: "email", email, emailHash: createHash("sha256").update(email.toLowerCase()).digest("hex"), state: "sent", sentAt: new Date(Date.now() - 60_000).toISOString(), expiresAt: new Date(Date.now() + 86_400_000).toISOString() })
      .returning();
    try {
      expect(await apply()).toMatchObject({ success: true });
      expect(await saved()).toMatchObject({ source: "partner_invite", method: "invite", ownerPartnerId: id, inviteId: invite!.id });
      expect((await d.db.select().from(d.sellers).where(eq(d.sellers.id, mocks.user.id)))[0]).toMatchObject({ referredBySellerId: id, referredAt: expect.any(String) });
    } finally {
      await d.db.delete(d.merchantInvites).where(eq(d.merchantInvites.id, invite!.id));
    }
  });

  it("this browser's own partner link comes before the one saved in the login", async () => {
    const [now, before] = [randomUUID(), randomUUID()];
    await createAuthUsers(now, before);
    await createPartners(now, before);
    const codeOf = async (id: string) => (await d.db.select().from(d.partners).where(eq(d.partners.id, id)))[0]!.referralCode;
    mocks.jar = { tallaby_ref: await codeOf(now) };
    mocks.user.user_metadata = { signup_ref: await codeOf(before) };
    expect(await apply()).toMatchObject({ success: true });
    expect((await d.db.select().from(d.sellers).where(eq(d.sellers.id, mocks.user.id)))[0]).toMatchObject({ referredBySellerId: now });
    expect(mocks.updateUser.mock.calls).toEqual([[{ data: { is_seller: true } }]]);
  });

  it("the seller is made also when the save fails", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.jar = { tallaby_src: JSON.stringify(TOUCH) };
    await d.db.execute(sql.raw(`ALTER TABLE merchant_acquisitions ADD CONSTRAINT not_this_one CHECK (merchant_account_id <> '${mocks.user.id}') NOT VALID`));
    try {
      expect(await apply()).toMatchObject({ success: true });
    } finally {
      await d.db.execute(sql`ALTER TABLE merchant_acquisitions DROP CONSTRAINT not_this_one`);
    }
    expect(quiet).toHaveBeenCalledWith("[sales] merchant origin not saved, the daily repair will", expect.anything());
    quiet.mockRestore();
    expect(await saved()).toBeUndefined();
    expect((await d.db.select().from(d.sellers).where(eq(d.sellers.id, mocks.user.id)))[0]).toMatchObject({ signupOrigin: { src: TOUCH } });
  });
});
