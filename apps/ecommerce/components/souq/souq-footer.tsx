import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { SITE_URL } from "@/lib/marketing/site.lib";
import { SELL_ON_TALLABY_URL, souqHref, type SouqLocale } from "@/lib/souq/souq-links.lib";

export async function SouqFooter({ locale }: { locale: SouqLocale }) {
  const t = await getTranslations("souq");
  const site = (path: string) => `${SITE_URL}${locale === "en" ? "/en" : ""}${path}`;
  const link = "text-sm text-muted-foreground hover:text-primary";
  return (
    <footer className="mt-12 border-t bg-muted/30">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 md:grid-cols-[2fr_1fr_1fr]">
        <div className="space-y-2">
          <Link href={souqHref(locale, "/")} className="text-lg font-bold text-primary">
            {t("brand")}
          </Link>
          <p className="max-w-md text-sm text-muted-foreground">{t("footer.about")}</p>
        </div>
        <div className="flex flex-col gap-2">
          <a href={SELL_ON_TALLABY_URL} className="text-sm font-semibold text-primary">
            {t("footer.sell")}
          </a>
          <a href={site("/faq")} className={link}>
            {t("footer.help")}
          </a>
        </div>
        <div className="flex flex-col gap-2">
          <a href={site("/terms")} className={link}>
            {t("footer.terms")}
          </a>
          <a href={site("/privacy")} className={link}>
            {t("footer.privacy")}
          </a>
          <a href={site("/refund-policy")} className={link}>
            {t("footer.refunds")}
          </a>
        </div>
      </div>
    </footer>
  );
}
