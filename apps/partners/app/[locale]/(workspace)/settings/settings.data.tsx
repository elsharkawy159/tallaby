import { Banknote, LockKeyhole, Mail, MonitorSmartphone, UserRound, UserX } from "lucide-react";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { getClientCountry } from "@workspace/lib/http/client-ip";
import { getClosing, getSavedAccount, PARTNER_CLOSE_CODE_MINUTES, type Partner } from "@workspace/lib/partners/server";
import { toPhoneCountry } from "@workspace/lib/sellers/phone";
import { PasswordForm } from "@/components/account/password-form.client";
import { SignOutOthers } from "@/components/account/sign-out-others.client";
import { SavedAccountText } from "@/components/saved-account";
import { Button, SectionCard } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { CloseAccount } from "./close-account.client";
import { EmailToggle } from "./email-toggle.client";
import { ProfileForm } from "./profile-form.client";

export async function SettingsData({ partner }: { partner: Partner }) {
  const [t, account, closing, requestHeaders] = await Promise.all([getTranslations("settings"), getSavedAccount(partner.id), getClosing(partner.id), headers()]);
  return (
    <>
      <SectionCard icon={UserRound} title={t("profile.title")} description={t("profile.body")}>
        <ProfileForm name={partner.name} phone={partner.phone} locale={partner.locale} country={toPhoneCountry(getClientCountry(requestHeaders))} />
      </SectionCard>

      <SectionCard icon={Mail} title={t("emails.title")} description={t("emails.body")}>
        <div className="flex flex-col items-start gap-1">
          <EmailToggle setting="emailMerchants" label={t("emails.merchants")} on={partner.emailMerchants} />
          <EmailToggle setting="emailPayouts" label={t("emails.payouts")} on={partner.emailPayouts} />
        </div>
      </SectionCard>

      <SectionCard icon={Banknote} tone="accent" title={t("account.title")} description={t("account.body")}>
        {account && <SavedAccountText account={account} />}
        <p className="text-[13px] text-(--s-muted)">{t(account ? "account.change" : "account.none")}</p>
        <Button asChild variant="outline" className="self-start">
          <Link href="/payouts">{t("account.open")}</Link>
        </Button>
      </SectionCard>

      <SectionCard icon={LockKeyhole} title={t("password.title")} description={t("password.body")}>
        <PasswordForm />
      </SectionCard>

      <SectionCard icon={MonitorSmartphone} title={t("devices.title")} description={t("devices.body")}>
        <SignOutOthers />
      </SectionCard>

      <SectionCard icon={UserX} tone="danger" title={t("close.title")} description={t("close.body")}>
        <CloseAccount closing={closing} minutes={PARTNER_CLOSE_CODE_MINUTES} />
      </SectionCard>
    </>
  );
}
