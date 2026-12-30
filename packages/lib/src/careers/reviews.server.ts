import { and, db, eq, hrApplications, hrEvaluations, hrInterviewers, hrInterviews, hrMembers, hrReviewers, hrScorecardVersions, sql } from "@workspace/db";
import { z } from "zod";
import { mayHire, type Access, type CareersRole } from "./access.lib";
import { inIds, logEvent, refuse, type Result } from "./access.server";
import { rightsOn } from "./applications.server";
import { currentScorecard } from "./jobs.server";
import { ratingsSchema, reviewScore, unratedCriteria, type Criterion, type Ratings } from "./scores.lib";

/** Reviews: each person writes their own, once, on the scorecard the job had when they began (0244). */

export type OwnReview = { criteria: Criterion[]; ratings: Ratings; notes: string; sent: boolean };

/** What this person has written, or an empty scorecard. Null: no right to review, or the job has no scorecard. */
export async function getOwnReview(access: Access, applicationId: string): Promise<OwnReview | null> {
  const found = await rightsOn(access, applicationId);
  if (!found?.rights.review) return null;
  const own = await db.query.hrEvaluations.findFirst({ where: and(eq(hrEvaluations.applicationId, applicationId), eq(hrEvaluations.reviewerId, access.userId)), with: { scorecardVersion: true } });
  if (own) return { criteria: own.scorecardVersion.criteria as Criterion[], ratings: own.ratings, notes: own.notes, sent: own.submittedAt !== null };
  const scorecard = await currentScorecard(found.jobId);
  return scorecard && { criteria: scorecard.criteria, ratings: {}, notes: "", sent: false };
}

const reviewSchema = z.object({ ratings: ratingsSchema, notes: z.string().trim().max(4000), send: z.boolean() });

/** Saves a draft, or sends it. A sent review never changes. */
export async function saveReview(access: Access, applicationId: string, input: unknown): Promise<Result> {
  const found = await rightsOn(access, applicationId);
  if (!found?.rights.review) return refuse("not_found");
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) return refuse("invalid");
  const { notes, send } = parsed.data;
  const current = await currentScorecard(found.jobId);
  return db.transaction(async (tx) => {
    // Begins once; two tabs saving at the same time meet on the same row.
    if (current) await tx.insert(hrEvaluations).values({ applicationId, reviewerId: access.userId, reviewerName: access.name, scorecardVersionId: current.id }).onConflictDoNothing({ target: [hrEvaluations.applicationId, hrEvaluations.reviewerId] });
    const [own] = await tx
      .select({ id: hrEvaluations.id, submittedAt: hrEvaluations.submittedAt, criteria: hrScorecardVersions.criteria })
      .from(hrEvaluations)
      .innerJoin(hrScorecardVersions, eq(hrScorecardVersions.id, hrEvaluations.scorecardVersionId))
      .where(and(eq(hrEvaluations.applicationId, applicationId), eq(hrEvaluations.reviewerId, access.userId)))
      .for("update", { of: hrEvaluations });
    if (!own) return refuse("no_scorecard");
    if (own.submittedAt) return refuse("already_sent");
    const criteria = own.criteria as Criterion[];
    const ratings = Object.fromEntries(Object.entries(parsed.data.ratings).filter(([id]) => criteria.some((criterion) => criterion.id === id)));
    if (send && unratedCriteria(criteria, ratings).length > 0) return refuse("unrated");
    const now = sql`now()` as unknown as string;
    await tx.update(hrEvaluations).set({ ratings, notes, reviewerName: access.name, updatedAt: now, ...(send ? { score: String(reviewScore(criteria, ratings)), submittedAt: now } : {}) }).where(eq(hrEvaluations.id, own.id));
    if (send) await logEvent(tx, "review_sent", access, { jobId: found.jobId, applicationId });
    return { ok: true };
  });
}

/** Asks exactly these people for a review. Whoever is an interviewer sees the application from now on, or no longer. */
export async function setReviewers(access: Access, applicationId: string, input: unknown): Promise<Result> {
  const found = await rightsOn(access, applicationId);
  if (!found?.rights.manage) return refuse("not_found");
  const parsed = z.array(z.uuid()).max(20).safeParse(input);
  if (!parsed.success) return refuse("invalid");
  const wanted = [...new Set(parsed.data)];
  return db.transaction(async (tx) => {
    await tx.select({ id: hrApplications.id }).from(hrApplications).where(eq(hrApplications.id, applicationId)).for("update");
    const members = (await tx.select({ roles: hrMembers.roles }).from(hrMembers).where(inIds(hrMembers.userId, wanted))) as { roles: CareersRole[] }[];
    if (members.length !== wanted.length || !members.every(mayHire)) return refuse("invalid");
    const before = (await tx.select({ userId: hrReviewers.userId }).from(hrReviewers).where(eq(hrReviewers.applicationId, applicationId))).map(({ userId }) => userId);
    if ([...before].sort().join() === [...wanted].sort().join()) return { ok: true };
    // An interviewer needs the application open until the interview is over.
    const [expected] = await tx.select({ id: hrInterviews.id }).from(hrInterviews).innerJoin(hrInterviewers, eq(hrInterviewers.interviewId, hrInterviews.id)).where(and(eq(hrInterviews.applicationId, applicationId), eq(hrInterviews.status, "scheduled"), sql`${hrInterviews.startsAt} > now() AND NOT ${inIds(hrInterviewers.userId, wanted)}`)).limit(1);
    if (expected) return refuse("interview_open");
    await tx.delete(hrReviewers).where(and(eq(hrReviewers.applicationId, applicationId), sql`NOT ${inIds(hrReviewers.userId, wanted)}`));
    if (wanted.length > 0) await tx.insert(hrReviewers).values(wanted.map((userId) => ({ applicationId, userId }))).onConflictDoNothing();
    await logEvent(tx, "reviewers", access, { jobId: found.jobId, applicationId }, { before, after: wanted });
    return { ok: true };
  });
}

