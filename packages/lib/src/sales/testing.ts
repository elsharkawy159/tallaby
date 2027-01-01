/** Test-only people of the sales team, for its integration suites. Never imported by app code. */
import { randomInt, randomUUID } from "node:crypto";
import { eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { createAuthUsers } from "../../../db/src/testing/auth-users";
import type { SalesPermission } from "./access.server";
import { generateSalesCode } from "./code.lib";

type AppDb = typeof import("@workspace/db");

/**
 * Adds somebody to the sales team, with any dates. A code drawn here that another row has is
 * drawn again, so no run fails by chance; one the test chose itself has to be free.
 */
export async function insertEmployee(d: AppDb, values: Partial<AppDb["salesMembers"]["$inferInsert"]> = {}) {
  for (;;) {
    const [row] = await d.db
      .insert(d.salesMembers)
      .values({ email: `e-${randomUUID()}@example.test`, name: "Mona Ali", role: "specialist", status: "active", employmentType: "part_time", hoursPerDay: "4", joinedOn: "2026-01-01", referralCode: generateSalesCode(), ...values })
      .onConflictDoNothing({ target: d.salesMembers.referralCode })
      .returning();
    if (row) return row;
    if (values.referralCode) throw new Error(`The code ${values.referralCode} is taken`);
  }
}

export function salesFixtures(getDb: () => AppDb) {
  const members: string[] = [];
  const templates: string[] = [];
  const merchants: string[] = [];

  /** A login with a confirmed email, as Supabase keeps it, and its `users` row. */
  async function makeLogin({ admin = false, confirmed = true, email }: { admin?: boolean; confirmed?: boolean; email?: string } = {}) {
    const d = getDb();
    const id = randomUUID();
    const address = email ?? `Sales-${id}@Example.test`;
    await createAuthUsers(id);
    // The row first: a trigger copies the new email to it.
    await d.db.insert(d.users).values({ id, email: address.toLowerCase(), isGuest: false, isVerified: true, role: admin ? "admin" : "customer" });
    await d.db.execute(sql`UPDATE auth.users SET email = ${address}, email_confirmed_at = ${confirmed ? sql`now()` : null} WHERE id = ${id}`);
    await d.db.update(d.users).set({ email: address.toLowerCase(), isVerified: true, role: admin ? "admin" : "customer" }).where(eq(d.users.id, id));
    return { id, email: address };
  }

  async function makeAdmin(...permissions: SalesPermission[]) {
    const d = getDb();
    const admin = await makeLogin({ admin: true });
    for (const permission of permissions) await d.db.insert(d.adminGrants).values({ userId: admin.id, permission });
    return admin;
  }

  const remember = (list: string[]) => (id: string) => {
    list.push(id);
    return id;
  };
  const track = { member: remember(members), template: remember(templates), merchant: remember(merchants) };

  /** A person of the team as the table keeps them, with any dates. */
  async function makeEmployee(values: Partial<AppDb["salesMembers"]["$inferInsert"]> = {}) {
    const row = await insertEmployee(getDb(), values);
    members.push(row.id);
    return row;
  }

  /** The login's own email, on both sides, as a change of email in Supabase leaves it. */
  async function changeEmail(id: string, email: string) {
    const d = getDb();
    await d.db.execute(sql`UPDATE auth.users SET email = ${email} WHERE id = ${id}`);
    await d.db.update(d.users).set({ email }).where(eq(d.users.id, id));
  }

  /**
   * Loads the code of a sign-up, every store template with it: about 15 seconds the first time
   * in a file. Call it in `beforeAll`, or the first test that makes a merchant pays for it.
   */
  const loadSignUp = () => import("../sellers/ensure-seller-account");

  /** A real sign-up, with an employee's code or a partner's. */
  async function makeMerchant({ emp, ref, phone, email }: { emp?: string; ref?: string; phone?: string; email?: string } = {}) {
    const { ensureSellerAccount } = await loadSignUp();
    const login = await makeLogin({ email });
    merchants.push(login.id);
    const result = await ensureSellerAccount({
      userId: login.id,
      email: login.email,
      subdomain: `sm-${login.id.slice(0, 13)}`,
      phone: phone ?? `010${String(randomInt(1e8)).padStart(8, "0")}`,
      referralCode: ref,
      origin: emp ? { emp } : {},
    });
    if (!result.success) throw new Error("The merchant was not made");
    return login.id;
  }

  /**
   * A top-up as the tables keep it, without anything that follows a payment. Credited in the past
   * (`at`), or now by the database's clock: this computer's can be behind it, and the payment
   * would then come before what the database saved earlier.
   */
  async function makePayment(sellerId: string, { amount = "300.00", at, startedAt = at, plan }: { amount?: string; at?: string; startedAt?: string; plan?: "basic" | "pro" } = {}) {
    const d = getDb();
    const id = randomUUID();
    const [entry] = await d.db.insert(d.walletTransactions).values({ sellerId, type: "top_up", amount, referenceType: "top_up", referenceId: id, createdAt: at }).returning({ id: d.walletTransactions.id });
    await d.db.insert(d.sellerWalletTopUps).values({
      id, sellerId, amount, provider: "kashier", status: "succeeded", transactionId: entry!.id, createdAt: startedAt,
      ...(plan && { metadata: { plan: { plan, interval: "monthly" } } }),
    });
    return id;
  }

  /** The smallest first payment from this moment on, and the setting as it is now. */
  async function setMinimum(startsAt: string | SQL, amount: string) {
    const d = getDb();
    await d.db.insert(d.salesPaymentMinimums).values({ startsAt, amount });
    await d.db.update(d.salesSettings).set({ firstPaymentMin: amount });
  }
  /** Back to the one 0249 made. */
  async function clearMinimums() {
    const d = getDb();
    await d.db.delete(d.salesPaymentMinimums).where(sql`${d.salesPaymentMinimums.startsAt} <> '-infinity'`);
    await d.db.update(d.salesSettings).set({ firstPaymentMin: "300.00" });
  }

  /** Members outlive their login, so they go by themselves. The audit rows stay: that log is append-only. */
  async function cleanUp() {
    const d = getDb();
    await clearMinimums();
    if (merchants.length) {
      await d.db.delete(d.merchantFirstPayments).where(inArray(d.merchantFirstPayments.merchantAccountId, merchants));
      await d.db.delete(d.salesCredits).where(inArray(d.salesCredits.merchantAccountId, merchants));
      await d.db.delete(d.merchantAcquisitionEvents).where(inArray(d.merchantAcquisitionEvents.merchantAccountId, merchants));
      await d.db.delete(d.merchantAcquisitions).where(inArray(d.merchantAcquisitions.merchantAccountId, merchants));
    }
    if (merchants.length) await d.db.delete(d.salesCaseDecisions).where(inArray(d.salesCaseDecisions.merchantAccountId, merchants));
    if (members.length) await d.db.delete(d.salesMerchantRequests).where(inArray(d.salesMerchantRequests.memberId, members));
    if (members.length) await d.db.delete(d.merchantInvites).where(inArray(d.merchantInvites.senderId, members));
    if (members.length) await d.db.delete(d.salesLeads).where(or(inArray(d.salesLeads.ownerMemberId, members), inArray(d.salesLeads.teamManagerId, members), inArray(d.salesLeads.createdBy, members)));
    if (members.length) await d.db.delete(d.salesMembers).where(inArray(d.salesMembers.id, members));
    if (templates.length) await d.db.delete(d.salesTemplates).where(inArray(d.salesTemplates.id, templates));
  }

  return { makeLogin, makeAdmin, makeEmployee, loadSignUp, makeMerchant, makePayment, setMinimum, clearMinimums, changeEmail, track, cleanUp };
}
