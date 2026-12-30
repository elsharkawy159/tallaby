import { and, asc, db, desc, eq, sellers, sql, stores, themeReviews } from "@workspace/db";
import { themeReviewDecisionSchema, type ThemeReviewStatus } from "../theme-reviews/theme-reviews.lib";
import { AdminActorError, assertAdminActor, writeAdminAudit, type Queryable } from "./guard.server";

/**
 * Admin › Theme reviews (ROADMAP.md F-122f, 0240): what sellers wrote about
 * themes. Nothing shows on themes.tallaby.com before an admin publishes it.
 */

export type AdminThemeReview = {
  id: string;
  themeKey: string;
  rating: number;
  body: string;
  reply: string | null;
  status: ThemeReviewStatus;
  writtenAt: string;
  sellerId: string;
  sellerName: string | null;
  storeId: string;
  storeName: string;
  subdomain: string | null;
};

/** One status, at most 100: the waiting ones oldest first, the others newest first. */
export async function listThemeReviewsForAdmin(status: ThemeReviewStatus, q: Queryable = db): Promise<AdminThemeReview[]> {
  const rows = await q
    .select({
      id: themeReviews.id,
      themeKey: themeReviews.themeKey,
      rating: themeReviews.rating,
      body: themeReviews.body,
      reply: themeReviews.reply,
      status: themeReviews.status,
      writtenAt: themeReviews.writtenAt,
      sellerId: themeReviews.sellerId,
      sellerName: sql<string | null>`coalesce(nullif(${sellers.displayName}, ''), ${sellers.businessName})`,
      storeId: themeReviews.storeId,
      storeName: stores.name,
      subdomain: stores.subdomain,
    })
    .from(themeReviews)
    .innerJoin(sellers, eq(sellers.id, themeReviews.sellerId))
    .innerJoin(stores, eq(stores.id, themeReviews.storeId))
    .where(eq(themeReviews.status, status))
    .orderBy(status === "pending" ? asc(themeReviews.writtenAt) : desc(themeReviews.writtenAt))
    .limit(100);
  return rows.map((row) => ({ ...row, status: row.status as ThemeReviewStatus }));
}

export type DecideThemeReviewResult = { success: true } | { success: false; error: "not_admin" | "invalid_input" | "changed" };

/** Publishes or hides a review, with an optional answer. `changed`: it is gone, or the seller edited it after the admin read it. */
export async function decideThemeReviewByAdmin(actorId: string, input: unknown, q: Queryable = db): Promise<DecideThemeReviewResult> {
  const parsed = themeReviewDecisionSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "invalid_input" };
  const { reviewId, status, reply, writtenAt } = parsed.data;

  try {
    return await q.transaction(async (tx): Promise<DecideThemeReviewResult> => {
      await assertAdminActor(tx, actorId);
      const [review] = await tx
        .select({ sellerId: themeReviews.sellerId, storeId: themeReviews.storeId, themeKey: themeReviews.themeKey, status: themeReviews.status, reply: themeReviews.reply })
        .from(themeReviews)
        .where(and(eq(themeReviews.id, reviewId), sql`${themeReviews.writtenAt} = ${writtenAt}::timestamptz`))
        .for("update");
      if (!review) return { success: false, error: "changed" };

      await tx.update(themeReviews).set({ status, reply, handledBy: actorId, handledAt: sql`now()` }).where(eq(themeReviews.id, reviewId));
      await writeAdminAudit(tx, {
        actorId,
        sellerId: review.sellerId,
        storeId: review.storeId,
        targetType: "theme_review",
        targetId: reviewId,
        action: status === "published" ? "publish_theme_review" : "hide_theme_review",
        before: { status: review.status, hasReply: Boolean(review.reply) },
        after: { status, hasReply: Boolean(reply), themeKey: review.themeKey },
        reason: status === "published" ? "Theme review published" : "Theme review hidden",
      });
      return { success: true };
    });
  } catch (error) {
    if (error instanceof AdminActorError) return { success: false, error: "not_admin" };
    throw error;
  }
}
