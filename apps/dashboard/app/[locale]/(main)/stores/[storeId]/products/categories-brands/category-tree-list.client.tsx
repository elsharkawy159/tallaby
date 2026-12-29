"use client";

import { useCan } from "@/lib/auth/can.client";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, ChevronRight, Ellipsis, FolderInput, GripVertical, ListOrdered, Pencil, Plus, Trash2 } from "lucide-react";
import { DndContext, DragOverlay, PointerSensor, useDraggable, useSensor, useSensors, type DragMoveEvent, type DragStartEvent } from "@dnd-kit/core";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { MAX_CATEGORY_DEPTH } from "@workspace/lib/store-sites/category-tree";
import { IconButton } from "@/components/seller-ui";
import { cn } from "@/lib/utils";
import type { SellerTaxonomyItem } from "./categories-brands.dto";
import { taxonomyLabel } from "./categories-brands.lib";
import { isSamePlace, legalParents, projectDrop, treeRows, type DropTarget, type TreeMove, type TreeRowData } from "./category-tree-view.lib";
import { ItemImage } from "./taxonomy-parts.client";

/** What a row's buttons and menu ask for. */
export type CategoryAction = "addInside" | "edit" | "arrange" | "products" | "up" | "down" | "delete";
export type OnCategoryAction = (action: CategoryAction, item: SellerTaxonomyItem) => void;

/** How far the pointer moves sideways for one level. */
const DRAG_STEP = 24;

type Row = TreeRowData<SellerTaxonomyItem>;

/**
 * The category tree (ROADMAP.md F-125). Only open branches are rendered. A row
 * is dragged by its handle with everything inside it; nothing moves until the
 * drop, a line shows where it would land: up and down picks the place,
 * sideways the level, and only places allowed by the five-level rule show.
 * Without a pointer: "Move up" / "Move down" in the row's menu and "Inside" in
 * the edit window.
 *
 * Built for 1,000 open rows: the list is one draggable (the pressed handle says
 * which row), the row under the pointer is found by its place on screen, and a
 * row renders again only when the line reaches or leaves it.
 */
export function CategoryTreeList({
  items,
  open,
  onToggle,
  onMove,
  onAction,
  disabled,
}: {
  items: SellerTaxonomyItem[];
  open: ReadonlySet<string>;
  onToggle: (id: string) => void;
  onMove: (move: TreeMove) => void;
  onAction: OnCategoryAction;
  /** No dragging while a move is being saved. */
  disabled: boolean;
}) {
  const locale = useLocale();
  const rtl = locale === "ar";
  const [dragId, setDragId] = useState<string | null>(null);
  const [target, setTarget] = useState<DropTarget | null>(null);
  const rows = useMemo(() => treeRows(items, open, dragId), [items, open, dragId]);
  const legal = useMemo(() => (dragId ? legalParents(items, dragId) : null), [items, dragId]);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const dragged = dragId ? rows.find((r) => r.item.id === dragId) : undefined;
  const listRef = useRef<HTMLUListElement>(null);
  /** Where the pointer is on screen. */
  const pointerY = useRef(0);

  // The newest handler behind a function that never changes, so a save doesn't render every row again.
  const latestAction = useRef(onAction);
  useEffect(() => {
    latestAction.current = onAction;
  }, [onAction]);
  const act = useCallback<OnCategoryAction>((action, item) => latestAction.current(action, item), []);

  useEffect(() => {
    if (!dragId) return;
    const track = (event: PointerEvent) => {
      pointerY.current = event.clientY;
    };
    window.addEventListener("pointermove", track, true);
    return () => window.removeEventListener("pointermove", track, true);
  }, [dragId]);

  const stop = () => {
    setDragId(null);
    setTarget(null);
  };

  const onDragStart = ({ activatorEvent }: DragStartEvent) => {
    pointerY.current = (activatorEvent as PointerEvent).clientY;
    setDragId((activatorEvent.target as Element).closest<HTMLElement>("[data-row-id]")?.dataset.rowId ?? null);
  };

  const onDragMove = ({ delta }: DragMoveEvent) => {
    const over = listRef.current && rowAt(listRef.current, pointerY.current);
    const overId = over && rows[over.index]?.item.id;
    if (!dragged || !legal || !overId) return setTarget(null);
    const depth = dragged.depth + Math.round((rtl ? -delta.x : delta.x) / DRAG_STEP);
    const next = projectDrop(items, rows, dragged.item.id, { overId, below: over.below, depth }, legal);
    setTarget((current) =>
      current && next && current.afterId === next.afterId && current.depth === next.depth && current.parentId === next.parentId ? current : next,
    );
  };

  const onDragEnd = () => {
    stop();
    if (target && !isSamePlace(items, target)) onMove({ id: target.id, parentId: target.parentId, orderedIds: target.orderedIds });
  };

  return (
    <DndContext
      id="category-tree"
      sensors={sensors}
      autoScroll={{ threshold: { x: 0, y: 0.15 } }}
      onDragStart={onDragStart}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
      onDragCancel={stop}
    >
      <DraggableRows listRef={listRef} disabled={disabled}>
        {rows.map(({ item, depth, childCount }, index) => (
          <TreeRow
            key={item.id}
            item={item}
            depth={depth}
            childCount={childCount}
            open={open.has(item.id) && item.id !== dragId}
            locale={locale}
            dragging={item.id === dragId}
            lineAbove={index === 0 && target?.afterId === null ? target.depth : null}
            lineBelow={target?.afterId === item.id ? target.depth : null}
            onToggle={onToggle}
            onAction={act}
          />
        ))}
      </DraggableRows>
      <DragOverlay dropAnimation={null}>{dragged ? <DragChip row={dragged} locale={locale} /> : null}</DragOverlay>
    </DndContext>
  );
}

