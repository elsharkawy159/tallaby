"use client";

import { useEffect, useMemo, useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, LoaderCircle, Search } from "lucide-react";

import { Input } from "@workspace/ui/components/input";
import { FIELD_CLASS } from "@/app/[locale]/(main)/stores/[storeId]/products/add/form-kit";
import { RemoteImage } from "@/components/media/remote-image";
import { CheckRow, IconButton, Modal, SellerButton, Tag } from "@/components/seller-ui";
import { useDebounce } from "@/hooks/use-debounce";
import { cn, getPublicUrl } from "@/lib/utils";
import type { SellerTaxonomyItem } from "./categories-brands.dto";
import { CategoryPicker } from "./category-picker.client";
import { listCategoryProducts, moveProductsToCategory } from "./category-products.server";
import { CATEGORY_PRODUCTS_PAGE_SIZE, MOVE_PRODUCTS_MAX, type CategoryProductRow, type CategoryProductsPage } from "./category-tree.dto";
import { categoryChoices } from "./category-tree-view.lib";
import { useTaxonomyError } from "./taxonomy-parts.client";
import { useProductStoreId } from "../_components/product-store.client";

/** `id` null: the products with no category. */
type Source = { id: string | null; label: string | null };

/** The products with no category, or one category's own: pick some and move them together. */
export function CategoryProductsDialog({
  source,
  items,
  onClose,
  onMoved,
}: {
  source: Source | null;
  items: SellerTaxonomyItem[];
  onClose: () => void;
  /** Reads the page's counts again. */
  onMoved: () => Promise<void>;
}) {
  const t = useTranslations("categoriesBrands.products");
  return (
    <Modal
      open={!!source}
      onOpenChange={(open) => !open && onClose()}
      title={source?.label ? t("titleIn", { name: source.label }) : t("title")}
      description={t("hint")}
      width={560}
    >
      {source && <ProductsPicker sourceId={source.id} items={items} onClose={onClose} onMoved={onMoved} />}
    </Modal>
  );
}

