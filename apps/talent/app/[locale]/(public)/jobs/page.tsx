import { AlertCircle, Plus } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { JOB_PLACES, talentCategoryName, talentCategoryNames } from "@workspace/lib/freelancers";
import { listOpenJobs } from "@workspace/lib/freelancers/server";
import { JobList } from "@/components/public/job-card";
import { FilterSelect, ListHeading, LoadMore, NothingHere, ToolBar } from "@/components/public/list-parts";
import { Button, Note } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { resolveLocale } from "@/i18n/routing";
import { countJobFilters, hasJobFilters, isPlainJobs, JOB_LEVEL_CHOICES, jobsHref, parseJobFilters } from "@/lib/public/jobs.lib";
import { publicMetadata, type SearchParams } from "@/lib/public/public.lib";
import { getCategories } from "@/lib/talent.server";

export const instant = false;

type Props = { searchParams: Promise<SearchParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const [params, t, locale] = await Promise.all([searchParams, getTranslations("public.jobs"), getLocale()]);
  return publicMetadata({ path: "/jobs", locale: resolveLocale(locale), title: t("metaTitle"), description: t("metaDescription"), index: isPlainJobs(parseJobFilters(params)) });
}

/** Open jobs, read fresh: a closed one is gone at once. */
export default async function JobsPage({ searchParams }: Props) {
  const [params, t, tJobs, locale, categories] = await Promise.all([searchParams, getTranslations("public"), getTranslations("jobs"), getLocale(), getCategories()]);
  const filters = parseJobFilters(params);
  const picked = categories.find((category) => category.slug === filters.category);
  const { jobs, hasMore } = await listOpenJobs({ ...filters, category: picked?.key ?? null, place: filters.place || null, level: filters.level || null });
  const notice = params.notice === "busy" || params.notice === "gone" ? params.notice : null;

  return (
    <>
      {notice && (
        <Note role="alert" tone="danger" icon={AlertCircle}>
          {t(`jobs.notices.${notice}`)}
        </Note>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <ListHeading title={t("jobs.title")} description={t("jobs.body")} />
        <Button asChild className="max-[600px]:w-full">
          <Link href="/dashboard/jobs/new" rel="nofollow" prefetch={false}>
            <Plus aria-hidden />
            {tJobs("add")}
          </Link>
        </Button>
      </div>
      <ToolBar
        path="/jobs"
        q={filters.q}
        placeholder={t("jobs.search")}
        kept={{ sort: filters.sort === "ending" ? "ending" : "" }}
        active={countJobFilters(filters)}
        sorts={(["new", "ending"] as const).map((sort) => ({ label: t(`jobs.sorts.${sort}`), href: jobsHref({ ...filters, sort, page: 1 }), active: filters.sort === sort }))}
      >
        <FilterSelect name="category" label={t("jobs.category")} any={t("filters.any")} value={picked?.slug ?? ""} options={categories.filter((category) => category.parentKey === null && (category.isActive || category === picked)).map((category) => ({ value: category.slug, label: talentCategoryName(category, locale) }))} />
        <FilterSelect name="place" label={tJobs("place")} any={t("filters.any")} value={filters.place} options={JOB_PLACES.map((place) => ({ value: place, label: tJobs(`places.${place}`) }))} />
        <FilterSelect name="level" label={tJobs("level")} any={t("filters.any")} value={filters.level} options={JOB_LEVEL_CHOICES.map((level) => ({ value: level, label: tJobs(`levels.${level}`) }))} />
      </ToolBar>
      {jobs.length > 0 ? <JobList jobs={jobs} names={talentCategoryNames(categories, locale)} /> : <NothingHere filtered={hasJobFilters(filters)} clear="/jobs" empty={{ title: t("jobs.emptyTitle"), body: t("jobs.emptyBody"), href: "/dashboard/jobs/new", action: tJobs("add") }} />}
      {hasMore && <LoadMore href={jobsHref({ ...filters, page: filters.page + 1 })} />}
    </>
  );
}
