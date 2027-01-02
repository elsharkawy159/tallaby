import { asc, db, eq, hrEvents, hrJobMembers, hrMembers, sql, users } from "@workspace/db";
import { isAdminWriteRole } from "../admin/admin.lib";
import { CAREERS_ROLES, type Access, type CareersRole } from "./access.lib";
import { isUuid } from "./careers.lib";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type Queryable = Tx | typeof db;

/** What a function answers when it refuses. The page shows its own words for each. */
export type CareersError =
  | "not_allowed" | "not_found" | "invalid" | "stale" | "slug_taken" | "stage_in_use" | "form_incomplete" | "scorecard_incomplete"
  | "title_missing" | "description_missing" | "location_missing" | "salary_missing" | "deadline_past" | "already_sent" | "no_scorecard" | "unrated"
  | "no_account" | "name_taken" | "in_use" | "hired" | "too_many" | "last_admin"
  | "time_past" | "busy" | "ended" | "interview_open" | "not_yet";
export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: CareersError };
export const refuse = (error: CareersError) => ({ ok: false, error }) as const;

/** What a Tallaby admin is here without being given it: everything. */
const TALLABY_ADMIN_ROLES: readonly CareersRole[] = ["admin", "hr_manager"];

type Account = { role: string | null; isVerified: boolean | null; isSuspended: boolean | null };
export const isTallabyAdmin = ({ role, isVerified, isSuspended }: Account): boolean => isAdminWriteRole(role) && !!isVerified && !isSuspended;
/** The roles a person has now: those saved for them, and a Tallaby admin's. The second are never saved, so they end with the account's role. */
const rolesNow = (saved: readonly string[] | null, account: Account): CareersRole[] => {
  const roles = new Set<string>([...(saved ?? []), ...(isTallabyAdmin(account) ? TALLABY_ADMIN_ROLES : [])]);
  return CAREERS_ROLES.filter((role) => roles.has(role));
};
/** The roles to save for this account: all but the ones it has anyway. */
export const rolesToSave = (roles: readonly CareersRole[], account: Account): CareersRole[] => (isTallabyAdmin(account) ? roles.filter((role) => !TALLABY_ADMIN_ROLES.includes(role)) : [...roles]);

const memberColumns = { userId: hrMembers.userId, name: hrMembers.name, saved: hrMembers.roles, email: users.email, role: users.role, isVerified: users.isVerified, isSuspended: users.isSuspended };
export type TeamMember = { userId: string; name: string; email: string | null; roles: CareersRole[]; /** A Tallaby admin: always on the team. */ always: boolean };

/** The team with the roles each has now, by name. `hold` keeps their rows until the transaction ends. */
export async function membersNow(q: Queryable, userIds?: readonly string[], hold = false): Promise<TeamMember[]> {
  const found = q.select(memberColumns).from(hrMembers).innerJoin(users, eq(users.id, hrMembers.userId)).where(userIds && inIds(hrMembers.userId, userIds));
  // Held in one order, so two transactions never wait for each other.
  const rows = await (hold ? found.orderBy(hrMembers.userId).for("update", { of: hrMembers }) : found.orderBy(asc(hrMembers.name)));
  return rows.map(({ userId, name, email, saved, ...account }) => ({ userId, name, email, roles: rolesNow(saved, account), always: isTallabyAdmin(account) })).filter(({ roles }) => roles.length > 0);
}

/**
 * The team member behind a signed-in user, or null. Read for each request, so a
 * role taken away stops at once. A Tallaby admin may do everything here without
 * being added. Their first visit puts them on the list with no role of their
 * own: an interviewer, a reviewer and saved views all need a row there.
 */
export async function getAccess(userId: string): Promise<Access | null> {
  if (!isUuid(userId)) return null;
  const [[person], jobs] = await Promise.all([
    db
      .select({ name: hrMembers.name, roles: hrMembers.roles, fullName: users.fullName, email: users.email, role: users.role, isVerified: users.isVerified, isSuspended: users.isSuspended })
      .from(users)
      .leftJoin(hrMembers, eq(hrMembers.userId, users.id))
      .where(eq(users.id, userId)),
    db.select({ jobId: hrJobMembers.jobId, role: hrJobMembers.role }).from(hrJobMembers).where(eq(hrJobMembers.userId, userId)),
  ]);
  if (!person || person.isSuspended) return null;
  const roles = rolesNow(person.roles, person);
  if (roles.length === 0) return null;
  const name = person.name ?? (person.fullName?.trim() || person.email || "—").slice(0, 100);
  if (person.name === null) await db.insert(hrMembers).values({ userId, name, roles: [] }).onConflictDoNothing();
  return {
    userId,
    name,
    roles,
    recruits: jobs.filter(({ role }) => role === "recruiter").map(({ jobId }) => jobId),
    manages: jobs.filter(({ role }) => role === "hiring_manager").map(({ jobId }) => jobId),
  };
}

export type CareersEvent =
  | "job_created" | "job_status" | "job_people" | "applied" | "stage" | "recruiter" | "tags" | "reviewers" | "note" | "review_sent"
  | "withdrawn_by_candidate" | "exported" | "erased" | "file_opened" | "member_saved" | "member_removed" | "department_saved"
  | "interview" | "interview_changed" | "interview_cancelled" | "interview_done" | "interview_no_show" | "interview_confirmed" | "interview_change_asked"
  | "message_email" | "message_whatsapp";

/** One row of history. Never put an applicant's details in `data`: it outlives them. */
export async function logEvent(q: Queryable, type: CareersEvent, actor: Pick<Access, "userId" | "name"> | null, at: { jobId?: string; applicationId?: string } = {}, data: Record<string, unknown> = {}): Promise<void> {
  await q.insert(hrEvents).values({ type, actorId: actor?.userId ?? null, actorName: actor?.name ?? null, jobId: at.jobId ?? null, applicationId: at.applicationId ?? null, data });
}

/** `id IN (…)`, false for an empty list. */
export const inIds = (column: unknown, ids: readonly string[]) => sql<boolean>`${column} = ANY(${sql.param(`{${ids.join(",")}}`)}::uuid[])`;

/** Is this person on the team, with this role? */
export async function isMember(q: Queryable, userId: string, role: CareersRole): Promise<boolean> {
  const [member] = await membersNow(q, [userId]);
  return !!member?.roles.includes(role);
}
