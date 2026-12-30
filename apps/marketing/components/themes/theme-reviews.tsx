import { getLocale, getTranslations } from "next-intl/server";
import { Star } from "lucide-react";
import { THEME_REVIEW_STARS } from "@workspace/lib/theme-reviews";
import type { PublicThemeReview } from "@workspace/lib/theme-reviews/server";
import { formatLongDate } from "@/lib/marketing/format.lib";
import type { ThemeEntry } from "@/lib/themes/themes.types";
import { ThemeStars } from "./theme-stars";

/** The newest ones: enough to choose by, without a page that never ends. */
const SHOWN = 12;

/** What sellers who published the theme say about it, each approved by us (F-122f). No reviews, no section. */
export async function ThemeReviews({ theme, reviews }: { theme: ThemeEntry; reviews: readonly PublicThemeReview[] }) {
  if (!reviews.length) return null;
  const [locale, t, tList] = await Promise.all([getLocale(), getTranslations("themes.reviews"), getTranslations("themes.list")]);
  return (
    <section aria-labelledby="theme-reviews" className="mt-16 border-t border-line pt-12 md:mt-24 md:pt-16">
      <div className="mb-6 flex flex-wrap items-baseline gap-x-5 gap-y-1 md:mb-9">
        <h2 id="theme-reviews" className="text-[clamp(24px,3vw,34px)] leading-[1.35] font-bold text-ink-900 en:leading-[1.2] en:tracking-[-0.015em]">
          {t("title")}
        </h2>
        {theme.rating ? <ThemeStars rating={theme.rating} label={tList("rating", theme.rating)} className="text-[17px]" /> : null}
      </div>
      <ul className="grid gap-x-12 gap-y-9 md:grid-cols-2">
        {reviews.slice(0, SHOWN).map((review) => (
          <li key={`${review.storeName} ${review.writtenAt}`} className="min-w-0">
            <span role="img" aria-label={t("stars", { count: review.rating })} className="flex gap-0.5">
              {THEME_REVIEW_STARS.map((star) => (
                <Star key={star} aria-hidden className={star <= review.rating ? "size-[18px] fill-amber-400 text-amber-400" : "size-[18px] text-ink-400/50"} />
              ))}
            </span>
            <p dir="auto" className="mt-2 w-fit max-w-full text-[16px] leading-[1.8] whitespace-pre-line text-ink-700 [overflow-wrap:anywhere]">
              {review.body}
            </p>
            <p className="mt-2 text-[14.5px] leading-[1.7] text-ink-500">
              <bdi className="font-semibold text-ink-900">{review.storeName}</bdi> <span className="ms-2">{formatLongDate(review.writtenAt, locale)}</span>
            </p>
            {review.reply ? (
              <div className="mt-3 rounded-card-sm bg-tint p-4">
                <p className="text-[14.5px] font-bold text-ink-900">{t("reply")}</p>
                <p dir="auto" className="mt-0.5 w-fit max-w-full text-[15px] leading-[1.75] whitespace-pre-line text-ink-600 [overflow-wrap:anywhere]">
                  {review.reply}
                </p>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
