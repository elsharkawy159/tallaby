import { Suspense } from "react";
import { useLocale, useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { ExternalLink, ShieldCheck, Trash2, UserX } from "lucide-react";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { Note, PageContainer, PageHeader, Row, Rows, SectionCard } from "@/components/seller-ui";
import { requireSeller } from "@/lib/auth/require-seller.server";
import { isSwitchOn } from "@/lib/stores/platform-switches.server";
import { ACCOUNT_DELETION_CONTACT_EMAIL, ACCOUNT_DELETION_DAYS } from "./delete-account.dto";
import { accountDeletionAvailable, loadPartnerLoss } from "./delete-account.data";
import { DeleteAccountForm } from "./delete-account.client";
import { PartnerLoss } from "./partner-loss";

export const instant = true;

/** The public page about deleting a Tallaby account (Google Play's deletion link). */
const publicPage = (locale: string) => `https://www.tallaby.com${locale === "en" ? "/en" : ""}/delete-account`;

/**
 * Settings › Account › Delete account (0207; Google Play's in-app deletion for
 * the Android app). Account-level like /settings/plan: the session's seller
 * only. Without 0207 the page explains how to ask by email instead. The
 * explanation is static (no seller data); the session check and the form
 * stream in below it.
 */
export default function DeleteAccountPage() {
  const t = useTranslations("deleteAccount");
  const locale = useLocale();
  const email = ACCOUNT_DELETION_CONTACT_EMAIL;
  const days = ACCOUNT_DELETION_DAYS;

  return (
    <PageContainer>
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

      <Suspense fallback={<Skeleton className="h-48 rounded-(--s-r-card)" />}>
        <DeleteAccountContent />
      </Suspense>
    </PageContainer>
  );
}

async function DeleteAccountContent() {
  const { sellerId } = await requireSeller();
  const [t, available, partnerLoss] = await Promise.all([
    getTranslations("deleteAccount"),
    accountDeletionAvailable(),
    // Sellers know nothing of partner accounts before Tallaby Partners opens.
    isSwitchOn("partners_open").then((open) => (open ? loadPartnerLoss(sellerId) : null)),
  ]);
  const email = ACCOUNT_DELETION_CONTACT_EMAIL;

  return (
    <>
      {partnerLoss && <PartnerLoss {...partnerLoss} />}
      {available ? (
        <SectionCard title={t("confirmTitle")} description={t("confirmDescription")}>
          <DeleteAccountForm />
        </SectionCard>
      ) : (
        <Note tone="amber">{t("unavailable", { email })}</Note>
      )}
    </>
  );
}
