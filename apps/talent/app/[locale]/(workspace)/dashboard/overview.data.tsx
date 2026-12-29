import { cache } from "react";
import { ArrowLeft, Check, Eye, ListChecks, MailOpen, MessageCircle, Plus, Star, UserRound } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { ratingAverage } from "@workspace/lib/freelancers";
import { getFreelancerOverview, listInvitedJobs, listOwnServices, listOwnWorks, type FreelancerOverview } from "@workspace/lib/freelancers/server";
import { Stars } from "@/components/stars";
import { Button, Card, EmptyState, KpiCard, KpiGrid, Note, SectionCard } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireFreelancer } from "@/lib/auth/session.server";
import { formatDate, formatNumber } from "@/lib/i18n/format.lib";
import { profileSteps } from "@/lib/profile-steps.lib";
import { getSettings } from "@/lib/talent.server";

const ownServices = cache(listOwnServices);

/** "Add a service", while there is room for one. */
export async function AddServiceAction() {
  const { userId } = await requireFreelancer();
  const [services, { maxServices }] = await Promise.all([ownServices(userId), getSettings()]);
  if (services.length >= maxServices) return null;
  const t = await getTranslations("services");
  return (
    <Button asChild>
      <Link href="/dashboard/services/new">
        <Plus aria-hidden />
        {t("add")}
      </Link>
    </Button>
  );
}

export async function OverviewData() {
  const { userId, freelancer } = await requireFreelancer();
  const [t, locale, services, works, invited, { totals, rating, latest }] = await Promise.all([
    getTranslations("overview"),
    getLocale(),
    ownServices(userId),
    listOwnWorks(userId),
    listInvitedJobs(userId),
    getFreelancerOverview(userId),
  ]);
  const steps = profileSteps(freelancer, { services: services.length, works: works.length });
  const average = ratingAverage(rating.count, rating.sum);

  return (
    <>
      {invited.length > 0 && (
        <Note tone="info" icon={MailOpen}>
          {t("invited", { count: invited.length })}{" "}
          <Link href="/dashboard/proposals" className="font-bold underline underline-offset-4">
            {t("seeInvited")}
          </Link>
        </Note>
      )}
      {steps.some((step) => !step.done) && <ProfileSteps steps={steps} />}
      <section aria-labelledby="numbers" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="numbers" className="text-(length:--s-fs-section) font-bold text-(--s-ink)">
            {t("numbers")}
          </h2>
          <Link href="/dashboard/analytics" className="inline-flex min-h-9 items-center text-[13px] font-semibold text-(--s-link) hover:underline">
            {t("allNumbers")}
          </Link>
        </div>
        <KpiGrid>
          <KpiCard label={t("profileViews")} icon={UserRound} value={formatNumber(totals.profileViews, locale)} />
          <KpiCard label={t("serviceViews")} icon={Eye} value={formatNumber(totals.serviceViews, locale)} />
          <KpiCard label={t("contacts")} icon={MessageCircle} tone="success" value={formatNumber(totals.contacts, locale)} />
          <KpiCard label={t("rating")} icon={Star} tone="accent" value={average === null ? "—" : average.toFixed(1)} />
        </KpiGrid>
      </section>
      <LatestRatings latest={latest} count={rating.count} locale={locale} />
    </>
  );
}

async function ProfileSteps({ steps }: { steps: ReturnType<typeof profileSteps> }) {
  const t = await getTranslations("overview.steps");
  const done = steps.filter((step) => step.done).length;
  return (
    <SectionCard icon={ListChecks} tone="accent" title={t("title")} description={t("done", { done, total: steps.length })}>
      <ul className="grid grid-cols-2 gap-2 max-[720px]:grid-cols-1">
        {[...steps].sort((a, b) => Number(a.done) - Number(b.done)).map((step) =>
          step.done ? (
            <li key={step.key} className="flex min-h-11 items-center gap-2.5 rounded-(--s-r-field) px-3 text-[13px] text-(--s-subtle)">
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-success-soft text-success">
                <Check aria-hidden className="size-3" />
              </span>
              {t(step.key)}
              <span className="sr-only">{t("finished")}</span>
            </li>
          ) : (
            <li key={step.key}>
              <Link
                href={step.href}
                className="flex min-h-11 items-center gap-2.5 rounded-(--s-r-field) border border-(--s-field) bg-(--s-surface) px-3 text-[13px] font-semibold text-(--s-ink) transition-colors duration-150 hover:border-(--s-outline-hover)"
              >
                <span aria-hidden className="size-5 shrink-0 rounded-full border-2 border-(--s-field-strong)" />
                <span className="min-w-0 flex-1">{t(step.key)}</span>
                <ArrowLeft aria-hidden className="size-4 shrink-0 text-(--s-subtle) ltr:rotate-180" />
              </Link>
            </li>
          ),
        )}
      </ul>
    </SectionCard>
  );
}

async function LatestRatings({ latest, count, locale }: { latest: FreelancerOverview["latest"]; count: number; locale: string }) {
  const [t, tServices] = await Promise.all([getTranslations("overview"), getTranslations("services")]);
  if (latest.length === 0) {
    return (
      <Card>
        <EmptyState icon={Star} title={t("noRatings")} description={t("noRatingsBody")} />
      </Card>
    );
  }
  return (
    <SectionCard icon={Star} tone="accent" title={t("latest")} description={tServices("ratings", { count })}>
      <ul className="flex flex-col divide-y divide-(--s-line-soft)">
        {latest.map((rating) => (
          <li key={rating.id} className="flex flex-col gap-1 py-3.5 first:pt-0 last:pb-0">
            <div className="flex items-center justify-between gap-3">
              <b className="min-w-0 truncate text-[13px] font-bold text-(--s-ink)">
                <bdi>{rating.storeName ?? t("closedStore")}</bdi>
              </b>
              <time dateTime={rating.createdAt} className="shrink-0 text-xs text-(--s-subtle)">
                {formatDate(rating.createdAt, locale)}
              </time>
            </div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <Stars value={rating.stars} />
              <span dir="auto" className="min-w-0 truncate text-xs text-(--s-subtle)">
                {rating.serviceTitle}
              </span>
            </div>
            {rating.comment && (
              <p dir="auto" className="text-[13px] leading-[1.8] [overflow-wrap:anywhere] whitespace-pre-line text-(--s-text)">
                {rating.comment}
              </p>
            )}
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
