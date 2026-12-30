/**
 * Who may run the sales team and who may see its pay (ROADMAP.md F-202d, 0247), for the
 * access page. Giving and removing is in `./private`. Server-only.
 */
import { adminGrants, and, asc, db, eq, inArray, sql, users } from "@workspace/db";
import { alias } from "drizzle-orm/pg-core";
import { ADMIN_WRITE_ROLES, isAdminWriteRole } from "../admin/admin.lib";
import { hasGrant, salesRead, type Queryable, type Result, type SalesPermission } from "./access.server";

export type AccessPerson = { userId: string; name: string | null; email: string | null };
export type AccessHolder = AccessPerson & {
  permission: SalesPermission;
  /** False for somebody who is no longer an admin: the access doesn't work, and can be removed. */
  active: boolean;
  /** Null for the first one, given at setup, or when the giver's account is gone. */
  givenByName: string | null;
  givenByEmail: string | null;
  givenAt: string;
  /** The only one left who can see pay: it can't be removed. */
  isLast: boolean;
};

const givers = alias(users, "giver");
const counts = (person: { role: string | null; isVerified: boolean | null; isSuspended: boolean | null }) =>
  isAdminWriteRole(person.role) && person.isVerified === true && person.isSuspended !== true;

const holderRows = (q: Queryable) =>
  q
    .select({
      userId: adminGrants.userId,
      permission: adminGrants.permission,
      givenAt: adminGrants.createdAt,
      name: users.fullName,
      email: users.email,
      role: users.role,
      isVerified: users.isVerified,
      isSuspended: users.isSuspended,
      givenByName: givers.fullName,
      givenByEmail: givers.email,
    })
    .from(adminGrants)
    .innerJoin(users, eq(users.id, adminGrants.userId))
    .leftJoin(givers, eq(givers.id, adminGrants.grantedBy))
    .orderBy(asc(sql`lower(coalesce(nullif(${users.fullName}, ''), ${users.email}))`), asc(adminGrants.permission));

/** Every access given, and the admins who could get one (never the asking admin: nobody gives it to themselves). */
export async function listAccess(actorId: string, q: Queryable = db): Promise<Result<{ holders: AccessHolder[]; admins: AccessPerson[]; mayGive: boolean }>> {
  return salesRead(q, actorId, "sales.manage", async () => {
    const rows = await holderRows(q);
    const payHolders = rows.filter((row) => row.permission === "sales.compensation" && counts(row));
    const admins = await q
      .select({ userId: users.id, name: users.fullName, email: users.email })
      .from(users)
      .where(and(inArray(sql`${users.role}::text`, [...ADMIN_WRITE_ROLES]), eq(users.isVerified, true), sql`${users.isSuspended} IS NOT TRUE`))
      .orderBy(asc(sql`lower(coalesce(nullif(${users.fullName}, ''), ${users.email}))`));
    return {
      holders: rows.map(({ role, isVerified, isSuspended, permission, ...row }) => ({
        ...row,
        permission: permission as SalesPermission,
        active: counts({ role, isVerified, isSuspended }),
        isLast: permission === "sales.compensation" && !payHolders.some((other) => other.userId !== row.userId),
      })),
      admins: admins.filter((admin) => admin.userId !== actorId),
      mayGive: await hasGrant(q, actorId, "sales.compensation"),
    };
  });
}

/** For an admin without access: whom to ask. Empty before the first access is given at setup. */
export async function whoGivesAccess(actorId: string, q: Queryable = db): Promise<Result<{ people: AccessPerson[] }>> {
  return salesRead(q, actorId, null, async () => {
    const rows = await holderRows(q);
    return { people: rows.filter((row) => row.permission === "sales.compensation" && counts(row)).map(({ userId, name, email }) => ({ userId, name, email })) };
  });
}
