"use client";

import { useLocale, useTranslations } from "next-intl";
import { Languages, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { HEADER_ROUND_PILL } from "./header-button.lib";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { useSwitchLocale } from "./use-switch-locale.client";

/** Each option is labelled in its own language so it's readable by whoever needs it. */
const TARGET = {
  ar: { value: "en", label: "English" },
  en: { value: "ar", label: "العربية" },
} as const;

/**
 * `.lang` in the top bar (the name goes up to 1020px); with `row`, a labelled line
 * for the phone drawer; with `labelled`, the top-bar button that keeps the name at
 * every width (the drawer's compact tools line).
 */
export function LanguageToggle({ row = false, labelled = false }: { row?: boolean; labelled?: boolean }) {
  const t = useTranslations("header");
  const locale = useLocale() === "ar" ? "ar" : "en";
  const { switchTo, isPending } = useSwitchLocale();
  const target = TARGET[locale];

  const onClick = () => switchTo(target.value);

  const button = (
    <button
      type="button"
      onClick={onClick}
      disabled={isPending}
      lang={target.value}
      aria-label={`${t("language")}: ${target.label}`}
      className={cn(
        "flex shrink-0 cursor-pointer items-center transition-colors duration-150 hover:bg-(--s-hover) hover:text-(--s-ink) disabled:opacity-60",
        row
          ? "min-h-(--s-h-md) gap-[11px] rounded-xl px-3 text-[13px] font-medium text-(--s-muted)"
          : labelled
            ? HEADER_ROUND_PILL
            : "h-(--s-h-sm) gap-1.5 rounded-[11px] px-2.5 text-[12.5px] font-semibold text-(--s-muted) max-[1020px]:w-9 max-[1020px]:justify-center max-[1020px]:px-0",
      )}
    >
      {isPending ? <Loader2 className="size-[18px] animate-spin" /> : <Languages className="size-[18px]" />}
      {row ? (
        <>
          <span>{t("menuLanguage")}</span>
          <span className="ms-auto font-montserrat text-xs">{target.label}</span>
        </>
      ) : (
        <span className={cn("font-montserrat", !labelled && "max-[1020px]:hidden")}>{target.label}</span>
      )}
    </button>
  );

  if (row || labelled) return button;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent>{t("language")}</TooltipContent>
    </Tooltip>
  );
}
