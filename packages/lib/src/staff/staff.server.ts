/**
 * Per-store staff (0212, ROADMAP.md F-09b,
 * docs/superpowers/specs/2026-10-30-staff-accounts-design.md §0). Server-only,
 * never cached (CLAUDE.md rule 8): a removal must stop access on the next
 * request.
 *
 * Tenant isolation (CLAUDE.md rule 5): `ownerSellerId`, `actorUserId` and
 * `userId` come from the caller's verified session, never from a client; every
 * owner function checks in SQL that `storeId` is a live store of that seller,
 * and every row it touches is filtered by seller and store. Staff management
 * is owner-only: the caller (F-09c) must only pass the session's own seller id
 * as `ownerSellerId`, never a staff member's view of another account.
 *
 * Every change writes its `seller_audit_log` row in the same transaction.
 */
import { and, asc, db, eq, inArray, isNull, sql, sellers, stores, storeStaff, users } from "@workspace/db";
import { getPlanLimits } from "../plans";
import { writeSellerAudit } from "./audit.server";
import { customSwitches, isStaffRole, memberSwitches, permissionsFor, type StaffRole, type StaffSwitch } from "./permissions";
import {
  type ActiveMembership,
  fitsStaffSeats,
  MAX_SHARED_STORES_PER_MEMBER,
  MAX_STAFF_ADDS_PER_DAY,
  normalizeStaffEmail,
  OPEN_STAFF_STATUSES,
  type StaffMembership,
  type StaffResult,
  type StoreStaffMember,
} from "./staff.lib";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (value: unknown): value is string => typeof value === "string" && UUID_RE.test(value);

const rowsOf = (result: unknown) => [...(result as Iterable<Record<string, unknown>>)];

const isOpen = inArray(storeStaff.status, [...OPEN_STAFF_STATUSES]);

/** A live (not deleted) store of this seller, read in the same transaction. */
async function ownedStore(q: Tx | typeof db, ownerSellerId: string, storeId: string): Promise<boolean> {
  const [store] = await q
    .select({ id: stores.id })
    .from(stores)
    .where(and(eq(stores.id, storeId), eq(stores.sellerId, ownerSellerId), isNull(stores.deletedAt)))
    .limit(1);
  return Boolean(store);
}

/** One owner's staff changes run one at a time, so two adds can't both take the last seat. */
async function lockOwner(tx: Tx, ownerSellerId: string): Promise<void> {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`store_staff:${ownerSellerId}`}, 0))`);
}

/**
 * Adds of one email (by any owner) run one at a time, so two owners can't both
 * take its last shared-store slot. Always taken AFTER lockOwner, never before,
 * so the two locks can't deadlock.
 */
async function lockEmail(tx: Tx, email: string): Promise<void> {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`store_staff_email:${email}`}, 0))`);
}

/**
 * This owner's `staff.added` events in the last 24 hours, and whether this
 * email was already added to this store in that time. Reads the owner's slice
 * of seller_audit_log through seller_audit_log_seller_created_idx.
 */
async function recentAdds(tx: Tx, ownerSellerId: string, storeId: string, email: string): Promise<{ count: number; sameEmail: boolean }> {
  const [row] = rowsOf(
    await tx.execute(sql`
      SELECT count(*)::int AS n,
             coalesce(bool_or(store_id = ${storeId}::uuid AND metadata->>'email' = ${email}), false) AS same_email
        FROM seller_audit_log
       WHERE seller_id = ${ownerSellerId}::uuid
         AND created_at > now() - interval '24 hours'
         AND action = 'staff.added'
    `),
  );
  return { count: Number(row?.n ?? 0), sameEmail: row?.same_email === true };
}

/**
 * The user that may be linked to `email` right now: an auth user whose email
 * is that address and is CONFIRMED (`auth.users.email_confirmed_at`, the only
 * place Supabase records it; `public.users` has no confirmation column), not
 * deleted, with a non-guest `public.users` row (store_staff.user_id points
 * there).
 */
