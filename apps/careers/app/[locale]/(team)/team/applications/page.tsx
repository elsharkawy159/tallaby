import type { Metadata } from "next";
import { Columns3, MessageSquareText, UsersRound } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { applicationRights, mayExport, mayHire, mayOpenJobs, mayWriteTemplates, readApplicationsQuery, say, writeApplicationsQuery } from "@workspace/lib/careers";
import { filterableQuestions, listApplications, listJobs, listStages, listTags, listViews } from "@workspace/lib/careers/server";
import { Button, Card, EmptyState, PageContainer, PageHeader } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireAccess } from "@/lib/auth/session.server";
import type { AddressParams } from "@/lib/site/jobs.lib";
import { toUrlParams } from "@/lib/site/params.lib";
import { recruitersFor } from "@/lib/team/people.server";
import { Filters } from "./filters.client";
import { ApplicationsTable } from "./table.client";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("team");
  return { title: t("nav.applications") };
}

export default async function ApplicationsPage({ searchParams }: { searchParams: Promise<AddressParams> }) {
  const access = await requireAccess();
  if (!mayHire(access)) notFound();
  const [params, t, locale] = await Promise.all([searchParams, getTranslations("team.applications"), getLocale()]);
  const query = readApplicationsQuery(toUrlParams(params));
  const jobs = mayOpenJobs(access);
  const [list, questions, stages, tags, people, views, options] = await Promise.all([
    listApplications(access, query),
    filterableQuestions(access, query.jobId),
    query.jobId ? listStages(query.jobId) : [],
    listTags(access),
    jobs ? recruitersFor(access) : [],
    listViews(access),
    jobs ? listJobs(access) : [],
  ]);
  const address = writeApplicationsQuery(query).toString();
  const filtered = Boolean(query.search || query.stages.length || query.recruiterId || query.tag || query.source || query.filters.length);
  // Stages have names of their own on each job, so they are only offered for one the person may open.
  const mine = query.jobId !== null && (applicationRights(access, query.jobId, false).see || questions.length > 0);
  return (
    <PageContainer className="max-w-[1500px]">
      <PageHeader
        title={t("title")}
        description={t("count", { count: list.total })}
        actions={
          <>
            {query.jobId && jobs && (
              <Button asChild variant="outline">
                <Link href={`/team/board?job=${query.jobId}`}>
                  <Columns3 aria-hidden />
                  {t("board")}
                </Link>
              </Button>
            )}
            {mayWriteTemplates(access) && (
              <Button asChild variant="outline">
                <Link href="/team/applications/templates">
                  <MessageSquareText aria-hidden />
                  {t("templates")}
                </Link>
              </Button>
            )}
          </>
        }
      />
      <Card className="overflow-hidden">
        <Filters
          key={address}
          query={query}
          address={address}
          jobs={options.map(({ id, title }) => ({ id, label: say(title, locale) }))}
          questions={query.jobId ? questions : null}
          stages={mine ? stages : []}
          tags={tags}
          people={people}
          views={views}
          contact={jobs}
          exportHref={mayExport(access) && query.jobId && list.total > 0 ? `/api/export?${address}${address ? "&" : ""}lang=${locale}` : null}
        />
        {list.rows.length > 0 ? (
          <ApplicationsTable rows={list.rows} total={list.total} query={query} questions={query.jobId ? questions : null} stages={mine ? stages : []} tags={tags} people={people} jobColumn={query.jobId === null} />
        ) : (
          <EmptyState
            icon={UsersRound}
            title={t(filtered ? "noMatch" : "none")}
            description={filtered ? undefined : t("noneBody")}
            action={
              filtered && (
                <Button asChild variant="outline" size="sm">
                  <Link href={query.jobId ? `/team/applications?job=${query.jobId}` : "/team/applications"}>{t("clear")}</Link>
                </Button>
              )
            }
          />
        )}
      </Card>
    </PageContainer>
  );
}
