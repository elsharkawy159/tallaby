/** Test-only people of the sales team, for its integration suites. Never imported by app code. */
import { randomUUID } from "node:crypto";
import { eq, inArray, sql } from "drizzle-orm";
import { createAuthUsers } from "../../../db/src/testing/auth-users";
import type { SalesPermission } from "./access.server";
import { generateSalesCode } from "./code.lib";

type AppDb = typeof import("@workspace/db");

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
    const d = getDb();
    const [row] = await d.db
      .insert(d.salesMembers)
      .values({ email: `e-${randomUUID()}@example.test`, name: "Mona Ali", role: "specialist", status: "active", employmentType: "part_time", hoursPerDay: "4", joinedOn: "2026-01-01", referralCode: generateSalesCode(), ...values })
      .returning();
    members.push(row!.id);
    return row!;
  }

  /** The login's own email, on both sides, as a change of email in Supabase leaves it. */
  async function changeEmail(id: string, email: string) {
    const d = getDb();
    await d.db.execute(sql`UPDATE auth.users SET email = ${email} WHERE id = ${id}`);
    await d.db.update(d.users).set({ email }).where(eq(d.users.id, id));
  }

  /** Members outlive their login, so they go by themselves. The audit rows stay: that log is append-only. */
  async function cleanUp() {
    const d = getDb();
    if (merchants.length) {
      await d.db.delete(d.salesCredits).where(inArray(d.salesCredits.merchantAccountId, merchants));
      await d.db.delete(d.merchantAcquisitionEvents).where(inArray(d.merchantAcquisitionEvents.merchantAccountId, merchants));
      await d.db.delete(d.merchantAcquisitions).where(inArray(d.merchantAcquisitions.merchantAccountId, merchants));
    }
    if (members.length) await d.db.delete(d.salesMembers).where(inArray(d.salesMembers.id, members));
    if (templates.length) await d.db.delete(d.salesTemplates).where(inArray(d.salesTemplates.id, templates));
  }

  return { makeLogin, makeAdmin, makeEmployee, changeEmail, track, cleanUp };
}
