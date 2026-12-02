"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Bookmark, Code, Copy, Ellipsis, Eye, EyeOff, FileCode, GripVertical, Lock, MousePointer2, PenLine, Plus, RefreshCw, TextCursorInput, Trash2, type LucideIcon } from "lucide-react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type Announcements, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@workspace/ui/components/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@workspace/ui/components/dropdown-menu";
import { cn } from "@workspace/ui/lib/utils";
import { ROW_GROUP_STARTS, rowActions, type RowAction, type SectionRow } from "./ui-blocks.lib";

const ACTION_ICONS: Record<RowAction, LucideIcon> = {
  edit: TextCursorInput,
  dragDrop: MousePointer2,
  replace: RefreshCw,
  duplicate: Copy,
  rename: PenLine,
  saveBlock: Bookmark,
  moveUp: ArrowUp,
  moveDown: ArrowDown,
  editCode: FileCode,
  delete: Trash2,
};

export const ICON_BUTTON =
  "grid size-9 shrink-0 place-items-center rounded-[11px] text-(--s-muted) transition-colors hover:bg-(--s-hover) hover:text-(--s-ink) disabled:opacity-40 disabled:hover:bg-transparent pointer-coarse:size-11";

/** The seller's code, a Drag & Drop section, or the product itself: the same mark wherever a row shows. */
export function KindIcon({ kind, fixed = false }: { kind: "code" | "tree"; fixed?: boolean }) {
  const Icon = fixed ? Lock : kind === "code" ? Code : MousePointer2;
  return (
    <span aria-hidden className={cn("grid size-8 shrink-0 place-items-center rounded-[10px]", kind === "code" ? "bg-accent-soft text-accent-ink" : "bg-(--s-fill) text-(--s-muted)")}>
      <Icon className="size-4" />
    </span>
  );
}

