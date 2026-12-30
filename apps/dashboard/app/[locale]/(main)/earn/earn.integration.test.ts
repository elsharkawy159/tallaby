import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createAuthUsers } from "../../../../../../packages/db/src/testing/auth-users";

/**
 * The seller's side of Tallaby Partners (ROADMAP.md F-202a) against a Postgres
 * with 0242: the withdrawal before and after `partners_open`, the short card and
 * the delete account warning. Skipped when TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

const session = vi.hoisted(() => ({ sellerId: "" }));
vi.mock("@/lib/auth/require-seller.server", () => ({ requireSeller: async () => session, isAccessError: () => false }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));

describe.skipIf(!TEST_DATABASE_URL)("the affiliate page and Tallaby Partners (integration)", { timeout: 60_000 }, () => {
  const VODAFONE = { method: "vodafone_cash", holderName: "Omar Ali", phone: "01012345678" };
  let d: typeof import("@workspace/db");
  let action: typeof import("./earn.server");
  let query: typeof import("./earn.query");
  let deletion: typeof import("../settings/account/delete/delete-account.data");
  let switchBefore: (typeof d.platformSwitches.$inferSelect)[] = [];

  const isPartnersSwitch = () => d.eq(d.platformSwitches.key, "partners_open");
  const setOpen = async (enabled: boolean) => {
    await d.db.delete(d.platformSwitches).where(isPartnersSwitch());
    if (enabled) await d.db.insert(d.platformSwitches).values({ key: "partners_open", enabled });
  };

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    action = await import("./earn.server");
    query = await import("./earn.query");
    deletion = await import("../settings/account/delete/delete-account.data");
    switchBefore = await d.db.select().from(d.platformSwitches).where(isPartnersSwitch());
  }, 180_000);

  afterAll(async () => {
    await setOpen(false);
    if (switchBefore.length) await d.db.insert(d.platformSwitches).values(switchBefore);
  });

  /** A new seller with a partner row and EGP 700 earned. */
  beforeEach(async () => {
    await setOpen(false);
    const id = randomUUID();
    const sub = `earn-${id.slice(0, 8)}`;
    await createAuthUsers(id);
    await d.db.insert(d.users).values({ id, isGuest: false });
    await d.db.execute(d.sql`
      INSERT INTO sellers (id, business_name, display_name, slug, subdomain, support_email, status)
      VALUES (${id}, ${sub}, ${sub}, ${sub}, ${sub}, 'earn@example.test', 'approved')
    `);
    session.sellerId = id;
    await query.loadPartnersView(id);
    await d.db.execute(d.sql`
      INSERT INTO referral_commissions (referrer_seller_id, top_up_amount, amount)
      VALUES (${id}, 3500, 700)
    `);
  });

  const payouts = () => d.db.select().from(d.referralPayouts).where(d.eq(d.referralPayouts.referrerSellerId, session.sellerId));

  it("creates a request while the switch is off, with no ID asked", async () => {
    expect(await action.requestWithdrawal(VODAFONE)).toEqual({ success: true, amount: "700.00" });
    expect(await payouts()).toMatchObject([{ status: "requested", amount: "700.00" }]);
  });

  it("answers moved and creates nothing once the switch is on", async () => {
    await setOpen(true);
    expect(await action.requestWithdrawal(VODAFONE)).toEqual({ success: false, error: "moved" });
    expect(await payouts()).toEqual([]);
  });

  it("loads the card: money, code, terms and the last withdrawal", async () => {
    const view = await query.loadPartnersView(session.sellerId);
    expect(view).toMatchObject({ status: "active", termsAccepted: false, earned: "700.00", available: "700.00", lastWithdrawal: null });
    expect(view!.code).toMatch(/^[A-Z0-9]{7}$/);

    await action.requestWithdrawal(VODAFONE);
    expect(await query.loadPartnersView(session.sellerId)).toMatchObject({ available: "0.00", lastWithdrawal: { status: "requested", amount: "700.00" } });
  });

  it("loads no code for a closed partner, and nothing for a person with no store", async () => {
    await d.db.execute(d.sql`SELECT close_partner_account(${session.sellerId})`);
    expect(await query.loadPartnersView(session.sellerId)).toMatchObject({ status: "closed", code: null, available: "0.00" });
    expect(await query.loadPartnersView(randomUUID())).toBeNull();
    expect(await query.isPartnerClosed(session.sellerId)).toBe(true);
    expect(await query.isPartnerClosed(randomUUID())).toBe(false);
  });

  it("knows a blocked seller, as the withdrawal does", async () => {
    expect(await query.loadPartnersView(session.sellerId)).toMatchObject({ sellerBlocked: false });
    expect(await query.isPartnerClosed(session.sellerId)).toBe(false);
    await d.db.execute(d.sql`UPDATE sellers SET status = 'restricted' WHERE id = ${session.sellerId}`);
    expect(await query.loadPartnersView(session.sellerId)).toMatchObject({ status: "active", sellerBlocked: true });
    expect(await action.requestWithdrawal(VODAFONE)).toEqual({ success: false, error: "suspended" });
  });

  it.each([true, false])("a refusal after closing loses the amount, one before it doesn't say so (after: %s)", async (after) => {
    await action.requestWithdrawal(VODAFONE);
    const refuse = () => d.db.execute(d.sql`
      UPDATE referral_payouts SET status = 'rejected', rejection_reason = 'Wrong account', reviewed_at = clock_timestamp()
      WHERE referrer_seller_id = ${session.sellerId}`);
    const close = () => d.db.execute(d.sql`SELECT close_partner_account(${session.sellerId})`);
    for (const step of after ? [close, refuse] : [refuse, close]) await step();
    expect(await query.loadPartnersView(session.sellerId)).toMatchObject({ status: "closed", lastWithdrawal: { status: "rejected", lostAtClose: after } });
  });

  it("the delete page has the exact balance and the open withdrawal", async () => {
    expect(await deletion.loadPartnerLoss(session.sellerId)).toEqual({ partnerBalance: "700.00", openWithdrawal: "0.00" });
    await action.requestWithdrawal(VODAFONE);
    expect(await deletion.loadPartnerLoss(session.sellerId)).toEqual({ partnerBalance: "0.00", openWithdrawal: "700.00" });
  });

  it("the delete page warns about nothing without money, or when the partner account is closed already", async () => {
    await d.db.execute(d.sql`SELECT close_partner_account(${session.sellerId})`);
    expect(await deletion.loadPartnerLoss(session.sellerId)).toBeNull();
    expect(await deletion.loadPartnerLoss(randomUUID())).toBeNull();
  });
});
