import { Suspense } from "react";
import { Clock } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { EDITABLE_JOB } from "@workspace/lib/freelancers";
import { getOwnJob, lastBlocked, listJobStores } from "@workspace/lib/freelancers/server";
import { askJobReview } from "@/actions/jobs";
import { RefusedText } from "@/components/refused-text.client";
import { Note, PageContainer, PageHeader } from "@/components/ui";
import { CardsSkeleton } from "@/components/ui/cards-skeleton";
import { requireClient } from "@/lib/auth/session.server";
import { categoryOptions } from "@/lib/talent.server";
import { JobForm } from "../../job-form.client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("jobs");
  return { title: t("editTitle") };
}

type Props = { params: Promise<{ jobId: string }> };

export default async function EditJobPage({ params }: Props) {
  const t = await getTranslations("jobs");
  return (
    <PageContainer narrow>
      <PageHeader back={{ href: "/dashboard/jobs", label: t("title") }} title={t("editTitle")} />
      <Suspense fallback={<CardsSkeleton />}>
        <EditJob params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function EditJob({ params }: Props) {
  const [{ jobId }, { userId }] = await Promise.all([params, requireClient()]);
  const job = await getOwnJob(userId, jobId);
  if (!job || !EDITABLE_JOB.includes(job.status)) notFound();
  const [t, stores, categories, problem] = await Promise.all([getTranslations("jobs"), listJobStores(userId), categoryOptions(job.category), job.status === "needs_changes" ? lastBlocked({ jobId }) : null]);
  return (
    <>
      {job.status === "needs_changes" && <RefusedText problem={problem} reason={job.adminReason} ask={askJobReview.bind(null, job.id)} />}
      {job.status === "in_review" && (
        <Note tone="amber" icon={Clock}>
          {t("inReviewNote")}
        </Note>
      )}
      <JobForm id={job.id} job={job} categories={categories} stores={stores} />
    </>
  );
}
