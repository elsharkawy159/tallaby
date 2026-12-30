import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { say } from "@workspace/lib/careers";
import { getJob } from "@workspace/lib/careers/server";
import { RichTextContent } from "@workspace/tiptap/content";
import { FormPreview } from "@/components/form/form-preview.client";
import { jobPlace } from "@/components/site/job-parts";
import { Card, Note, PageContainer, PageHeader } from "@/components/ui";
import { requireAccess } from "@/lib/auth/session.server";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("team.editor");
  return { title: t("preview") };
}

/** The job as it was last saved, live or not. Only the team opens it. */
export default async function JobPreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, access, t, tTerms, locale] = await Promise.all([params, requireAccess(), getTranslations("team.editor"), getTranslations("terms.employment"), getLocale()]);
  const job = await getJob(access, id);
  if (!job) notFound();
  return (
    <PageContainer narrow>
      <PageHeader back={{ href: `/team/jobs/${id}`, label: t("backToEditor") }} title={<bdi>{say(job.title, locale) || t("untitled")}</bdi>} description={[tTerms(job.employmentType), await jobPlace(job)].join(" · ")} />
      <Note>{t("previewNote")}</Note>
      <Card className="p-5 max-[600px]:p-4">
        <RichTextContent html={say(job.description, locale)} dir="auto" tables className="[overflow-wrap:anywhere]" />
      </Card>
      <FormPreview form={job.form} />
    </PageContainer>
  );
}