async function confirmedUserIdForEmail(q: Tx | typeof db, email: string): Promise<string | null> {
  const [row] = rowsOf(
    await q.execute(sql`
      SELECT au.id
        FROM auth.users au
        JOIN public.users u ON u.id = au.id
       WHERE lower(au.email) = ${email}
         AND au.email_confirmed_at IS NOT NULL
         AND au.deleted_at IS NULL
         AND NOT u.is_guest
       LIMIT 1
    `),
  );
  return row ? String(row.id) : null;
}

/** The owner's own login email (auth) and profile email, lower-cased. */
async function ownerEmails(q: Tx | typeof db, ownerSellerId: string): Promise<string[]> {
  const rows = rowsOf(
    await q.execute(sql`
      SELECT lower(au.email) AS auth_email, lower(u.email) AS profile_email
        FROM public.users u
        LEFT JOIN auth.users au ON au.id = u.id
       WHERE u.id = ${ownerSellerId}::uuid
    `),
  );
  return rows.flatMap((row) => [row.auth_email, row.profile_email]).filter((v): v is string => typeof v === "string" && v.length > 0);
}

// ── Owner: list and seats ──────────────────────────────────────────────────

/** The store's pending and active members, oldest first, with the linked user's name. */
export async function listStoreStaff(ownerSellerId: string, storeId: string): Promise<StaffResult<{ members: StoreStaffMember[] }>> {
  if (!isUuid(ownerSellerId) || !isUuid(storeId)) return { ok: false, code: "store_not_found" };
  if (!(await ownedStore(db, ownerSellerId, storeId))) return { ok: false, code: "store_not_found" };
  const rows = await db
    .select({
      id: storeStaff.id,
      storeId: storeStaff.storeId,
      email: storeStaff.email,
      role: storeStaff.role,
      permissions: storeStaff.permissions,
      status: storeStaff.status,
      userId: storeStaff.userId,
      name: users.fullName,
      createdAt: storeStaff.createdAt,
      linkedAt: storeStaff.linkedAt,
    })
    .from(storeStaff)
    .leftJoin(users, eq(users.id, storeStaff.userId))
    .where(and(eq(storeStaff.sellerId, ownerSellerId), eq(storeStaff.storeId, storeId), isOpen))
    .orderBy(asc(storeStaff.createdAt), asc(storeStaff.id));
  const members: StoreStaffMember[] = [];
  for (const { permissions, ...row } of rows) {
    if (!isStaffRole(row.role) || (row.status !== "pending" && row.status !== "active")) continue;
    members.push({
      ...row,
      role: row.role,
      status: row.status,
      switches: memberSwitches(row.role, permissions),
      custom: permissions !== null,
      name: row.name?.trim() || null,
    });
  }
  return { ok: true, members };
}

async function seatUsage(q: Tx | typeof db, ownerSellerId: string, email?: string): Promise<{ used: number; emailHasSeat: boolean }> {
  const [row] = rowsOf(
    await q.execute(sql`
      SELECT count(DISTINCT ss.email)::int AS used,
             coalesce(bool_or(ss.email = ${email ?? ""}), false) AS email_has_seat
        FROM store_staff ss
        JOIN stores s ON s.id = ss.store_id AND s.deleted_at IS NULL
       WHERE ss.seller_id = ${ownerSellerId}::uuid
         AND ss.status IN ('pending', 'active')
    `),
  );
  return { used: Number(row?.used ?? 0), emailHasSeat: row?.email_has_seat === true };
}

/**
 * Seats used by the owner account (distinct emails, pending or active, in its
 * live stores) and the plan's limit. Pass the plan that applies right now
 * (`effectivePlanId(seller)`).
 */
export async function getStaffSeatUsage(ownerSellerId: string, plan: string | null | undefined): Promise<{ used: number; max: number }> {
  const max = getPlanLimits(plan).maxStaff;
  if (!isUuid(ownerSellerId)) return { used: 0, max };
  return { used: (await seatUsage(db, ownerSellerId)).used, max };
}

