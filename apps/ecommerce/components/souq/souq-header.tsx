import Link from "next/link";
import { MenuIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { SouqNavItem } from "@/lib/souq/souq-departments.lib";
import { SELL_ON_TALLABY_URL, souqHref, type SouqLocale } from "@/lib/souq/souq-links.lib";
import { SOUQ_DRAWER_ID, SOUQ_HOW_ID, SouqDialogButton } from "./souq-dialog.client";
import { SouqLanguageLink } from "./souq-language-link.client";
import { SouqSearchForm } from "./souq-search-form";

// No display class here: each link adds its own (one is hidden below lg).
const topLink =
  "h-10 shrink-0 items-center rounded-lg px-2 text-[13px] font-medium whitespace-nowrap text-white/90 transition hover:bg-white/10 hover:text-white";

/**
 * The teal bar (design proposal §3, P2). md+: wordmark, search with the
 * department scope, language link, "كيف يعمل السوق؟" (lg+) and "بيع على
 * طلبي". Phones: ☰ (the drawer), wordmark and language on one row, the
 * search under it. The department row (md+) follows in the layout.
 */
export async function SouqHeader({ locale, departments }: { locale: SouqLocale; departments: SouqNavItem[] }) {
  const t = await getTranslations("souq");
  return (
    <div className="bg-(--souq-brand) text-white">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-2 gap-y-2 px-3 pt-2 pb-3 md:h-16 md:flex-nowrap md:gap-x-5 md:px-6 md:py-0">
        <SouqDialogButton
          target={SOUQ_DRAWER_ID}
          aria-label={t("header.menu")}
          className="-ms-1.5 inline-flex size-10 items-center justify-center rounded-lg hover:bg-white/10 md:hidden"
        >
          <MenuIcon className="size-6" aria-hidden />
        </SouqDialogButton>
        <Link
          href={souqHref(locale, "/")}
          aria-label={t("header.home")}
          className="shrink-0 text-xl leading-10 font-extrabold whitespace-nowrap md:text-2xl"
        >
          {t("brand")}
        </Link>
        <div className="order-last w-full md:order-none md:min-w-0 md:flex-1">
          <SouqSearchForm locale={locale} scopes={departments.map((d) => ({ value: d.slug, label: d.label }))} />
        </div>
        <div className="ms-auto flex items-center gap-1 md:ms-0 lg:gap-2">
          <SouqLanguageLink label={t("header.language")} ariaLabel={t("header.languageLabel")} className={`inline-flex ${topLink}`} />
          <SouqDialogButton target={SOUQ_HOW_ID} className={`${topLink} hidden lg:inline-flex`}>
            {t("header.howItWorks")}
          </SouqDialogButton>
          <a
            href={SELL_ON_TALLABY_URL}
            className="ms-1 hidden h-9 shrink-0 items-center rounded-lg border border-white/55 px-3.5 text-[13px] font-semibold whitespace-nowrap transition hover:bg-white hover:text-(--souq-brand) md:inline-flex"
          >
            {t("header.sell")}
          </a>
        </div>
      </div>
    </div>
  );
}
