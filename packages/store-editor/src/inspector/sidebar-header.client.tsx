"use client";

import { Fragment } from "react";
import { useTranslations } from "next-intl";
import { ArrowDownToLine, ArrowUpToLine, ChevronLeft, CopyPlus, CornerLeftUp, Eye, EyeOff, LayoutGrid, PanelTop, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { SectionInstance } from "@workspace/store-sections";
import { findNode, getElementDefinition, type ElementType } from "@workspace/store-sections/render";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { cn } from "@workspace/ui/lib/utils";
import { SectionMoreMenu } from "../blocks/code-blocks-entries.client";
import { ancestorsOf } from "../lib/editor-agent.lib";
import type { EditorCommands } from "../lib/editor-commands.lib";
import { styleTargetOf } from "../lib/editor-commands.lib";
import { ELEMENT_ICONS } from "../lib/editor-icons.lib";
import { nodeLabel, refOf } from "../lib/editor-selection.lib";
import { readOwnStyle } from "../lib/editor-style.lib";
import type { Device, EditorStore, Selection } from "../state/editor.store";

const pick = (value: { ar: string; en: string }, locale: string) => (locale === "en" ? value.en : value.ar) || value.ar;

/**
 * Top of the right sidebar: what is selected (icon, name, kind), its path
 * from the section (click a step to select it), and the quick actions that
 * the canvas toolbar also offers.
 */
export function SidebarHeader({
  store,
  commands,
  instance,
  selection,
  info,
  uiLocale,
  readOnly,
  device,
}: {
  store: EditorStore;
  commands: EditorCommands;
  instance: SectionInstance;
  selection: NonNullable<Selection>;
  info: { title: string; detail?: string; kind: "section" | "element" };
  uiLocale: string;
  readOnly: boolean;
  device: Device;
}) {
  const t = useTranslations("storeEditor.sidebar");
  const tTopBar = useTranslations("storeEditor.topBar");
  const ref = refOf(selection);
  const tree = instance.componentTree ?? [];
  const node = selection.nodeId ? findNode(tree, selection.nodeId) : null;
  const Icon = node ? (ELEMENT_ICONS[node.type as ElementType] ?? LayoutGrid) : PanelTop;
  const title = (node && nodeLabel(node, uiLocale)) || info.title;
  const hidden = readOwnStyle(instance, styleTargetOf(selection), device).hidden === true;
  const canStructure = !readOnly && (Boolean(node) || (ref.target === "page" && !selection.part));
  const canParent = Boolean(selection.nodeId || selection.part);
  // Above the header and back (top-bar.lib.ts): a page section that can go there, or a header top row.
  const aboveHeader = readOnly ? null : commands.aboveHeaderTarget();
  const toPage = readOnly ? null : commands.toPageTarget();

  // Section › …ancestors (the last three, so long paths stay on one line).
  const ancestors = ancestorsOf(instance, selection.nodeId)
    .map((id) => findNode(tree, id))
    .filter((n): n is NonNullable<typeof n> => Boolean(n));
  const crumbs = [
    { key: "section", label: info.detail ?? info.title, select: () => store.getState().select(ref) },
    ...ancestors.map((n) => ({
      key: n.id,
      label: nodeLabel(n, uiLocale) || (getElementDefinition(n.type) ? pick(getElementDefinition(n.type)!.label, uiLocale) : n.type),
      select: () => store.getState().select({ ...ref, nodeId: n.id }),
    })),
  ];
  const hasPath = Boolean(node || selection.part);
  // Replace with code and Save to My Blocks, for the page section the selection is in (F-119e).
  const more = (size: string) => (
    <SectionMoreMenu
      section={!readOnly && ref.target === "page" ? instance : null}
      className={cn("grid place-items-center rounded-[9px] text-(--s-muted) transition-colors hover:bg-(--s-hover) hover:text-(--s-ink) max-lg:size-10", size)}
    />
  );
  const shownCrumbs = crumbs.length > 4 ? [crumbs[0]!, null, ...crumbs.slice(-2)] : crumbs;

  return (
    <div data-sidebar-header="" className="border-b border-(--s-line-soft) px-3.5 py-3 max-lg:pt-1">
      <div className="flex items-center gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-[11px] bg-(--s-hover) text-(--s-primary)">
          <Icon className="size-[17px]" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-bold leading-tight text-(--s-ink)">{title}</h2>
          <p className="truncate text-[11.5px] text-(--s-subtle)">{node && title !== info.title ? info.title : t(info.kind)}</p>
        </div>
        <div className="flex shrink-0 items-center">
          {canParent && (
            <HeaderAction label={t("actions.parent")} onClick={() => commands.selectParent()}>
              <CornerLeftUp className="size-3.5 rtl:-scale-x-100" />
            </HeaderAction>
          )}
          {canStructure && (
            <HeaderAction label={t("actions.duplicate")} onClick={() => commands.duplicate()}>
              <CopyPlus className="size-3.5" />
            </HeaderAction>
          )}
          {!readOnly && (
            <HeaderAction label={t(hidden ? "actions.show" : "actions.hide")} onClick={() => commands.toggleHidden()} pressed={hidden}>
              {hidden ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
            </HeaderAction>
          )}
          {aboveHeader && (
            <HeaderAction label={tTopBar("moveAbove")} onClick={() => !commands.moveSectionAboveHeader(aboveHeader) && toast.error(tTopBar("refused"))}>
              <ArrowUpToLine className="size-3.5" />
            </HeaderAction>
          )}
          {toPage && (
            <HeaderAction label={tTopBar("moveToPage")} onClick={() => !commands.moveTopBarToPage(toPage) && toast.error(tTopBar("pageFull"))}>
              <ArrowDownToLine className="size-3.5" />
            </HeaderAction>
          )}
          {canStructure && (
            <HeaderAction label={t("actions.delete")} onClick={() => commands.remove()} destructive>
              <Trash2 className="size-3.5" />
            </HeaderAction>
          )}
          {!hasPath && more("size-8")}
        </div>
      </div>
      {hasPath && (
        <nav aria-label={t("path")} className="mt-2 flex min-w-0 items-center gap-0.5 text-[11.5px] text-(--s-subtle)">
          {shownCrumbs.map((crumb, index) => (
            <Fragment key={crumb?.key ?? "gap"}>
              {index > 0 && <ChevronLeft className="size-3 shrink-0 opacity-60 ltr:rotate-180" aria-hidden />}
              {crumb ? (
                <button type="button" onClick={crumb.select} className="min-w-0 max-w-28 truncate rounded px-1 py-0.5 hover:text-(--s-primary) hover:underline">
                  {crumb.label}
                </button>
              ) : (
                <span className="px-0.5">…</span>
              )}
            </Fragment>
          ))}
          {/* Beside the path, so the name above keeps its room. */}
          <span className="ms-auto shrink-0">{more("size-6")}</span>
        </nav>
      )}
    </div>
  );
}

function HeaderAction({
  label,
  onClick,
  pressed,
  destructive,
  children,
}: {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  destructive?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          aria-pressed={pressed}
          onClick={onClick}
          className={cn(
            "grid size-8 place-items-center rounded-[9px] text-(--s-muted) transition-colors hover:bg-(--s-hover) hover:text-(--s-ink) max-lg:size-10",
            pressed && "bg-(--s-hover) text-(--s-ink)",
            destructive && "hover:bg-destructive/10 hover:text-destructive",
          )}
        >
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
