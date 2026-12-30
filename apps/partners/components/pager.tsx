import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { listHref } from "@/lib/list-query.lib";

/** Previous and next under a list, keeping its filters. Nothing when it all fits on one page. */
export function Pager({ path, filters, page, pages }: { path: string; filters: Record<string, string | undefined>; page: number; pages: number }) {
  const t = useTranslations("pager");
  if (pages < 2) return null;
  const to = (target: number, label: string, icon: React.ReactNode) =>
    target < 1 || target > pages ? (
      <span />
    ) : (
      <Button asChild variant="mini" size="sm">
        <Link href={listHref(path, { ...filters, page: target })}>
          {target < page && icon}
          {label}
          {target > page && icon}
        </Link>
      </Button>
    );
  return (
    <nav aria-label={t("label")} className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-t border-(--s-line-soft) px-(--s-pad-card) py-3 text-[13px] text-(--s-muted) max-[600px]:px-3 [&>:last-child]:justify-self-end [&>a]:w-fit">
      {to(page - 1, t("previous"), <ChevronLeft aria-hidden className="rtl:rotate-180" />)}
      <span>{t("page", { page, pages })}</span>
      {to(page + 1, t("next"), <ChevronRight aria-hidden className="rtl:rotate-180" />)}
    </nav>
  );
}
