import { asc, count, db, eq, hrDepartments, hrJobMembers, hrJobs, hrMembers, isNull, sql, users } from "@workspace/db";
import { CAREERS_ROLES, mayHire, mayManageDepartments, mayManageTeam, type Access, type CareersRole } from "./access.lib";
import { logEvent, refuse, type Result } from "./access.server";
import { isUuid, wordsSchema, type Words } from "./careers.lib";
import { z } from "zod";

/** The people who hire, and the departments (0244). */

export type Member = { userId: string; name: string; email: string | null; roles: CareersRole[] };

export async function listMembers(access: Access): Promise<Member[]> {
  if (!mayManageTeam(access)) return [];
  const rows = await db.select({ userId: hrMembers.userId, name: hrMembers.name, email: users.email, roles: hrMembers.roles }).from(hrMembers).innerJoin(users, eq(users.id, hrMembers.userId)).orderBy(asc(hrMembers.name));
  return rows as Member[];
}

/** Names to pick from when a job or an application needs someone. */
export async function listColleagues(access: Access): Promise<{ userId: string; name: string; roles: CareersRole[] }[]> {
  if (!mayHire(access)) return [];
  const rows = await db.select({ userId: hrMembers.userId, name: hrMembers.name, roles: hrMembers.roles }).from(hrMembers).orderBy(asc(hrMembers.name));
  return (rows as { userId: string; name: string; roles: CareersRole[] }[]).filter(mayHire);
}

const memberSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  name: z.string().trim().min(1).max(100),
  roles: z.array(z.enum(CAREERS_ROLES)).min(1).transform((roles) => CAREERS_ROLES.filter((role) => roles.includes(role))),
});

/** Gives an existing Tallaby account these roles, and only these. */
export async function saveMember(access: Access, input: unknown): Promise<Result> {
  if (!mayManageTeam(access)) return refuse("not_allowed");
  const parsed = memberSchema.safeParse(input);
  if (!parsed.success) return refuse("invalid");
  const { email, name, roles } = parsed.data;
  const [user] = await db.select({ id: users.id }).from(users).where(sql`lower(${users.email}) = ${email} AND ${users.isGuest} = false`);
  if (!user) return refuse("no_account");
  await db.transaction(async (tx) => {
    const [before] = await tx.select({ roles: hrMembers.roles }).from(hrMembers).where(eq(hrMembers.userId, user.id)).for("update");
    await tx.insert(hrMembers).values({ userId: user.id, name, roles }).onConflictDoUpdate({ target: hrMembers.userId, set: { name, roles, updatedAt: sql`now()` as unknown as string } });
    // What they were put on goes with the role.
    if (!roles.includes("recruiter")) await tx.delete(hrJobMembers).where(sql`${hrJobMembers.userId} = ${user.id} AND ${hrJobMembers.role} = 'recruiter'`);
    if (!roles.includes("hiring_manager")) await tx.delete(hrJobMembers).where(sql`${hrJobMembers.userId} = ${user.id} AND ${hrJobMembers.role} = 'hiring_manager'`);
    await logEvent(tx, "member_saved", access, {}, { userId: user.id, before: before?.roles ?? [], after: roles });
  });
  return { ok: true };
}

export async function removeMember(access: Access, userId: string): Promise<Result> {
  if (!mayManageTeam(access)) return refuse("not_allowed");
  if (!isUuid(userId)) return refuse("not_found");
  return db.transaction(async (tx) => {
    const [gone] = await tx.delete(hrMembers).where(eq(hrMembers.userId, userId)).returning({ roles: hrMembers.roles });
    if (!gone) return refuse("not_found");
    await logEvent(tx, "member_removed", access, {}, { userId, before: gone.roles });
    return { ok: true };
  });
}

/* ── Departments ───────────────────────────────────────────────────────── */

export type Department = { id: string; parentId: string | null; name: Words; jobs: number };

/** Those in use now. Public: job lists show them. */
export async function listDepartments(): Promise<Department[]> {
  const rows = await db
    .select({ id: hrDepartments.id, parentId: hrDepartments.parentId, ar: hrDepartments.nameAr, en: hrDepartments.nameEn, jobs: count(hrJobs.id) })
    .from(hrDepartments)
    .leftJoin(hrJobs, eq(hrJobs.departmentId, hrDepartments.id))
    .where(isNull(hrDepartments.archivedAt))
    .groupBy(hrDepartments.id)
    .orderBy(asc(hrDepartments.nameEn));
  return rows.map(({ ar, en, ...row }) => ({ ...row, name: { ar, en } }));
}

const departmentSchema = z.object({ id: z.uuid().nullable(), parentId: z.uuid().nullable(), name: wordsSchema(80).refine(({ ar, en }) => ar !== "" && en !== "") });

export async function saveDepartment(access: Access, input: unknown): Promise<Result> {
  if (!mayManageDepartments(access)) return refuse("not_allowed");
  const parsed = departmentSchema.safeParse(input);
  if (!parsed.success) return refuse("invalid");
  const { id, parentId, name } = parsed.data;
  return db.transaction(async (tx) => {
    // One change of the tree at a time, so no two of them can close a circle.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('hr_departments'))`);
    if (parentId) {
      const above = await tx.execute<{ id: string }>(sql`
        WITH RECURSIVE up AS (
          SELECT id, parent_id FROM hr_departments WHERE id = ${parentId} AND archived_at IS NULL
          UNION SELECT d.id, d.parent_id FROM hr_departments d JOIN up ON d.id = up.parent_id
        ) SELECT id FROM up`);
      const ids = [...above].map((row) => row.id);
      if (ids.length === 0 || (id && ids.includes(id))) return refuse("invalid");
    }
    const values = { parentId, nameAr: name.ar, nameEn: name.en };
    const [row] = id ? await tx.update(hrDepartments).set(values).where(eq(hrDepartments.id, id)).returning({ id: hrDepartments.id }) : await tx.insert(hrDepartments).values(values).returning({ id: hrDepartments.id });
    if (!row) return refuse("not_found");
    await logEvent(tx, "department_saved", access, {}, { departmentId: row.id });
    return { ok: true };
  });
}

/** Off the lists; its jobs keep it. One with a job that isn't archived stays. */
export async function archiveDepartment(access: Access, id: string): Promise<Result> {
  if (!mayManageDepartments(access)) return refuse("not_allowed");
  if (!isUuid(id)) return refuse("not_found");
  const [used] = await db.select({ id: hrJobs.id }).from(hrJobs).where(sql`${hrJobs.departmentId} = ${id} AND ${hrJobs.status} <> 'archived'`).limit(1);
  if (used) return refuse("in_use");
  const [row] = await db.update(hrDepartments).set({ archivedAt: sql`now()` as unknown as string }).where(eq(hrDepartments.id, id)).returning({ id: hrDepartments.id });
  if (!row) return refuse("not_found");
  await logEvent(db, "department_saved", access, {}, { departmentId: id, archived: true });
  return { ok: true };
}
