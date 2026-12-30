"use client";

import { useTransition } from "react";
import { Languages, Moon, Sun } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
// eslint-disable-next-line no-restricted-imports -- the address already has its language (useSwitchLocale)
import { useRouter } from "next/navigation";
import { cn } from "@workspace/ui/lib/utils";
import { setLocale } from "@/actions/locale";
import { localePath, withoutLocale, type AppLocale } from "@/i18n/routing";

/** Remembers the choice first (the proxy reads it), then opens the same page in that language. */
export function useSwitchLocale() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const switchTo = (locale: AppLocale) =>
    start(async () => {
      await setLocale(locale);
      // Read now, not while rendering: a page that is the same for everyone stays built ahead.
      const { pathname, search } = window.location;
      router.replace(`${localePath(withoutLocale(pathname), locale)}${search}`);
    });
  return { switchTo, pending };
}

const SWITCH = "inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[11px] px-2.5 text-[13px] font-semibold text-(--s-muted) transition-colors duration-150 hover:bg-(--s-hover) hover:text-(--s-ink) disabled:opacity-60 [&_svg]:size-[18px]";

export function LanguageSwitch({ className }: { className?: string }) {
  const other = useLocale() === "ar" ? "en" : "ar";
  const { switchTo, pending } = useSwitchLocale();
  return (
    <button type="button" lang={other} disabled={pending} onClick={() => switchTo(other)} className={cn(SWITCH, className)}>
      <Languages aria-hidden />
      {other === "ar" ? "العربية" : "English"}
    </button>
  );
}

export function ThemeSwitch({ className }: { className?: string }) {
  const t = useTranslations("common");
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      aria-label={t("darkMode")}
      title={t("darkMode")}
      className={cn(SWITCH, "w-10 justify-center px-0", className)}
    >
      {/* The `dark` class swaps the icons, so the server and the browser agree. */}
      <Moon aria-hidden className="dark:hidden" />
      <Sun aria-hidden className="hidden dark:block" />
    </button>
  );
}
