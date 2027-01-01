"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui";

/** `Pager` for a list that isn't in the page's address. */
export function PagerButtons({ page, pages, disabled, onPage }: { page: number; pages: number; disabled: boolean; onPage: (page: number) => void }) {
  const t = useTranslations("pager");
  if (pages < 2) return null;
  const to = (target: number, label: string, icon: React.ReactNode) =>
    target < 1 || target > pages ? (
      <span />
    ) : (
      <Button variant="mini" size="sm" aria-disabled={disabled || undefined} onClick={() => !disabled && onPage(target)}>
        {target < page && icon}
        {label}
        {target > page && icon}
      </Button>
    );
  return (
    <nav aria-label={t("label")} className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-t border-(--s-line-soft) px-(--s-pad-card) py-3 text-[13px] text-(--s-muted) max-[600px]:px-3 [&>:last-child]:justify-self-end [&>button]:w-fit">
      {to(page - 1, t("previous"), <ChevronLeft aria-hidden className="rtl:rotate-180" />)}
      <span>{t("page", { page, pages })}</span>
      {to(page + 1, t("next"), <ChevronRight aria-hidden className="rtl:rotate-180" />)}
    </nav>
  );
}
