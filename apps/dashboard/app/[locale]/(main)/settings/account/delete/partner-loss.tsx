import { useLocale, useTranslations } from "next-intl";
import { TriangleAlert } from "lucide-react";
import { Note } from "@/components/seller-ui";
import { formatMoney } from "@/lib/i18n/format";
import type { PartnerLossData } from "./delete-account.data";
import { ACCOUNT_DELETION_DAYS } from "./delete-account.dto";

/**
 * The affiliate money that goes with the account (F-202a), shown before the seller confirms.
 * Before Tallaby Partners opens (`partnersOpen`), sellers know it only as their earnings.
 */
export function PartnerLoss({ partnerBalance, openWithdrawal, partnersOpen }: PartnerLossData & { partnersOpen: boolean }) {
  const t = useTranslations("deleteAccount.partner");
  const locale = useLocale();
  return (
    <Note tone="amber" icon={TriangleAlert}>
      {partnersOpen && <p>{t("closes")}</p>}
      {Number(partnerBalance) > 0 && <p>{t(partnersOpen ? "balance" : "earnings", { amount: formatMoney(partnerBalance, locale) })}</p>}
      {Number(openWithdrawal) > 0 && <p>{t(partnersOpen ? "open" : "openEarnings", { amount: formatMoney(openWithdrawal, locale) })}</p>}
      <p>{t("cancel", { days: ACCOUNT_DELETION_DAYS })}</p>
    </Note>
  );
}
