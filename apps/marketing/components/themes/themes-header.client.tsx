"use client";

import * as React from "react";
import Link from "next/link";
import { useSelectedLayoutSegments } from "next/navigation";
import { ChevronDown, Menu, Moon, Sun, X } from "lucide-react";
import { useTheme } from "next-themes";
import { useLocale, useTranslations } from "next-intl";
import { Popover, PopoverContent, PopoverTrigger } from "@workspace/ui/components/popover";
import { cn } from "@workspace/ui/lib/utils";
import { CtaButton } from "@/components/marketing/site/cta-button";
import { dashboardUrl, themesPath } from "@/lib/themes/themes-urls.lib";

/** A header link: `path` has no language ("/collections/new"). */
export type ThemesNavLink = { path: string; label: string };

/**
 * The current page as "/themes/vella", "/" on the home page. Not usePathname:
 * the proxy rewrites these addresses, so a static page's pathname would not
 * match the browser's.
 */
function useThemesPath(): string {
  const segments = useSelectedLayoutSegments();
  return segments[0] === "themes" || segments[0] === "collections" ? `/${segments.join("/")}` : "/";
}

const TOOL = "grid h-10 min-w-10 place-items-center rounded-lg px-2 text-ink-600 hover:bg-tint hover:text-ink-900";
const NAV_LINK =
  "inline-flex h-10 items-center gap-1 rounded-lg px-3 text-[14.5px] font-semibold whitespace-nowrap text-ink-600 hover:bg-tint hover:text-ink-900 hover:no-underline aria-expanded:bg-tint aria-expanded:text-ink-900 aria-[current=page]:text-ink-900";

/** The same page, with its filters, in the other language. A plain link: the language is the root layout, so the page reloads anyway. */
export function ThemesLocaleLink() {
  const t = useTranslations("themes.nav");
  const other = useLocale() === "ar" ? "en" : "ar";
  const href = themesPath(other, useThemesPath());
  return (
    <a
      href={href}
      hrefLang={other}
      lang={other}
      aria-label={t("switchAria")}
      onClick={(event) => {
        // Filters and search are only in the browser's URL.
        event.currentTarget.href = `${href}${window.location.search}`;
      }}
      className={`${TOOL} text-[13.5px] font-semibold hover:no-underline`}
    >
      {t("switchLabel")}
    </a>
  );
}

/** Light or dark. Picking what the device already uses goes back to following the device. */
export function ThemesModeToggle() {
  const t = useTranslations("themes.nav");
  const { resolvedTheme, systemTheme, setTheme } = useTheme();
  return (
    <button
      type="button"
      aria-label={t("mode")}
      title={t("mode")}
      onClick={() => {
        const next = resolvedTheme === "dark" ? "light" : "dark";
        setTheme(next === systemTheme ? "system" : next);
      }}
      className={TOOL}
    >
      {/* CSS picks the icon, so the server and the browser render the same thing. */}
      <Moon className="size-[18px] dark:hidden" aria-hidden />
      <Sun className="hidden size-[18px] dark:block" aria-hidden />
    </button>
  );
}

/** Wide screens: the links, and the industries in a small panel. */
export function ThemesNav({ links, industries }: { links: ThemesNavLink[]; industries: ThemesNavLink[] }) {
  const t = useTranslations("themes.nav");
  const locale = useLocale();
  const current = useThemesPath();
  const [open, setOpen] = React.useState(false);
  return (
    <nav aria-label={t("label")} className="hidden items-center gap-0.5 min-[1081px]:flex">
      {links.map((link) => (
        <Link key={link.path} href={themesPath(locale, link.path)} aria-current={current === link.path ? "page" : undefined} className={NAV_LINK}>
          {link.label}
        </Link>
      ))}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger className={NAV_LINK}>
          {t("industries")}
          <ChevronDown aria-hidden className={cn("size-4 transition-transform duration-150 motion-reduce:transition-none", open && "rotate-180")} />
        </PopoverTrigger>
        <PopoverContent align="start" sideOffset={8} className="z-[70] w-[440px] rounded-2xl border-line bg-surface p-2 shadow-lift">
          <ul className="grid grid-cols-2">
            {industries.map((link) => (
              <li key={link.path}>
                <Link
                  href={themesPath(locale, link.path)}
                  prefetch={false}
                  onClick={() => setOpen(false)}
                  aria-current={current === link.path ? "page" : undefined}
                  className="flex min-h-11 items-center rounded-lg px-3 text-[14.5px] font-medium text-ink-700 hover:bg-tint hover:text-ink-900 hover:no-underline aria-[current=page]:font-bold aria-[current=page]:text-ink-900"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </PopoverContent>
      </Popover>
    </nav>
  );
}

const MENU_ID = "themes-mobile-menu";

/** Below 1081px: the same links, and the way into the product, dropping down from the header. Closes on Escape and when a link is followed. */
export function ThemesMobileMenu({ links, industries }: { links: ThemesNavLink[]; industries: ThemesNavLink[] }) {
  const t = useTranslations("themes.nav");
  const locale = useLocale();
  const current = useThemesPath();
  const [open, setOpen] = React.useState(false);
  const button = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const link = (item: ThemesNavLink, className: string) => (
    <Link key={item.path} href={themesPath(locale, item.path)} prefetch={false} onClick={() => setOpen(false)} aria-current={current === item.path ? "page" : undefined} className={className}>
      {item.label}
    </Link>
  );

  return (
    <div className="min-[1081px]:hidden">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={MENU_ID}
        aria-label={open ? t("close") : t("open")}
        onClick={() => setOpen(!open)}
        className="-me-2 grid size-11 place-items-center rounded-lg text-ink-900"
      >
        {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
      </button>
      <div id={MENU_ID} hidden={!open} className="absolute inset-x-0 top-full max-h-[calc(100dvh-64px)] overflow-y-auto overscroll-contain border-y border-line bg-surface px-4 pt-2 pb-5 shadow-lift sm:px-6">
        <nav aria-label={t("label")}>
          {links.map((item) => link(item, "flex min-h-12 items-center border-b border-line font-semibold text-ink-900 hover:no-underline"))}
          <p className="pt-4 pb-1 text-sm font-semibold text-ink-500">{t("industries")}</p>
          <div className="grid grid-cols-2 gap-x-4">{industries.map((item) => link(item, "flex min-h-11 items-center text-[15px] leading-[1.5] text-ink-700 hover:no-underline"))}</div>
        </nav>
        <div className="mt-4 grid gap-1 border-t border-line pt-4">
          <CtaButton asChild>
            <a href={dashboardUrl(locale, "signup")}>{t("create")}</a>
          </CtaButton>
          <a href={dashboardUrl(locale, "login")} className="flex min-h-11 items-center justify-center font-semibold text-ink-900">
            {t("login")}
          </a>
        </div>
      </div>
    </div>
  );
}
