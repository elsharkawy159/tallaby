import { useLocale, useTranslations } from "next-intl";
import type { FreelancerRating } from "@workspace/lib/freelancers/server";
import { Prose } from "@/components/public/detail-parts";
import { Stars } from "@/components/stars";
import { formatDate } from "@/lib/i18n/format.lib";

/** What clients wrote, with the freelancer's answers: on a service, a profile and the overview. */
export function Reviews({ reviews, freelancer }: { reviews: (FreelancerRating & { about?: string | null })[]; freelancer: string }) {
  const t = useTranslations("deals.review");
  const locale = useLocale();
  return (
    <ul className="divide-y divide-(--s-line)">
      {reviews.map((review) => (
        <li key={review.id} className="flex flex-col gap-1.5 py-4 first:pt-0 last:pb-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <b className="text-sm font-bold text-(--s-ink)">
              <bdi>{review.name ?? t("closed")}</bdi>
            </b>
            <Stars value={review.stars} />
            <time dateTime={review.createdAt} className="text-xs text-(--s-subtle)">
              {formatDate(review.createdAt, locale)}
            </time>
          </div>
          {review.about && (
            <p dir="auto" className="truncate text-xs text-(--s-subtle)">
              {review.about}
            </p>
          )}
          {review.comment && <Prose>{review.comment}</Prose>}
          {review.reply && (
            <div className="mt-1.5 border-s-2 border-(--s-line) ps-3.5">
              <b className="text-[13px] font-bold text-(--s-ink)">{t("replied", { name: freelancer })}</b>
              <Prose>{review.reply}</Prose>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
