import { AlertCircle, BadgeCheck, BellRing, BriefcaseBusiness, CirclePause, Languages, LockKeyhole, MonitorSmartphone, Search, Trash2, UserRound } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { SUPPORT_WHATSAPP_URL } from "@workspace/lib/support/contact";
import { wantsMessageEmails } from "@workspace/lib/freelancers/server";
import { getOwnIdentity } from "@workspace/lib/identity/server";
import { stopHiring } from "@/actions/hiring";
import { deleteProfile } from "@/actions/profile";
import { PauseButton } from "@/components/shell/pause-button.client";
import { SignOutButton } from "@/components/shell/sign-out.client";
import { Button, Field, Note, SectionCard, TextInput } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireMember } from "@/lib/auth/session.server";
import { ClientName } from "./client-name.client";
import { ConfirmByWord } from "./confirm-by-word.client";
import { IdentityForm } from "./identity-form.client";
import { LookSettings } from "./look-settings.client";
import { MessageEmails } from "./message-emails.client";
import { PasswordForm } from "./password-form.client";
import { SignOutOthers } from "./sign-out-others.client";

/** Everything that depends on who is signed in. */
export async function SettingsData() {
  const { userId, email, freelancer, client } = await requireMember();
  const [messageEmails, identity, t, tNav, tPaused] = await Promise.all([wantsMessageEmails(userId), freelancer ? getOwnIdentity(userId) : null, getTranslations("settings"), getTranslations("nav"), getTranslations("paused")]);
  const paused = freelancer?.status === "paused";
  const byAdmin = freelancer?.pausedBy === "admin";
  const missing = !client ? "hire" : !freelancer ? "work" : null;
  return (
    <>
      <SectionCard icon={UserRound} title={t("account.title")} description={t("account.description")}>
        <Field label={t("account.email")} htmlFor="settings-email" note={t("account.emailNote")}>
          <TextInput id="settings-email" value={email} readOnly dir="ltr" className="text-(--s-muted) rtl:text-right" />
        </Field>
        <SignOutButton className="min-h-10 self-start rounded-full border-[1.5px] border-(--s-outline) px-4 text-(--s-ink) hover:border-(--s-outline-hover)" />
      </SectionCard>

      {client && (
        <SectionCard icon={Search} title={t("client.title")} description={t("client.description")}>
          <ClientName name={client.displayName} />
        </SectionCard>
      )}

      {missing && (
        <SectionCard icon={missing === "hire" ? Search : BriefcaseBusiness} title={t(`add.${missing}.title`)} description={t(`add.${missing}.description`)}>
          <Button asChild variant="outline" className="self-start">
            <Link href={`/welcome?as=${missing}`}>{tNav(`add.${missing}`)}</Link>
          </Button>
        </SectionCard>
      )}

      {identity && (
        <SectionCard
          icon={BadgeCheck}
          tone={identity.state === "verified" ? "success" : undefined}
          title={t("identity.title")}
          description={identity.state === "verified" ? t("identity.verifiedDescription", { name: identity.legalName ?? "" }) : t(identity.state === "submitted" ? "identity.submittedDescription" : "identity.description")}
        >
          {identity.state === "rejected" && (
            <Note tone="danger" icon={AlertCircle}>
              {t("identity.refused")} {identity.reason && <span className="[overflow-wrap:anywhere]">{t("identity.reason", { reason: identity.reason })}</span>}
            </Note>
          )}
          {(identity.state === "missing" || identity.state === "rejected") && <IdentityForm />}
        </SectionCard>
      )}

      <SectionCard icon={BellRing} title={t("messages.title")} description={t("messages.description")}>
        <MessageEmails on={messageEmails} />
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

      {freelancer && (
        <>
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
            <ConfirmByWord what="delete" action={deleteProfile} />
          </SectionCard>
        </>
      )}

      {client && (
        <SectionCard icon={Trash2} tone="danger" title={t("stopHiring.title")} description={t("stopHiring.description")}>
          <ConfirmByWord what="stopHiring" action={stopHiring} />
        </SectionCard>
      )}
    </>
  );
}
