import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/seller-ui";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { cn } from "@workspace/ui/lib/utils";
import type { ProductsTab } from "./products-view.lib";

/**
 * What the products page shows before its data: the title, tabs and toolbar
 * look the same in the static shell (vendor-products.skeleton.tsx) and on the
 * live page (vendor-products.section.tsx), so nothing moves when one replaces
 * the other. Server-safe.
 */

export const PRODUCTS_TABS_ROW = "-mx-1 flex gap-1.5 overflow-x-auto px-1 [scrollbar-width:none]";
export const PRODUCTS_TOOLBAR = "flex flex-wrap items-center gap-2";
export const PRODUCTS_SEARCH_BOX =
  "flex h-(--s-h-control) min-w-0 flex-[1_1_260px] items-center gap-2 rounded-full border-[1.5px] border-(--s-field) bg-(--s-surface) px-3.5 text-(--s-subtle) transition-colors duration-150 focus-within:border-(--s-primary) max-[720px]:basis-full min-[721px]:max-w-[420px]";
export const PRODUCTS_GRID =
  "grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-3.5 max-[720px]:grid-cols-2 max-[720px]:gap-2.5";

/** `count` is the products number beside the title, once it is known. */
export function ProductsHeader({ count, actions }: { count: ReactNode; actions: ReactNode }) {
  const t = useTranslations("products.list");
  return (
    <PageHeader
      title={
        <span className="flex items-center gap-2.5">
          {t("pageTitle")}
          <span className="min-h-6 min-w-9 rounded-full bg-primary-soft px-2.5 py-0.5 text-center font-montserrat text-sm font-bold tabular-nums text-primary-ink">
            {count}
          </span>
        </span>
      }
      description={t("pageSubtitle")}
      actions={actions}
    />
  );
}

export const productsTabClass = (on: boolean) =>
  cn(
    "inline-flex h-(--s-h-md) shrink-0 cursor-pointer items-center gap-2 rounded-full border border-(--s-field) bg-(--s-surface) px-4 text-(length:--s-fs-md) font-semibold text-(--s-body) transition-colors duration-150 hover:border-(--s-outline-hover)",
    on && "border-(--s-solid) bg-(--s-solid) text-(--s-solid-fg) hover:border-(--s-solid)",
  );

const TAB_COUNT_STYLES: Partial<Record<ProductsTab, string>> = {
  lowStock: "bg-accent-soft text-accent-ink",
  outOfStock: "bg-destructive-soft text-destructive",
};

/** A tab's number; empty until `count` is known. */
export function ProductsTabBadge({ tab, on, count, children }: { tab: ProductsTab; on: boolean; count?: number; children?: ReactNode }) {
  return (
    <em
      className={cn(
        "grid h-5 min-w-[22px] place-items-center rounded-full bg-(--s-fill) px-1.5 font-montserrat text-[11px] font-bold not-italic tabular-nums text-(--s-muted)",
        Boolean(count) && TAB_COUNT_STYLES[tab],
        on && "bg-white/20 text-(--s-solid-fg)",
      )}
    >
      {children}
    </em>
  );
}

/** The rows' place, in the default card view. */
export function ProductsGridSkeleton() {
  return (
    <div className={PRODUCTS_GRID} aria-hidden>
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-(--s-r-row) border border-(--s-line) bg-(--s-glass)">
          <Skeleton className="aspect-[1/1.02] rounded-none" />
          <div className="space-y-2 p-3.5">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-5 w-24" />
            <div className="flex justify-between border-t border-(--s-line-soft) pt-3">
              <Skeleton className="h-5 w-12" />
              <Skeleton className="h-8 w-20" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
