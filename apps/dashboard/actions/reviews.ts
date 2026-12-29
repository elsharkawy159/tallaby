"use server";

import { db } from "@workspace/db";
import { reviews, reviewComments, products } from "@workspace/db";
import { eq, and, desc, sql, gte } from "drizzle-orm";
import { getUser } from "./auth";
import { requireStoreProduct } from "@/lib/products/product-store.server";
import { storeOwnedBy } from "@workspace/lib/stores/scope/server";
import { isSwitchOn } from "@/lib/stores/platform-switches.server";
import { reviewInStore } from "@/lib/reviews/review-in-store.server";
import { requireSeller, resolveStaffStore } from "@/lib/auth/require-seller.server";

export async function getSellerReviews(params?: {
  rating?: number;
  productId?: string;
  reviewType?: "product" | "store";
  /**
   * Only this store's reviews (checked against the session); omitted or null = the whole account, as before.
   * A store shared with the session user lists its OWNER's reviews there (staff with products.view, F-09d).
   */
  storeId?: string | null;
  limit?: number;
  offset?: number;
}) {
  try {
    const session = await getUser();
    if (!session?.user?.id) {
      throw new Error("Unauthorized");
    }

    const shared = params?.storeId ? await resolveStaffStore(params.storeId, "products.lookup") : null;
    const sellerId = shared ? shared.seller.sellerId : session.user.id;
    const conditions = [eq(reviews.sellerId, sellerId)];

    if (params?.storeId) {
      // Never trust the client's store: a store that isn't this seller's (or shared with this user) lists nothing.
      if (!shared && !(await storeOwnedBy(session.user.id, params.storeId))) return { success: true, data: [] };
      conditions.push(reviewInStore(params.storeId, { catalogSplit: await isSwitchOn("stores_catalog_split") }));
    }

    if (params?.reviewType) {
      conditions.push(eq(reviews.reviewType, params.reviewType));
    }
    
    if (params?.rating) {
      conditions.push(eq(reviews.rating, params.rating));
    }
    
    if (params?.productId) {
      conditions.push(eq(reviews.productId, params.productId));
    }

    const reviewsList = await db.query.reviews.findMany({
      where: and(...conditions),
      columns: {
        id: true,
        createdAt: true,
        rating: true,
        title: true,
        comment: true,
        reviewType: true,
        source: true,
        reviewerName: true,
      },
      with: {
        user: {
          columns: {
            fullName: true,
            // Customer details need customers.view (spec T9), which not every role here has.
            email: !shared || shared.actor.permissions.includes("customers.view"),
            avatarUrl: true,
          },
        },
        product: {
          with: {
            productTranslations: {
              columns: { title: true, slug: true, locale: true },
            },
          },
          columns: {
            images: true,
          },
        },
        order: {
          columns: {
            orderNumber: true,
          },
        },
        // Only "has the seller replied"; the list never shows the text or the votes.
        reviewComments: {
          where: eq(reviewComments.sellerId, sellerId),
          columns: { id: true },
        },
      },
      orderBy: [desc(reviews.createdAt)],
      limit: params?.limit || 20,
      offset: params?.offset || 0,
    });

    return {
      success: true,
      data: reviewsList,
    };
  } catch (error) {
    console.error("Error fetching reviews:", error);
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}

/** One product's reviews: the store must be the session seller's and the product in it (F-87c). */
export async function getProductReviews(storeId: string, productId: string) {
  try {
    const session = await getUser();
    if (!session?.user?.id) {
      throw new Error("Unauthorized");
    }

    // Verify product ownership: in the named store, checked against the session.
    const { inStore } = await requireStoreProduct(storeId, productId, { read: true });
    const product = await db.query.products.findFirst({
      where: and(
        eq(products.id, productId),
        eq(products.sellerId, session.user.id),
        inStore
      ),
    });

    if (!product) {
      throw new Error("Product not found or unauthorized");
    }

    const productReviews = await db.query.reviews.findMany({
      where: eq(reviews.productId, productId),
      with: {
        user: {
          columns: {
            fullName: true,
            avatarUrl: true,
          },
        },
        reviewComments: {
          where: eq(reviewComments.sellerId, session.user.id),
        },
      },
      orderBy: [desc(reviews.createdAt)],
    });

    return { success: true, data: productReviews };
  } catch (error) {
    console.error("Error fetching product reviews:", error);
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}

export async function replyToReview(data: {
  reviewId: string;
  comment: string;
}) {
  try {
    const session = await getUser();
    if (!session?.user?.id) {
      throw new Error("Unauthorized");
    }
    // The session's own writable seller account (its id is session.user.id).
    await requireSeller({ forWrite: true });

    // Verify review is for seller's product
    const review = await db.query.reviews.findFirst({
      where: and(
        eq(reviews.id, data.reviewId),
        eq(reviews.sellerId, session.user.id)
      ),
    });

    if (!review) {
      throw new Error("Review not found or unauthorized");
    }

    const newComment = await db
      .insert(reviewComments)
      .values({
        reviewId: data.reviewId,
        userId: session.user.id,
        sellerId: session.user.id,
        comment: data.comment,
        status: 'approved',
      })
      .returning();

    return { success: true, data: newComment[0] };
  } catch (error) {
    console.error("Error replying to review:", error);
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}

export async function getReviewStats() {
  try {
    const session = await getUser();
    if (!session?.user?.id) {
      throw new Error("Unauthorized");
    }

    const stats = await db
      .select({
        rating: reviews.rating,
        count: sql<number>`count(*)`,
      })
      .from(reviews)
      .where(eq(reviews.sellerId, session.user.id))
      .groupBy(reviews.rating)
      .orderBy(reviews.rating);

    const aggregateStats = await db
      .select({
        totalReviews: sql<number>`count(*)`,
        averageRating: sql<number>`avg(${reviews.rating})`,
        repliedReviews: sql<number>`count(distinct ${reviewComments.reviewId})`,
      })
      .from(reviews)
      .leftJoin(
        reviewComments,
        and(
          eq(reviews.id, reviewComments.reviewId),
          eq(reviewComments.sellerId, session.user.id)
        )
      )
      .where(eq(reviews.sellerId, session.user.id));

    const recentReviews = await db.query.reviews.findMany({
      where: and(
        eq(reviews.sellerId, session.user.id),
        gte(reviews.createdAt, new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())
      ),
      limit: 10,
      orderBy: [desc(reviews.createdAt)],
    });

    return { 
      success: true, 
      data: {
        byRating: stats,
        aggregate: aggregateStats[0],
        recentCount: recentReviews.length,
      }
    };
  } catch (error) {
    console.error("Error fetching review stats:", error);
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}

export async function getUnrepliedReviews() {
  try {
    const session = await getUser();
    if (!session?.user?.id) {
      throw new Error("Unauthorized");
    }

    const unrepliedReviews = await db.query.reviews.findMany({
      where: and(
        eq(reviews.sellerId, session.user.id),
        sql`${reviews.id} NOT IN (
          SELECT DISTINCT review_id FROM ${reviewComments} 
          WHERE seller_id = ${session.user.id}
        )`
      ),
      with: {
        user: {
          columns: {
            fullName: true,
            email: true,
          },
        },
        product: {
          with: {
            productTranslations: {
              columns: { title: true, slug: true },
            },
          },
        },
      },
      orderBy: [desc(reviews.createdAt)],
      limit: 20,
    });

    return { success: true, data: unrepliedReviews };
  } catch (error) {
    console.error("Error fetching unreplied reviews:", error);
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}

export async function deleteReviewComment(commentId: string) {
  try {
    const session = await getUser();
    if (!session?.user?.id) {
      throw new Error("Unauthorized");
    }
    // The session's own writable seller account (its id is session.user.id).
    await requireSeller({ forWrite: true });

    const deleted = await db
      .delete(reviewComments)
      .where(
        and(
          eq(reviewComments.id, commentId),
          eq(reviewComments.sellerId, session.user.id)
        )
      )
      .returning();

    if (!deleted.length) {
      throw new Error("Comment not found or unauthorized");
    }

    return { success: true, data: deleted[0] };
  } catch (error) {
    console.error("Error deleting comment:", error);
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}