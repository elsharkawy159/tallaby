"use client";

import { Can } from "@/lib/auth/can.client";
import { Link, useRouter } from "@/i18n/navigation";
import { Suspense, useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useTransition } from "@/hooks/use-transition";
import { toast } from "sonner";
import { announceStoreLive } from "@/app/[locale]/(main)/_components/store-live.lib";
import { useTranslations } from "next-intl";
import {
  Eye,
  EyeOff,
  LayoutGrid,
  List,
  PencilLine,
  PlusIcon,
  Search,
  Share2,
  Trash2,
  Weight,
  X,
} from "lucide-react";
import { SellerButton } from "@/components/seller-ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import { cn } from "@workspace/ui/lib/utils";
import { ConfirmActionDialog } from "@/components/layout/confirm-action-dialog.client";
import { BulkEditDialog, BulkEditUndoBar, type BulkEditUndo } from "../bulk-edit/bulk-edit.client";
import { ShareCatalogDialog } from "@/app/[locale]/(main)/marketing/catalog/catalog-share.client";
import { runOnProducts } from "@/lib/products/run-on-products.lib";
import { ImportExportButton } from "./import-export-button.client";
import { SetWeightDialog } from "./set-weight-dialog.client";
import { bulkSetPublishedAction, listFilteredProductIdsAction } from "./products-list.server";
import {
  PRODUCTS_PAGE_SIZE_COOKIE,
  PRODUCTS_SORTS,
  PRODUCTS_TABS,
  productsListHref,
  type ProductsListFilters,
  type ProductsSort,
  type ProductsTab,
  type ProductsViewMode,
} from "./products-view.lib";
import { useProductStoreId, useProductsHref } from "./product-store.client";
import { useTrashProducts } from "./use-trash-products.client";
import {
  PRODUCTS_SEARCH_BOX,
  PRODUCTS_TABS_ROW,
  PRODUCTS_TOOLBAR,
  ProductsGridSkeleton,
  ProductsHeader,
  ProductsTabBadge,
  productsTabClass,
} from "./products-frame";
import {
  CategorySelect,
  LoadedCategorySelect,
  PILL_SELECT,
  ProductsResults,
  ProductsTabCount,
  ProductsTotal,
  SelectAllFiltered,
  TabWhenAny,
  type ProductsCategories,
  type ProductsCounts,
  type ProductsList,
} from "./vendor-products-results.client";

export type VendorProduct = {
  id: string;
  title: string;
  slug?: string | null;
  /** The product page on the seller's own store (custom domain, else subdomain). */
  storeUrl?: string | null;
  sku?: string | null;
  description?: string | null;
  images?: string[] | null;
  status: "draft" | "pending" | "active" | "rejected";
  condition?: string | null;
  isFeatured?: boolean | null;
  quantity?: number | null;
  /** False: unlimited stock (0138, F-51). */
  trackStock?: boolean | null;
  /** A bundle (0188, F-07f): its stock comes from its items, so the list shows "Bundle", not "Unlimited". */
  isBundle?: boolean | null;
  basePrice?: string | number | null;
  salePrice?: string | number | null;
  brand?: { name: string } | null;
  category?: { name: string | null } | null;
  averageRating?: number | null;
  reviewCount?: number | null;
};

const noViewUpdates = () => () => {};
function readSavedView(): ProductsViewMode | null {
  try {
    const saved = localStorage.getItem(VIEW_STORAGE_KEY);
    return saved === "grid" || saved === "table" ? saved : null;
  } catch {
    return null;
  }
}

const VIEW_STORAGE_KEY = "tl-prod-view";
const SEARCH_DEBOUNCE_MS = 300;
const BULK_BUTTON =
  "inline-flex h-(--s-h-sm) shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-[#c6d8dc] transition-colors duration-150 hover:bg-white/10 hover:text-white disabled:opacity-50 max-[600px]:h-10 [&_svg]:size-[15px]";

/**
 * The live products page. `filters` come from the URL, so the title, tabs and
 * toolbar work at once; the promises are the database reads
 * (vendor-products.data.tsx), each filling its own place when it is ready.
 */
