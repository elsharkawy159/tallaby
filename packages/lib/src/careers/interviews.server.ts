import { and, asc, db, eq, hrApplications, hrCandidates, hrEmails, hrInterviewers, hrInterviews, hrJobs, hrJobStages, hrMembers, hrReviewers, sql } from "@workspace/db";
import { z } from "zod";
import { jobRights, mayHire, type Access, type CareersRole } from "./access.lib";
import { inIds, logEvent, refuse, type CareersEvent, type Result, type Tx } from "./access.server";
import { rightsOn, seesApplication } from "./applications.server";
import { END_STAGES, isUuid, type StageKind, type Words } from "./careers.lib";
import { interviewSchema, momentAt, reminderAt, type InterviewKind, type InterviewMode, type InterviewReply, type InterviewStatus } from "./interviews.lib";
import type { InterviewMailKind } from "./mail.server";

/**
 * Interviews (0245). Whoever manages an application arranges them; its
 * interviewers and the applicant are told by email, sent by the backend from
 * hr_emails. Every change holds the application's row, so emails of two changes
 * never mix.
 */

const now = sql`now()` as unknown as string;
const DAY = 86_400_000;

type Interview = typeof hrInterviews.$inferSelect;
/** Null is the applicant. */
type Recipient = string | null;

/* ── Emails ────────────────────────────────────────────────────────────── */

const toRecipient = (to: Recipient) => (to === null ? sql`${hrEmails.memberId} IS NULL` : eq(hrEmails.memberId, to));

/** Drops what hasn't gone out to them yet. True when an earlier email already did, or is on its way. */
async function clearMail(tx: Tx, interviewId: string, to: Recipient): Promise<boolean> {
  await tx.delete(hrEmails).where(and(eq(hrEmails.interviewId, interviewId), toRecipient(to), sql`${hrEmails.sentAt} IS NULL AND ${hrEmails.attempts} = 0`));
  const [told] = await tx.select({ id: hrEmails.id }).from(hrEmails).where(and(eq(hrEmails.interviewId, interviewId), toRecipient(to), sql`${hrEmails.kind} IN ('interview_scheduled', 'interview_changed')`)).limit(1);
  // One that is being sent, or failed once, would only repeat old news.
  await tx.delete(hrEmails).where(and(eq(hrEmails.interviewId, interviewId), toRecipient(to), sql`${hrEmails.sentAt} IS NULL`));
  return !!told;
}

const queue = (tx: Tx, interview: Pick<Interview, "id" | "applicationId">, kind: InterviewMailKind, to: Recipient, at?: number) =>
  tx.insert(hrEmails).values({ kind, applicationId: interview.applicationId, interviewId: interview.id, memberId: to, ...(at && { nextAttemptAt: new Date(at).toISOString(), dueAt: new Date(at).toISOString() }) });

/** Tells them the time as it is now, and reminds them of it. */
async function invite(tx: Tx, interview: Interview, to: Recipient) {
  await queue(tx, interview, (await clearMail(tx, interview.id, to)) ? "interview_changed" : "interview_scheduled", to);
  const at = reminderAt(Date.parse(interview.startsAt), Date.now());
  if (at) await queue(tx, interview, "interview_reminder", to, at);
}

/** Only people who were told it is on hear that it is off. */
async function uninvite(tx: Tx, interview: Pick<Interview, "id" | "applicationId">, to: Recipient) {
  if (await clearMail(tx, interview.id, to)) await queue(tx, interview, "interview_cancelled", to);
}

/* ── Arranging ─────────────────────────────────────────────────────────── */

const interviewersOf = async (tx: Tx, id: string) => (await tx.select({ userId: hrInterviewers.userId }).from(hrInterviewers).where(eq(hrInterviewers.interviewId, id))).map(({ userId }) => userId);

type Checked = { values: Pick<Interview, "kind" | "mode" | "startsAt" | "minutes" | "timezone" | "place" | "instructions">; interviewers: string[] };
function read(input: unknown): Checked | "invalid" | "time_past" {
  const parsed = interviewSchema.safeParse(input);
  if (!parsed.success) return "invalid";
  const { at, interviewers, ...values } = parsed.data;
  const moment = momentAt(at, values.timezone);
  if (moment === null || moment > Date.now() + 366 * DAY) return "invalid";
  return moment <= Date.now() ? "time_past" : { values: { ...values, startsAt: new Date(moment).toISOString() }, interviewers };
}