/** The row at this height on screen (the nearest one outside the list) and which half of it. */
function rowAt(list: HTMLUListElement, y: number): { index: number; below: boolean } | null {
  const rows = list.children;
  if (!rows.length) return null;
  let low = 0;
  let high = rows.length - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (rows[middle]!.getBoundingClientRect().bottom <= y) low = middle + 1;
    else high = middle;
  }
  const rect = rows[low]!.getBoundingClientRect();
  return { index: low, below: y > rect.top + rect.height / 2 };
}

/** The list as one draggable: a press on a row's handle drags that row. */
function DraggableRows({
  listRef,
  disabled,
  children,
}: {
  listRef: React.RefObject<HTMLUListElement | null>;
  disabled: boolean;
  children: React.ReactNode;
}) {
  const { setNodeRef, listeners } = useDraggable({ id: "category-row", disabled });
  return (
    <CategoryRows
      ref={listRef}
      locked={disabled}
      onPointerDown={(event) => {
        const row = (event.target as Element).closest("[data-drag-handle]")?.closest<HTMLElement>("[data-row-id]");
        if (!row) return;
        // The overlay starts where this row is.
        setNodeRef(row);
        listeners?.onPointerDown?.(event);
      }}
    >
      {children}
    </CategoryRows>
  );
}

/** Search results: matching categories with the path they are in, no levels and no dragging. */
export function CategorySearchList({
  matches,
  items,
  paths,
  onAction,
}: {
  matches: SellerTaxonomyItem[];
  items: SellerTaxonomyItem[];
  paths: ReadonlyMap<string, string>;
  onAction: OnCategoryAction;
}) {
  const t = useTranslations("categoriesBrands");
  const locale = useLocale();
  const rowOf = useMemo(() => new Map(treeRows(items, null).map((r) => [r.item.id, r])), [items]);
  if (!matches.length) return <p className="py-8 text-center text-sm text-(--s-muted)">{t("noMatches")}</p>;
  return (
    <CategoryRows>
      {matches.map((item) => {
        const row = rowOf.get(item.id)!;
        return (
          <li key={item.id} className="flex min-h-[60px] items-center gap-2.5 px-3 py-2 transition-colors duration-150 hover:bg-(--s-tint)">
            <ItemImage kind="category" item={item} className="size-9 text-xs" />
            <RowText row={row} locale={locale} path={item.parentId ? (paths.get(item.parentId) ?? null) : null} />
            <RowActions row={row} name={taxonomyLabel(item, locale)} onAction={onAction} />
          </li>
        );
      })}
    </CategoryRows>
  );
}

function CategoryRows({ locked, ...props }: React.ComponentProps<"ul"> & { locked?: boolean }) {
  return (
    <ul
      data-locked={locked || undefined}
      className="group/tree divide-y divide-(--s-line-soft) overflow-hidden rounded-(--s-r-row) border border-(--s-line) bg-(--s-surface) [--tree-guide:18px] [--tree-step:28px] max-[600px]:[--tree-guide:6px] max-[600px]:[--tree-step:12px]"
      {...props}
    />
  );
}

