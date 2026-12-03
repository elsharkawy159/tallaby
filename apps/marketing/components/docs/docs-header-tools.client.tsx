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

/** Dark by default; the choice is remembered, whatever the device uses. */
export function DocsThemeToggle() {
  const t = useTranslations("docs.nav");
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <button
      type="button"
      aria-label={t("theme")}
      title={t("theme")}
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      className={BUTTON}
    >
      {/* CSS picks the icon, so the server and the browser render the same thing. */}
      <Moon className="size-[18px] dark:hidden" aria-hidden />
      <Sun className="hidden size-[18px] dark:block" aria-hidden />
    </button>
  );
}