export function VendorProductsSection({
  filters,
  counts,
  categories,
  list,
}: {
  filters: ProductsListFilters;
  counts: ProductsCounts;
  categories: ProductsCategories;
  list: ProductsList;
}) {
  const t = useTranslations("products.list");
  const productStoreId = useProductStoreId();
  const productsHref = useProductsHref();
  const router = useRouter();

  // The saved view is read after hydration, so the server and first client render agree.
  const [chosenView, setView] = useState<ProductsViewMode | null>(null);
  const savedView = useSyncExternalStore(noViewUpdates, readSavedView, () => null);
  const view = chosenView ?? savedView ?? "grid";
  // The typed search; the URL follows it after a short pause.
  const [query, setQuery] = useState(filters.q);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [deleting, setDeleting] = useState<VendorProduct | null>(null);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  /** How many of the selected products a running bulk action has done. */
  const [bulkDone, setBulkDone] = useState<number | null>(null);
  const trash = useTrashProducts();
  // Bulk edit (F-24b): the dialog, and the Undo of the last edit (10 minutes).
  const [bulkEditing, setBulkEditing] = useState(false);
  const [bulkUndo, setBulkUndo] = useState<BulkEditUndo | null>(null);
  // Shareable catalog of the picked products (F-11c).
  const [sharing, setSharing] = useState(false);
  // "Set weight" on the picked products (F-150f).
  const [settingWeight, setSettingWeight] = useState(false);
  const clearBulkUndo = useCallback(() => setBulkUndo(null), []);
  const [isPending, startTransition] = useTransition();
  // A filter or page change: the current rows stay on screen until the next arrive.
  const [isNavigating, startNavigation] = useTransition();

  const navigate = useCallback(
    (over: Partial<ProductsListFilters>, options?: { replace?: boolean }) => {
      const href = productsListHref(productStoreId, { ...filters, ...over });
      startNavigation(() => {
        if (options?.replace) router.replace(href, { scroll: false });
        else router.push(href, { scroll: false });
      });
    },
    [filters, router, productStoreId],
  );

  // Filters change what is on screen, so a selection made before would be hidden.
  const applyFilter = (over: Partial<ProductsListFilters>) => {
    setSelected(new Set());
    navigate({ ...over, page: 1 });
  };

  // Typing searches after a short pause. Back and forward restore the box.
  const [lastPushedQuery, setLastPushedQuery] = useState(filters.q);
  const [seenQuery, setSeenQuery] = useState(filters.q);
  if (filters.q !== seenQuery) {
    setSeenQuery(filters.q);
    if (filters.q !== lastPushedQuery) {
      setLastPushedQuery(filters.q);
      setQuery(filters.q);
    }
  }
  useEffect(() => {
    const next = query.trim();
    if (next === lastPushedQuery) return;
    const timer = setTimeout(() => {
      setLastPushedQuery(next);
      setSelected(new Set());
      navigate({ q: next, page: 1 }, { replace: true });
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query, lastPushedQuery, navigate]);

  const changeView = (next: ProductsViewMode) => {
    setView(next);
    setSelected(new Set());
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, next);
    } catch {}
  };

  const clearFilters = () => {
    setQuery("");
    setLastPushedQuery("");
    applyFilter({ tab: "all", q: "", category: "" });
  };

  const goToPage = (next: number) => {
    navigate({ page: next });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const changePageSize = (size: number) => {
    // Remembered for next time, so the sidebar link keeps the seller's choice.
    document.cookie = `${PRODUCTS_PAGE_SIZE_COOKIE}=${size}; path=/; max-age=31536000; samesite=lax`;
    navigate({ size, page: 1 });
  };

  const selectAllFiltered = () => {
    startTransition(async () => {
      const res = await listFilteredProductIdsAction(productStoreId, filters);
      if (res.success) setSelected(new Set(res.ids));
      else toast.error(t("selectAllFailed"));
    });
  };

  // What a failed request left undone stays selected, so one more press finishes it.
  const bulkPublish = (published: boolean) => {
    setBulkDone(0);
    startTransition(async () => {
      const { results, unsent } = await runOnProducts([...selected], (part) => bulkSetPublishedAction(productStoreId, part, published), setBulkDone);
      const done = results.reduce((sum, res) => sum + res.done, 0);
      const failed = results.reduce((sum, res) => sum + res.failed, unsent.length);
      if (failed > 0) toast.error(t("bulkPublishFailed", { count: failed }));
      if (done > 0) toast.success(t(published ? "bulkPublished" : "bulkDrafted", { count: done }));
      for (const { live } of results) announceStoreLive(live);
      setBulkDone(null);
      setSelected(new Set(unsent));
      router.refresh();
    });
  };

  const confirmDelete = () => {
    if (bulkDeleting) {
      setBulkDone(0);
      startTransition(async () => {
        const unsent = await trash([...selected], { onProgress: setBulkDone });
        setBulkDone(null);
        setBulkDeleting(false);
        setSelected(new Set(unsent));
      });
      return;
    }
    if (!deleting) return;
    startTransition(async () => {
      const unsent = await trash([deleting.id], { title: deleting.title });
      if (unsent.length === 0) setDeleting(null);
    });
  };

  const tabButton = (key: ProductsTab) => {
    const on = filters.tab === key;
    return (
      <button
        key={key}
        type="button"
        role="tab"
        aria-selected={on}
        onClick={() => applyFilter({ tab: key })}
        className={productsTabClass(on)}
      >
        {t(`tabs.${key}`)}
        <Suspense fallback={<ProductsTabBadge tab={key} on={on} />}>
          <ProductsTabCount counts={counts} tab={key} on={on} />
        </Suspense>
      </button>
    );
  };
  const categoryFilter = { value: filters.category, onChange: (category: string) => applyFilter({ category }) };

  return (
    <div className="flex flex-col gap-4">
      <ProductsHeader
        count={
          <Suspense fallback={null}>
            <ProductsTotal counts={counts} />
          </Suspense>
        }
        actions={
          <>
            <ImportExportButton filters={filters} />
            <Can to="products.add">
              <SellerButton asChild>
                <Link href={productsHref("/add")} data-sui-button="amber">
                  <PlusIcon aria-hidden="true" />
                  {t("addNew")}
                </Link>
              </SellerButton>
            </Can>
          </>
        }
      />

      {/* Status tabs */}
      <div className={PRODUCTS_TABS_ROW} role="tablist" aria-label={t("columns.status")}>
        {PRODUCTS_TABS.map((key) =>
          // Bundles (F-07f) and No weight (F-150f): only while the store has some, or while the tab is open.
          (key === "bundles" || key === "noWeight") && filters.tab !== key ? (
            <Suspense key={key} fallback={null}>
              <TabWhenAny counts={counts} tab={key}>
                {tabButton(key)}
              </TabWhenAny>
            </Suspense>
          ) : (
            tabButton(key)
          ),
        )}
      </div>

      {/* Toolbar */}
      <div className={PRODUCTS_TOOLBAR}>
        <label className={PRODUCTS_SEARCH_BOX}>
          <Search className="size-4 shrink-0" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchLabel")}
            className="min-w-0 flex-1 bg-transparent text-(length:--s-fs-md) text-(--s-text) outline-none placeholder:text-(--s-placeholder)"
          />
        </label>
        <Suspense fallback={<CategorySelect {...categoryFilter} options={null} />}>
          <LoadedCategorySelect {...categoryFilter} categories={categories} />
        </Suspense>
        <Select
          value={filters.sort}
          onValueChange={(value) => navigate({ sort: value as ProductsSort, page: 1 })}
        >
          <SelectTrigger className={PILL_SELECT} aria-label={t("sortLabel")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PRODUCTS_SORTS.map((key) => (
              <SelectItem key={key} value={key}>
                {t(`sort.${key}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div
          className="ms-auto inline-flex rounded-full border border-(--s-field) bg-(--s-surface) p-[3px] max-[720px]:ms-0"
          role="group"
          aria-label={t("viewLabel")}
        >
          {(
            [
              ["grid", LayoutGrid, t("gridView")],
              ["table", List, t("tableView")],
            ] as const
          ).map(([mode, Icon, label]) => (
            <button
              key={mode}
              type="button"
              title={label}
              aria-label={label}
              aria-pressed={view === mode}
              onClick={() => changeView(mode)}
              className={cn(
                "grid h-[calc(var(--s-h-control)-8px)] w-9 cursor-pointer place-items-center rounded-full text-(--s-subtle) transition-colors duration-150 hover:text-(--s-ink) max-[600px]:h-10 max-[600px]:w-10",
                view === mode && "bg-primary-soft text-primary-ink hover:text-primary-ink",
              )}
            >
              <Icon className="size-4" />
            </button>
          ))}
        </div>
      </div>

      {bulkUndo && <BulkEditUndoBar undo={bulkUndo} onClear={clearBulkUndo} />}

      <Suspense fallback={<ProductsGridSkeleton />}>
        <ProductsResults
          list={list}
          counts={counts}
          size={filters.size}
          view={view}
          selected={selected}
          onSelectedIdsChange={setSelected}
          onDelete={setDeleting}
          onClearFilters={clearFilters}
          onPage={goToPage}
          onPageSize={changePageSize}
          isNavigating={isNavigating}
        />
      </Suspense>

      {/* Bulk actions float over both views, like the design's selection bar. */}
      {selected.size > 0 && (
        <div
          data-save-bar
          data-open
          className="fixed bottom-5 left-1/2 z-40 flex max-w-[calc(100vw-20px)] -translate-x-1/2 items-center gap-1 overflow-x-auto whitespace-nowrap rounded-full bg-(--tallaby-teal-900) p-2 text-white shadow-(--s-shadow-bar) [scrollbar-width:none] max-[720px]:inset-x-2.5 max-[720px]:max-w-none max-[720px]:translate-x-0"
        >
          <span className="px-3 text-(length:--s-fs-md) font-bold" role="status">
            {bulkDone === null ? t("selected", { count: selected.size }) : t("bulkProgress", { done: bulkDone, total: selected.size })}
          </span>
          <Suspense fallback={null}>
            <SelectAllFiltered list={list} selected={selected.size} className={BULK_BUTTON} disabled={isPending} onClick={selectAllFiltered} />
          </Suspense>
          {(
            [
              ["products.edit", PencilLine, t("bulkEdit"), () => setBulkEditing(true)],
              ["products.edit", Weight, t("setWeight.button"), () => setSettingWeight(true)],
              ["marketing.add", Share2, t("shareCatalog"), () => setSharing(true)],
              ["products.edit", Eye, t("bulkPublish"), () => bulkPublish(true)],
              ["products.edit", EyeOff, t("bulkDraft"), () => bulkPublish(false)],
            ] as const
          ).map(([permission, Icon, label, onClick]) => (
            <Can key={label} to={permission}>
              <button type="button" className={BULK_BUTTON} disabled={isPending} onClick={onClick}>
                <Icon aria-hidden />
                {label}
              </button>
            </Can>
          ))}
          <Can to="products.delete">
            <button type="button" className={cn(BULK_BUTTON, "text-[#fca5a5]")} disabled={isPending} onClick={() => setBulkDeleting(true)}>
              <Trash2 aria-hidden />
              {t("delete")}
            </button>
          </Can>
          <button type="button" className={BULK_BUTTON} disabled={isPending} onClick={() => setSelected(new Set())} aria-label={t("clearSelection")}>
            <X aria-hidden />
          </button>
        </div>
      )}

      <ConfirmActionDialog
        open={deleting !== null || bulkDeleting}
        onOpenChange={(open) => {
          if (open) return;
          setDeleting(null);
          setBulkDeleting(false);
        }}
        title={
          bulkDeleting
            ? t("bulkDeleteTitle", { count: selected.size })
            : t("deleteTitle", { title: deleting?.title ?? "" })
        }
        description={t("deleteDescription")}
        confirmLabel={bulkDone === null ? t("delete") : t("bulkProgress", { done: bulkDone, total: selected.size })}
        destructive
        pending={isPending}
        onConfirm={confirmDelete}
      />

      <ShareCatalogDialog open={sharing} onOpenChange={setSharing} productIds={[...selected]} />

      <SetWeightDialog
        open={settingWeight}
        onOpenChange={setSettingWeight}
        ids={[...selected]}
        onApplied={() => {
          setSelected(new Set());
          router.refresh();
        }}
      />

      <BulkEditDialog
        open={bulkEditing}
        onOpenChange={setBulkEditing}
        ids={[...selected]}
        onApplied={(undo) => {
          setBulkUndo(undo);
          setSelected(new Set());
          router.refresh();
        }}
      />
    </div>
  );
}
