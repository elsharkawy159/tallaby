import { and, count, db, eq, freelancers, gt, inArray, isNull, sql, talentBlockedTexts, talentJobs, talentProposals, users } from "@workspace/db";
import type { SQL } from "drizzle-orm";
import { isUuid } from "./freelancers.lib";
import { TALENT_PAUSE_HOURS } from "./jobs.lib";
import type { Tx } from "./lock.server";
import type { OwnError, OwnResult } from "./own.server";
import type { TalentSettings } from "./settings.server";
import type { TalentFieldProblem, TalentTextKind } from "./text-check.lib";

/**
 * What happens around the automatic check of jobs and proposals (ROADMAP.md
 * F-189d, 0229; design §6): refused texts are counted, too many in a day pause
 * sending, and a person can ask Admin to look at one. Server-only. `userId`
 * always comes from the SESSION.
 */

type Q = Tx | typeof db;
/** The job or the proposal a refused text belongs to. Neither for an edit of a live job, which isn't kept. */
export type BlockedTarget = { jobId: string } | { proposalId: string } | null;

const LAST_DAY = sql`now() - interval '24 hours'`;

/** One person's jobs and proposals are saved one after another, so the limits hold under a double tap. Take it before any row lock. */
export const lockTalentUser = (tx: Tx, userId: string) => tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`talent:${userId}`}, 0))`);

/** Admin suspended the account, or it is gone. */
export async function isSuspended(q: Q, userId: string): Promise<boolean> {
  const [account] = await q.select({ suspended: users.isSuspended }).from(users).where(eq(users.id, userId));
  return !account || Boolean(account.suspended);
}

/** When this person can send again, or null when they can now. */
export async function talentPausedUntil(userId: string, q: Q = db): Promise<string | null> {
  const [row] = await q
    .select({ until: sql<string | null>`max(${talentBlockedTexts.pausesUntil})` })
    .from(talentBlockedTexts)
    .where(and(eq(talentBlockedTexts.userId, userId), gt(talentBlockedTexts.pausesUntil, sql`now()`), isNull(talentBlockedTexts.liftedAt)));
  return row?.until ? new Date(row.until).toISOString() : null;
}

/**
 * The one gate every counted action passes, so credits can price it later. It
 * answers why not, or null. Today everything is free and only limits apply.
 */
export async function talentActionProblem(tx: Tx, userId: string, action: "publish_job" | "send_proposal", settings: TalentSettings): Promise<OwnError | null> {
  if (await talentPausedUntil(userId, tx)) return "sending_paused";
  if (action === "send_proposal") {
    // Withdrawn ones count too: they reached a client.
    const [sent] = await tx.select({ count: count() }).from(talentProposals).where(and(eq(talentProposals.freelancerId, userId), gt(talentProposals.submittedAt, LAST_DAY)));
    return (sent?.count ?? 0) >= settings.maxProposalsPerDay ? "daily_limit" : null;
  }
  const [live] = await tx.select({ count: count() }).from(talentJobs).where(and(eq(talentJobs.clientId, userId), inArray(talentJobs.status, ["open", "paused", "in_review"])));
  return (live?.count ?? 0) >= settings.maxOpenJobs ? "limit_reached" : null;
}

const ofTarget = (target: { jobId: string } | { proposalId: string }): SQL => ("jobId" in target ? eq(talentBlockedTexts.jobId, target.jobId) : eq(talentBlockedTexts.proposalId, target.proposalId));

/** The text changed or its job ended: nothing about the old one waits for Admin any more. */
export async function dropBlocked(tx: Tx, target: { jobId: string } | { proposalId: string }): Promise<void> {
  await tx
    .update(talentBlockedTexts)
    .set({ decision: "replaced", decidedAt: sql`now()` })
    .where(and(ofTarget(target), isNull(talentBlockedTexts.decision)));
}

/** Notes a refusal. The one that reaches the daily limit pauses sending; the database tells Admin. */
export async function recordBlocked(tx: Tx, userId: string, problem: TalentFieldProblem, target: BlockedTarget, settings: TalentSettings): Promise<void> {
  if (target) await dropBlocked(tx, target);
  const mine = eq(talentBlockedTexts.userId, userId);
  // A pause, ended or lifted, starts the count again.
  const [recent] = await tx
    .select({ count: count() })
    .from(talentBlockedTexts)
    .where(
      and(
        mine,
        gt(talentBlockedTexts.createdAt, LAST_DAY),
        sql`${talentBlockedTexts.createdAt} > coalesce((SELECT max(p.created_at) FROM talent_blocked_texts p WHERE p.user_id = ${userId} AND p.pauses_until IS NOT NULL), '-infinity')`,
      ),
    );
  const pauses = (recent?.count ?? 0) + 1 >= settings.maxBlockedPerDay;
  await tx.insert(talentBlockedTexts).values({
    userId,
    ...target,
    field: problem.field,
    kind: problem.kind,
    match: problem.match,
    pausesUntil: pauses ? sql`now() + make_interval(hours => ${TALENT_PAUSE_HOURS}::int)` : null,
  });
}

/** "Ask for a review": the text the check refused goes to Admin as it is. */
export async function askTalentReview(userId: string, target: { jobId: string } | { proposalId: string }): Promise<OwnResult> {
  const id = "jobId" in target ? target.jobId : target.proposalId;
  if (!isUuid(id)) return { success: false, error: "not_found" };
  return db.transaction(async (tx): Promise<OwnResult> => {
    await lockTalentUser(tx, userId);
    // Nothing waits for an answer when Admin already refused this text: it has to change first.
    const asked = await tx
      .update(talentBlockedTexts)
      .set({ reviewRequestedAt: sql`now()` })
      .where(and(ofTarget(target), eq(talentBlockedTexts.userId, userId), isNull(talentBlockedTexts.decision), isNull(talentBlockedTexts.reviewRequestedAt)))
      .returning({ id: talentBlockedTexts.id });
    if (asked.length === 0) return { success: false, error: "not_found" };
    const set = { status: "in_review", updatedAt: new Date().toISOString() };
    const moved =
      "jobId" in target
        ? await tx.update(talentJobs).set(set).where(and(eq(talentJobs.id, id), eq(talentJobs.clientId, userId), eq(talentJobs.status, "needs_changes"))).returning({ id: talentJobs.id })
        : await tx.update(talentProposals).set(set).where(and(eq(talentProposals.id, id), eq(talentProposals.freelancerId, userId), eq(talentProposals.status, "needs_changes"))).returning({ id: talentProposals.id });
    if (moved.length === 0) throw new Error(`talent: a refused text waits, but ${id} isn't in needs_changes`);
    return { success: true };
  });
}

/** What the check last refused in it, for the author's own page. */
export async function lastBlocked(target: { jobId: string } | { proposalId: string }): Promise<TalentFieldProblem | null> {
  const [row] = await db
    .select({ field: talentBlockedTexts.field, kind: talentBlockedTexts.kind, match: talentBlockedTexts.match })
    .from(talentBlockedTexts)
    .where(and(ofTarget(target), sql`${talentBlockedTexts.decision} IS DISTINCT FROM 'replaced'`))
    .orderBy(sql`${talentBlockedTexts.createdAt} DESC`)
    .limit(1);
  return row ? { ...row, kind: row.kind as TalentTextKind } : null;
}

/** Who may send proposals and open a client's WhatsApp: an active profile with a photo. Null when they may. */
export async function freelancerProblem(q: Q, userId: string): Promise<OwnError | null> {
  const [me] = await q.select({ status: freelancers.status, pausedBy: freelancers.pausedBy, photo: freelancers.photoPath }).from(freelancers).where(and(eq(freelancers.userId, userId), isNull(freelancers.deletedAt)));
  if (!me) return "not_found";
  if (me.status !== "active") return me.pausedBy === "admin" ? "paused_by_admin" : "profile_paused";
  return me.photo ? null : "profile_incomplete";
}
