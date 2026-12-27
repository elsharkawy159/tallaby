"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useSwitchLocale } from "@/components/shell/switches.client";
import { Segmented } from "@/components/ui/segmented.client";
import type { AppLocale } from "@/i18n/routing";

const noSubscription = () => () => {};

export function LookSettings() {
  const t = useTranslations("settings.look");
  const tCommon = useTranslations("common");
  const locale = useLocale() as AppLocale;
  const { switchTo, pending } = useSwitchLocale();
  const { resolvedTheme, setTheme } = useTheme();
  // Only the browser knows the theme, so nothing is marked in the server's HTML.
  const inBrowser = useSyncExternalStore(noSubscription, () => true, () => false);
  return (
    <div className="flex flex-wrap gap-x-6 gap-y-3">
      <Segmented
        label={tCommon("language")}
        value={locale}
        disabled={pending}
        onChange={switchTo}
        options={[
          { value: "ar", label: t("arabic"), lang: "ar" },
          { value: "en", label: t("english"), lang: "en" },
        ]}
      />
      <Segmented
        label={t("theme")}
        value={inBrowser ? (resolvedTheme === "dark" ? "dark" : "light") : null}
        onChange={setTheme}
        options={[
          { value: "light", label: <><Sun aria-hidden />{t("light")}</> },
          { value: "dark", label: <><Moon aria-hidden />{t("dark")}</> },
        ]}
      />
    </div>
  );
}
