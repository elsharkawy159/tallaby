"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";

/** Icon button for a page with no account menu (the public roadmap). */
export function ThemeToggle({ className }: { className?: string }) {
  const t = useTranslations("header");
  const { resolvedTheme, setTheme } = useTheme();

  const button = (
    <button
      type="button"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      aria-label={t("toggleTheme")}
      className={cn(
        "flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-[11px] text-(--s-subtle) transition-colors duration-150 hover:bg-(--s-hover) hover:text-(--s-ink)",
        className,
      )}
    >
      {/* Icons swap via the `dark` class, so there's no hydration mismatch. */}
      <Moon className="size-[18px] shrink-0 dark:hidden" />
      <Sun className="hidden size-[18px] shrink-0 dark:block" />
    </button>
  );

  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent>{t("toggleTheme")}</TooltipContent>
    </Tooltip>
  );
}
