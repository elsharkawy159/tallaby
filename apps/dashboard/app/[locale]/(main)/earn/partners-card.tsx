import { useLocale, useTranslations } from "next-intl";
import { CircleX, Clock, ExternalLink, Handshake, TriangleAlert } from "lucide-react";
import { referralShareUrl } from "@workspace/lib/referrals";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import { Note, SectionCard, SellerButton } from "@/components/seller-ui";
import { STOREFRONT_URL, getSupportWhatsAppUrl } from "@/lib/constants";
import { formatMoney } from "@/lib/i18n/format";
import { ReferralLinkCard } from "./earn.client";
import { partnersHref } from "./earn.lib";
import type { PartnersView } from "./earn.query";

/** /earn once Tallaby Partners is open (F-202a): the money, the link and the way to partners.tallaby.com, where the rest is. */
export function PartnersCard({ view }: { view: PartnersView }) {
  const t = useTranslations("earn");
  const locale = useLocale();
  const { status, code, lastWithdrawal } = view;

  const support = (
    <SellerButton variant="mini" size="sm" className="self-start" asChild>
      <a href={getSupportWhatsAppUrl(t("withdraw.supportMessage"))} target="_blank" rel="noreferrer">
        <WhatsAppIcon aria-hidden />
        {t("withdraw.support")}
      </a>
    </SellerButton>
  );

  // The bell sends sellers here to see why a withdrawal was refused.
  const withdrawal = lastWithdrawal && lastWithdrawal.status !== "paid" && (
    <Note tone={lastWithdrawal.status === "rejected" ? "danger" : "info"} icon={lastWithdrawal.status === "rejected" ? CircleX : Clock}>
      <p>{t(`partners.withdrawal.${lastWithdrawal.status}`, { amount: formatMoney(lastWithdrawal.amount, locale) })}</p>
      {lastWithdrawal.status === "rejected" && lastWithdrawal.reason && <p>{t("payouts.reason", { reason: lastWithdrawal.reason })}</p>}
      {status === "closed" && lastWithdrawal.status === "requested" && <p>{t("partners.withdrawal.lostIfRefused")}</p>}
      {lastWithdrawal.lostAtClose && <p>{t("partners.withdrawal.lost")}</p>}
    </Note>
  );

  if (status === "closed" || code === null) {
    return (
      <SectionCard icon={Handshake} title={t("partners.closed.title")} description={t("partners.closed.body")}>
        {withdrawal}
        {support}
      </SectionCard>
    );
  }

  return (
    <>
      <SectionCard icon={Handshake} title={t("partners.title")} description={t("partners.body")}>
        {status === "suspended" && (
          <Note tone="amber" icon={TriangleAlert}>
            {t("partners.suspended")}
          </Note>
        )}
        {status === "active" && view.sellerBlocked && (
          <>
            <Note tone="amber" icon={TriangleAlert}>
              {t("withdraw.blocked.suspended")}
            </Note>
            {support}
          </>
        )}
        <dl className="grid grid-cols-2 gap-3 max-[420px]:grid-cols-1">
          {(["earned", "available"] as const).map((key) => (
            <div key={key} className="rounded-[18px] border border-(--s-line-soft) bg-(--s-tint) p-4">
              <dt className="text-[12.5px] text-(--s-subtle)">{t(`stats.${key}`)}</dt>
              <dd className="font-montserrat text-2xl font-extrabold text-(--s-ink) tabular-nums">{formatMoney(view[key], locale)}</dd>
            </div>
          ))}
        </dl>
        {withdrawal}
        {!view.termsAccepted && <Note>{t("partners.terms")}</Note>}
        <SellerButton className="self-start max-[600px]:w-full" asChild>
          <a href={partnersHref("/overview", locale)} target="_blank" rel="noopener">
            {t("partners.open")}
            <ExternalLink aria-hidden />
          </a>
        </SellerButton>
      </SectionCard>
      <ReferralLinkCard url={referralShareUrl(code, STOREFRONT_URL)} code={code} />
    </>
  );
}
