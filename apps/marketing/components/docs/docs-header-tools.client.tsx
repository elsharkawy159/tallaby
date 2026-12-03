"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useLocale, useTranslations } from "next-intl";
import { docsPath } from "@/lib/docs/docs-urls.lib";
import { useDocsPath } from "./docs-menu.client";

const BUTTON = "grid h-10 min-w-10 place-items-center rounded-lg px-2 text-ink-600 hover:bg-tint hover:text-ink-900";

/** The same page in the other language. A plain link: the language is the root layout, so the page reloads anyway. */
export function DocsLocaleLink() {
  const t = useTranslations("docs.nav");
  const other = useLocale() === "ar" ? "en" : "ar";
  return (
    <a href={docsPath(other, useDocsPath())} hrefLang={other} lang={other} aria-label={t("switchAria")} className={`${BUTTON} text-[13.5px] font-semibold`}>
      {t("switchLabel")}
    </a>
  );
}

/** Light or dark. Picking what the device already uses goes back to following the device. */
export function DocsThemeToggle() {
  const t = useTranslations("docs.nav");
  const { resolvedTheme, systemTheme, setTheme } = useTheme();
  return (
    <button
      type="button"
      aria-label={t("theme")}
      title={t("theme")}
      onClick={() => {
        const next = resolvedTheme === "dark" ? "light" : "dark";
        setTheme(next === systemTheme ? "system" : next);
      }}
      className={BUTTON}
    >
      {/* CSS picks the icon, so the server and the browser render the same thing. */}
      <Moon className="size-[18px] dark:hidden" aria-hidden />
      <Sun className="hidden size-[18px] dark:block" aria-hidden />
    </button>
  );
}
