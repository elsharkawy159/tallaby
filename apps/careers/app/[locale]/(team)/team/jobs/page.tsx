import type { Metadata } from "next";
import { ClipboardList, Search } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { JOB_STATUSES, jobState, mayCreateJobs, mayOpenJobs, say } from "@workspace/lib/careers";
import { listJobs, type JobListItem } from "@workspace/lib/careers/server";
import { JobStatus } from "@/components/team/job-status";
import { Button, Card, DataTable, EmptyState, PageContainer, PageHeader, SelectInput, TextInput, type Column } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { localePath, resolveLocale } from "@/i18n/routing";
import { requireAccess } from "@/lib/auth/session.server";
import { formatDate } from "@/lib/i18n/format.lib";
import { templateGroups } from "@/lib/team/job-templates";
import type { AddressParams } from "@/lib/site/jobs.lib";
import { NewJob } from "./new-job.client";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("team");
  return { title: t("nav.jobs") };
}

export default async function JobsPage({ searchParams }: { searchParams: Promise<AddressParams> }) {
  const access = await requireAccess();
  if (!mayOpenJobs(access)) notFound();
  const [params, t, tStates, tTerms, locale] = await Promise.all([searchParams, getTranslations("team.jobs"), getTranslations("team.jobState"), getTranslations("terms"), getLocale()]);
  const status = JOB_STATUSES.find((option) => option === params.status) ?? null;
  const search = typeof params.q === "string" ? params.q.slice(0, 100) : "";
  const jobs = await listJobs(access, { status, search });
  const now = new Date().getTime();
  const columns: Column<JobListItem>[] = [
    {
      key: "title",
      header: t("job"),
      phone: "title",
      cell: (job) => (
        <>
          <Link href={`/team/jobs/${job.id}`} className="inline-flex min-h-9 items-center font-bold text-(--s-ink) hover:underline">
            <bdi>{say(job.title, locale)}</bdi>
          </Link>
          <span className="block text-xs text-(--s-subtle)">{[job.department && say(job.department, locale), tTerms(`employment.${job.employmentType}`), job.unlisted && t("unlisted")].filter(Boolean).join(" · ")}</span>
        </>
      ),
    },
    { key: "status", header: t("status"), phone: "end", cell: (job) => <JobStatus state={jobState(job, now)} /> },
    {
      key: "applications",
      header: t("applications"),
      phone: "third",
      cell: (job) => (
        <Link href={`/team/applications?job=${job.id}`} className="inline-flex min-h-9 items-center font-semibold text-(--s-link) hover:underline">
          {job.applications}
        </Link>
      ),
    },
    { key: "fresh", header: t("fresh"), phone: "third", cell: (job) => job.fresh },
    { key: "hired", header: t("hired"), phone: "third", cell: (job) => t("ofVacancies", { hired: job.hired, vacancies: job.vacancies }) },
    { key: "updated", header: t("updated"), phone: "half", cell: (job) => formatDate(job.updatedAt, locale) },
  ];
  return (
    <PageContainer>
      <PageHeader title={t("title")} actions={mayCreateJobs(access) && <NewJob open={params.new === "1"} groups={templateGroups()} />} />
      <Card className="overflow-hidden">
        <form key={`${status}${search}`} role="search" action={localePath("/team/jobs", resolveLocale(locale))} className="flex flex-wrap gap-2 p-(--s-pad-card) max-[600px]:p-3">
          <TextInput name="q" type="search" defaultValue={search} aria-label={t("search")} placeholder={t("search")} className="max-w-[320px] flex-1" />
          <div className="w-[190px]">
            <SelectInput name="status" defaultValue={status ?? ""} aria-label={t("status")}>
              <option value="">{t("allStatuses")}</option>
              {JOB_STATUSES.map((option) => (
                <option key={option} value={option}>
                  {tStates(option)}
                </option>
              ))}
            </SelectInput>
          </div>
          <Button type="submit" variant="outline" className="h-(--s-h-field)">
            <Search aria-hidden />
            {t("show")}
          </Button>
        </form>
        {jobs.length > 0 ? <DataTable label={t("title")} columns={columns} rows={jobs} /> : <EmptyState icon={ClipboardList} title={search || status ? t("noMatch") : t("none")} description={search || status ? undefined : t("noneBody")} />}
      </Card>
    </PageContainer>
  );
}
