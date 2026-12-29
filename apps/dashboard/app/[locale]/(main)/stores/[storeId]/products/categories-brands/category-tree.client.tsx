"use client";

import { useCan } from "@/lib/auth/can.client";
import { useCallback, useMemo, useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { ArrowDownAZ, ChevronsDownUp, ChevronsUpDown, FolderTree, ListPlus, PackageOpen, Plus, Search } from "lucide-react";

import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { BUTTON_CLASS, FIELD_CLASS, FieldHint, SMALL_BUTTON_CLASS, SectionCard } from "@/app/[locale]/(main)/stores/[storeId]/products/add/form-kit";
import { SellerButton, TextAction } from "@/components/seller-ui";
import { cn } from "@/lib/utils";
import { reorderTaxonomyItems } from "./categories-brands.server";
import { TAXONOMY_MAX_ITEMS, type SellerTaxonomyItem, type TaxonomyResult } from "./categories-brands.dto";
import { taxonomyLabel } from "./categories-brands.lib";
import { CategoryDeleteDialog } from "./category-delete-dialog.client";
import { CategoryPasteDialog } from "./category-paste-dialog.client";
import { CategoryProductsDialog } from "./category-products-dialog.client";
import { CategorySearchList, CategoryTreeList, type CategoryAction } from "./category-tree-list.client";
import { applyMove, pathLabels, placeLast, searchTree, sortTreeByLabel, stepMove, type TreeMove } from "./category-tree-view.lib";
import type { CategoryTreeData } from "./category-tree.dto";
import { loadCategoryTree, moveCategory } from "./category-tree.server";
import { AddItemDialog, EditItemDialog } from "./taxonomy-item-dialogs.client";
import { SortAzDialog, TaxonomyHeader, useTaxonomyError } from "./taxonomy-parts.client";
import { CategoryOrderDialog } from "../category-order/category-order.client";
import { useProductStoreId } from "../_components/product-store.client";

/** A list this short starts with its main categories open. */
const START_OPEN_MAX = 30;

/** The open window, with the category it is about. */
type OpenDialog =
  | { kind: "add"; parentId: string | null }
  | { kind: "paste" }
  | { kind: "sort" }
  | { kind: "edit" | "arrange" | "delete"; item: SellerTaxonomyItem }
  /** `item` null: the products with no category. */
  | { kind: "products"; item: SellerTaxonomyItem | null };

/** Products › Categories: the store's category tree, up to five levels (ROADMAP.md F-125). */
export function CategoryManager({ initial }: { initial: CategoryTreeData }) {
  const t = useTranslations("categoriesBrands");
  const locale = useLocale();
  // The page's store (the URL segment); the server checks it against the session again (F-87d).
  const storeId = useProductStoreId();
  const showError = useTaxonomyError("category");
  const [items, setItems] = useState(initial.items);
  const [noCategoryCount, setNoCategoryCount] = useState(initial.noCategoryCount);
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [isSaving, startSaving] = useTransition();

  const holders = useMemo(() => new Set(items.flatMap((i) => i.parentId ?? [])), [items]);
  const [open, setOpen] = useState<ReadonlySet<string>>(
    () => new Set(initial.items.length <= START_OPEN_MAX ? initial.items.filter((i) => !i.parentId).map((i) => i.id) : []),
  );
  const allOpen = [...holders].every((id) => open.has(id));
  const paths = useMemo(() => pathLabels(items, locale), [items, locale]);
  const filtering = query.trim().length > 0;
  const matches = useMemo(() => (filtering ? searchTree(items, query.trim()) : []), [items, query, filtering]);

  const toggle = useCallback((id: string) => {
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }, []);
  const openRow = (id: string | null) => {
    if (id) setOpen((current) => (current.has(id) ? current : new Set(current).add(id)));
  };
  const closeDialog = () => setDialog(null);

  /** The tree and counts as they are on the server now. */
  const refresh = async () => {
    const result = await loadCategoryTree(storeId);
    if (!result.success) return showError(result.error);
    setItems(result.data.items);
    setNoCategoryCount(result.data.noCategoryCount);
  };

  /** Shows the change now; if saving fails, puts the old list back and reads it again (it may have changed in another tab). */
  const save = useCallback(
    (next: SellerTaxonomyItem[], action: () => Promise<TaxonomyResult>, successMessage?: string) => {
      const previous = items;
      setItems(next);
      startSaving(async () => {
        const result = await action().catch((): TaxonomyResult => ({ success: false, error: "generic" }));
        if (result.success) {
          if (successMessage) toast.success(successMessage);
          return;
        }
        setItems(previous);
        showError(result.error);
        const fresh = await loadCategoryTree(storeId).catch(() => null);
        if (!fresh?.success) return;
        setItems(fresh.data.items);
        setNoCategoryCount(fresh.data.noCategoryCount);
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- showError only wraps the translations
    [items, storeId],
  );

  const onMove = useCallback(
    (move: TreeMove) => {
      save(applyMove(items, move), () => moveCategory(storeId, move));
      if (move.parentId) setOpen((current) => new Set(current).add(move.parentId!));
    },
    [items, save, storeId],
  );

  const onAction = useCallback(
    (action: CategoryAction, item: SellerTaxonomyItem) => {
      if (action === "addInside") return setDialog({ kind: "add", parentId: item.id });
      if (action === "up" || action === "down") {
        const move = isSaving ? null : stepMove(items, item.id, action === "up" ? -1 : 1);
        return move ? onMove(move) : undefined;
      }
      setDialog({ kind: action, item });
    },
    [isSaving, items, onMove],
  );

  const full = items.length >= TAXONOMY_MAX_ITEMS.category;
  const can = useCan();
  const canEdit = can("products.edit");
  const addButtons = (size: string, variant?: "outline") => can("products.add") && (
    <>
      <Button type="button" variant="neutral" className={size} onClick={() => setDialog({ kind: "paste" })} disabled={full}>
        <ListPlus className="size-4" />
        {t("paste.open")}
      </Button>
      <Button type="button" variant={variant} className={size} onClick={() => setDialog({ kind: "add", parentId: null })} disabled={full}>
        <Plus className="size-4" />
        {t("categories.add")}
      </Button>
    </>
  );
  const dialogItem = dialog && "item" in dialog ? dialog.item : null;

  return (
    <div className="flex flex-col gap-(--s-gap-page) max-[600px]:gap-3.5">
      <TaxonomyHeader kind="category" count={items.length} />

      {canEdit && noCategoryCount > 0 && items.length > 0 && (
        <section className="flex flex-wrap items-center gap-3 rounded-(--s-r-row) bg-accent-soft px-4 py-3 text-accent-ink">
          <PackageOpen aria-hidden className="size-5 shrink-0" />
          <p className="min-w-0 flex-1 basis-48 text-sm font-bold">{t("products.noCategory", { count: noCategoryCount })}</p>
          <SellerButton variant="solid" size="sm" onClick={() => setDialog({ kind: "products", item: null })}>
            {t("products.choose")}
          </SellerButton>
        </section>
      )}

      <SectionCard
        id="seller-categories"
        icon={FolderTree}
        title={t("categories.title")}
        description={t("categories.description")}
        action={items.length > 0 ? <div className="flex flex-wrap gap-2">{addButtons(SMALL_BUTTON_CLASS)}</div> : undefined}
      >
        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <Image src="/illustrations/empty/categories.png" alt="" aria-hidden width={120} height={120} className="size-[120px] select-none" />
            <p className="max-w-sm text-sm text-muted-foreground text-pretty">{t("categories.empty")}</p>
            <div className="flex flex-wrap justify-center gap-2">{addButtons(BUTTON_CLASS, "outline")}</div>
          </div>
        ) : (
          <div className="space-y-3">
            {items.length > 8 && (
              <div className="relative">
                <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("categories.filter")}
                  aria-label={t("categories.filter")}
                  className={cn(FIELD_CLASS, "ps-9")}
                />
              </div>
            )}
            {items.length > 1 && (
              <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
                <FieldHint className="min-w-0 flex-1 basis-56">{filtering ? t("tree.filteringHint") : canEdit && t("tree.dragHint")}</FieldHint>
                {!filtering && holders.size > 0 && (
                  <TextAction onClick={() => setOpen(allOpen ? new Set() : new Set(holders))}>
                    {allOpen ? <ChevronsDownUp aria-hidden /> : <ChevronsUpDown aria-hidden />}
                    {t(allOpen ? "tree.closeAll" : "tree.openAll")}
                  </TextAction>
                )}
                {canEdit && (
                  <TextAction onClick={() => setDialog({ kind: "sort" })} disabled={isSaving}>
                    <ArrowDownAZ aria-hidden />
                    {t("sortAz")}
                  </TextAction>
                )}
              </div>
            )}
            {filtering ? (
              <CategorySearchList matches={matches} items={items} paths={paths} onAction={onAction} />
            ) : (
              <CategoryTreeList
                items={items}
                open={open}
                onToggle={toggle}
                onMove={onMove}
                onAction={onAction}
                disabled={!canEdit || isSaving || items.length < 2}
              />
            )}
          </div>
        )}
      </SectionCard>

      <AddItemDialog
        kind="category"
        open={dialog?.kind === "add"}
        onOpenChange={(next) => !next && closeDialog()}
        items={items}
        initialParentId={dialog?.kind === "add" ? dialog.parentId : null}
        onAdded={(item) => {
          setItems((current) => placeLast(current, item));
          openRow(item.parentId);
        }}
      />
      <EditItemDialog
        kind="category"
        item={dialog?.kind === "edit" ? dialogItem : null}
        items={items}
        onClose={closeDialog}
        onSaved={({ parentId, ...patch }) => {
          setItems((current) => {
            const saved = current.map((i) => (i.id === patch.id ? { ...i, ...patch } : i));
            const item = saved.find((i) => i.id === patch.id);
            // In a new place it goes last, as on the server.
            return parentId === undefined || !item ? saved : placeLast(saved, { ...item, parentId });
          });
          openRow(parentId ?? null);
        }}
      />
      <CategoryOrderDialog
        category={dialog?.kind === "arrange" && dialogItem ? { id: dialogItem.id, label: taxonomyLabel(dialogItem, locale) } : null}
        onClose={closeDialog}
      />
      <CategoryPasteDialog
        open={dialog?.kind === "paste"}
        items={items}
        onClose={closeDialog}
        onAdded={async (parentId) => {
          await refresh();
          openRow(parentId);
        }}
      />
      <CategoryProductsDialog
        source={dialog?.kind === "products" ? { id: dialogItem?.id ?? null, label: dialogItem ? taxonomyLabel(dialogItem, locale) : null } : null}
        items={items}
        onClose={closeDialog}
        onMoved={refresh}
      />
      <CategoryDeleteDialog item={dialog?.kind === "delete" ? dialogItem : null} items={items} onClose={closeDialog} onDeleted={refresh} />
      <SortAzDialog
        open={dialog?.kind === "sort"}
        onOpenChange={(next) => !next && closeDialog()}
        onConfirm={() => {
          const sorted = sortTreeByLabel(items, locale);
          setQuery("");
          save(
            sorted,
            () =>
              reorderTaxonomyItems(
                storeId,
                "category",
                sorted.map((i) => i.id),
              ),
            t("sorted"),
          );
        }}
      />
    </div>
  );
}
