import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { createAuthUsers } from "../../../db/src/testing/auth-users";

/**
 * Per-store staff (ROADMAP.md F-09b) against a real Postgres with 0212
 * and 0234 applied. Throwaway sellers; runs only when TEST_DATABASE_URL is set, never
 * point it at production.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("store staff (integration)", { timeout: 120_000 }, () => {
  const ownerA = randomUUID();
  const ownerB = randomUUID();
  const ownerC = randomUUID();
  const ownerD = randomUUID(); // daily add limit
  const member = randomUUID(); // confirmed user
  const later = randomUUID(); // confirms later
  let storeA1 = "";
  let storeA2 = "";
  let storeB = "";
  let storeC = "";

  const load = async () => ({ ...(await import("@workspace/db")), ...(await import("./staff.server")) });
  const emailOf = (id: string) => `qa-${id}@example.test`;
  const freshEmail = () => `qa-staff-${randomUUID()}@example.test`;

  async function newStore(sellerId: string, tag: string) {
    const { db, sql } = await load();
    const id = randomUUID();
    await db.execute(sql`INSERT INTO stores (id, seller_id, name, subdomain, status) VALUES (${id}, ${sellerId}, ${`QA ${tag}`}, ${`qa-st-${id.slice(0, 8)}`}, 'active')`);
    return id;
  }

  async function auditFor(targetId: string) {
    const { db, sellerAuditLog, eq, asc } = await load();
    return db.select().from(sellerAuditLog).where(eq(sellerAuditLog.targetId, targetId)).orderBy(asc(sellerAuditLog.createdAt));
  }

  beforeAll(async () => {
    const { db, sql } = await load();
    await createAuthUsers(ownerA, ownerB, ownerC, ownerD, member, later);
    for (const id of [ownerA, ownerB, ownerC, ownerD, member, later]) {
      await db.execute(sql`INSERT INTO users (id, email, full_name, is_guest) VALUES (${id}, ${emailOf(id)}, ${`QA ${id.slice(0, 4)}`}, false) ON CONFLICT DO NOTHING`);
    }
    await db.execute(sql`UPDATE auth.users SET email_confirmed_at = now() WHERE id IN ${[ownerA, ownerB, ownerC, ownerD, member]}`);
    for (const id of [ownerA, ownerB, ownerC, ownerD]) {
      const sub = `qa-${id.slice(0, 8)}`;
      await db.execute(sql`INSERT INTO sellers (id, business_name, display_name, slug, subdomain, support_email, status) VALUES (${id}, 'QA', 'QA', ${sub}, ${sub}, ${emailOf(id)}, 'approved')`);
    }
    storeA1 = await newStore(ownerA, "A1");
    storeA2 = await newStore(ownerA, "A2");
    storeB = await newStore(ownerB, "B");
    storeC = await newStore(ownerC, "C");
  }, 120_000);

  it("links a confirmed user at once and writes the audit row", async () => {
    const { addStoreStaff, getActiveMembership, listMembershipsForUser, listStoreStaff } = await load();
    const result = await addStoreStaff({ ownerSellerId: ownerA, actorUserId: ownerA, storeId: storeA1, email: ` ${emailOf(member).toUpperCase()} `, role: "orders", plan: "pro" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.member).toMatchObject({ email: emailOf(member), role: "orders", status: "active", userId: member });
    expect(result.member.linkedAt).not.toBeNull();

    const [audit] = await auditFor(result.member.id);
    expect(audit).toMatchObject({ sellerId: ownerA, storeId: storeA1, actorUserId: ownerA, actorKind: "owner", action: "staff.added" });
    expect(audit?.metadata).toEqual({ email: emailOf(member), role: "orders", status: "active" });

    expect(await getActiveMembership(member, storeA1)).toMatchObject({ role: "orders", sellerId: ownerA, storeStatus: "active", ownerStatus: "approved" });
    expect(await getActiveMembership(member, storeA2)).toBeNull();
    expect(await getActiveMembership(member, storeB)).toBeNull();
    const memberships = await listMembershipsForUser(member);
    expect(memberships.map((m) => m.storeId)).toEqual([storeA1]);
    expect(memberships[0]).toMatchObject({ role: "orders", ownerSellerId: ownerA, ownerStatus: "approved", ownerPlan: { plan: "free" } });

    const listed = await listStoreStaff(ownerA, storeA1);
    expect(listed.ok && listed.members.map((m) => m.userId)).toEqual([member]);
  });

  it("refuses a duplicate, in any letter case", async () => {
    const { addStoreStaff } = await load();
    expect(await addStoreStaff({ ownerSellerId: ownerA, actorUserId: ownerA, storeId: storeA1, email: emailOf(member).toUpperCase(), role: "manager", plan: "pro" })).toEqual({ ok: false, code: "already_member" });
  });

  it("refuses the owner's own email and bad input", async () => {
    const { addStoreStaff } = await load();
    const base = { ownerSellerId: ownerA, actorUserId: ownerA, storeId: storeA1, plan: "pro" };
    expect(await addStoreStaff({ ...base, email: emailOf(ownerA), role: "orders" })).toEqual({ ok: false, code: "own_email" });
    expect(await addStoreStaff({ ...base, email: "not-an-email", role: "orders" })).toEqual({ ok: false, code: "invalid_email" });
    expect(await addStoreStaff({ ...base, email: freshEmail(), role: "owner" })).toEqual({ ok: false, code: "invalid_role" });
  });

  it("refuses a store of another seller, everywhere", async () => {
    const { addStoreStaff, listStoreStaff, removeStoreStaff, updateStoreStaffAccess, db, sql } = await load();
    expect(await addStoreStaff({ ownerSellerId: ownerA, actorUserId: ownerA, storeId: storeB, email: freshEmail(), role: "orders", plan: "pro" })).toEqual({ ok: false, code: "store_not_found" });
    expect(await listStoreStaff(ownerA, storeB)).toEqual({ ok: false, code: "store_not_found" });

    const added = await addStoreStaff({ ownerSellerId: ownerB, actorUserId: ownerB, storeId: storeB, email: freshEmail(), role: "orders", plan: "pro" });
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    // Seller A names B's row through A's own store, or B's store: nothing changes.
    expect(await removeStoreStaff({ ownerSellerId: ownerA, actorUserId: ownerA, storeId: storeA1, staffId: added.member.id })).toEqual({ ok: false, code: "not_found" });
    expect(await removeStoreStaff({ ownerSellerId: ownerA, actorUserId: ownerA, storeId: storeB, staffId: added.member.id })).toEqual({ ok: false, code: "store_not_found" });
    expect(await updateStoreStaffAccess({ ownerSellerId: ownerA, actorUserId: ownerA, storeId: storeB, staffId: added.member.id, role: "manager" })).toEqual({ ok: false, code: "store_not_found" });
    const [row] = [...(await db.execute(sql`SELECT status, role FROM store_staff WHERE id = ${added.member.id}`))] as Array<{ status: string; role: string }>;
    expect(row).toEqual({ status: "pending", role: "orders" });

    // The guard trigger refuses a row whose store isn't the seller's.
    await expect(db.execute(sql`INSERT INTO store_staff (seller_id, store_id, email, role) VALUES (${ownerA}, ${storeB}, ${freshEmail()}, 'orders')`)).rejects.toThrow();
  });

  it("keeps a pending email until it signs in confirmed, then links it once", async () => {
    const { addStoreStaff, linkPendingMemberships, getActiveMembership, db, sql } = await load();
    const added = await addStoreStaff({ ownerSellerId: ownerA, actorUserId: ownerA, storeId: storeA2, email: emailOf(later), role: "website", plan: "pro" });
    expect(added.ok && added.member.status).toBe("pending");
    expect(added.ok && added.member.userId).toBeNull();

    // Not confirmed yet, or not this user's email: nothing links.
    expect(await linkPendingMemberships(later, emailOf(later))).toEqual({ ok: true, linked: 0 });
    await db.execute(sql`UPDATE auth.users SET email_confirmed_at = now() WHERE id = ${later}`);
    expect(await linkPendingMemberships(member, emailOf(later))).toEqual({ ok: true, linked: 0 });

    expect(await linkPendingMemberships(later, emailOf(later).toUpperCase())).toEqual({ ok: true, linked: 1 });
    expect(await linkPendingMemberships(later, emailOf(later))).toEqual({ ok: true, linked: 0 });
    expect(await getActiveMembership(later, storeA2)).toMatchObject({ role: "website", sellerId: ownerA });
    if (added.ok) {
      const actions = (await auditFor(added.member.id)).map((a) => `${a.action}:${a.actorKind}`);
      expect(actions).toEqual(["staff.added:owner", "staff.linked:system"]);
    }
  });

  it("counts seats by distinct email across the owner's stores (Free = 3)", async () => {
    const { addStoreStaff, getStaffSeatUsage } = await load();
    const one = freshEmail();
    const two = freshEmail();
    const base = { ownerSellerId: ownerC, actorUserId: ownerC, role: "products", plan: "free" };
    expect((await addStoreStaff({ ...base, storeId: storeC, email: one })).ok).toBe(true);
    expect((await addStoreStaff({ ...base, storeId: storeC, email: two })).ok).toBe(true);
    expect((await addStoreStaff({ ...base, storeId: storeC, email: freshEmail() })).ok).toBe(true);
    expect(await getStaffSeatUsage(ownerC, "free")).toEqual({ used: 3, max: 3 });
    expect(await addStoreStaff({ ...base, storeId: storeC, email: freshEmail() })).toEqual({ ok: false, code: "seat_limit" });

    // The same person in a second store takes no new seat.
    const storeC2 = await newStore(ownerC, "C2");
    expect((await addStoreStaff({ ...base, storeId: storeC2, email: one })).ok).toBe(true);
    expect(await getStaffSeatUsage(ownerC, "free")).toEqual({ used: 3, max: 3 });
    // Pro has 15.
    expect((await addStoreStaff({ ...base, plan: "pro", storeId: storeC, email: freshEmail() })).ok).toBe(true);
  });

  it("changes a role, removes and lets the member leave", async () => {
    const { addStoreStaff, updateStoreStaffAccess, removeStoreStaff, leaveStore, getActiveMembership, listStoreStaff } = await load();
    const added = await addStoreStaff({ ownerSellerId: ownerA, actorUserId: ownerA, storeId: storeA2, email: emailOf(member), role: "products", plan: "pro" });
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    const owner = { ownerSellerId: ownerA, actorUserId: ownerA, storeId: storeA2, staffId: added.member.id };

    expect(await updateStoreStaffAccess({ ...owner, role: "manager" })).toEqual({ ok: true, changed: true });
    expect(await updateStoreStaffAccess({ ...owner, role: "manager" })).toEqual({ ok: true, changed: false });
    expect(await updateStoreStaffAccess({ ...owner, role: "owner" })).toEqual({ ok: false, code: "invalid_role" });
    expect(await getActiveMembership(member, storeA2)).toMatchObject({ role: "manager" });
    const changed = (await auditFor(added.member.id)).find((a) => a.action === "staff.role_changed");
    expect(changed?.metadata).toEqual({ email: emailOf(member), before: "products", after: "manager", switchesBefore: null, switchesAfter: null });

    expect(await removeStoreStaff(owner)).toEqual({ ok: true });
    expect(await removeStoreStaff(owner)).toEqual({ ok: false, code: "not_found" });
    expect(await getActiveMembership(member, storeA2)).toBeNull();
    const listed = await listStoreStaff(ownerA, storeA2);
    expect(listed.ok && listed.members.some((m) => m.id === added.member.id)).toBe(false);

    // Added again after removal; then the member leaves store A1.
    expect((await addStoreStaff({ ...owner, email: emailOf(member), role: "orders", plan: "pro" })).ok).toBe(true);
    expect(await leaveStore(member, storeA1)).toEqual({ ok: true });
    expect(await leaveStore(member, storeA1)).toEqual({ ok: false, code: "not_found" });
    expect(await getActiveMembership(member, storeA1)).toBeNull();
    expect((await listMembershipsForUserIds(member)).sort()).toEqual([storeA2].sort());
  });

  it("saves a person's own switches, and a new role goes back to the role's (F-196)", async () => {
    const { addStoreStaff, updateStoreStaffAccess, getActiveMembership, listStoreStaff, db, sql } = await load();
    const { permissionsFor, ROLE_SWITCHES } = await import("./permissions");
    const storeE = await newStore(ownerB, "E");
    const added = await addStoreStaff({ ownerSellerId: ownerB, actorUserId: ownerB, storeId: storeE, email: emailOf(member), role: "orders", switches: ["orders.refund", "wallet.view"], plan: "pro" });
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    const saved = async () => [...(await db.execute(sql`SELECT role, to_jsonb(permissions) AS permissions FROM store_staff WHERE id = ${added.member.id}`))][0];
    // The keys it needs come with it; an unknown key is dropped.
    expect(await saved()).toEqual({ role: "orders", permissions: ["orders.view", "orders.manage", "orders.refund"] });
    expect((await getActiveMembership(member, storeE))?.permissions).toEqual(permissionsFor("orders", ["orders.view", "orders.manage", "orders.refund"]));
    const listed = await listStoreStaff(ownerB, storeE);
    expect(listed.ok && listed.members[0]).toMatchObject({ custom: true, switches: ["orders.view", "orders.manage", "orders.refund"] });

    const owner = { ownerSellerId: ownerB, actorUserId: ownerB, storeId: storeE, staffId: added.member.id };
    // The role's own list is saved as "no switches of their own".
    expect(await updateStoreStaffAccess({ ...owner, role: "orders", switches: [...ROLE_SWITCHES.orders] })).toEqual({ ok: true, changed: true });
    expect(await saved()).toEqual({ role: "orders", permissions: null });
    expect(await updateStoreStaffAccess({ ...owner, role: "media_buyer", switches: ["reports.view"] })).toEqual({ ok: true, changed: true });
    expect((await getActiveMembership(member, storeE))?.permissions).toEqual(["reports.view"]);
    expect(await updateStoreStaffAccess({ ...owner, role: "website" })).toEqual({ ok: true, changed: true });
    expect(await saved()).toEqual({ role: "website", permissions: null });
    expect((await getActiveMembership(member, storeE))?.permissions).toEqual(permissionsFor("website"));

    // Another seller can't change them.
    expect(await updateStoreStaffAccess({ ...owner, ownerSellerId: ownerA, actorUserId: ownerA, role: "manager" })).toEqual({ ok: false, code: "store_not_found" });
  });

  it("lets only one of two simultaneous adds of the same email through", async () => {
    const { addStoreStaff } = await load();
    const email = freshEmail();
    const input = { ownerSellerId: ownerA, actorUserId: ownerA, storeId: storeA1, email, role: "orders", plan: "pro" };
    const results = await Promise.all([addStoreStaff(input), addStoreStaff(input), addStoreStaff(input)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok).map((r) => !r.ok && r.code)).toEqual(["already_member", "already_member"]);
  });

  it("limits an owner to MAX_STAFF_ADDS_PER_DAY adds a day, and mails a re-added email only once", async () => {
    const { addStoreStaff, removeStoreStaff, MAX_STAFF_ADDS_PER_DAY } = { ...(await load()), ...(await import("./staff.lib")) };
    const storeD = await newStore(ownerD, "D");
    const email = freshEmail();
    const input = { ownerSellerId: ownerD, actorUserId: ownerD, storeId: storeD, email, role: "orders", plan: "pro" };
    for (let i = 0; i < MAX_STAFF_ADDS_PER_DAY; i += 1) {
      const added = await addStoreStaff(input);
      expect(added.ok).toBe(true);
      if (!added.ok) return;
      // Only the first add of this email to this store in 24 hours sends the "added you" email.
      expect(added.notify).toBe(i === 0);
      expect(await removeStoreStaff({ ownerSellerId: ownerD, actorUserId: ownerD, storeId: storeD, staffId: added.member.id })).toEqual({ ok: true });
    }
    expect(await addStoreStaff(input)).toEqual({ ok: false, code: "rate_limited" });
    expect(await addStoreStaff({ ...input, email: freshEmail() })).toEqual({ ok: false, code: "rate_limited" });
  });

  async function listMembershipsForUserIds(userId: string) {
    const { listMembershipsForUser } = await load();
    return (await listMembershipsForUser(userId)).map((m) => m.storeId);
  }
});
