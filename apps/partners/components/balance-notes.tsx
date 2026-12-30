import { useLocale, useTranslations } from "next-intl";
import { Note } from "@/components/ui";
import { formatEgp } from "@/lib/i18n/format.lib";

/** Why the balance isn't what was earned minus what was withdrawn, or is below zero. In piastres. */
export function BalanceNotes({ available, forfeited }: { available: number; forfeited: number }) {
  const t = useTranslations("overview.money");
  const locale = useLocale();
  return (
    <>
      {available < 0 && <Note tone="amber">{t("negative")}</Note>}
      {forfeited > 0 && <Note>{t("forfeited", { amount: formatEgp(forfeited, locale) })}</Note>}
    </>
  );
}
