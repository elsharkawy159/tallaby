import type { SQL } from "drizzle-orm";
import { and, asc, count, db, desc, eq, freelancers, gt, isNotNull, isNull, sql, talentBlockedTexts, talentClients, talentJobs, talentProposals } from "@workspace/db";
import { ringTalentBell } from "../freelancers/bell.server";
import { lockTalentUser } from "../freelancers/blocked.server";
import { freelancerReasonSchema, isUuid, type TalentTextKind } from "../freelancers";
import { talentToday, type JobStatus } from "../freelancers/jobs.lib";
import { endWaitingProposals } from "../freelancers/jobs.server";
import type { Tx } from "../freelancers/lock.server";
import { ringProposalReceived } from "../freelancers/proposals.server";
import { escapeLikePattern } from "../souq/souq-search.lib";
import { ADMIN_LIST_PAGE_SIZE } from "./saas.lib";
import { reasonOrDefault, type AdminAuditAction } from "./admin.lib";
import { AdminActorError, assertAdminActor, writeAdminAudit } from "./guard.server";

/**
 * Admin › Freelancers › Refused texts and Jobs (ROADMAP.md F-189d, 0229). Every
 * write checks the admin again inside its transaction and adds one audit row
 * there. A client's WhatsApp number is never read here.
 */

export type TalentJobsAdminError = "not_admin" | "not_found" | "changed" | "reason_required";
type Refused = { success: false; error: TalentJobsAdminError };
const fail = (error: TalentJobsAdminError): Refused => ({ success: false, error });
const now = () => new Date().toISOString();

async function asAdmin<T>(adminId: string, work: (tx: Tx) => Promise<T | Refused>): Promise<T | Refused> {
  try {
    return await db.transaction(async (tx) => {
      await assertAdminActor(tx, adminId);
      return work(tx);
    });
  } catch (error) {
    if (error instanceof AdminActorError) return fail("not_admin");
    throw error;
  }
}

const audit = (tx: Tx, actorId: string, action: AdminAuditAction, targetType: "talent_job" | "talent_proposal" | "talent_person", targetId: string, after: Record<string, unknown>, reason?: string | null) =>
  writeAdminAudit(tx, { actorId, sellerId: null, targetType, targetId, action, before: {}, after, reason: reasonOrDefault(reason) });

/* ── Refused texts people asked us to look at ──────────────────────────── */

/** The to-do count and the list both use it. */
export const TALENT_REVIEW_WAITING = sql`(${talentBlockedTexts.reviewRequestedAt} IS NOT NULL AND ${talentBlockedTexts.decision} IS NULL)`;

export type AdminTalentReview = {
  id: string;
  since: string;
  about: "job" | "proposal";
  /** Who wrote it. */
  name: string;
  field: string;
  kind: TalentTextKind;
  match: string;
  jobTitle: string;
  /** The whole text, as the other side would read it. */
  text: string;
  skills: string[];
  milestones: { title: string; amount: string }[];
};

export async function listTalentReviews(): Promise<AdminTalentReview[]> {
  const job = sql`coalesce(${talentBlockedTexts.jobId}, ${talentProposals.jobId})`;
  const rows = await db
    .select({ blocked: talentBlockedTexts, letter: talentProposals.letter, milestones: talentProposals.milestones, jobTitle: talentJobs.title, description: talentJobs.description, city: talentJobs.city, skills: talentJobs.skills, client: talentClients.displayName, freelancer: freelancers.displayName })
    .from(talentBlockedTexts)
    .leftJoin(talentProposals, eq(talentProposals.id, talentBlockedTexts.proposalId))
    .innerJoin(talentJobs, eq(talentJobs.id, job))
    .leftJoin(talentClients, eq(talentClients.userId, talentBlockedTexts.userId))
    .leftJoin(freelancers, eq(freelancers.userId, talentBlockedTexts.userId))
    .where(TALENT_REVIEW_WAITING)
    .orderBy(asc(talentBlockedTexts.reviewRequestedAt), talentBlockedTexts.id)
    .limit(100);
  return rows.map(({ blocked, letter, milestones, jobTitle, description, city, skills, client, freelancer }) => {
    const proposal = blocked.proposalId !== null;
    return {
      id: blocked.id,
      since: blocked.reviewRequestedAt!,
      about: proposal ? "proposal" : "job",
      name: (proposal ? freelancer : client) || "Someone who left",
      field: blocked.field,
      kind: blocked.kind as TalentTextKind,
      match: blocked.match,
      jobTitle,
      text: proposal ? (letter ?? "") : [description, city].filter(Boolean).join("\n\n"),
      skills: proposal ? [] : skills,
      milestones: proposal ? ((milestones ?? []) as AdminTalentReview["milestones"]) : [],
    };
  });
}

/**
 * Lets a refused text through, or refuses it with a reason. Allowed: the job
 * goes live or the client gets the proposal at once. `sentProposalId` is the
 * proposal that reached a client. If the author changed the text since, the
 * answer is `changed` and nothing happens.
 */
