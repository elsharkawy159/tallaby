import { CirclePause, Languages, LockKeyhole, MonitorSmartphone, Trash2, UserRound } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { SUPPORT_WHATSAPP_URL } from "@workspace/lib/support/contact";
import { PauseButton } from "@/components/shell/pause-button.client";
import { SignOutButton } from "@/components/shell/sign-out.client";
import { Button, Field, SectionCard, TextInput } from "@/components/ui";
import { requireFreelancer } from "@/lib/auth/session.server";
import { DeleteProfile } from "./delete-profile.client";
import { LookSettings } from "./look-settings.client";
import { PasswordForm } from "./password-form.client";
import { SignOutOthers } from "./sign-out-others.client";

/** Everything that depends on who is signed in. */
export async function SettingsData() {
  const { email, freelancer } = await requireFreelancer();
  const [t, tPaused] = await Promise.all([getTranslations("settings"), getTranslations("paused")]);
  const paused = freelancer.status === "paused";
  const byAdmin = freelancer.pausedBy === "admin";
  return (
    <>
      <SectionCard icon={UserRound} title={t("account.title")} description={t("account.description")}>
        <Field label={t("account.email")} htmlFor="settings-email" note={t("account.emailNote")}>
          <TextInput id="settings-email" value={email} readOnly dir="ltr" className="text-(--s-muted) rtl:text-right" />
        </Field>
        <SignOutButton className="min-h-10 self-start rounded-full border-[1.5px] border-(--s-outline) px-4 text-(--s-ink) hover:border-(--s-outline-hover)" />
      </SectionCard>

      <SectionCard icon={Languages} title={t("look.title")} description={t("look.description")}>
        <LookSettings />
      </SectionCard>

      <SectionCard icon={LockKeyhole} title={t("password.title")} description={t("password.description")}>
        <PasswordForm />
      </SectionCard>

      <SectionCard icon={MonitorSmartphone} title={t("devices.title")} description={t("devices.description")}>
        <SignOutOthers />
      </SectionCard>

      <SectionCard icon={CirclePause} tone="accent" title={t("pause.title")} description={t(byAdmin ? "pause.adminDescription" : paused ? "pause.pausedDescription" : "pause.description")}>
        {byAdmin ? (
          <Button asChild variant="outline" className="self-start">
            <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
              {tPaused("contact")}
            </a>
          </Button>
        ) : (
          <div>
            <PauseButton paused={paused} variant={paused ? "solid" : "outline"} />
          </div>
        )}
      </SectionCard>

      <SectionCard icon={Trash2} tone="danger" title={t("delete.title")} description={t("delete.description")}>
        <DeleteProfile />
      </SectionCard>
    </>
  );
}
