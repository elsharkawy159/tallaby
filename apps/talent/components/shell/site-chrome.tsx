import { Suspense } from "react";
import { Heart } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@workspace/ui/lib/utils";
import { Logo } from "@/components/shell/logo";
import { LanguageSwitch, ThemeSwitch } from "@/components/shell/switches.client";
import { Button } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { sessionUserId } from "@/lib/auth/session.server";
import { localePath, resolveLocale } from "@/i18n/routing";

/* The header and footer of the pages anyone can open. */

export const WRAP = "mx-auto w-full max-w-[1120px] px-[clamp(18px,4vw,40px)]";

const NAV = ["services", "freelancers", "jobs"] as const;
const NAV_LINK = "inline-flex h-11 items-center rounded-[11px] px-3 whitespace-nowrap max-[400px]:px-1.5 text-sm max-[400px]:text-[13px] font-semibold text-(--s-body) hover:bg-(--s-hover) hover:text-(--s-ink)";

/** `browse` adds the lists. The page for freelancers leaves them out and keeps one thing to do. */
const AccountLink = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Button asChild variant="outline" size="sm" className="ms-1.5">
    <Link href={href}>{children}</Link>
  </Button>
);

/** Sign in, or for someone who already did, what they saved and their overview. */
async function Account() {
  const [t, tNav, userId] = await Promise.all([getTranslations("join"), getTranslations("nav"), sessionUserId()]);
  if (!userId) return <AccountLink href="/login">{t("signIn")}</AccountLink>;
  return (
    <>
      <Link href="/dashboard/saved" aria-label={tNav("saved")} title={tNav("saved")} className="grid size-10 place-items-center rounded-[11px] text-(--s-muted) transition-colors hover:bg-(--s-hover) hover:text-(--s-ink)">
        <Heart aria-hidden className="size-[18px]" />
      </Link>
      <AccountLink href="/dashboard">{tNav("dashboard")}</AccountLink>
    </>
  );
}

export async function SiteHeader({ browse = false }: { browse?: boolean }) {
  const [t, tNav, tCommon] = await Promise.all([getTranslations("join"), getTranslations("public.nav"), getTranslations("common")]);
  return (
    <header className={cn(WRAP, "flex h-[72px] items-center gap-2", browse && "max-[720px]:h-auto max-[720px]:flex-wrap max-[720px]:gap-y-0 max-[720px]:pt-3")}>
      <Link href="/" className="shrink-0">
        <Logo alt={tCommon("brand")} />
      </Link>
      {browse && (
        <nav aria-label={tNav("label")} className="ms-5 flex max-[720px]:order-last max-[720px]:-mx-3 max-[720px]:w-full">
          {NAV.map((key) => (
            <Link key={key} href={`/${key}`} className={NAV_LINK}>
              {tNav(key)}
            </Link>
          ))}
          <Link href="/join" className={NAV_LINK}>
            {tNav("join")}
          </Link>
        </nav>
      )}
      <div className="ms-auto flex items-center">
        <LanguageSwitch className="max-[420px]:px-1.5" />
        {/* No room beside the Arabic "Sign in" on small phones; it is in Settings too. */}
        <ThemeSwitch className="max-[420px]:hidden" />
        <Suspense fallback={<AccountLink href="/login">{t("signIn")}</AccountLink>}>
          <Account />
        </Suspense>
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
