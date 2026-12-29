"use client";

import { Can } from "@/lib/auth/can.client";
import { use, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { CheckCheck, ChevronLeft, ChevronRight, PackagePlus, PlusIcon, SearchX } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { EmptyState, SellerButton } from "@/components/seller-ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import { cn } from "@workspace/ui/lib/utils";
import { formatNumber } from "@/lib/i18n/format";
import { FIRST_PRODUCT_PATH } from "@/lib/products/product-routes.lib";
import { ProductCard, ProductPhoneRow } from "./product-card.client";
import { useProductsHref } from "./product-store.client";
import { PRODUCTS_GRID, ProductsGridSkeleton, ProductsTabBadge } from "./products-frame";
import type { ProductsCategoryOption } from "./products-list.query";
import { PRODUCTS_PAGE_SIZES, pageList, type ProductsTab, type ProductsViewMode } from "./products-view.lib";
import { VendorProductsTable } from "./vendor-products-table.client";
import type { VendorProduct } from "./vendor-products.section";

/**
 * The parts of the products page that wait for the database, each under its
 * own `<Suspense>` in vendor-products.section.tsx. A read is null when it
 * failed: the server then replaces the page (`ReadErrors`), so these just keep
 * their waiting look.
 */
export type ProductsCounts = Promise<Record<ProductsTab, number> | null>;
export type ProductsCategories = Promise<ProductsCategoryOption[] | null>;
/** One page of the filtered list. */
export type ProductsList = Promise<{
  products: VendorProduct[];
  /** How many products match the filters, across all pages. */
  total: number;
  /** The page shown: the last one when the URL asks past the end. */
  page: number;
  pages: number;
} | null>;

export const PILL_SELECT =
  "h-(--s-h-control) w-auto min-w-0 rounded-full border-[1.5px] border-(--s-field) bg-(--s-surface) px-3.5 text-[13px] font-semibold text-(--s-body) shadow-none max-[720px]:flex-1";
const PAGE_BUTTON =
  "grid h-(--s-h-md) min-w-10 cursor-pointer place-items-center rounded-xl border border-(--s-field) bg-(--s-surface) px-2.5 font-montserrat text-[13px] font-bold tabular-nums text-(--s-body) transition-colors duration-150 hover:border-(--s-outline-hover) disabled:cursor-not-allowed disabled:opacity-40";

/** The products number beside the title. */
export function ProductsTotal({ counts }: { counts: ProductsCounts }) {
  const locale = useLocale();
  const all = use(counts)?.all;
  return all === undefined ? null : formatNumber(all, locale);
}

export function ProductsTabCount({ counts, tab, on }: { counts: ProductsCounts; tab: ProductsTab; on: boolean }) {
  const locale = useLocale();
  const count = use(counts)?.[tab];
  return (
    <ProductsTabBadge tab={tab} on={on} count={count}>
      {count === undefined ? null : formatNumber(count, locale)}
    </ProductsTabBadge>
  );
}

/** A tab only for a store with products in it. */
export function TabWhenAny({ counts, tab, children }: { counts: ProductsCounts; tab: ProductsTab; children: ReactNode }) {
  return use(counts)?.[tab] ? children : null;
}

const ALL_CATEGORIES = "__all__";

/** `options` is null until the store's categories arrive: the same box, not open to a choice yet. */
export function CategorySelect({
  value,
  options,
  onChange,
}: {
  /** The filter in the URL, "" for all. */
  value: string;
  options: ProductsCategoryOption[] | null;
  onChange: (category: string) => void;
}) {
  const t = useTranslations("products.list");
  // A picked category has no name until the options arrive: "" shows the placeholder, not an empty box.
  const shown = value && options === null ? "" : value || ALL_CATEGORIES;
  return (
    <Select
      value={shown}
      onValueChange={(next) => onChange(next === ALL_CATEGORIES ? "" : next)}
      disabled={options === null}
    >
      <SelectTrigger className={cn(PILL_SELECT, "disabled:opacity-100")} aria-label={t("category")}>
        <SelectValue placeholder={t("category")} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL_CATEGORIES}>{t("allCategories")}</SelectItem>
        {options?.map((c) => (
          <SelectItem key={c.id} value={c.id}>
            {c.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function LoadedCategorySelect({ categories, ...props }: Omit<Parameters<typeof CategorySelect>[0], "options"> & { categories: ProductsCategories }) {
  return <CategorySelect {...props} options={use(categories)} />;
}

/** "Select all N", on the bulk bar, while some matching products aren't picked. */
export function SelectAllFiltered({
  list,
  selected,
  className,
  disabled,
  onClick,
}: {
  list: ProductsList;
  selected: number;
  className: string;
  disabled: boolean;
  onClick: () => void;
}) {
  const t = useTranslations("products.list");
  const total = use(list)?.total ?? 0;
  if (selected >= total) return null;
  return (
    <button type="button" className={className} disabled={disabled} onClick={onClick}>
      <CheckCheck aria-hidden />
      {t("selectAllFiltered", { count: total })}
    </button>
  );
}

/** The rows and the pager, or why there are none. */
export function ProductsResults({
  list,
  counts,
  size,
  view,
  selected,
  onSelectedIdsChange,
  onDelete,
  onClearFilters,
  onPage,
  onPageSize,
  isNavigating,
}: {
  list: ProductsList;
  counts: ProductsCounts;
  size: number;
  view: ProductsViewMode;
  selected: Set<string>;
  onSelectedIdsChange: Dispatch<SetStateAction<Set<string>>>;
  onDelete: (product: VendorProduct) => void;
  onClearFilters: () => void;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
  /** A filter or page change is loading: these rows stay until the next arrive. */
  isNavigating: boolean;
}) {
  const t = useTranslations("products.list");
  const locale = useLocale();
  const productsHref = useProductsHref();
  const loaded = use(list);
  const all = use(counts)?.all;
  if (!loaded) return <ProductsGridSkeleton />;

  const { products, total, page: currentPage, pages } = loaded;
  if (products.length === 0) {
    return all === 0 ? (
      <EmptyState
        icon={PackagePlus}
        image="/illustrations/empty/products.png"
        title={t("noProductsTitle")}
        description={t("noProductsDescription")}
        action={
          <Can to="products.add">
          <SellerButton asChild size="sm">
            {/* The first product opens in the same mode as the home setup card: AI when available (F-145a). */}
            <Link href={productsHref(FIRST_PRODUCT_PATH)}>
              <PlusIcon aria-hidden="true" />
              {t("addNew")}
            </Link>
          </SellerButton>
          </Can>
        }
      />
    ) : (
      <EmptyState
        icon={SearchX}
        title={t("emptyTitle")}
        description={t("emptyDescription")}
        action={
          <SellerButton variant="outline" size="sm" onClick={onClearFilters}>
            {t("clearFilters")}
          </SellerButton>
        }
      />
    );
  }

  const toggleSelected = (id: string, on: boolean) =>
    onSelectedIdsChange((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const rangeFrom = (currentPage - 1) * size + 1;
  const rangeTo = Math.min(currentPage * size, total);

  return (
    <>
      {view === "table" ? (
        <>
          <div className="max-[720px]:hidden">
            <VendorProductsTable
              products={products}
              rowIndexOffset={rangeFrom - 1}
              onDelete={onDelete}
              selectedIds={selected}
              onSelectedIdsChange={onSelectedIdsChange}
            />
          </div>
          {/* A phone gets rows, never a table to scroll sideways. */}
          <ul className="flex flex-col overflow-hidden rounded-(--s-r-row) border border-(--s-line) bg-(--s-surface) min-[721px]:hidden">
            {products.map((product) => (
              <ProductPhoneRow
                key={product.id}
                product={product}
                selected={selected.has(product.id)}
                onSelectedChange={(on) => toggleSelected(product.id, on)}
                onDelete={onDelete}
              />
            ))}
          </ul>
        </>
      ) : (
        <div
          aria-busy={isNavigating}
          className={cn(PRODUCTS_GRID, "transition-opacity", isNavigating && "opacity-60")}
        >
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              selected={selected.has(product.id)}
              selecting={selected.size > 0}
              onSelectedChange={(on) => toggleSelected(product.id, on)}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-(--s-muted)">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-montserrat tabular-nums">
            {t("range", {
              from: formatNumber(rangeFrom, locale),
              to: formatNumber(rangeTo, locale),
              total: formatNumber(total, locale),
            })}
          </span>
          <div className="flex items-center gap-2">
            <span>{t("perPage")}</span>
            <Select value={String(size)} onValueChange={(value) => onPageSize(Number(value))}>
              <SelectTrigger className="h-(--s-h-md) w-20 rounded-full border-(--s-field) bg-(--s-surface)" aria-label={t("perPage")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PRODUCTS_PAGE_SIZES.map((option) => (
                  <SelectItem key={option} value={String(option)}>
                    {formatNumber(option, locale)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        {pages > 1 && (
          <nav className="flex flex-wrap gap-1.5">
            <button
              type="button"
              className={PAGE_BUTTON}
              disabled={currentPage === 1}
              onClick={() => onPage(currentPage - 1)}
              aria-label={t("previousPage")}
            >
              <ChevronRight className="size-4 ltr:rotate-180" />
            </button>
            {pageList(currentPage, pages).map((p, i) =>
              p === "gap" ? (
                <span key={`gap-${i}`} className="grid h-(--s-h-md) min-w-6 place-items-center">
                  …
                </span>
              ) : (
                <button
                  key={p}
                  type="button"
                  className={cn(
                    PAGE_BUTTON,
                    p === currentPage && "border-(--s-solid) bg-(--s-solid) text-(--s-solid-fg) hover:border-(--s-solid)",
                  )}
                  onClick={() => onPage(p)}
                  aria-label={t("pageN", { page: p })}
                  aria-current={p === currentPage ? "page" : undefined}
                >
                  {formatNumber(p, locale)}
                </button>
              ),
            )}
            <button
              type="button"
              className={PAGE_BUTTON}
              disabled={currentPage === pages}
              onClick={() => onPage(currentPage + 1)}
              aria-label={t("nextPage")}
            >
              <ChevronLeft className="size-4 ltr:rotate-180" />
            </button>
          </nav>
        )}
      </div>
    </>
  );
}
