import { cacheLife, cacheTag } from "next/cache";
import { themeReviewTags } from "@workspace/cache";
import { listPublishedThemeReviews, type PublicThemeReview } from "@workspace/lib/theme-reviews/server";

/** Past this, the pages render without reviews rather than wait for the database. */
const TIMEOUT_MS = 3000;

/**
 * The published reviews of every theme, newest first (F-122f): one cached entry
 * for the whole site, cleared when an admin publishes or hides one
 * (`theme-reviews:published`). Empty, and tried again within minutes, when the
 * database can't be read.
 */
export async function getThemeReviews(): Promise<PublicThemeReview[]> {
  "use cache";
  cacheTag(themeReviewTags.published());
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const reviews = await Promise.race([
      listPublishedThemeReviews(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`no answer in ${TIMEOUT_MS} ms`)), TIMEOUT_MS);
      }),
    ]);
    cacheLife("threeHours");
    return reviews;
  } catch (error) {
    console.error("[themes] reviews failed", error);
    cacheLife("minutes");
    return [];
  } finally {
    clearTimeout(timer);
  }
}