// ── Owner: add, change access, remove ────────────────────────────────────────

export type AddStoreStaffInput = {
  ownerSellerId: string;
  actorUserId: string;
  storeId: string;
  email: string;
  role: string;
  /** The switches the owner chose; omitted: the role's. Unknown keys are dropped. */
  switches?: readonly unknown[] | undefined;
  /** The plan that applies right now (`effectivePlanId(seller)`). */
  plan: string | null | undefined;
};

/**
 * Adds an email to a store with a role. Linked at once (`active`) when a user
 * with that confirmed email exists, else `pending` until that email signs in
 * confirmed (`linkPendingMemberships`).
 *
 * At most MAX_STAFF_ADDS_PER_DAY adds per owner in 24 hours (`rate_limited`).
 * `notify` is false when this email was already added to this store in the
 * last 24 hours (removed and added again): the row is added, but the caller
 * sends no second "added you" email.
 */
export async function addStoreStaff(input: AddStoreStaffInput): Promise<StaffResult<{ member: StoreStaffMember; notify: boolean }>> {
  const { ownerSellerId, actorUserId, storeId } = input;
  if (!isUuid(ownerSellerId) || !isUuid(actorUserId) || !isUuid(storeId)) return { ok: false, code: "store_not_found" };
  const email = normalizeStaffEmail(input.email);
  if (!email) return { ok: false, code: "invalid_email" };
  if (!isStaffRole(input.role)) return { ok: false, code: "invalid_role" };
  const role: StaffRole = input.role;
  const permissions = input.switches ? customSwitches(role, input.switches) : null;
  const maxStaff = getPlanLimits(input.plan).maxStaff;

  return db.transaction(async (tx): Promise<StaffResult<{ member: StoreStaffMember; notify: boolean }>> => {
    await lockOwner(tx, ownerSellerId);
    await lockEmail(tx, email);
    if (!(await ownedStore(tx, ownerSellerId, storeId))) return { ok: false, code: "store_not_found" };
    if ((await ownerEmails(tx, ownerSellerId)).includes(email)) return { ok: false, code: "own_email" };
    const recent = await recentAdds(tx, ownerSellerId, storeId, email);
    if (recent.count >= MAX_STAFF_ADDS_PER_DAY) return { ok: false, code: "rate_limited" };

    const [existing] = await tx
      .select({ id: storeStaff.id })
      .from(storeStaff)
      .where(and(eq(storeStaff.storeId, storeId), eq(storeStaff.email, email), isOpen))
      .limit(1);
    if (existing) return { ok: false, code: "already_member" };

    const seats = await seatUsage(tx, ownerSellerId, email);
    if (!fitsStaffSeats({ seatsUsed: seats.used, emailHasSeat: seats.emailHasSeat, maxStaff })) return { ok: false, code: "seat_limit" };

    const [shared] = rowsOf(
      await tx.execute(sql`SELECT count(*)::int AS n FROM store_staff WHERE email = ${email} AND status IN ('pending', 'active')`),
    );
    if (Number(shared?.n ?? 0) >= MAX_SHARED_STORES_PER_MEMBER) return { ok: false, code: "too_many_stores" };

    const userId = await confirmedUserIdForEmail(tx, email);
    if (userId === ownerSellerId) return { ok: false, code: "own_email" };

    const now = new Date().toISOString();
    const [row] = await tx
      .insert(storeStaff)
      .values({
        sellerId: ownerSellerId,
        storeId,
        email,
        role,
        permissions,
        userId,
        status: userId ? "active" : "pending",
        addedBy: actorUserId,
        linkedAt: userId ? now : null,
      })
      // Either open-row unique index (same email, or same linked user) → already a member.
      .onConflictDoNothing()
      .returning({ id: storeStaff.id, createdAt: storeStaff.createdAt, linkedAt: storeStaff.linkedAt });
    if (!row) return { ok: false, code: "already_member" };

    const status = userId ? "active" : "pending";
    await writeSellerAudit(tx, {
      sellerId: ownerSellerId,
      storeId,
      actorUserId,
      actorKind: "owner",
      action: "staff.added",
      targetType: "store_staff",
      targetId: row.id,
      metadata: { email, role, status, ...(permissions && { switches: permissions }) },
    });

    let name: string | null = null;
    if (userId) {
      const [user] = await tx.select({ name: users.fullName }).from(users).where(eq(users.id, userId)).limit(1);
      name = user?.name?.trim() || null;
    }
    return {
      ok: true,
      member: { id: row.id, storeId, email, role, switches: memberSwitches(role, permissions), custom: permissions !== null, status, userId, name, createdAt: row.createdAt, linkedAt: row.linkedAt },
      notify: !recent.sameEmail,
    };
  });
}