/** Holds the application, with the stage it is in. Null when the person was erased. */
async function holdApplication(tx: Tx, applicationId: string) {
  const [row] = await tx.select({ jobId: hrApplications.jobId, kind: hrJobStages.kind }).from(hrApplications).innerJoin(hrJobStages, eq(hrJobStages.id, hrApplications.stageId)).where(and(eq(hrApplications.id, applicationId), sql`NOT EXISTS (SELECT 1 FROM hr_candidates gone WHERE gone.id = ${hrApplications.candidateId} AND gone.erased_at IS NOT NULL)`)).for("update", { of: hrApplications });
  return row ?? null;
}

/** Why these people can't be there then, or null. Holds their rows, so two interviews made together can't both take someone's hour. */
async function problemWith(tx: Tx, { values, interviewers }: Checked, applicationId: string, except: string | null) {
  const members = (await tx.select({ roles: hrMembers.roles }).from(hrMembers).where(inIds(hrMembers.userId, interviewers)).orderBy(hrMembers.userId).for("update")) as { roles: CareersRole[] }[];
  if (members.length !== interviewers.length || !members.every(mayHire)) return "invalid" as const;
  const [clash] = await tx
    .select({ id: hrInterviews.id })
    .from(hrInterviews)
    .where(
      and(
        eq(hrInterviews.status, "scheduled"),
        except ? sql`${hrInterviews.id} <> ${except}` : undefined,
        sql`${hrInterviews.startsAt} < ${values.startsAt}::timestamptz + make_interval(mins => ${values.minutes}::int)`,
        sql`${hrInterviews.startsAt} + make_interval(mins => ${hrInterviews.minutes}) > ${values.startsAt}::timestamptz`,
        sql`(${hrInterviews.applicationId} = ${applicationId} OR EXISTS (SELECT 1 FROM hr_interviewers w WHERE w.interview_id = ${hrInterviews.id} AND ${inIds(sql`w.user_id`, interviewers)}))`,
      ),
    )
    .limit(1);
  return clash ? ("busy" as const) : null;
}

/** An interviewer needs the application in front of them, and is asked for a review of it. */
const openTo = (tx: Tx, applicationId: string, userIds: string[]) => tx.insert(hrReviewers).values(userIds.map((userId) => ({ applicationId, userId }))).onConflictDoNothing();

const history = (tx: Tx, type: CareersEvent, access: Pick<Access, "userId" | "name"> | null, jobId: string, interview: Pick<Interview, "applicationId" | "kind" | "startsAt">) =>
  logEvent(tx, type, access, { jobId, applicationId: interview.applicationId }, { kind: interview.kind, at: new Date(interview.startsAt).toISOString() });

export async function scheduleInterview(access: Access, applicationId: string, input: unknown): Promise<Result> {
  const found = await rightsOn(access, applicationId);
  if (!found?.rights.manage) return refuse("not_found");
  const checked = read(input);
  if (typeof checked === "string") return refuse(checked);
  return db.transaction(async (tx) => {
    const application = await holdApplication(tx, applicationId);
    if (!application) return refuse("not_found");
    if (END_STAGES.includes(application.kind as StageKind)) return refuse("ended");
    const problem = await problemWith(tx, checked, applicationId, null);
    if (problem) return refuse(problem);
    const [interview] = await tx.insert(hrInterviews).values({ applicationId, ...checked.values, createdBy: access.userId }).returning();
    await tx.insert(hrInterviewers).values(checked.interviewers.map((userId) => ({ interviewId: interview!.id, userId })));
    await openTo(tx, applicationId, checked.interviewers);
    for (const to of [null, ...checked.interviewers]) await invite(tx, interview!, to);
    await history(tx, "interview", access, application.jobId, interview!);
    return { ok: true };
  });
}

/** The interview, held with its application, while it can still change. */
async function holdInterview(tx: Tx, id: string, sequence: unknown) {
  const [at] = await tx.select({ applicationId: hrInterviews.applicationId }).from(hrInterviews).where(eq(hrInterviews.id, id));
  if (!at) return refuse("not_found");
  const application = await holdApplication(tx, at.applicationId);
  const [interview] = await tx.select().from(hrInterviews).where(eq(hrInterviews.id, id)).for("update");
  if (!application || !interview) return refuse("not_found");
  if (interview.sequence !== sequence || interview.status !== "scheduled") return refuse("stale");
  if (Date.parse(interview.startsAt) <= Date.now()) return refuse("time_past");
  return { ok: true as const, interview, jobId: application.jobId };
}

