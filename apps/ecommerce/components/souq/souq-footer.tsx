import Link from "next/link";
import { PackageCheckIcon, RotateCcwIcon, StoreIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { currentYear } from "@/lib/current-year.server";
import { SITE_URL } from "@/lib/marketing/site.lib";
import type { SouqNavItem } from "@/lib/souq/souq-departments.lib";
import { SELL_ON_TALLABY_URL, souqHref, type SouqLocale } from "@/lib/souq/souq-links.lib";
import { SOUQ_HOW_ID, SouqDialogButton } from "./souq-dialog.client";
import { CookieSettingsButton } from "@/components/layout/tracking-consent-banner.client";
import { SouqLanguageLink } from "./souq-language-link.client";

/** Departments listed in the footer (the largest first, the tree's order). */
const FOOTER_DEPARTMENTS = 8;

const heading = "mb-2 text-sm font-bold text-white";
const link = "block py-1 text-[13px] leading-6 text-[#cfe3e8] hover:text-white hover:underline";

/**
 * Footer v2 (design proposal §11, P13): the trust row (true for every listed
 * store), the about line and language link, the top departments, shopping
 * links and Tallaby's own links.
 */
export async function SouqFooter({ locale, departments }: { locale: SouqLocale; departments: SouqNavItem[] }) {
  const [t, year] = await Promise.all([getTranslations("souq"), currentYear()]);
  const site = (path: string) => `${SITE_URL}${locale === "en" ? "/en" : ""}${path}`;
  const trust = [
    { key: "trust1", Icon: StoreIcon },
    { key: "trust2", Icon: PackageCheckIcon },
    { key: "trust3", Icon: RotateCcwIcon },
  ] as const;
  return (
    <footer className="mt-6 bg-(--souq-brand-deep) text-[#cfe3e8]">
      <ul className="mx-auto grid max-w-[1440px] gap-3 border-b border-white/10 px-3 py-5 text-sm font-medium text-white sm:grid-cols-3 md:px-6 lg:flex lg:justify-center lg:gap-14">
        {trust.map(({ key, Icon }) => (
          <li key={key} className="flex items-center gap-2.5">
            <Icon className="size-[18px] shrink-0 text-(--souq-deal)" aria-hidden />
            {t(`footer.${key}`)}
          </li>
        ))}
      </ul>

      <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-x-6 gap-y-8 px-3 py-8 md:grid-cols-[2fr_1fr_1fr_1fr] md:gap-8 md:px-6">
        <div className="col-span-2 space-y-3 md:col-span-1">
          <Link href={souqHref(locale, "/")} className="text-xl font-extrabold text-white">
            {t("brand")}
          </Link>
          <p className="max-w-[34ch] text-[13px] leading-6">{t("footer.about")}</p>
          <SouqLanguageLink
            label={t("header.language")}
            ariaLabel={t("header.languageLabel")}
            className="inline-flex h-9 items-center rounded-lg border border-white/30 px-3 text-[13px] font-medium text-white hover:bg-white/10"
          />
        </div>

        {departments.length > 0 ? (
          <nav aria-labelledby="souq-footer-departments">
            <h2 id="souq-footer-departments" className={heading}>
              {t("footer.departments")}
            </h2>
            {departments.slice(0, FOOTER_DEPARTMENTS).map((d) => (
              <Link key={d.id} href={d.href} prefetch={false} className={link}>
                {d.label}
              </Link>
            ))}
          </nav>
        ) : null}

        <nav aria-labelledby="souq-footer-shop">
          <h2 id="souq-footer-shop" className={heading}>
            {t("footer.shop")}
          </h2>
          <Link href={souqHref(locale, "/deals")} prefetch={false} className={link}>
            {t("footer.deals")}
          </Link>
          <Link href={souqHref(locale, "/stores")} prefetch={false} className={link}>
            {t("footer.stores")}
          </Link>
          <SouqDialogButton target={SOUQ_HOW_ID} className={`${link} text-start`}>
            {t("footer.howItWorks")}
          </SouqDialogButton>
        </nav>

        <nav aria-labelledby="souq-footer-tallaby">
          <h2 id="souq-footer-tallaby" className={heading}>
            {t("footer.tallaby")}
          </h2>
          <a href={SELL_ON_TALLABY_URL} className={`${link} font-semibold text-white`}>
            {t("footer.sell")}
          </a>
          <a href={site("/faq")} className={link}>
            {t("footer.help")}
          </a>
          <a href={site("/terms")} className={link}>
            {t("footer.terms")}
          </a>
          <a href={site("/privacy")} className={link}>
            {t("footer.privacy")}
          </a>
          <a href={site("/refund-policy")} className={link}>
            {t("footer.refunds")}
          </a>
          <CookieSettingsButton className={link} />
        </nav>
      </div>

      <p className="mx-auto max-w-[1440px] border-t border-white/10 px-3 py-4 text-xs md:px-6">
        {t("footer.copyright", { year: String(year) })}
      </p>
    </footer>
  );
}