type OwnerRowInput = { ownerSellerId: string; actorUserId: string; storeId: string; staffId: string };

/** The open row of this owner's live store, locked for the change. */
type OwnerRow = { id: string; email: string; role: string; permissions: string[] | null; status: string };

async function lockOwnerRow(tx: Tx, { ownerSellerId, storeId, staffId }: OwnerRowInput): Promise<{ row: OwnerRow } | { code: "store_not_found" | "not_found" }> {
  if (!(await ownedStore(tx, ownerSellerId, storeId))) return { code: "store_not_found" };
  const [row] = await tx
    .select({ id: storeStaff.id, email: storeStaff.email, role: storeStaff.role, permissions: storeStaff.permissions, status: storeStaff.status })
    .from(storeStaff)
    .where(and(eq(storeStaff.id, staffId), eq(storeStaff.sellerId, ownerSellerId), eq(storeStaff.storeId, storeId), isOpen))
    .for("update")
    .limit(1);
  return row ? { row } : { code: "not_found" };
}

const sameSwitches = (a: readonly string[] | null, b: readonly StaffSwitch[] | null) =>
  a === null || b === null ? a === b : a.length === b.length && b.every((key) => a.includes(key));

/**
 * Changes a member's role and switches. Without `switches` they get the new
 * role's own. `changed: false` when nothing is different (no audit row).
 */
export async function updateStoreStaffAccess(input: OwnerRowInput & { role: string; switches?: readonly unknown[] | undefined }): Promise<StaffResult<{ changed: boolean }>> {
  if (!isUuid(input.ownerSellerId) || !isUuid(input.actorUserId) || !isUuid(input.storeId)) return { ok: false, code: "store_not_found" };
  if (!isUuid(input.staffId)) return { ok: false, code: "not_found" };
  if (!isStaffRole(input.role)) return { ok: false, code: "invalid_role" };
  const role: StaffRole = input.role;
  const permissions = input.switches ? customSwitches(role, input.switches) : null;

  return db.transaction(async (tx): Promise<StaffResult<{ changed: boolean }>> => {
    const found = await lockOwnerRow(tx, input);
    if (!("row" in found)) return { ok: false, code: found.code };
    const { row } = found;
    if (row.role === role && sameSwitches(row.permissions, permissions)) return { ok: true, changed: false };
    await tx
      .update(storeStaff)
      .set({ role, permissions })
      .where(and(eq(storeStaff.id, row.id), eq(storeStaff.sellerId, input.ownerSellerId), eq(storeStaff.storeId, input.storeId)));
    await writeSellerAudit(tx, {
      sellerId: input.ownerSellerId,
      storeId: input.storeId,
      actorUserId: input.actorUserId,
      actorKind: "owner",
      action: "staff.role_changed",
      targetType: "store_staff",
      targetId: row.id,
      metadata: { email: row.email, before: row.role, after: role, switchesBefore: row.permissions, switchesAfter: permissions },
    });
    return { ok: true, changed: true };
  });
}

