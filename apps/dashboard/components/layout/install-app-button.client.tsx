"use client";

import { Download, Smartphone } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePWAInstall } from "@/hooks/use-pwa-install";
import { cn } from "@/lib/utils";
import { HEADER_ROUND_PILL } from "./header-button.lib";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";

// Renders only when the browser offers installation (Chromium/Edge/Android).
// iOS Safari never fires `beforeinstallprompt`; users install via Share →
// Add to Home Screen, which the manifest + appleWebApp metadata support.
// `labelled`: a phone icon and "Install app" in words, for the phone sidebar,
// so sellers can tell what it does (owner, 2026-11-28).
export function InstallAppButton({ row = false, labelled = false }: { row?: boolean; labelled?: boolean }) {
  const t = useTranslations("header");
  const { isInstallable, install } = usePWAInstall();

  if (!isInstallable) return null;

  const button = (
    <button
      type="button"
      onClick={install}
      aria-label={t("installApp")}
      className={cn(
        "flex shrink-0 cursor-pointer items-center text-(--s-subtle) transition-colors duration-150 hover:bg-(--s-hover) hover:text-(--s-ink)",
        row
          ? "min-h-(--s-h-md) gap-[11px] rounded-xl px-3 text-[13px] font-medium text-(--s-muted)"
          : labelled
            ? HEADER_ROUND_PILL
            : "size-9 justify-center rounded-[11px]",
      )}
    >
      {labelled ? <Smartphone className="size-[18px] shrink-0" aria-hidden /> : <Download className="size-[18px] shrink-0" />}
      {row && t("menuInstallApp")}
      {labelled && t("installApp")}
    </button>
  );

  if (row || labelled) return button;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent>{t("installApp")}</TooltipContent>
    </Tooltip>
  );
}
