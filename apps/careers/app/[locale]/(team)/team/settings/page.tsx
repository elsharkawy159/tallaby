import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { mayManageDepartments, mayManageTeam } from "@workspace/lib/careers";
import { listDepartments, listMembers } from "@workspace/lib/careers/server";
import { PageContainer, PageHeader } from "@/components/ui";
import { requireAccess } from "@/lib/auth/session.server";
import { Departments, Team } from "./settings.client";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("team");
  return { title: t("nav.settings") };
}

export default async function SettingsPage() {
  const access = await requireAccess();
  if (!mayManageDepartments(access) && !mayManageTeam(access)) notFound();
  const [t, members, departments] = await Promise.all([getTranslations("team.settings"), mayManageTeam(access) ? listMembers(access) : null, mayManageDepartments(access) ? listDepartments() : null]);
  return (
    <PageContainer narrow>
      <PageHeader title={t("title")} />
      {members && <Team members={members} me={access.userId} />}
      {departments && <Departments departments={departments} />}
    </PageContainer>
  );
}