const managed = async (access: Access, id: string) => {
  if (!isUuid(id)) return false;
  const [row] = await db.select({ applicationId: hrInterviews.applicationId }).from(hrInterviews).where(eq(hrInterviews.id, id));
  return !!row && !!(await rightsOn(access, row.applicationId))?.rights.manage;
};

/** Another time, place or people. `sequence` is the one on their screen. */
export async function changeInterview(access: Access, id: string, sequence: unknown, input: unknown): Promise<Result> {
  if (!(await managed(access, id))) return refuse("not_found");
  const checked = read(input);
  if (typeof checked === "string") return refuse(checked);
  return db.transaction(async (tx) => {
    const held = await holdInterview(tx, id, sequence);
    if (!held.ok) return held;
    const { interview: before } = held;
    const problem = await problemWith(tx, checked, before.applicationId, id);
    if (problem) return refuse(problem);
    const people = await interviewersOf(tx, id);
    const [added, removed] = [checked.interviewers.filter((userId) => !people.includes(userId)), people.filter((userId) => !checked.interviewers.includes(userId))];
    const moved = Date.parse(before.startsAt) !== Date.parse(checked.values.startsAt);
    const different = moved || (["kind", "mode", "minutes", "timezone", "place", "instructions"] as const).some((key) => before[key] !== checked.values[key]);
    if (!different && added.length + removed.length === 0) return { ok: true };
    const [interview] = await tx
      .update(hrInterviews)
      // They answered to a time: another time needs another answer.
      .set({ ...checked.values, sequence: before.sequence + 1, updatedAt: now, ...(moved && { reply: null, replyNote: "", repliedAt: null }) })
      .where(eq(hrInterviews.id, id))
      .returning();
    if (removed.length > 0) await tx.delete(hrInterviewers).where(and(eq(hrInterviewers.interviewId, id), inIds(hrInterviewers.userId, removed)));
    if (added.length > 0) {
      await tx.insert(hrInterviewers).values(added.map((userId) => ({ interviewId: id, userId })));
      await openTo(tx, before.applicationId, added);
    }
    for (const to of removed) await uninvite(tx, interview!, to);
    // Who else will be there isn't news to the applicant or to those who stay.
    for (const to of different ? [null, ...checked.interviewers] : added) await invite(tx, interview!, to);
    await history(tx, "interview_changed", access, held.jobId, interview!);
    return { ok: true };
  });
}

/** Calls off interviews whose applications are held already. */
async function callOff(tx: Tx, interviews: Interview[], tellApplicant: boolean) {
  for (const interview of interviews) {
    const [off] = await tx.update(hrInterviews).set({ status: "cancelled", sequence: interview.sequence + 1, updatedAt: now }).where(eq(hrInterviews.id, interview.id)).returning();
    if (tellApplicant) await uninvite(tx, off!, null);
    for (const to of await interviewersOf(tx, interview.id)) await uninvite(tx, off!, to);
  }
}

export async function cancelInterview(access: Access, id: string, sequence: unknown): Promise<Result> {
  if (!(await managed(access, id))) return refuse("not_found");
  return db.transaction(async (tx) => {
    const held = await holdInterview(tx, id, sequence);
    if (!held.ok) return held;
    await callOff(tx, [held.interview], true);
    await history(tx, "interview_cancelled", access, held.jobId, held.interview);
    return { ok: true };
  });
}

const upcomingOf = (tx: Tx, applicationIds: string[]) => tx.select().from(hrInterviews).where(and(inIds(hrInterviews.applicationId, applicationIds), eq(hrInterviews.status, "scheduled"), sql`${hrInterviews.startsAt} > now()`)).orderBy(hrInterviews.id).for("update");

/** Is someone still expected at an interview? Ending their application would leave people waiting. */
export const hasUpcoming = async (tx: Tx, applicationIds: string[]) => (await upcomingOf(tx, applicationIds)).length > 0;

/** The applicant left: what was arranged is off. */
export const cancelUpcoming = async (tx: Tx, applicationIds: string[], tellApplicant: boolean) => callOff(tx, await upcomingOf(tx, applicationIds), tellApplicant);