/** The page's sections in order: drag to reorder, hide, and what each row's menu does. */
export function SectionList({
  rows,
  selected,
  disabled,
  onSelect,
  onHover,
  onAction,
  onHide,
  onMove,
  insert,
}: {
  rows: readonly SectionRow[];
  selected: string | null;
  /** A change is being saved, or the store can't be edited. */
  disabled: boolean;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  onAction: (action: RowAction, row: SectionRow) => void;
  onHide: (row: SectionRow) => void;
  /** Resolves once the new order is saved (or refused). */
  onMove: (row: SectionRow, toIndex: number) => Promise<void>;
  /** The "+" between two rows; `index` is where a new section goes. */
  insert: (index: number, trigger: ReactNode) => ReactNode;
}) {
  const t = useTranslations("storeEditor.uiBlocks.sections");
  // The order the seller dropped, until the store has it.
  const [order, setOrder] = useState<string[] | null>(null);
  const shown = order ? order.flatMap((id) => rows.find((row) => row.id === id) ?? []) : rows;
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const nameOf = (id: string | number) => rows.find((row) => row.id === id)?.name ?? "";
  const placeOf = (id: string | number) => rows.findIndex((row) => row.id === id) + 1;

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const from = rows.findIndex((row) => row.id === active.id);
    const to = rows.findIndex((row) => row.id === over?.id);
    if (from < 0 || to < 0 || from === to) return;
    setOrder(arrayMove(rows.map((row) => row.id), from, to));
    void onMove(rows[from]!, to).finally(() => setOrder(null));
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => t("drag.start", { name: nameOf(active.id), place: placeOf(active.id) }),
    onDragOver: ({ active, over }) => (over ? t("drag.over", { name: nameOf(active.id), place: placeOf(over.id) }) : undefined),
    onDragEnd: ({ active, over }) => (over ? t("drag.end", { name: nameOf(active.id), place: placeOf(over.id) }) : t("drag.cancel", { name: nameOf(active.id) })),
    onDragCancel: ({ active }) => t("drag.cancel", { name: nameOf(active.id) }),
  };

  return (
    <DndContext id="ui-blocks-sections" sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd} accessibility={{ announcements, screenReaderInstructions: { draggable: t("drag.help") } }}>
      <SortableContext items={shown.map((row) => row.id)} strategy={verticalListSortingStrategy}>
        <ul onPointerLeave={() => onHover(null)}>
          {shown.map((row, index) => (
            <Row
              key={row.id}
              row={row}
              selected={selected === row.id}
              disabled={disabled || order !== null}
              onSelect={() => onSelect(row.id)}
              onHover={() => onHover(row.id)}
              onAction={(action) => onAction(action, row)}
              onHide={() => onHide(row)}
              insert={
                index > 0 &&
                insert(
                  index,
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={t("insertBefore", { name: row.name })}
                    title={t("insert")}
                    className="group/insert absolute inset-x-0 -top-[11px] z-10 flex h-[14px] items-center opacity-0 transition-opacity hover:opacity-100 focus-visible:opacity-100 disabled:hidden data-[state=open]:opacity-100 pointer-coarse:opacity-70"
                  >
                    <span aria-hidden className="h-0.5 flex-1 rounded-full bg-(--s-primary) pointer-coarse:bg-transparent" />
                    <span aria-hidden className="mx-1.5 grid size-5 place-items-center rounded-full bg-(--s-primary) text-(--primary-foreground) pointer-coarse:bg-(--s-field-strong) pointer-coarse:text-(--s-ink)">
                      <Plus className="size-3.5" />
                    </span>
                    <span aria-hidden className="h-0.5 flex-1 rounded-full bg-(--s-primary) pointer-coarse:bg-transparent" />
                  </button>,
                )
              }
            />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

function Row({
  row,
  selected,
  disabled,
  onSelect,
  onHover,
  onAction,
  onHide,
  insert,
}: {
  row: SectionRow;
  selected: boolean;
  disabled: boolean;
  onSelect: () => void;
  onHover: () => void;
  onAction: (action: RowAction) => void;
  onHide: () => void;
  insert: ReactNode;
}) {
  const t = useTranslations("storeEditor.uiBlocks.sections");
  const { setNodeRef, setActivatorNodeRef, listeners, attributes, transform, transition, isDragging } = useSortable({ id: row.id, disabled });
  const item = useRef<HTMLLIElement | null>(null);
  // Picked in the preview: the row comes into view.
  useEffect(() => {
    if (selected) item.current?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  const actions = rowActions(row);
  const main = (["edit", "dragDrop", "replace"] as const).filter((action) => actions.includes(action)).slice(0, 2);
  return (
    <li
      ref={(element) => {
        item.current = element;
        setNodeRef(element);
      }}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      onPointerEnter={onHover}
      className={cn("relative mb-2 scroll-my-4", isDragging && "z-20")}
    >
      {insert}
      <div
        className={cn(
          "rounded-[14px] border bg-(--s-surface) transition-[border-color,box-shadow]",
          selected ? "border-(--s-primary) shadow-[0_0_0_1px_var(--s-primary)]" : "border-(--s-line) hover:border-(--s-field-strong)",
          isDragging && "shadow-(--s-shadow-menu)",
        )}
      >
        <div className="flex items-center gap-1 p-1.5">
          <button
            ref={setActivatorNodeRef}
            type="button"
            {...attributes}
            {...listeners}
            disabled={disabled}
            aria-label={t("drag.handle", { name: row.name })}
            title={t("drag.title")}
            className="grid h-9 w-6 shrink-0 cursor-grab touch-none place-items-center rounded-lg text-(--s-faint) hover:text-(--s-ink) active:cursor-grabbing disabled:cursor-default disabled:opacity-40 pointer-coarse:h-11 pointer-coarse:w-9"
          >
            <GripVertical className="size-4" aria-hidden />
          </button>
          <button type="button" aria-pressed={selected} onClick={onSelect} className={cn("flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-[10px] text-start", row.hidden && "opacity-55")}>
            <KindIcon kind={row.kind} fixed={row.fixed} />
            <span className="min-w-0 flex-1">
              {/* Cut at its own end, whichever way it is written. */}
              <span className="flex text-[13px] leading-5 font-semibold text-(--s-ink)">
                <span dir="auto" className="truncate">
                  {row.name}
                </span>
              </span>
              <span className="block truncate text-[11.5px] leading-4 text-(--s-muted)">
                {t(row.fixed ? "kind.fixed" : `kind.${row.kind}`)}
                {row.hidden && <> · {t("hidden")}</>}
              </span>
            </span>
          </button>
          {!row.fixed && (
            <button type="button" disabled={disabled} aria-label={t(row.hidden ? "show" : "hide", { name: row.name })} title={t(row.hidden ? "showTitle" : "hideTitle")} onClick={onHide} className={ICON_BUTTON}>
              {row.hidden ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
            </button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" disabled={disabled} aria-label={t("options", { name: row.name })} className={ICON_BUTTON}>
                <Ellipsis className="size-4" aria-hidden />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-52">
              {actions.map((action, i) => (
                <ActionItem key={action} action={action} line={i > 0 && ROW_GROUP_STARTS.has(action)} onSelect={() => onAction(action)} />
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {selected && main.length > 0 && (
          <div className="flex flex-wrap gap-1.5 px-2 pb-2">
            {main.map((action, i) => {
              const Icon = ACTION_ICONS[action];
              return (
                <Button key={action} type="button" size="sm" variant={i === 0 ? "default" : "outline"} disabled={disabled} onClick={() => onAction(action)} className={cn("h-9 flex-auto rounded-[11px] px-2.5 text-[12.5px] pointer-coarse:h-11", i === 0 && "bg-(--s-primary) text-(--primary-foreground) hover:bg-(--s-primary)/90")}>
                  <Icon aria-hidden />
                  {t(`actions.${action}`)}
                </Button>
              );
            })}
          </div>
        )}
      </div>
    </li>
  );
}

function ActionItem({ action, line, onSelect }: { action: RowAction; line: boolean; onSelect: () => void }) {
  const t = useTranslations("storeEditor.uiBlocks.sections");
  const Icon = ACTION_ICONS[action];
  return (
    <>
      {line && <DropdownMenuSeparator />}
      {/* After the menu has closed: a dialog it opens must get the focus. */}
      <DropdownMenuItem variant={action === "delete" ? "destructive" : "default"} onSelect={() => setTimeout(onSelect, 0)}>
        <Icon aria-hidden />
        {t(`actions.${action}`)}
      </DropdownMenuItem>
    </>
  );
}
