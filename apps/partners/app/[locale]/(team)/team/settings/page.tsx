import type { Metadata } from "next";
import { Languages, LockKeyhole, MonitorSmartphone, UserRound } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PasswordForm } from "@/components/account/password-form.client";
import { SignOutOthers } from "@/components/account/sign-out-others.client";
import { LanguageSwitch, ThemeSwitch } from "@/components/shell/switches.client";
import { PageContainer, PageHeader, SectionCard } from "@/components/ui";
import { requireMember } from "@/lib/auth/session.server";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  await requireMember();
  return { title: (await getTranslations("nav"))("settings") };
}

/** What an employee can change here. Their name and email belong to their record, which an admin keeps. */
export default async function TeamSettingsPage() {
  const member = await requireMember();
  const [t, tSettings] = await Promise.all([getTranslations("team.settings"), getTranslations("settings")]);
  return (
    <PageContainer narrow>
      <PageHeader title={tSettings("title")} description={t("body")} />
      <SectionCard icon={UserRound} title={t("name")} description={t("nameNote")}>
        <p className="text-sm font-semibold text-(--s-ink)">
          <bdi>{member.name}</bdi>
        </p>
      </SectionCard>
      <SectionCard icon={Languages} title={t("look")} description={t("lookNote")}>
        <div className="-ms-2.5 flex items-center gap-1">
          <LanguageSwitch />
          <ThemeSwitch />
        </div>
      </SectionCard>
      <SectionCard icon={LockKeyhole} title={tSettings("password.title")} description={tSettings("password.body")}>
        <PasswordForm />
      </SectionCard>
      <SectionCard icon={MonitorSmartphone} title={tSettings("devices.title")} description={tSettings("devices.body")}>
        <SignOutOthers />
      </SectionCard>
    </PageContainer>
  );
}
