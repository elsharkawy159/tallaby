"use client";

import { useCan } from "@/lib/auth/can.client";
import { useMemo, useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { ArrowDownAZ, GripVertical, LoaderCircle, Pencil, Plus, Search, Tag, Trash2 } from "lucide-react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog";
import { BUTTON_CLASS, FIELD_CLASS, FieldHint, SMALL_BUTTON_CLASS, SectionCard } from "@/app/[locale]/(main)/stores/[storeId]/products/add/form-kit";
import { cn } from "@/lib/utils";
import { deleteTaxonomyItem, reorderTaxonomyItems } from "./categories-brands.server";
import { TAXONOMY_MAX_ITEMS, type SellerTaxonomyItem } from "./categories-brands.dto";
import { sortTaxonomyByLabel, taxonomyLabel } from "./categories-brands.lib";
import { AddItemDialog, EditItemDialog } from "./taxonomy-item-dialogs.client";
import { ItemImage, SortAzDialog, TaxonomyHeader, useTaxonomyError } from "./taxonomy-parts.client";
import { useProductStoreId } from "../_components/product-store.client";

/** Products › Brands: the store's own brand list, flat. Categories are a tree: category-tree.client.tsx. */
export function BrandManager({ initialItems }: { initialItems: SellerTaxonomyItem[] }) {
  const t = useTranslations("categoriesBrands");
  const locale = useLocale();
  const [items, setItems] = useState(initialItems);
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<SellerTaxonomyItem | null>(null);
  const [removing, setRemoving] = useState<SellerTaxonomyItem | null>(null);
  const [confirmSort, setConfirmSort] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [isOrdering, startOrdering] = useTransition();
  const showError = useTaxonomyError("brand");
  // The page's store (the URL segment); the server checks it against the session again (F-87d).
  const storeId = useProductStoreId();
  const filtering = query.trim().length > 0;

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((i) => i.name.toLowerCase().includes(q) || i.nameAr?.toLowerCase().includes(q));
  }, [items, query]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  /** Show the new order now; put the old one back if saving fails. */
  const saveOrder = (next: SellerTaxonomyItem[], successMessage?: string) => {
    const previous = items;
    setItems(next);
    startOrdering(async () => {
      const result = await reorderTaxonomyItems(
        storeId,
        "brand",
        next.map((i) => i.id),
      );
      if (!result.success) {
        setItems(previous);
        return showError(result.error);
      }
      if (successMessage) toast.success(successMessage);
    }, () => setItems(previous));
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const from = items.findIndex((i) => i.id === active.id);
    const to = items.findIndex((i) => i.id === over?.id);
    if (from >= 0 && to >= 0 && from !== to) saveOrder(arrayMove(items, from, to));
  };

  const confirmDelete = () => {
    const item = removing;
    if (!item) return;
    startTransition(async () => {
      const result = await deleteTaxonomyItem(storeId, "brand", item.id);
      if (!result.success) return showError(result.error);
      setItems((current) => current.filter((i) => i.id !== item.id));
      setRemoving(null);
      toast.success(t("deleted"));
    });
  };

  const can = useCan();
  const canAdd = can("products.add");
  const canEdit = can("products.edit");

  return (
    <div className="flex flex-col gap-(--s-gap-page) max-[600px]:gap-3.5">
      <TaxonomyHeader kind="brand" count={items.length} />
      <SectionCard
        id="seller-brands"
        icon={Tag}
        title={t("brands.title")}
        description={t("brands.description")}
        action={
          <div className="flex flex-wrap gap-2">
            {canEdit && items.length > 1 && (
              <Button
                type="button"
                size="sm"
                variant="neutral"
                className={SMALL_BUTTON_CLASS}
                onClick={() => setConfirmSort(true)}
                disabled={isOrdering}
              >
                <ArrowDownAZ className="size-4" />
                {t("sortAz")}
              </Button>
            )}
            {canAdd && (
              <Button
                type="button"
                size="sm"
                className={SMALL_BUTTON_CLASS}
                onClick={() => setAdding(true)}
                disabled={items.length >= TAXONOMY_MAX_ITEMS.brand}
              >
                <Plus className="size-4" />
                {t("brands.add")}
              </Button>
            )}
          </div>
        }
      >
        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <Image src="/illustrations/empty/brands.png" alt="" aria-hidden width={120} height={120} className="size-[120px] select-none" />
            <p className="max-w-sm text-sm text-muted-foreground text-pretty">{t("brands.empty")}</p>
            {canAdd && (
              <Button type="button" variant="outline" className={BUTTON_CLASS} onClick={() => setAdding(true)}>
                <Plus className="size-4" />
                {t("brands.add")}
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {items.length > 8 && (
              <div className="relative">
                <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("brands.filter")}
                  className={cn(FIELD_CLASS, "ps-9")}
                />
              </div>
            )}
            {canEdit && items.length > 1 && <FieldHint>{filtering ? t("filteringHint") : t("reorderHint")}</FieldHint>}
            <DndContext id="taxonomy-brand" sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
              <SortableContext items={shown.map((i) => i.id)} strategy={verticalListSortingStrategy}>
                <ul className="divide-y divide-(--s-line-soft) overflow-hidden rounded-(--s-r-row) border border-(--s-line) bg-(--s-surface)">
                  {shown.map((item) => (
                    <SortableRow
                      key={item.id}
                      id={item.id}
                      disabled={!canEdit || filtering || isOrdering || items.length < 2}
                      handleLabel={t("dragHandle", { name: taxonomyLabel(item, locale) })}
                    >
                      <ItemImage kind="brand" item={item} />
                      {/* On a phone the actions take their own line, or the name is cut to a letter or two. */}
                      <div className="min-w-0 flex-1 max-[480px]:basis-[calc(100%-116px)]">
                        <p className="truncate text-sm font-medium">{taxonomyLabel(item, locale)}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {t("productCount", { count: item.productCount })}
                          {item.sourceId ? ` · ${t("fromPack")}` : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3 max-[480px]:w-full max-[480px]:justify-end">
                        {canEdit && (
                          <Button type="button" variant="ghost" size="icon" onClick={() => setEditing(item)} aria-label={t("edit")}>
                            <Pencil className="size-4" />
                          </Button>
                        )}
                        {can("products.delete") && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="text-destructive hover:text-destructive"
                            onClick={() => setRemoving(item)}
                            aria-label={t("delete")}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        )}
                      </div>
                    </SortableRow>
                  ))}
                  {shown.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted-foreground">{t("noMatches")}</li>}
                </ul>
              </SortableContext>
            </DndContext>
          </div>
        )}

        <AddItemDialog
          kind="brand"
          open={adding}
          onOpenChange={setAdding}
          items={items}
          onAdded={(item) => setItems((current) => [...current, item])}
        />
        <EditItemDialog
          kind="brand"
          item={editing}
          items={items}
          onClose={() => setEditing(null)}
          onSaved={({ parentId: _parentId, ...patch }) => setItems((current) => current.map((i) => (i.id === patch.id ? { ...i, ...patch } : i)))}
        />
        <SortAzDialog
          open={confirmSort}
          onOpenChange={setConfirmSort}
          onConfirm={() => {
            setQuery("");
            saveOrder(sortTaxonomyByLabel(items, locale), t("sorted"));
          }}
        />
        <AlertDialog open={!!removing} onOpenChange={(open) => !open && setRemoving(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("deleteTitle", { name: removing ? taxonomyLabel(removing, locale) : "" })}</AlertDialogTitle>
              <AlertDialogDescription>{t("deleteBody", { count: removing?.ownProductCount ?? 0 })}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isPending}>{t("cancel")}</AlertDialogCancel>
              <AlertDialogAction
                onClick={(e) => {
                  e.preventDefault();
                  confirmDelete();
                }}
                disabled={isPending}
                className="bg-destructive text-white hover:bg-destructive/90"
              >
                {isPending && <LoaderCircle className="size-4 animate-spin" />}
                {t("delete")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SectionCard>
    </div>
  );
}

/** A list row that can be dragged by its handle (pointer or keyboard). */
function SortableRow({ id, disabled, handleLabel, children }: { id: string; disabled: boolean; handleLabel: string; children: React.ReactNode }) {
  const { setNodeRef, setActivatorNodeRef, listeners, attributes, transform, transition, isDragging } = useSortable({
    id,
    disabled,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn("bg-(--s-surface)", isDragging && "relative z-10 rounded-xl shadow-(--s-shadow-menu)")}
    >
      <div className="flex items-center gap-3 px-3.5 py-3 transition-colors duration-150 hover:bg-(--s-tint) max-[480px]:flex-wrap">
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          disabled={disabled}
          aria-label={handleLabel}
          className="-ms-1 flex size-10 shrink-0 touch-none items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring enabled:cursor-grab enabled:active:cursor-grabbing disabled:opacity-40"
        >
          <GripVertical className="size-4" />
        </button>
        {children}
      </div>
    </li>
  );
}
