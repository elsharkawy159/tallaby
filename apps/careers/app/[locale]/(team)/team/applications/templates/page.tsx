import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { isHr, jobRights, mayWriteTemplates } from "@workspace/lib/careers";
import { listDepartments, listJobs, listTemplates } from "@workspace/lib/careers/server";
import { PageContainer } from "@/components/ui";
import { requireAccess } from "@/lib/auth/session.server";
import { Templates } from "./templates.client";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("team.templates");
  return { title: t("title") };
}

export default async function TemplatesPage() {
  const access = await requireAccess();
  if (!mayWriteTemplates(access)) notFound();
  const [templates, departments, jobs] = await Promise.all([listTemplates(access), isHr(access) ? listDepartments() : [], listJobs(access)]);
  return (
    <PageContainer narrow>
      <Templates
        templates={templates}
        everywhere={isHr(access)}
        departments={departments.map(({ id, name }) => ({ id, name }))}
        jobs={jobs.filter(({ id }) => jobRights(access, id).edit).map(({ id, title }) => ({ id, name: title }))}
      />
    </PageContainer>
  );
}