type TreeRowProps = Row & {
  open: boolean;
  locale: string;
  dragging: boolean;
  /** The level of the drop line over or under this row. */
  lineAbove: number | null;
  lineBelow: number | null;
  onToggle: (id: string) => void;
  onAction: OnCategoryAction;
};

const TreeRow = memo(function TreeRow({ item, depth, childCount, open, locale, dragging, lineAbove, lineBelow, onToggle, onAction }: TreeRowProps) {
  return (
    <li
      data-row-id={item.id}
      aria-level={depth + 1}
      className={cn(
        "relative flex min-h-[60px] items-stretch pe-1.5 transition-colors duration-150 hover:bg-(--s-tint) max-[600px]:pe-0.5",
        dragging && "opacity-40",
      )}
    >
      {/* For a pointer only; the menu and the edit window move a category without one. */}
      <span
        data-drag-handle
        aria-hidden
        className="grid w-9 shrink-0 cursor-grab touch-none place-items-center text-(--s-subtle) hover:text-(--s-ink) active:cursor-grabbing group-data-locked/tree:cursor-default group-data-locked/tree:opacity-40 max-[600px]:w-8"
      >
        <GripVertical className="size-4" />
      </span>
      <RowContent item={item} depth={depth} childCount={childCount} open={open} locale={locale} onToggle={onToggle} onAction={onAction} />
      {lineAbove !== null && <DropLine depth={lineAbove} edge="top" />}
      {lineBelow !== null && <DropLine depth={lineBelow} edge="bottom" />}
    </li>
  );
});

/** Where a drop lands; its start shows the level. */
function DropLine({ depth, edge }: { depth: number; edge: "top" | "bottom" }) {
  return (
    <span
      aria-hidden
      style={{ insetInlineStart: `calc(36px + ${depth} * var(--tree-step))` }}
      className={cn(
        "pointer-events-none absolute end-2 z-10 h-[3px] rounded-full bg-(--s-primary) before:absolute before:-start-1 before:-top-[3px] before:size-[9px] before:rounded-full before:bg-(--s-primary)",
        edge === "top" ? "top-0" : "bottom-0",
      )}
    />
  );
}

/** Everything in a row but the handle and the line, which are all a drag changes. */
const RowContent = memo(function RowContent({
  item,
  depth,
  childCount,
  open,
  locale,
  onToggle,
  onAction,
}: Pick<TreeRowProps, "item" | "depth" | "childCount" | "open" | "locale" | "onToggle" | "onAction">) {
  const t = useTranslations("categoriesBrands.tree");
  const name = taxonomyLabel(item, locale);
  return (
    <>
      {/* A light line for each category it sits in. */}
      {Array.from({ length: depth }, (_, level) => (
        <span key={level} aria-hidden className="relative w-(--tree-step) shrink-0">
          <span className="absolute inset-y-0 start-(--tree-guide) w-px bg-(--s-line)" />
        </span>
      ))}
      <span className="flex w-9 shrink-0 items-center max-[600px]:w-8">
        {childCount > 0 && (
          <button
            type="button"
            aria-expanded={open}
            aria-label={t(open ? "close" : "open", { name })}
            onClick={() => onToggle(item.id)}
            className="grid h-(--s-h-md) w-full cursor-pointer place-items-center rounded-[11px] text-(--s-subtle) outline-none transition-colors duration-150 hover:bg-(--s-hover) hover:text-(--s-ink) focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronRight
              className={cn("size-[18px] transition-transform duration-150 motion-reduce:transition-none", open ? "rotate-90" : "rtl:rotate-180")}
            />
          </button>
        )}
      </span>
      <span className="flex min-w-0 flex-1 items-center gap-2.5 py-2 max-[600px]:gap-2">
        <ItemImage
          kind="category"
          item={item}
          // Deep rows on a phone give the photo's room to the name.
          className={cn("size-9 text-xs max-[600px]:size-8", depth > 2 && "max-[600px]:hidden")}
        />
        <RowText row={{ item, depth, childCount }} locale={locale} path={null} />
        <RowActions row={{ item, depth, childCount }} name={name} onAction={onAction} />
      </span>
    </>
  );
});

function RowText({ row: { item, childCount }, locale, path }: { row: Row; locale: string; path: string | null }) {
  const t = useTranslations("categoriesBrands");
  return (
    <span className="min-w-0 flex-1">
      <span className="line-clamp-2 text-sm font-semibold leading-snug text-(--s-text) [overflow-wrap:anywhere]">{taxonomyLabel(item, locale)}</span>
      {path && <span className="block text-xs text-(--s-muted)">{path}</span>}
      <span className="block text-xs text-(--s-subtle)">
        {t("productCount", { count: item.productCount })}
        {childCount > 0 && ` · ${t("tree.inside", { count: childCount })}`}
      </span>
    </span>
  );
}