/** The owner removes a pending or active member. Takes effect on the member's next request. */
export async function removeStoreStaff(input: OwnerRowInput): Promise<StaffResult> {
  if (!isUuid(input.ownerSellerId) || !isUuid(input.actorUserId) || !isUuid(input.storeId)) return { ok: false, code: "store_not_found" };
  if (!isUuid(input.staffId)) return { ok: false, code: "not_found" };

  return db.transaction(async (tx): Promise<StaffResult> => {
    const found = await lockOwnerRow(tx, input);
    if (!("row" in found)) return { ok: false, code: found.code };
    const { row } = found;
    await tx
      .update(storeStaff)
      .set({ status: "removed", endedAt: new Date().toISOString(), endedBy: input.actorUserId })
      .where(and(eq(storeStaff.id, row.id), eq(storeStaff.sellerId, input.ownerSellerId), eq(storeStaff.storeId, input.storeId)));
    await writeSellerAudit(tx, {
      sellerId: input.ownerSellerId,
      storeId: input.storeId,
      actorUserId: input.actorUserId,
      actorKind: "owner",
      action: "staff.removed",
      targetType: "store_staff",
      targetId: row.id,
      metadata: { email: row.email, role: row.role, status: row.status },
    });
    return { ok: true };
  });
}

// ── Member: leave, link, memberships ───────────────────────────────────────

/** The signed-in member leaves a store they were added to. */
export async function leaveStore(userId: string, storeId: string): Promise<StaffResult> {
  if (!isUuid(userId) || !isUuid(storeId)) return { ok: false, code: "not_found" };
  return db.transaction(async (tx): Promise<StaffResult> => {
    const [row] = await tx
      .select({ id: storeStaff.id, sellerId: storeStaff.sellerId, role: storeStaff.role })
      .from(storeStaff)
      .where(and(eq(storeStaff.storeId, storeId), eq(storeStaff.userId, userId), eq(storeStaff.status, "active")))
      .for("update")
      .limit(1);
    if (!row) return { ok: false, code: "not_found" };
    await tx
      .update(storeStaff)
      .set({ status: "left", endedAt: new Date().toISOString(), endedBy: userId })
      .where(and(eq(storeStaff.id, row.id), eq(storeStaff.userId, userId)));
    await writeSellerAudit(tx, {
      sellerId: row.sellerId,
      storeId,
      actorUserId: userId,
      actorKind: "staff",
      action: "staff.left",
      targetType: "store_staff",
      targetId: row.id,
      metadata: { role: row.role },
    });
    return { ok: true };
  });
}

/**
 * Activates the pending rows of `confirmedEmail` for this user, the first time
 * that email signs in confirmed. Idempotent, and one indexed query when there
 * is nothing to link. The confirmation is checked again here in
 * `auth.users`, so a caller can't link an email the user doesn't own. Rows of
 * the user's own stores (seller_id = userId) and stores the user is already a
 * member of are skipped.
 */
