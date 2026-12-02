"use client";

import { Fragment, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, ChevronDown, Code, Copy, Ellipsis, Eye, EyeOff, FileCode2, PenLine, Plus, RotateCcw, Trash2, type LucideIcon } from "lucide-react";
import type { SiteFile } from "@workspace/lib/store-sites/site-files";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@workspace/ui/components/dropdown-menu";
import { cn } from "@workspace/ui/lib/utils";
import { ACTION_GROUP_STARTS, fileActions, nameCut, type FileAction, type TreeFolder, type TreeRow } from "./site-tree.lib";

const ACTION_ICONS: Record<FileAction, LucideIcon> = {
  convertToCode: FileCode2,
  replaceWithCode: Code,
  backToOriginal: RotateCcw,
  newBelow: Plus,
  duplicate: Copy,
  rename: PenLine,
  moveUp: ArrowUp,
  moveDown: ArrowDown,
  hide: EyeOff,
  show: Eye,
  delete: Trash2,
};

/** A file's kind, written the way its first line is: `{%` for code, `{ }` for a Drag & Drop section. */
export function KindMark({ kind }: { kind: SiteFile["kind"] | null }) {
  return (
    <span aria-hidden className={cn("ide-name w-5 shrink-0 text-center text-[10.5px] font-bold", kind === "liquid" ? "text-(--ide-liquid)" : kind === "json" ? "text-(--ide-attr)" : "text-(--s-faint)")}>
      {kind === "liquid" ? "{%" : kind === "json" ? "{ }" : "–"}
    </span>
  );
}

function FileName({ name, active }: { name: string; active: boolean }) {
  const cut = nameCut(name);
  return (
    <span dir="ltr" className={cn("ide-name flex min-w-0 text-[12.5px]", active ? "font-semibold text-(--s-ink)" : "text-(--s-body)")}>
      <span className="truncate">{name.slice(0, cut)}</span>
      {cut < name.length && <span className="shrink-0">{name.slice(cut)}</span>}
    </span>
  );
}

const SMALL_BUTTON = "grid size-7 shrink-0 place-items-center rounded-lg text-(--s-muted) transition-colors hover:bg-(--s-fill) hover:text-(--s-ink) disabled:opacity-50 max-lg:size-9";

