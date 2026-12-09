import { getLocale, getTranslations } from "next-intl/server";
import { ExternalLink, ShieldCheck, Trash2, UserX } from "lucide-react";
import { Note, PageContainer, PageHeader, Row, Rows, SectionCard } from "@/components/seller-ui";
import { requireSeller } from "@/lib/auth/require-seller.server";
import { ACCOUNT_DELETION_CONTACT_EMAIL, ACCOUNT_DELETION_DAYS } from "./delete-account.dto";
import { accountDeletionAvailable } from "./delete-account.data";
import { DeleteAccountForm } from "./delete-account.client";

// TODO: Cache Components adoption. Refactor this route so this opt-out can be removed.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

/** The public page about deleting a Tallaby account (Google Play's deletion link). */
const publicPage = (locale: string) => `https://www.tallaby.com${locale === "en" ? "/en" : ""}/delete-account`;

/**
 * Settings › Account › Delete account (0207; Google Play's in-app deletion for
 * the Android app). Account-level like /settings/plan: the session's seller
 * only. Without 0207 the page explains how to ask by email instead.
 */
export default async function DeleteAccountPage() {
  await requireSeller();
  const [t, locale, available] = await Promise.all([getTranslations("deleteAccount"), getLocale(), accountDeletionAvailable()]);
  const email = ACCOUNT_DELETION_CONTACT_EMAIL;
  const days = ACCOUNT_DELETION_DAYS;

  return (
    <PageContainer narrow>
      <PageHeader title={t("title")} description={t("description")} />

      <SectionCard icon={UserX} tone="danger" title={t("title")}>
        <Rows>
          <Row start={<Trash2 className="size-4 shrink-0 text-destructive" aria-hidden />} title={<span className="font-semibold">{t("whatGoesTitle")}</span>} description={t("whatGoes")} />
          <Row start={<ShieldCheck className="size-4 shrink-0 text-(--s-subtle)" aria-hidden />} title={<span className="font-semibold">{t("whatStaysTitle")}</span>} description={t("whatStays")} />
          <Row title={<span className="font-semibold">{t("whenTitle")}</span>} description={t("when", { days })} />
        </Rows>
        <Note>
          {t("cancel", { email, days })}{" "}
          <a href={publicPage(locale)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2">
            {t("more")}
            <ExternalLink className="size-3.5" aria-hidden />
          </a>
        </Note>
      </SectionCard>

      {available ? (
        <SectionCard title={t("confirmTitle")} description={t("confirmDescription")}>
          <DeleteAccountForm />
        </SectionCard>
      ) : (
        <Note tone="amber">{t("unavailable", { email })}</Note>
      )}
    </PageContainer>
  );
}
