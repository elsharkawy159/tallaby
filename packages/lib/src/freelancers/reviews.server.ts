import { and, db, eq, freelancerRatings, freelancers, freelancerServices, isNull, sql, talentClients, talentProjects } from "@workspace/db";
import { ringTalentBell } from "./bell.server";
import { isSuspended, lockTalentUser } from "./blocked.server";
import { chatReportSchema } from "./chat.lib";
import { reviewReplySchema, talentReviewSchema } from "./deals.lib";
import { isUuid, RATING_PRIOR_COUNT, RATING_PRIOR_STARS } from "./freelancers.lib";
import type { Tx } from "./lock.server";
import { blockedText, fail, type OwnResult } from "./own.server";

/**
 * Reviews on talent.tallaby.com (ROADMAP.md F-189f, 0231). Server-only. `userId`
 * always comes from the SESSION. Only the client of a completed project writes
 * one, once for each project. A review and its answer are public, so contact
 * details are refused in both.
 */

/** Holds what a review counts in: the service, then the freelancer. Everyone who changes one takes them in this order. */
export async function holdRated(tx: Tx, { freelancerId, serviceId }: { freelancerId: string; serviceId: string | null }): Promise<void> {
  if (serviceId) await tx.select({ id: freelancerServices.id }).from(freelancerServices).where(eq(freelancerServices.id, serviceId)).for("update");
  await tx.select({ id: freelancers.userId }).from(freelancers).where(eq(freelancers.userId, freelancerId)).for("update");
}

/** Counts the reviews that show again, after `holdRated` and the change. */
export async function recountRatings(tx: Tx, { freelancerId, serviceId }: { freelancerId: string; serviceId: string | null }): Promise<void> {
  await tx.execute(sql`
    UPDATE freelancers f SET rating_count = r.count, rating_sum = r.sum
    FROM (SELECT count(*)::int AS count, coalesce(sum(stars), 0)::int AS sum FROM freelancer_ratings WHERE freelancer_id = ${freelancerId} AND hidden_at IS NULL) r
    WHERE f.user_id = ${freelancerId}`);
  if (!serviceId) return;
  await tx.execute(sql`
    UPDATE freelancer_services s
    SET rating_count = r.count, rating_sum = r.sum,
      rating_score = (${RATING_PRIOR_COUNT * RATING_PRIOR_STARS}::numeric + r.sum) / (${RATING_PRIOR_COUNT}::int + r.count)
    FROM (SELECT count(*)::int AS count, coalesce(sum(stars), 0)::int AS sum FROM freelancer_ratings WHERE service_id = ${serviceId} AND hidden_at IS NULL) r
    WHERE s.id = ${serviceId}`);
}

/** Adds the client's review, or changes it until the freelancer answers. One Admin hid stays as it is. */
export async function saveTalentReview(clientId: string, projectId: string, input: unknown): Promise<OwnResult<{ reviewId: string }>> {
  const parsed = talentReviewSchema.safeParse(input);
  if (!isUuid(projectId) || !parsed.success) return fail("invalid_input");
  const { stars, comment } = parsed.data;
  const blocked = await blockedText({ comment: comment ?? "" });
  if (blocked) return blocked;
  return db.transaction(async (tx): Promise<OwnResult<{ reviewId: string }>> => {
    await lockTalentUser(tx, clientId);
    if (await isSuspended(tx, clientId)) return fail("not_found");
    const [project] = await tx
      .select({ title: talentProjects.title, freelancerId: talentProjects.freelancerId, serviceId: talentProjects.serviceId })
      .from(talentProjects)
      .where(and(eq(talentProjects.id, projectId), eq(talentProjects.clientId, clientId), eq(talentProjects.status, "completed")));
    if (!project) return fail("not_found");
    await holdRated(tx, project);
    const [before] = await tx.select({ hiddenAt: freelancerRatings.hiddenAt, reply: freelancerRatings.reply }).from(freelancerRatings).where(eq(freelancerRatings.projectId, projectId));
    if (before?.hiddenAt) return fail("rating_hidden");
    if (before?.reply) return fail("review_answered");
    const { freelancerId, serviceId } = project;
    const [saved] = await tx
      .insert(freelancerRatings)
      .values({ freelancerId, serviceId, projectId, clientId, stars, comment })
      .onConflictDoUpdate({ target: freelancerRatings.projectId, set: { stars, comment, updatedAt: new Date().toISOString() } })
      .returning({ id: freelancerRatings.id });
    await recountRatings(tx, project);
    const [client] = await tx.select({ name: talentClients.displayName }).from(talentClients).where(eq(talentClients.userId, clientId));
    await ringTalentBell(tx, freelancerId, "review_received", projectId, { title: project.title, name: client?.name, ref: projectId });
    return { success: true, reviewId: saved!.id };
  });
}

/** The freelancer's one answer, shown under the review. They can change it. */
export async function replyToTalentReview(freelancerId: string, reviewId: string, input: unknown): Promise<OwnResult> {
  const parsed = reviewReplySchema.safeParse(input);
  if (!isUuid(reviewId) || !parsed.success) return fail("invalid_input");
  const blocked = await blockedText({ reply: parsed.data });
  if (blocked) return blocked;
  return db.transaction(async (tx): Promise<OwnResult> => {
    if (await isSuspended(tx, freelancerId)) return fail("not_found");
    const [review] = await tx
      .update(freelancerRatings)
      .set({ reply: parsed.data, repliedAt: new Date().toISOString() })
      .where(and(eq(freelancerRatings.id, reviewId), eq(freelancerRatings.freelancerId, freelancerId), isNull(freelancerRatings.hiddenAt)))
      .returning({ clientId: freelancerRatings.clientId, projectId: freelancerRatings.projectId });
    if (!review) return fail("not_found");
    if (review.clientId && review.projectId) {
      const [about] = await tx
        .select({ title: talentProjects.title, name: freelancers.displayName })
        .from(talentProjects)
        .innerJoin(freelancers, eq(freelancers.userId, talentProjects.freelancerId))
        .where(eq(talentProjects.id, review.projectId));
      await ringTalentBell(tx, review.clientId, "review_answered", reviewId, { title: about!.title, name: about!.name, ref: review.projectId });
    }
    return { success: true };
  });
}

/** Asks Admin to look at a review, once. It keeps showing until Admin hides it. */
export async function reportTalentReview(freelancerId: string, reviewId: string, reason: unknown): Promise<OwnResult> {
  const parsed = chatReportSchema.safeParse(reason);
  if (!isUuid(reviewId) || !parsed.success) return fail("invalid_input");
  const [mine] = await db.select({ id: freelancerRatings.id }).from(freelancerRatings).where(and(eq(freelancerRatings.id, reviewId), eq(freelancerRatings.freelancerId, freelancerId)));
  if (!mine) return fail("not_found");
  await db
    .update(freelancerRatings)
    .set({ reportedAt: new Date().toISOString(), reportReason: parsed.data })
    .where(and(eq(freelancerRatings.id, reviewId), isNull(freelancerRatings.reportedAt)));
  return { success: true };
}