/** What "New section" offers on a page. */
function NewSectionMenu({ folder, disabled, onNew }: { folder: TreeFolder; disabled: boolean; onNew: (pageId: string) => void }) {
  const t = useTranslations("storeEditor.ide.tree");
  const label = t("newSection", { name: folder.path });
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={label} title={label} disabled={disabled} className={SMALL_BUTTON}>
          <Plus className="size-4" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem onSelect={() => onNew(folder.pageId!)}>
          <Code aria-hidden />
          {t("blankCode")}
        </DropdownMenuItem>
        {/* F-119g: "Paste code" goes here, with this page and "last" as its place. */}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function FileRow({
  row,
  title,
  active,
  dirty,
  disabled,
  onOpen,
  onAction,
}: {
  row: TreeRow;
  title: string;
  active: boolean;
  dirty: boolean;
  disabled: boolean;
  onOpen: (row: TreeRow) => void;
  onAction: (action: FileAction, row: TreeRow) => void;
}) {
  const t = useTranslations("storeEditor.ide");
  const actions = fileActions(row);
  return (
    <li className={cn("group/row flex items-center rounded-[10px] pe-1 transition-colors", active ? "bg-(--s-hover)" : "hover:bg-(--s-fill)")}>
      <button
        type="button"
        aria-current={active ? "true" : undefined}
        title={title}
        onClick={() => onOpen(row)}
        className={cn("flex h-8 min-w-0 flex-1 items-center gap-1.5 ps-3 text-start max-lg:h-11", row.hidden && "opacity-55")}
      >
        <KindMark kind={row.file?.kind ?? null} />
        <FileName name={row.name} active={active} />
        {dirty && <span role="img" aria-label={t("tree.unsaved")} className="size-[7px] shrink-0 rounded-full bg-accent" />}
        {row.hidden && <EyeOff className="size-3.5 shrink-0 text-(--s-subtle)" aria-label={t("tree.hidden")} />}
        {row.part && (
          <span className={cn("ms-auto shrink-0 rounded-md px-1.5 text-[11px] leading-5", row.part.state === "code" ? "bg-accent-soft font-semibold text-accent-ink" : "text-(--s-faint)")}>
            {t(`tree.${row.part.state}`)}
          </span>
        )}
      </button>
      {actions.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={t("tree.options", { name: row.name })}
              disabled={disabled}
              className={cn(SMALL_BUTTON, "lg:opacity-0 lg:group-hover/row:opacity-100 lg:focus-visible:opacity-100 lg:data-[state=open]:opacity-100", active && "lg:opacity-100")}
            >
              <Ellipsis className="size-4" aria-hidden />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            {actions.map((action, index) => {
              const Icon = ACTION_ICONS[action];
              return (
                <Fragment key={action}>
                  {index > 0 && ACTION_GROUP_STARTS.has(action) && <DropdownMenuSeparator />}
                  <DropdownMenuItem variant={action === "delete" ? "destructive" : "default"} onSelect={() => onAction(action, row)}>
                    <Icon aria-hidden />
                    {t(`actions.${action}`)}
                  </DropdownMenuItem>
                </Fragment>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </li>
  );
}

/** The store's files in their folders (`siteTree`), each with its menu. */
export function IdeFiles({
  folders,
  activeId,
  dirty,
  uiLocale,
  disabled,
  onOpen,
  onAction,
  onNewSection,
}: {
  folders: readonly TreeFolder[];
  activeId: string | null;
  dirty: ReadonlySet<string>;
  uiLocale: string;
  /** Read-only, or a change is running. */
  disabled: boolean;
  onOpen: (row: TreeRow) => void;
  onAction: (action: FileAction, row: TreeRow) => void;
  onNewSection: (pageId: string) => void;
}) {
  const t = useTranslations("storeEditor.ide");
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const toggle = (key: string) =>
    setClosed((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  const titleOf = (row: TreeRow) => {
    if (row.part) return t(`parts.${row.part.key}`);
    const title = row.file?.title;
    return title ? (uiLocale === "en" ? title.en : title.ar) : t("tree.theme");
  };
  return (
    <nav aria-label={t("tree.label")} className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
      {folders.map((folder) => {
        const open = !closed.has(folder.key);
        return (
          <section key={folder.key} className="pt-1.5">
            <div className="flex items-center pe-1">
              <button type="button" aria-expanded={open} onClick={() => toggle(folder.key)} className="flex h-8 min-w-0 flex-1 items-center gap-1 rounded-[10px] px-1 text-start text-(--s-muted) hover:text-(--s-ink) max-lg:h-10">
                <ChevronDown className={cn("size-4 shrink-0 transition-transform motion-reduce:transition-none", !open && "-rotate-90 rtl:rotate-90")} aria-hidden />
                <span className="ide-name truncate text-[12px] font-semibold">{folder.path}</span>
              </button>
              {folder.pageId && <NewSectionMenu folder={folder} disabled={disabled} onNew={onNewSection} />}
            </div>
            {open && (
              <ul>
                {folder.rows.map((row) => (
                  <FileRow key={row.id} row={row} title={titleOf(row)} active={row.id === activeId} dirty={dirty.has(row.id)} disabled={disabled} onOpen={onOpen} onAction={onAction} />
                ))}
              </ul>
            )}
            {open && folder.rows.length === 0 && <p className="ps-7 pe-2 pb-1 text-xs leading-5 text-(--s-faint)">{t("tree.emptyPage")}</p>}
          </section>
        );
      })}
    </nav>
  );
}
