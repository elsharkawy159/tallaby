import type { Metadata } from "next";
import { Search, SearchX, UserRound } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { EMPLOYMENT_TYPES, say, WORKPLACE_TYPES } from "@workspace/lib/careers";
import { listOpenJobs } from "@workspace/lib/careers/server";
import { JobCard } from "@/components/site/job-parts";
import { Button, Card, EmptyState, Field, SelectInput, TextInput } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { localePath, resolveLocale } from "@/i18n/routing";
import { filterJobs, hasFilters, readJobFilters, type AddressParams } from "@/lib/site/jobs.lib";
import { mailTo, pageMetadata } from "@/lib/site/site.lib";

/** Waits for the jobs: the list depends on the address. */
export const instant = false;

type Props = { searchParams: Promise<AddressParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const [t, locale, params] = await Promise.all([getTranslations("jobs"), getLocale(), searchParams]);
  // A filtered list is the same page to a search engine.
  return pageMetadata({ path: "/jobs", locale: resolveLocale(locale), title: t("title"), description: t("description"), index: !hasFilters(readJobFilters(params)) });
}

export default async function JobsPage({ searchParams }: Props) {
  const [params, t, tTerms, locale] = await Promise.all([searchParams, getTranslations("jobs"), getTranslations("terms"), getLocale()]);
  const filters = readJobFilters(params);
  const all = await listOpenJobs();
  const jobs = filterJobs(all, filters);
  const departments = [...new Map(all.flatMap(({ department }) => (department ? [[department.id, say(department.name, locale)] as const] : [])))];
  const places = [...new Set(all.map(({ location }) => location).filter(Boolean))].sort((a, b) => a.localeCompare(b, locale));
  const selects = [
    { name: "department", options: departments },
    { name: "employment", options: EMPLOYMENT_TYPES.filter((type) => all.some((job) => job.employmentType === type)).map((type) => [type, tTerms(`employment.${type}`)] as const) },
    { name: "workplace", options: WORKPLACE_TYPES.filter((type) => all.some((job) => job.workplaceType === type)).map((type) => [type, tTerms(`workplace.${type}`)] as const) },
    { name: "location", options: places.map((place) => [place, place] as const) },
  ] as const;
  return (
    <>
      <header>
        <h1 className="text-[clamp(26px,3.4vw,38px)] leading-[1.35] font-bold text-(--s-ink)">{t("title")}</h1>
        {all.length > 0 && <p className="mt-1 text-[15px] text-(--s-muted)">{t("lead")}</p>}
      </header>
      {all.length === 0 ? (
        <Card>
          <EmptyState
            icon={UserRound}
            title={t("noneTitle")}
            description={t("noneBody")}
            action={
              <Button asChild variant="solid">
                <a href={mailTo(t("mailSubject"))}>{t("write")}</a>
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          {/* A plain form: it also works before the page's scripts are ready. */}
          <form key={JSON.stringify(filters)} role="search" action={localePath("/jobs", resolveLocale(locale))} className="flex flex-wrap items-end gap-3">
            <Field label={t("search")} htmlFor="job-q" className="min-w-[220px] flex-[2]">
              <TextInput id="job-q" name="q" type="search" defaultValue={filters.q} placeholder={t("searchPlaceholder")} />
            </Field>
            {selects.map(({ name, options }) =>
              // One choice filters nothing, unless it is the one in the address.
              options.length > 1 || filters[name] ? (
                <Field key={name} label={t(`filters.${name}`)} htmlFor={`job-${name}`} className="min-w-[150px] flex-1">
                  <SelectInput id={`job-${name}`} name={name} defaultValue={filters[name]}>
                    <option value="">{t("any")}</option>
                    {options.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </SelectInput>
                </Field>
              ) : null,
            )}
            <Button type="submit" variant="solid" className="h-(--s-h-field) max-[600px]:w-full">
              <Search aria-hidden />
              {t("show")}
            </Button>
          </form>
          <p role="status" className="text-[13px] text-(--s-subtle)">
            {t("count", { count: jobs.length })}
            {hasFilters(filters) && (
              <Link href="/jobs" className="ms-3 inline-flex min-h-10 items-center font-semibold text-(--s-link) hover:underline">
                {t("clear")}
              </Link>
            )}
          </p>
          {jobs.length > 0 ? (
            <ul className="flex flex-col gap-3">
              {jobs.map((job) => (
                <li key={job.id}>
                  <JobCard job={job} />
                </li>
              ))}
            </ul>
          ) : (
            <Card>
              <EmptyState icon={SearchX} title={t("noMatchTitle")} description={t("noMatchBody")} />
            </Card>
          )}
        </>
      )}
    </>
  );
}