/** What happened, once it began. Its interviewers can say so too, and correct it. */
export async function finishInterview(access: Access, id: string, outcome: unknown): Promise<Result> {
  if (!isUuid(id) || (outcome !== "done" && outcome !== "no_show")) return refuse("invalid");
  const [row] = await db.select({ applicationId: hrInterviews.applicationId, theirs: sql<boolean>`EXISTS (SELECT 1 FROM hr_interviewers w WHERE w.interview_id = ${hrInterviews.id} AND w.user_id = ${access.userId})` }).from(hrInterviews).where(eq(hrInterviews.id, id));
  const found = row && (await rightsOn(access, row.applicationId));
  if (!row || !found || !(found.rights.manage || row.theirs)) return refuse("not_found");
  return db.transaction(async (tx) => {
    const [interview] = await tx.select().from(hrInterviews).where(eq(hrInterviews.id, id)).for("update");
    if (!interview || interview.status === "cancelled") return refuse("stale");
    if (Date.parse(interview.startsAt) > Date.now()) return refuse("not_yet");
    if (interview.status === outcome) return { ok: true };
    await tx.update(hrInterviews).set({ status: outcome, updatedAt: now }).where(eq(hrInterviews.id, id));
    await history(tx, outcome === "done" ? "interview_done" : "interview_no_show", access, found.jobId, interview);
    return { ok: true };
  });
}

/* ── The applicant's side ──────────────────────────────────────────────── */

const replySchema = z.object({ reply: z.enum(["confirmed", "change"]), note: z.string().trim().max(500).default(""), sequence: z.number().int() });

/** They will come, or ask for another time. Asking changes nothing by itself: whoever arranged it is told. */
export async function answerInterview(candidateId: string, id: string, input: unknown): Promise<Result> {
  const parsed = replySchema.safeParse(input);
  if (!parsed.success || !isUuid(id)) return refuse("invalid");
  const { reply, note, sequence } = parsed.data;
  return db.transaction(async (tx) => {
    const [application] = await tx
      .select({ id: hrApplications.id, jobId: hrApplications.jobId, recruiterId: hrApplications.recruiterId })
      .from(hrApplications)
      .where(and(eq(hrApplications.candidateId, candidateId), sql`${hrApplications.id} = (SELECT i.application_id FROM hr_interviews i WHERE i.id = ${id})`))
      .for("update");
    if (!application) return refuse("not_found");
    const [interview] = await tx.select().from(hrInterviews).where(eq(hrInterviews.id, id)).for("update");
    if (!interview || interview.sequence !== sequence || interview.status !== "scheduled" || Date.parse(interview.startsAt) <= Date.now()) return refuse("stale");
    if (interview.reply === reply && interview.replyNote === note) return { ok: true };
    await tx.update(hrInterviews).set({ reply, replyNote: reply === "change" ? note : "", repliedAt: now, updatedAt: now }).where(eq(hrInterviews.id, id));
    await history(tx, reply === "change" ? "interview_change_asked" : "interview_confirmed", null, application.jobId, interview);
    if (reply === "change" && interview.reply !== "change") {
      const [arranger] = await tx.select({ userId: hrMembers.userId }).from(hrMembers).where(inIds(hrMembers.userId, [interview.createdBy, application.recruiterId].filter(isUuid))).orderBy(sql`${hrMembers.userId} = ${interview.createdBy} DESC NULLS LAST`).limit(1);
      if (arranger) await queue(tx, interview, "interview_change_asked", arranger.userId);
    }
    return { ok: true };
  });
}

/* ── Reading ───────────────────────────────────────────────────────────── */

export type OwnInterview = { id: string; kind: InterviewKind; mode: InterviewMode; startsAt: string; minutes: number; timezone: string; place: string; instructions: string; status: InterviewStatus; reply: InterviewReply | null; sequence: number };

const shape = (row: Interview): OwnInterview => ({
  id: row.id, kind: row.kind as InterviewKind, mode: row.mode as InterviewMode, startsAt: new Date(row.startsAt).toISOString(), minutes: row.minutes, timezone: row.timezone, place: row.place, instructions: row.instructions,
  status: row.status as InterviewStatus, reply: row.reply as InterviewReply | null, sequence: row.sequence,
});