/** The row's buttons; on a phone they are all in the menu. */
function RowActions({ row: { item, depth }, name, onAction }: { row: Row; name: string; onAction: OnCategoryAction }) {
  const t = useTranslations("categoriesBrands");
  const tOrder = useTranslations("categoryOrder");
  // The menu is made on its first use: a thousand closed ones would slow the page.
  const [menuUsed, setMenuUsed] = useState(false);
  const can = useCan();
  const canEdit = can("products.edit");
  const canDelete = can("products.delete");
  const canAddInside = depth + 1 < MAX_CATEGORY_DEPTH;
  const buttons: { action: CategoryAction; label: string; icon: typeof Plus }[] = [
    ...(canAddInside && can("products.add") ? [{ action: "addInside" as const, label: t("tree.addInside"), icon: Plus }] : []),
    ...(canEdit
      ? [
          { action: "edit" as const, label: t("edit"), icon: Pencil },
          { action: "arrange" as const, label: tOrder("open"), icon: ListOrdered },
        ]
      : []),
  ];
  if (buttons.length === 0 && !canDelete) return null;
  return (
    <span className="flex shrink-0 items-center">
      {buttons.map(({ action, label, icon: Icon }) => (
        <IconButton
          key={action}
          title={label}
          aria-label={`${label}: ${name}`}
          onClick={() => onAction(action, item)}
          className="outline-none focus-visible:ring-2 focus-visible:ring-ring max-[600px]:hidden"
        >
          <Icon aria-hidden />
        </IconButton>
      ))}
      {!menuUsed ? (
        <MoreButton label={t("tree.more", { name })} aria-haspopup="menu" aria-expanded={false} onClick={() => setMenuUsed(true)} />
      ) : (
        <DropdownMenu defaultOpen>
          <DropdownMenuTrigger asChild>
            <MoreButton label={t("tree.more", { name })} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-48">
            {buttons.map(({ action, label, icon: Icon }) => (
              <DropdownMenuItem key={action} onSelect={() => onAction(action, item)} className="min-[601px]:hidden">
                <Icon />
                {label}
              </DropdownMenuItem>
            ))}
            {canEdit && item.ownProductCount > 0 && (
              <DropdownMenuItem onSelect={() => onAction("products", item)}>
                <FolderInput />
                {t("tree.moveProducts")}
              </DropdownMenuItem>
            )}
            {canEdit && (
              <>
            <DropdownMenuItem onSelect={() => onAction("up", item)}>
              <ArrowUp />
              {t("tree.moveUp")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onAction("down", item)}>
              <ArrowDown />
              {t("tree.moveDown")}
            </DropdownMenuItem>
              </>
            )}
            {canEdit && canDelete && <DropdownMenuSeparator />}
            {canDelete && (
              <DropdownMenuItem variant="destructive" onSelect={() => onAction("delete", item)}>
                <Trash2 />
                {t("delete")}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </span>
  );
}

function MoreButton({ label, ...props }: React.ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      {...props}
      className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-[11px] text-(--s-subtle) outline-none transition-colors duration-150 hover:bg-(--s-hover) hover:text-(--s-ink) focus-visible:ring-2 focus-visible:ring-ring max-[600px]:size-10"
    >
      <Ellipsis aria-hidden className="size-[18px]" />
    </button>
  );
}

/** What follows the pointer: the category and how many are directly inside it. */
function DragChip({ row: { item, childCount }, locale }: { row: Row; locale: string }) {
  const t = useTranslations("categoriesBrands.tree");
  return (
    // Off the pointer, so the line under it stays in sight.
    <div className="ms-12 mt-9 flex w-fit max-w-[260px] cursor-grabbing items-center gap-2.5 rounded-(--s-r-field) border border-(--s-line) bg-(--s-surface) px-3 py-2 shadow-(--s-shadow-menu)">
      <ItemImage kind="category" item={item} className="size-8 text-xs" />
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-(--s-text)">{taxonomyLabel(item, locale)}</span>
        {childCount > 0 && <span className="block text-xs text-(--s-subtle)">{t("inside", { count: childCount })}</span>}
      </span>
    </div>
  );
}
