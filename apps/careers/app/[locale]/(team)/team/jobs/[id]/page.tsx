import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { cache } from "react";
import { isHr, jobRights, mayPublish, say, type Access } from "@workspace/lib/careers";
import { getJob, jobQuestions, listColleagues, listDepartments, listJobs } from "@workspace/lib/careers/server";
import { careersOrigin } from "@workspace/lib/storefront/platform-hosts";
import { PageContainer } from "@/components/ui";
import { requireAccess } from "@/lib/auth/session.server";
import { JobEditor } from "./editor.client";

export const instant = false;

type Props = { params: Promise<{ id: string }> };
const readJob = cache((access: Access, id: string) => getJob(access, id));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ id }, access, locale, t] = await Promise.all([params, requireAccess(), getLocale(), getTranslations("team")]);
  const job = await readJob(access, id);
  return { title: job ? say(job.title, locale) : t("nav.jobs") };
}

export default async function JobPage({ params }: Props) {
  const [{ id }, access] = await Promise.all([params, requireAccess()]);
  const job = await readJob(access, id);
  if (!job) notFound();
  const [departments, colleagues, jobs, asked] = await Promise.all([listDepartments(), isHr(access) ? listColleagues(access) : [], listJobs(access), jobQuestions(id)]);
  const rights = jobRights(access, id);
  return (
    <PageContainer>
      <JobEditor
        key={id}
        job={job}
        now={new Date().getTime()}
        mayEdit={rights.edit}
        mayPublish={mayPublish(access)}
        departments={departments.map(({ id: departmentId, name }) => ({ id: departmentId, name }))}
        colleagues={colleagues.map(({ userId, name, roles }) => ({ id: userId, label: name, roles }))}
        otherJobs={jobs.filter((other) => other.id !== id).map((other) => ({ id: other.id, title: other.title }))}
        asked={asked}
        origin={careersOrigin()}
      />
    </PageContainer>
  );
}