export async function decideTalentReview(adminId: string, input: { reviewId: string; allow: boolean; reason?: string | null }): Promise<{ success: true; sentProposalId: string | null } | Refused> {
  const { reviewId, allow } = input;
  if (!isUuid(reviewId)) return fail("not_found");
  const reason = allow ? null : (freelancerReasonSchema.safeParse(input.reason).data ?? null);
  if (!allow && !reason) return fail("reason_required");
  return asAdmin(adminId, async (tx): Promise<{ success: true; sentProposalId: string | null } | Refused> => {
    const [found] = await tx.select({ userId: talentBlockedTexts.userId }).from(talentBlockedTexts).where(eq(talentBlockedTexts.id, reviewId));
    if (!found) return fail("not_found");
    // The author's own lock first, as when they save: nobody changes the text under this decision.
    await lockTalentUser(tx, found.userId);
    const [review] = await tx.select().from(talentBlockedTexts).where(and(eq(talentBlockedTexts.id, reviewId), TALENT_REVIEW_WAITING));
    if (!review) return fail("changed");
    const at = now();
    let sentProposalId: string | null = null;
    if (review.jobId) {
      const set = allow ? { status: "open", openedAt: at, adminReason: null } : { status: "needs_changes", adminReason: reason };
      const moved = await tx.update(talentJobs).set({ ...set, updatedAt: at }).where(and(eq(talentJobs.id, review.jobId), eq(talentJobs.status, "in_review"))).returning({ id: talentJobs.id });
      if (moved.length === 0) return fail("changed");
    } else if (review.proposalId) {
      const [target] = await tx.select({ jobId: talentProposals.jobId }).from(talentProposals).where(eq(talentProposals.id, review.proposalId));
      const [job] = target ? await tx.select({ status: talentJobs.status }).from(talentJobs).where(eq(talentJobs.id, target.jobId)).for("update") : [];
      const set = allow ? { status: "submitted", submittedAt: at, adminReason: null } : { status: "needs_changes", adminReason: reason };
      if (!job || (job.status !== "open" && job.status !== "paused")) return fail("changed");
      const moved = await tx.update(talentProposals).set({ ...set, updatedAt: at }).where(and(eq(talentProposals.id, review.proposalId), eq(talentProposals.status, "in_review"))).returning({ id: talentProposals.id });
      if (moved.length === 0) return fail("changed");
      if (allow) sentProposalId = review.proposalId;
    }
    const [about] = await tx
      .select({ title: talentJobs.title })
      .from(talentJobs)
      .where(review.jobId ? eq(talentJobs.id, review.jobId) : sql`${talentJobs.id} = (SELECT tp.job_id FROM talent_proposals tp WHERE tp.id = ${review.proposalId})`);
    await ringTalentBell(tx, review.userId, allow ? (review.jobId ? "job_allowed" : "proposal_allowed") : "text_refused", reviewId, { title: about?.title ?? "", ref: review.jobId ?? undefined });
    if (sentProposalId) await ringProposalReceived(tx, sentProposalId);
    await tx.update(talentBlockedTexts).set({ decision: allow ? "allowed" : "refused", decidedAt: at }).where(eq(talentBlockedTexts.id, reviewId));
    await audit(tx, adminId, allow ? "allow_talent_text" : "refuse_talent_text", review.jobId ? "talent_job" : "talent_proposal", (review.jobId ?? review.proposalId)!, { kind: review.kind, match: review.match }, reason);
    return { success: true, sentProposalId };
  });
}

/* ── Sending pauses ────────────────────────────────────────────────────── */

export type AdminTalentPause = { userId: string; name: string; until: string; matches: string[] };

/** People the daily limit of refused texts paused, and what was refused in those 24 hours. */
export async function listTalentPauses(): Promise<AdminTalentPause[]> {
  const rows = await db
    .select({
      userId: talentBlockedTexts.userId,
      until: sql<string>`${talentBlockedTexts.pausesUntil}`,
      client: talentClients.displayName,
      freelancer: freelancers.displayName,
      matches: sql<string[]>`to_jsonb(ARRAY(SELECT b.match FROM talent_blocked_texts b WHERE b.user_id = ${talentBlockedTexts.userId}
        AND b.created_at <= ${talentBlockedTexts.createdAt} AND b.created_at > ${talentBlockedTexts.createdAt} - interval '24 hours' ORDER BY b.created_at DESC LIMIT 10))`,
    })
    .from(talentBlockedTexts)
    .leftJoin(talentClients, eq(talentClients.userId, talentBlockedTexts.userId))
    .leftJoin(freelancers, eq(freelancers.userId, talentBlockedTexts.userId))
    .where(and(isNotNull(talentBlockedTexts.pausesUntil), gt(talentBlockedTexts.pausesUntil, sql`now()`), isNull(talentBlockedTexts.liftedAt)))
    .orderBy(desc(talentBlockedTexts.pausesUntil))
    .limit(100);
  return rows.map(({ client, freelancer, ...row }) => ({ ...row, name: freelancer || client || "Someone who left" }));
}

