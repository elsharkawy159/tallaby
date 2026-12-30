import { and, db, eq, hrEvents, hrJobMembers, hrMembers, sql, users } from "@workspace/db";
import { isAdminWriteRole } from "../admin/admin.lib";
import { isCareersRole, type Access, type CareersRole } from "./access.lib";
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

/**
 * The team member behind a signed-in user, or null. Read for each request, so a
 * role taken away stops at once. A Tallaby admin is an administrator here
 * without a row: that is how the first roles are given.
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
  const roles = new Set<CareersRole>((person.roles ?? []).filter(isCareersRole));
  if (isAdminWriteRole(person.role) && person.isVerified) roles.add("admin");
  if (roles.size === 0) return null;
  return {
    userId,
    name: person.name ?? person.fullName ?? person.email ?? "—",
    roles: [...roles],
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

/** Is this person on the team, whatever their role? */
export async function isMember(q: Queryable, userId: string, role?: CareersRole): Promise<boolean> {
  const [row] = await q.select({ roles: hrMembers.roles }).from(hrMembers).where(and(eq(hrMembers.userId, userId)));
  return !!row && (!role || row.roles.includes(role));
}
