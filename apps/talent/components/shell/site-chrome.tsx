import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@workspace/ui/lib/utils";
import { Logo } from "@/components/shell/logo";
import { LanguageSwitch, ThemeSwitch } from "@/components/shell/switches.client";
import { Button } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { localePath, resolveLocale } from "@/i18n/routing";

/* The header and footer of the pages anyone can open. */

export const WRAP = "mx-auto w-full max-w-[1120px] px-[clamp(18px,4vw,40px)]";

const NAV = ["services", "freelancers"] as const;

/** `browse` adds the lists. The page for freelancers leaves them out and keeps one thing to do. */
export async function SiteHeader({ browse = false }: { browse?: boolean }) {
  const [t, tNav, tCommon] = await Promise.all([getTranslations("join"), getTranslations("public.nav"), getTranslations("common")]);
  return (
    <header className={cn(WRAP, "flex h-[72px] items-center gap-2", browse && "max-[720px]:h-auto max-[720px]:flex-wrap max-[720px]:gap-y-0 max-[720px]:pt-3")}>
      <Link href={browse ? "/services" : "/"} className="shrink-0">
        <Logo alt={tCommon("brand")} />
      </Link>
      {browse && (
        <nav aria-label={tNav("label")} className="ms-5 flex max-[720px]:order-last max-[720px]:-mx-3 max-[720px]:w-full">
          {NAV.map((key) => (
            <Link key={key} href={`/${key}`} className="inline-flex h-11 items-center rounded-[11px] px-3 text-sm font-semibold text-(--s-body) hover:bg-(--s-hover) hover:text-(--s-ink)">
              {tNav(key)}
            </Link>
          ))}
          <Link href="/join" className="inline-flex h-11 items-center rounded-[11px] px-3 text-sm font-semibold text-(--s-body) hover:bg-(--s-hover) hover:text-(--s-ink)">
            {tNav("join")}
          </Link>
        </nav>
      )}
      <div className="ms-auto flex items-center">
        <LanguageSwitch className="max-[420px]:px-1.5" />
        {/* No room beside the Arabic "Sign in" on small phones; it is in Settings too. */}
        <ThemeSwitch className="max-[420px]:hidden" />
        <Button asChild variant="outline" size="sm" className="ms-1.5">
          <Link href="/login">{t("signIn")}</Link>
        </Button>
      </div>
    </header>
  );
}

export async function SiteFooter() {
  const [t, tNav, locale] = await Promise.all([getTranslations("join.footer"), getTranslations("public.nav"), getLocale()]);
  const link = "py-4 hover:text-(--s-ink) hover:underline";
  return (
    <footer className="border-t border-(--s-line)">
      <div className={cn(WRAP, "flex flex-wrap gap-x-6 text-[13px] text-(--s-muted)")}>
        {NAV.map((key) => (
          <Link key={key} href={`/${key}`} className={link}>
            {tNav(key)}
          </Link>
        ))}
        {(["tallaby", "terms", "privacy"] as const).map((key) => (
          <a key={key} href={`https://tallaby.com${localePath(key === "tallaby" ? "/" : `/${key}`, resolveLocale(locale))}`} className={link}>
            {t(key)}
          </a>
        ))}
      </div>
    </footer>
  );
}