function ProductsPicker({
  sourceId,
  items,
  onClose,
  onMoved,
}: {
  sourceId: string | null;
  items: SellerTaxonomyItem[];
  onClose: () => void;
  onMoved: () => Promise<void>;
}) {
  const t = useTranslations("categoriesBrands.products");
  const locale = useLocale();
  const storeId = useProductStoreId();
  const showError = useTaxonomyError("category");
  const [query, setQuery] = useState("");
  const search = useDebounce(query.trim(), 250);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<CategoryProductsPage | null>(null);
  const [loading, setLoading] = useState(true);
  /** Bumped to read the list again after a move. */
  const [version, setVersion] = useState(0);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [targetId, setTargetId] = useState<string | null>(null);
  const [isMoving, startMoving] = useTransition();

  const choices = useMemo(
    () => categoryChoices(items, locale, sourceId ? new Set(items.filter((i) => i.id !== sourceId).map((i) => i.id)) : undefined),
    [items, locale, sourceId],
  );

  useEffect(() => {
    let live = true;
    setLoading(true);
    listCategoryProducts(storeId, { categoryId: sourceId, query: search, page })
      .catch(() => ({ success: false, error: "generic" }) as const)
      .then((result) => {
        if (!live) return;
        setLoading(false);
        if (!result.success) {
          showError(result.error);
          // Nothing to show yet: close instead of looking empty.
          if (data === null) onClose();
          return;
        }
        // The last page emptied (moved away): go back to the first.
        if (!result.data.products.length && page > 1) return setPage(1);
        setData(result.data);
      });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- showError and onClose are new each render, and a new answer isn't a reason to ask again
  }, [storeId, sourceId, search, page, version]);

  const shown = data?.products ?? [];
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / CATEGORY_PRODUCTS_PAGE_SIZE));
  const pageAllPicked = shown.length > 0 && shown.every((p) => picked.has(p.id));

  const pick = (ids: string[], on: boolean) => {
    const next = new Set(picked);
    for (const id of ids) {
      if (on) next.add(id);
      else next.delete(id);
    }
    if (next.size > MOVE_PRODUCTS_MAX) {
      toast.error(t("tooMany", { max: MOVE_PRODUCTS_MAX }));
      return;
    }
    setPicked(next);
  };

  const move = () =>
    startMoving(async () => {
      const result = await moveProductsToCategory(storeId, { productIds: [...picked], categoryId: targetId });
      setPicked(new Set());
      if (!result.success) {
        showError(result.error);
        setVersion((v) => v + 1);
        return;
      }
      toast.success(t("moved", { count: result.data.moved }));
      await onMoved();
      if (!search && result.data.moved >= (data?.total ?? 0)) return onClose();
      setVersion((v) => v + 1);
    });

  return (
    <>
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          maxLength={80}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
          placeholder={t("search")}
          aria-label={t("search")}
          className={cn(FIELD_CLASS, "ps-9")}
        />
      </div>

      {data === null ? (
        <p className="flex items-center justify-center gap-2 py-10 text-sm text-(--s-muted)">
          <LoaderCircle aria-hidden className="size-4 animate-spin" />
          {t("loading")}
        </p>
      ) : shown.length === 0 ? (
        <p className="py-10 text-center text-sm text-(--s-muted)">{search ? t("noMatches") : t("empty")}</p>
      ) : (
        <div className="space-y-2">
          <div className="flex min-h-(--s-h-sm) items-center justify-between gap-2 px-3.5">
            <CheckRow
              label={t("selectPage")}
              checked={pageAllPicked}
              disabled={isMoving}
              onChange={(e) =>
                pick(
                  shown.map((p) => p.id),
                  e.target.checked,
                )
              }
            />
            <span aria-live="polite" className="text-xs font-semibold text-(--s-muted)">
              {picked.size > 0 && t("picked", { count: picked.size })}
            </span>
          </div>
          <ul
            aria-busy={loading}
            className={cn(
              "max-h-[42dvh] divide-y divide-(--s-line-soft) overflow-y-auto rounded-(--s-r-row) border border-(--s-line) bg-(--s-surface)",
              loading && "opacity-60",
            )}
          >
            {shown.map((product) => (
              <ProductLine
                key={product.id}
                product={product}
                checked={picked.has(product.id)}
                disabled={isMoving}
                onChange={(on) => pick([product.id], on)}
              />
            ))}
          </ul>
          {pages > 1 && (
            <div className="flex items-center justify-center gap-2 text-xs text-(--s-muted)">
              <IconButton aria-label={t("previous")} disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}>
                <ChevronLeft className="rtl:rotate-180" />
              </IconButton>
              <span className="tabular-nums">{t("page", { page, pages })}</span>
              <IconButton aria-label={t("next")} disabled={page >= pages || loading} onClick={() => setPage(page + 1)}>
                <ChevronRight className="rtl:rotate-180" />
              </IconButton>
            </div>
          )}
        </div>
      )}

      <CategoryPicker
        label={t("moveTo")}
        // Taking products out of a category is a choice; from "no category" one must be picked.
        noneLabel={sourceId ? t("none") : undefined}
        placeholder={t("pickCategory")}
        choices={choices}
        value={targetId}
        onChange={setTargetId}
        disabled={isMoving}
      />
      <SellerButton onClick={move} disabled={isMoving || picked.size === 0 || (sourceId === null && targetId === null)}>
        {isMoving && <LoaderCircle className="animate-spin" />}
        {picked.size > 0 ? t("move", { count: picked.size }) : t("moveEmpty")}
      </SellerButton>
    </>
  );
}

function ProductLine({
  product,
  checked,
  disabled,
  onChange,
}: {
  product: CategoryProductRow;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  const t = useTranslations("categoriesBrands.products");
  const src = product.image ? getPublicUrl(product.image, "products") : "";
  return (
    <li>
      <label
        className={cn(
          "flex cursor-pointer items-center gap-3 px-3.5 py-2.5 transition-colors duration-150 hover:bg-(--s-tint)",
          checked && "bg-primary-soft",
        )}
      >
        <input
          type="checkbox"
          className="size-5 shrink-0 accent-(--s-primary)"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg border bg-muted">
          {src && <RemoteImage src={src} alt="" width={40} height={40} className="size-full object-cover" />}
        </span>
        <span className="line-clamp-2 min-w-0 flex-1 text-sm font-medium text-(--s-text)">{product.title || t("untitled")}</span>
        {product.status !== "active" && <Tag>{t("draft")}</Tag>}
      </label>
    </li>
  );
}
