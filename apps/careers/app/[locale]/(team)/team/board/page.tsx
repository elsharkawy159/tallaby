import type { Metadata } from "next";
import { Columns3, Rows3 } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { jobRights, mayOpenJobs, readApplicationsQuery, say } from "@workspace/lib/careers";
import { getBoard, listJobs } from "@workspace/lib/careers/server";
import { Button, Card, EmptyState, PageContainer, PageHeader } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireAccess } from "@/lib/auth/session.server";
import type { AddressParams } from "@/lib/site/jobs.lib";
import { toUrlParams } from "@/lib/site/params.lib";
import { Board, JobPicker } from "./board.client";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("team");
  return { title: t("nav.board") };
}

export default async function BoardPage({ searchParams }: { searchParams: Promise<AddressParams> }) {
  const access = await requireAccess();
  if (!mayOpenJobs(access)) notFound();
  const [params, t, locale, jobs] = await Promise.all([searchParams, getTranslations("team.board"), getLocale(), listJobs(access)]);
  const query = readApplicationsQuery(toUrlParams(params));
  const jobId = query.jobId ?? (jobs.find(({ status }) => status === "published") ?? jobs[0])?.id;
  const board = jobId ? await getBoard(access, { ...query, jobId }) : null;
  return (
    <PageContainer className="max-w-none">
      <PageHeader
        title={t("title")}
        actions={
          jobId && (
            <>
              <JobPicker jobs={jobs.map(({ id, title }) => ({ id, label: say(title, locale) }))} value={jobId} />
              <Button asChild variant="outline">
                <Link href={`/team/applications?job=${jobId}`}>
                  <Rows3 aria-hidden />
                  {t("table")}
                </Link>
              </Button>
            </>
          )
        }
      />
      {board && jobId ? (
        <Board key={jobId} jobId={jobId} columns={board.map((column) => ({ ...column, rows: column.rows.map(({ id, name, stage, stageEnteredAt, matches, score, recruiter }) => ({ id, name, stage, stageEnteredAt, matches, score, recruiter })) }))} mayMove={jobRights(access, jobId).edit} />
      ) : (
        <Card>
          <EmptyState icon={Columns3} title={t("none")} />
        </Card>
      )}
    </PageContainer>
  );
}