export async function linkPendingMemberships(userId: string, confirmedEmail: string): Promise<StaffResult<{ linked: number }>> {
  const email = normalizeStaffEmail(confirmedEmail);
  if (!isUuid(userId) || !email) return { ok: true, linked: 0 };

  const [pending] = await db
    .select({ id: storeStaff.id })
    .from(storeStaff)
    .where(and(eq(storeStaff.email, email), eq(storeStaff.status, "pending")))
    .limit(1);
  if (!pending) return { ok: true, linked: 0 };

  return db.transaction(async (tx): Promise<StaffResult<{ linked: number }>> => {
    const [owns] = rowsOf(
      await tx.execute(sql`
        SELECT 1 AS ok
          FROM auth.users au
          JOIN public.users u ON u.id = au.id
         WHERE au.id = ${userId}::uuid
           AND lower(au.email) = ${email}
           AND au.email_confirmed_at IS NOT NULL
           AND au.deleted_at IS NULL
           AND NOT u.is_guest
      `),
    );
    if (!owns) return { ok: true, linked: 0 };
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`store_staff_link:${userId}`}, 0))`);
    const linked = rowsOf(
      await tx.execute(sql`
        UPDATE store_staff ss
           SET status = 'active', user_id = ${userId}::uuid, linked_at = now()
         WHERE ss.email = ${email}
           AND ss.status = 'pending'
           AND ss.seller_id <> ${userId}::uuid
           AND NOT EXISTS (
             SELECT 1 FROM store_staff o
              WHERE o.store_id = ss.store_id
                AND o.user_id = ${userId}::uuid
                AND o.status IN ('pending', 'active')
           )
        RETURNING ss.id, ss.seller_id, ss.store_id, ss.role
      `),
    );
    for (const row of linked) {
      await writeSellerAudit(tx, {
        sellerId: String(row.seller_id),
        storeId: String(row.store_id),
        actorUserId: userId,
        actorKind: "system",
        action: "staff.linked",
        targetType: "store_staff",
        targetId: String(row.id),
        metadata: { email, role: String(row.role) },
      });
    }
    return { ok: true, linked: linked.length };
  });
}

/**
 * The stores shared with this user (active memberships in live stores), for
 * the store switcher and My stores. Read on every request, never cached.
 */
export async function listMembershipsForUser(userId: string): Promise<StaffMembership[]> {
  if (!isUuid(userId)) return [];
  const rows = await db
    .select({
      storeId: storeStaff.storeId,
      storeName: stores.name,
      subdomain: stores.subdomain,
      storeStatus: stores.status,
      role: storeStaff.role,
      permissions: storeStaff.permissions,
      ownerSellerId: storeStaff.sellerId,
      ownerStatus: sellers.status,
      ownerPlan: { plan: sellers.plan, planExpiresAt: sellers.planExpiresAt, planGraceUntil: sellers.planGraceUntil },
    })
    .from(storeStaff)
    .innerJoin(stores, and(eq(stores.id, storeStaff.storeId), eq(stores.sellerId, storeStaff.sellerId), isNull(stores.deletedAt)))
    .leftJoin(sellers, eq(sellers.id, storeStaff.sellerId))
    .where(and(eq(storeStaff.userId, userId), eq(storeStaff.status, "active")))
    .orderBy(asc(stores.name), asc(stores.id))
    .limit(MAX_SHARED_STORES_PER_MEMBER * 2);
  const memberships: StaffMembership[] = [];
  for (const row of rows) if (isStaffRole(row.role)) memberships.push({ ...row, role: row.role, permissions: permissionsFor(row.role, row.permissions), ownerStatus: row.ownerStatus ?? null });
  return memberships;
}

/**
 * The one active membership of this user in this live store, for
 * authorization, or null. One indexed query; never cache it. The caller still
 * checks `ownerStatus` and `storeStatus` like it does for an owner.
 */
export async function getActiveMembership(userId: string, storeId: string): Promise<ActiveMembership | null> {
  if (!isUuid(userId) || !isUuid(storeId)) return null;
  const [row] = await db
    .select({
      id: storeStaff.id,
      role: storeStaff.role,
      permissions: storeStaff.permissions,
      sellerId: storeStaff.sellerId,
      storeStatus: stores.status,
      ownerStatus: sellers.status,
    })
    .from(storeStaff)
    .innerJoin(stores, and(eq(stores.id, storeStaff.storeId), eq(stores.sellerId, storeStaff.sellerId), isNull(stores.deletedAt)))
    .leftJoin(sellers, eq(sellers.id, storeStaff.sellerId))
    .where(and(eq(storeStaff.userId, userId), eq(storeStaff.storeId, storeId), eq(storeStaff.status, "active")))
    .limit(1);
  if (!row || !isStaffRole(row.role)) return null;
  return { ...row, role: row.role, permissions: permissionsFor(row.role, row.permissions), ownerStatus: row.ownerStatus ?? null };
}
