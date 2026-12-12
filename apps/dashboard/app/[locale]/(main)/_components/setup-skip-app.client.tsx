"use client";

import { useTransition } from "react";
import { Loader2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { cn } from "@workspace/ui/lib/utils";
import { skipAppStep } from "@/components/layout/app-opened.server";

/**
 * "Skip" on the home's "Get the app" card (F-141, owner 2026-12-12): hides the
 * card for good, on every device; the server action refreshes the home.
 * Rendered outside the card's link (a button can't sit inside an <a>).
 */
export function SetupSkipAppButton({ tone = "light", className }: { tone?: "dark" | "light"; className?: string }) {
  const t = useTranslations("home.setup");
  const [pending, startTransition] = useTransition();

  const onClick = () =>
    startTransition(async () => {
      const result = await skipAppStep();
      if (!result.success) toast.error(t("markDoneError"));
    });

  const Icon = pending ? Loader2 : X;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      aria-label={t("skipAppLabel")}
      className={cn(
        "inline-flex h-[34px] cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-bold transition-colors duration-150 disabled:cursor-default disabled:opacity-60 max-[600px]:h-10",
        tone === "dark"
          ? "border-white/25 text-white hover:bg-white/10"
          : "border-(--s-line) text-(--s-ink) hover:bg-(--s-fill)",
        className,
      )}
    >
      <Icon className={cn("size-[15px]", pending && "animate-spin")} aria-hidden />
      {t("skipApp")}
    </button>
  );
}
