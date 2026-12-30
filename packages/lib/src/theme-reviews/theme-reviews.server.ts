import { and, db, desc, eq, isNull, sql, storeSiteRevisions, stores, themeReviews } from "@workspace/db";
import { offeredTemplates } from "../store-sites/template-rows.server";
import { themeReviewInputSchema, type ThemeReviewStatus } from "./theme-reviews.lib";

/**
 * Sellers' reviews of themes (ROADMAP.md F-122f, 0240). A seller reviews the
 * theme their store uses now, once it has been published there, one review per
 * theme. New and edited reviews wait for an admin (`../admin/theme-reviews-admin.server`).
 * Callers pass the session's sellerId; every query checks the store is theirs.
 */

type Queryable = Pick<typeof db, "select" | "insert" | "transaction">;

export type OwnThemeReview = { rating: number; body: string; reply: string | null; status: ThemeReviewStatus };
/** Null when the store has no theme it can review: never published, or not in the theme store. */
export type ThemeReviewState = { themeKey: string; review: OwnThemeReview | null } | null;

/** The store's current theme if this seller may review it. */
async function reviewableTheme(sellerId: string, storeId: string, q: Pick<Queryable, "select">): Promise<string | null> {
  const [store] = await q
    .select({ themeKey: stores.templateKey })
    .from(stores)
    .where(and(eq(stores.id, storeId), eq(stores.sellerId, sellerId), isNull(stores.deletedAt)));
  if (!store || !offeredTemplates().some(({ key }) => key === store.themeKey)) return null;
  const [published] = await q
    .select({ id: storeSiteRevisions.id })
    .from(storeSiteRevisions)
    .where(and(eq(storeSiteRevisions.storeId, storeId), eq(storeSiteRevisions.templateKey, store.themeKey)))
    .limit(1);
  return published ? store.themeKey : null;
}

export async function getThemeReviewState(sellerId: string, storeId: string, q: Pick<Queryable, "select"> = db): Promise<ThemeReviewState> {
  const themeKey = await reviewableTheme(sellerId, storeId, q);
  if (!themeKey) return null;
  const [review] = await q
    .select({ rating: themeReviews.rating, body: themeReviews.body, reply: themeReviews.reply, status: themeReviews.status })
    .from(themeReviews)
    .where(and(eq(themeReviews.sellerId, sellerId), eq(themeReviews.themeKey, themeKey)));
  return { themeKey, review: review ? { ...review, status: review.status as ThemeReviewStatus } : null };
}

export type SaveThemeReviewError = "invalid_input" | "not_allowed" | "theme_changed";
export type SaveThemeReviewResult =
  /** `wasPublic`: the old text was on the theme's page, so its cache must be cleared. */
  | { success: true; wasPublic: boolean }
  | { success: false; error: SaveThemeReviewError };

/** Writes or edits the seller's review of the store's current theme. Either way it waits for an admin; saving the same text changes nothing. */
export async function saveThemeReview(sellerId: string, storeId: string, input: unknown, q: Queryable = db): Promise<SaveThemeReviewResult> {
  const parsed = themeReviewInputSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "invalid_input" };
  const { rating, body } = parsed.data;

  return q.transaction(async (tx): Promise<SaveThemeReviewResult> => {
    const themeKey = await reviewableTheme(sellerId, storeId, tx);
    if (!themeKey) return { success: false, error: "not_allowed" };
    if (themeKey !== parsed.data.themeKey) return { success: false, error: "theme_changed" };

    const [before] = await tx
      .select({ rating: themeReviews.rating, body: themeReviews.body, status: themeReviews.status })
      .from(themeReviews)
      .where(and(eq(themeReviews.sellerId, sellerId), eq(themeReviews.themeKey, themeKey)))
      .for("update");
    if (before && before.rating === rating && before.body === body) return { success: true, wasPublic: false };

    await tx
      .insert(themeReviews)
      .values({ sellerId, storeId, themeKey, rating, body })
      .onConflictDoUpdate({
        target: [themeReviews.sellerId, themeReviews.themeKey],
        set: { storeId, rating, body, status: "pending", writtenAt: sql`now()` },
      });
    return { success: true, wasPublic: before?.status === "published" };
  });
}

export type PublicThemeReview = {
  themeKey: string;
  rating: number;
  body: string;
  reply: string | null;
  storeName: string;
  writtenAt: string;
};

/** Far above what exists; one cached entry holds them all. */
const MAX_PUBLIC_REVIEWS = 2000;

/** Every published review, newest first: what themes.tallaby.com shows. The store's name is the only thing about the seller. */
export async function listPublishedThemeReviews(q: Pick<Queryable, "select"> = db): Promise<PublicThemeReview[]> {
  return q
    .select({
      themeKey: themeReviews.themeKey,
      rating: themeReviews.rating,
      body: themeReviews.body,
      reply: themeReviews.reply,
      storeName: stores.name,
      writtenAt: themeReviews.writtenAt,
    })
    .from(themeReviews)
    .innerJoin(stores, eq(stores.id, themeReviews.storeId))
    .where(and(eq(themeReviews.status, "published"), isNull(stores.deletedAt)))
    .orderBy(desc(themeReviews.writtenAt), desc(themeReviews.id))
    .limit(MAX_PUBLIC_REVIEWS);
}