/** The applicant's view: when, where and what they answered. Not who else, and not how it went. */
export async function listOwnInterviews(candidateId: string, applicationId: string): Promise<OwnInterview[]> {
  if (!isUuid(applicationId)) return [];
  const rows = await db
    .select({ interview: hrInterviews })
    .from(hrInterviews)
    .innerJoin(hrApplications, eq(hrApplications.id, hrInterviews.applicationId))
    .where(and(eq(hrInterviews.applicationId, applicationId), eq(hrApplications.candidateId, candidateId)))
    .orderBy(asc(hrInterviews.startsAt));
  return rows.map(({ interview }) => ({ ...shape(interview), status: interview.status === "cancelled" ? "cancelled" : "scheduled" }));
}

export type InterviewView = OwnInterview & { applicationId: string; name: string; job: Words; interviewers: { userId: string; name: string }[]; mine: boolean; manage: boolean; /** What they wrote when asking for another time; for whoever can change it. */ replyNote: string };

const isInterviewer = (access: Access) => sql<boolean>`EXISTS (SELECT 1 FROM hr_interviewers w WHERE w.interview_id = ${hrInterviews.id} AND w.user_id = ${access.userId})`;

async function views(access: Access, where: ReturnType<typeof sql>, limit: number): Promise<InterviewView[]> {
  const rows = await db
    .select({ interview: hrInterviews, name: hrApplications.fullName, jobId: hrApplications.jobId, ar: hrJobs.titleAr, en: hrJobs.titleEn, mine: isInterviewer(access) })
    .from(hrInterviews)
    .innerJoin(hrApplications, eq(hrApplications.id, hrInterviews.applicationId))
    .innerJoin(hrJobs, eq(hrJobs.id, hrApplications.jobId))
    .innerJoin(hrCandidates, eq(hrCandidates.id, hrApplications.candidateId))
    .where(and(where, seesApplication(access), sql`${hrCandidates.erasedAt} IS NULL`))
    .orderBy(asc(hrInterviews.startsAt), asc(hrInterviews.id))
    .limit(limit);
  if (rows.length === 0) return [];
  const people = await db.select({ interviewId: hrInterviewers.interviewId, userId: hrMembers.userId, name: hrMembers.name }).from(hrInterviewers).innerJoin(hrMembers, eq(hrMembers.userId, hrInterviewers.userId)).where(inIds(hrInterviewers.interviewId, rows.map(({ interview }) => interview.id))).orderBy(asc(hrMembers.name));
  return rows.map(({ interview, name, jobId, ar, en, mine }) => {
    const manage = jobRights(access, jobId).edit;
    return {
      ...shape(interview), applicationId: interview.applicationId, name, job: { ar, en }, mine, manage, replyNote: manage ? interview.replyNote : "",
      interviewers: people.filter(({ interviewId }) => interviewId === interview.id).map(({ userId, name: who }) => ({ userId, name: who })),
    };
  });
}

/** Everything arranged between two moments that this person may see, or only where they are an interviewer. */
export const listInterviews = (access: Access, { from, to, mine }: { from: number; to: number; mine: boolean }): Promise<InterviewView[]> =>
  views(access, sql`${hrInterviews.status} <> 'cancelled' AND ${hrInterviews.startsAt} >= ${new Date(from).toISOString()}::timestamptz AND ${hrInterviews.startsAt} < ${new Date(to).toISOString()}::timestamptz ${mine ? sql`AND ${isInterviewer(access)}` : sql``}`, 500);

export const interviewsOf = (access: Access, applicationId: string): Promise<InterviewView[]> => (isUuid(applicationId) ? views(access, sql`${hrInterviews.applicationId} = ${applicationId}`, 50) : Promise.resolve([]));

/** One interview for a calendar file, for whoever may see it. */
export async function getInterview(access: Access, id: string): Promise<InterviewView | null> {
  return isUuid(id) ? ((await views(access, sql`${hrInterviews.id} = ${id}`, 1))[0] ?? null) : null;
}
export async function getOwnInterview(candidateId: string, id: string): Promise<(OwnInterview & { applicationId: string; job: Words }) | null> {
  if (!isUuid(id)) return null;
  const [row] = await db
    .select({ interview: hrInterviews, ar: hrJobs.titleAr, en: hrJobs.titleEn })
    .from(hrInterviews)
    .innerJoin(hrApplications, eq(hrApplications.id, hrInterviews.applicationId))
    .innerJoin(hrJobs, eq(hrJobs.id, hrApplications.jobId))
    .where(and(eq(hrInterviews.id, id), eq(hrApplications.candidateId, candidateId)));
  return row ? { ...shape(row.interview), applicationId: row.interview.applicationId, job: { ar: row.ar, en: row.en } } : null;
}