export async function liftTalentPause(adminId: string, userId: string): Promise<{ success: true } | Refused> {
  if (!isUuid(userId)) return fail("not_found");
  return asAdmin(adminId, async (tx): Promise<{ success: true } | Refused> => {
    await lockTalentUser(tx, userId);
    const lifted = await tx
      .update(talentBlockedTexts)
      .set({ liftedAt: now() })
      .where(and(eq(talentBlockedTexts.userId, userId), gt(talentBlockedTexts.pausesUntil, sql`now()`), isNull(talentBlockedTexts.liftedAt)))
      .returning({ id: talentBlockedTexts.id });
    if (lifted.length === 0) return fail("changed");
    await audit(tx, adminId, "lift_talent_pause", "talent_person", userId, {});
    return { success: true };
  });
}

/* ── Jobs ──────────────────────────────────────────────────────────────── */

export const ADMIN_JOB_VIEWS = ["open", "ended", "removed"] as const;
export type AdminJobView = (typeof ADMIN_JOB_VIEWS)[number];
export type AdminTalentJob = { id: string; shortId: string; title: string; description: string; category: string; status: JobStatus; client: string | null; proposals: number; openedAt: string | null; applyUntil: string; ended: boolean; adminReason: string | null };

/** Jobs that were ever public. Drafts and refused texts belong to their author. */
export async function listTalentJobsAdmin(filters: { q: string; view: AdminJobView; page: number }): Promise<{ rows: AdminTalentJob[]; total: number }> {
  const status: Record<AdminJobView, SQL> = {
    open: sql`${talentJobs.status} IN ('open', 'paused')`,
    ended: sql`${talentJobs.status} IN ('in_progress', 'completed', 'closed', 'cancelled')`,
    removed: sql`${talentJobs.status} = 'removed'`,
  };
  const like = `%${escapeLikePattern(filters.q.trim())}%`;
  const where = and(status[filters.view], isNotNull(talentJobs.openedAt), filters.q.trim() ? sql`(${talentJobs.title} ILIKE ${like} OR ${talentJobs.description} ILIKE ${like} OR ${talentClients.displayName} ILIKE ${like})` : undefined);
  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: talentJobs.id,
        shortId: talentJobs.shortId,
        title: talentJobs.title,
        description: talentJobs.description,
        category: talentJobs.category,
        status: talentJobs.status,
        client: talentClients.displayName,
        proposals: sql<number>`(SELECT count(*)::int FROM talent_proposals tp WHERE tp.job_id = ${talentJobs.id} AND tp.submitted_at IS NOT NULL)`,
        openedAt: talentJobs.openedAt,
        applyUntil: talentJobs.applyUntil,
        adminReason: talentJobs.adminReason,
      })
      .from(talentJobs)
      .leftJoin(talentClients, eq(talentClients.userId, talentJobs.clientId))
      .where(where)
      .orderBy(desc(talentJobs.openedAt), talentJobs.id)
      .limit(ADMIN_LIST_PAGE_SIZE)
      .offset((filters.page - 1) * ADMIN_LIST_PAGE_SIZE),
    db.select({ total: count() }).from(talentJobs).leftJoin(talentClients, eq(talentClients.userId, talentJobs.clientId)).where(where),
  ]);
  const today = talentToday();
  return { rows: rows.map((row) => ({ ...row, status: row.status as JobStatus, ended: row.applyUntil < today })), total: total?.total ?? 0 };
}

/** Takes a job off the site at once and ends its waiting offers. An accepted one stays as both sides' record. */
export async function removeTalentJob(adminId: string, jobId: string, reason: string | null | undefined): Promise<{ success: true } | Refused> {
  const why = freelancerReasonSchema.safeParse(reason).data;
  if (!why) return fail("reason_required");
  if (!isUuid(jobId)) return fail("not_found");
  return asAdmin(adminId, async (tx): Promise<{ success: true } | Refused> => {
    const [job] = await tx.select({ status: talentJobs.status, title: talentJobs.title, clientId: talentJobs.clientId }).from(talentJobs).where(eq(talentJobs.id, jobId)).for("update");
    if (!job) return fail("not_found");
    if (job.status !== "open" && job.status !== "paused") return fail("changed");
    await tx.update(talentJobs).set({ status: "removed", adminReason: why, updatedAt: now() }).where(eq(talentJobs.id, jobId));
    await endWaitingProposals(tx, jobId);
    await ringTalentBell(tx, job.clientId, "job_removed", jobId, { title: job.title, ref: jobId });
    await audit(tx, adminId, "remove_talent_job", "talent_job", jobId, { title: job.title }, why);
    return { success: true };
  });
}
