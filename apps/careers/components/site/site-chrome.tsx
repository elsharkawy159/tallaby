import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@workspace/ui/lib/utils";
import { Logo } from "@/components/shell/logo";
import { LanguageSwitch, ThemeSwitch } from "@/components/shell/switches.client";
import { Link } from "@/i18n/navigation";
import { localePath, resolveLocale } from "@/i18n/routing";

/* The header and footer of the pages anyone can open. */

export const WRAP = "mx-auto w-full max-w-[1120px] px-[clamp(18px,4vw,40px)]";

const NAV_LINK = "inline-flex h-11 items-center rounded-[11px] px-3 text-sm font-semibold whitespace-nowrap text-(--s-body) hover:bg-(--s-hover) hover:text-(--s-ink) max-[400px]:px-2 max-[400px]:text-[13px]";

export async function SiteHeader() {
  const [t, tCommon] = await Promise.all([getTranslations("site"), getTranslations("common")]);
  return (
    <header className={cn(WRAP, "flex min-h-[72px] flex-wrap items-center gap-x-2 max-[640px]:pt-3")}>
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-3 focus:z-50 focus:rounded-full focus:bg-(--s-solid) focus:px-4 focus:py-2 focus:text-(--s-solid-fg)">
        {t("skip")}
      </a>
      <div className="flex shrink-0 items-center gap-2.5">
        <Logo alt={tCommon("brand")} />
        <Link href="/" className="border-s border-(--s-field-strong) ps-2.5 text-sm font-bold text-(--s-ink)">
          {t("careers")}
        </Link>
      </div>
      <nav aria-label={t("menu")} className="flex max-[640px]:order-last max-[640px]:-mx-2 max-[640px]:w-full min-[641px]:ms-5">
        <Link href="/jobs" className={NAV_LINK}>
          {t("jobs")}
        </Link>
        <Link href="/my-applications" className={NAV_LINK}>
          {t("myApplications")}
        </Link>
      </nav>
      <div className="ms-auto flex items-center">
        <LanguageSwitch className="max-[420px]:px-1.5" />
        <ThemeSwitch />
      </div>
    </header>
  );
}

export async function SiteFooter() {
  const [t, locale] = await Promise.all([getTranslations("site"), getLocale()]);
  const link = "inline-flex min-h-11 items-center hover:text-(--s-ink) hover:underline";
  return (
    <footer className="border-t border-(--s-line)">
      <div className={cn(WRAP, "flex flex-wrap gap-x-6 py-2 text-[13px] text-(--s-muted)")}>
        <Link href="/jobs" className={link}>
          {t("jobs")}
        </Link>
        <Link href="/privacy" className={link}>
          {t("privacy")}
        </Link>
        <a href={`https://tallaby.com${localePath("/", resolveLocale(locale))}`} className={link}>
          {t("tallaby")}
        </a>
        <Link href="/login" prefetch={false} rel="nofollow" className={cn(link, "ms-auto")}>
          {t("team")}
        </Link>
      </div>
    </footer>
  );
}
