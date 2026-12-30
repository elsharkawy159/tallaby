"use client";

import { Fragment, memo, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Box, AppWindow, Braces, ChevronDown, Code, Copy, CopyMinus, Droplet, Ellipsis, Eye, EyeOff, FileCode2, FilePlus2, Hash, Languages, LayoutTemplate, Palette, PenLine, Plus, Puzzle, RefreshCw, RotateCcw, Rows3, Settings, Trash2, type LucideIcon } from "lucide-react";
import { parseFileId, type SiteFile } from "@workspace/lib/store-sites/site-files";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@workspace/ui/components/dropdown-menu";
import { cn } from "@workspace/ui/lib/utils";
import type { ThemeFileType } from "./ide-adapter.types";
import { fileSymbols } from "./quick-input.lib";
import { ACTION_GROUP_STARTS, fileActions, nameCut, type FileAction, type TreeFolder, type TreePage, type TreeRow } from "./site-tree.lib";

const ACTION_ICONS: Record<FileAction, LucideIcon> = {
  convertToCode: FileCode2,
  replaceWithCode: Code,
  backToOriginal: RotateCcw,
  newSection: FilePlus2,
  newBelow: Plus,
  duplicate: Copy,
  rename: PenLine,
  moveUp: ArrowUp,
  moveDown: ArrowDown,
  hide: EyeOff,
  show: Eye,
  delete: Trash2,
};

/** A file's kind: a drop for Liquid, braces for JSON, a hash for CSS. Faint for the original product card, which has no file. */
export function KindMark({ kind }: { kind: SiteFile["kind"] | null }) {
  const Icon = kind === "json" ? Braces : kind === "css" ? Hash : Droplet;
  return <Icon aria-hidden className={cn("mx-0.5 size-3.5 shrink-0", kind === "json" ? "text-(--ide-json)" : kind === "liquid" ? "text-(--ide-liquid)" : kind === "css" ? "text-(--ide-prop)" : "text-(--s-faint)")} />;
}

const FOLDER_MARKS: Record<string, { color: string; icon: LucideIcon }> = {
  assets: { color: "#26a269", icon: Palette },
  blocks: { color: "#8b5cf6", icon: Box },
  config: { color: "#0e9bb5", icon: Settings },
  layout: { color: "#5c6bc0", icon: AppWindow },
  locales: { color: "#d6498f", icon: Languages },
  sections: { color: "#ef5350", icon: Rows3 },
  snippets: { color: "#e08a00", icon: Code },
  templates: { color: "#2f86eb", icon: LayoutTemplate },
};

/** A folder in its own colour, with a small sign of what is in it. */
function FolderMark({ path, open }: { path: string; open: boolean }) {
  const { color, icon: Icon } = FOLDER_MARKS[path] ?? { color: "#78909c", icon: null };
  return (
    <span aria-hidden className="relative me-0.5 size-4 shrink-0">
      <svg viewBox="0 0 16 16" fill={color} className="size-4">
        <path d={open ? "M1 4a1.5 1.5 0 0 1 1.5-1.5h3.6L7.6 4H13a1.5 1.5 0 0 1 1.5 1.5V6H4.2a1.5 1.5 0 0 0-1.4 1L1 11.6zM4.4 7H16l-2.1 5.6a1.5 1.5 0 0 1-1.4.9H2z" : "M1 4a1.5 1.5 0 0 1 1.5-1.5h3.6L7.6 4h5.9A1.5 1.5 0 0 1 15 5.5V12a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 1 12z"} />
      </svg>
      {Icon && <Icon className="absolute end-[1.5px] bottom-[2.5px] size-2 text-white" strokeWidth={3} />}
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

/** What a page is called here: its address, the home page, or what a shop page is. */
function usePageName() {
  const t = useTranslations("storeEditor.ide.tree");
  return (page: TreePage) => (page.isHome ? t("home") : page.kind && page.kind !== "page" ? t(`kinds.${page.kind}`) : page.slug);
}

/** A new code section: which page it goes on. With `onNewFile`, also a shared section or snippet of the theme. */
function NewSectionMenu({ pages, disabled, onNew, onNewFile }: { pages: readonly TreePage[]; disabled: boolean; onNew: (pageId: string) => void; onNewFile?: (type: ThemeFileType) => void }) {
  const t = useTranslations("storeEditor.ide.tree");
  const pageName = usePageName();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={t("blankCode")} title={t("blankCode")} disabled={disabled || pages.length === 0} className={SMALL_BUTTON}>
          <FilePlus2 className="size-4" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-80 w-56 overflow-y-auto">
        {onNewFile && (
          <>
            <DropdownMenuItem onSelect={() => onNewFile("section")}>
              <Rows3 aria-hidden />
              {t("newShared.section")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onNewFile("snippet")}>
              <Puzzle aria-hidden />
              {t("newShared.snippet")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        {pages.map((page) => (
          <DropdownMenuItem key={page.id} onSelect={() => onNew(page.id)}>
            <Code aria-hidden />
            <span className="truncate">{t("newSection", { name: pageName(page) })}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const FileRow = memo(function FileRow({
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
        className={cn("flex h-8 min-w-0 flex-1 items-center gap-1.5 ps-2 text-start max-lg:h-11", row.hidden && "opacity-55")}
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
});

const folderOf = (folders: readonly TreeFolder[], id: string | null) => folders.find((folder) => folder.rows.some((row) => row.id === id))?.path;

/** The store's files in their folders (`siteTree`) under the store's name, each with its menu. Not drawn again while the seller types, so its functions must be the same ones. */
export const IdeFiles = memo(function IdeFiles({
  storeName,
  folders,
  activeId,
  dirty,
  uiLocale,
  disabled,
  onOpen,
  onAction,
  onNewSection,
  onNewFile,
  onRefresh,
}: {
  storeName: string;
  folders: readonly TreeFolder[];
  activeId: string | null;
  dirty: ReadonlySet<string>;
  uiLocale: string;
  /** Read-only, or a change is running. */
  disabled: boolean;
  onOpen: (row: TreeRow) => void;
  onAction: (action: FileAction, row: TreeRow) => void;
  onNewSection: (pageId: string) => void;
  /** Absent: the theme has no shared files. */
  onNewFile?: (type: ThemeFileType) => void;
  /** Reads the store's files again. */
  onRefresh: () => void;
}) {
  const t = useTranslations("storeEditor.ide");
  const pageName = usePageName();
  const [rootOpen, setRootOpen] = useState(true);
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set(["sections", folderOf(folders, activeId) ?? "sections"]));
  // A file opened from elsewhere (a tab, a search) shows in the list.
  const [shownId, setShownId] = useState(activeId);
  if (shownId !== activeId) {
    setShownId(activeId);
    const path = folderOf(folders, activeId);
    if (path) {
      setRootOpen(true);
      setOpened((prev) => new Set([...prev, path]));
    }
  }
  const toggle = (path: string) =>
    setOpened((prev) => {
      const next = new Set(prev);
      if (!next.delete(path)) next.add(path);
      return next;
    });
  const pages = folders.flatMap((folder) => folder.rows.flatMap((row) => row.page ?? []));
  const titleOf = (row: TreeRow) => {
    if (row.part) return t(`parts.${row.part.key}`);
    if (row.page) return t("tree.page", { name: pageName(row.page) });
    const shared = parseFileId(row.id)?.type;
    if (shared === "section" || shared === "snippet" || shared === "settings-schema" || shared === "settings-data" || shared === "words" || shared === "css" || shared === "layout") return t(`tree.files.${shared}`);
    const title = row.file?.title;
    if (!title) return t("tree.theme");
    const name = uiLocale === "en" ? title.en : title.ar;
    const page = pages.find(({ id }) => id === row.place?.pageId);
    return page ? `${name} · ${pageName(page)}` : name;
  };
  return (
    <nav aria-label={t("tree.label")} dir="ltr" className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
      <div className="flex items-center pe-1">
        <button type="button" aria-expanded={rootOpen} onClick={() => setRootOpen(!rootOpen)} className="flex h-8 min-w-0 flex-1 items-center gap-1 rounded-[10px] px-1 text-start text-(--s-ink) max-lg:h-10">
          <ChevronDown className={cn("size-4 shrink-0 transition-transform motion-reduce:transition-none", !rootOpen && "-rotate-90")} aria-hidden />
          <bdi className="truncate text-[13px] font-semibold">{storeName}</bdi>
        </button>
        <NewSectionMenu pages={pages} disabled={disabled} onNew={onNewSection} onNewFile={onNewFile} />
        <button type="button" aria-label={t("tree.refresh")} title={t("tree.refresh")} onClick={onRefresh} className={SMALL_BUTTON}>
          <RefreshCw className="size-4" aria-hidden />
        </button>
        <button type="button" aria-label={t("tree.collapse")} title={t("tree.collapse")} onClick={() => setOpened(new Set())} className={SMALL_BUTTON}>
          <CopyMinus className="size-4" aria-hidden />
        </button>
      </div>
      {rootOpen &&
        folders.map((folder) => {
          const open = opened.has(folder.path);
          return (
            <section key={folder.path} className="ps-2">
              <button type="button" aria-expanded={open} onClick={() => toggle(folder.path)} className="flex h-7 w-full min-w-0 items-center gap-1 rounded-[10px] px-1 text-start text-(--s-body) hover:bg-(--s-fill) hover:text-(--s-ink) max-lg:h-10">
                <ChevronDown className={cn("size-4 shrink-0 transition-transform motion-reduce:transition-none", !open && "-rotate-90")} aria-hidden />
                <FolderMark path={folder.path} open={open} />
                <span className="ide-name truncate text-[12.5px]">{folder.path}</span>
              </button>
              {open && (
                <ul className="ms-3 border-s border-(--s-field)">
                  {folder.rows.map((row) => (
                    <FileRow key={row.id} row={row} title={titleOf(row)} active={row.id === activeId} dirty={dirty.has(row.id)} disabled={disabled} onOpen={onOpen} onAction={onAction} />
                  ))}
                </ul>
              )}
            </section>
          );
        })}
    </nav>
  );
});

/** The open file's places (elements, styles, settings), closed until asked for. */
export function IdeOutline({ file, onPick }: { file: { id: string; text: string; kind: SiteFile["kind"] } | null; onPick: (id: string, at: { line: number; column: number }) => void }) {
  const t = useTranslations("storeEditor.ide.tree");
  const [open, setOpen] = useState(false);
  const symbols = useMemo(() => (open && file ? fileSymbols(file.text, file.kind) : []), [open, file]);
  return (
    <section dir="ltr" className={cn("flex shrink-0 flex-col border-t border-(--s-field) px-2 py-1", open && "h-2/5")}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex h-7 shrink-0 items-center gap-1 rounded-[10px] px-1 text-start text-[13px] font-semibold text-(--s-ink)">
        <ChevronDown className={cn("size-4 shrink-0 transition-transform motion-reduce:transition-none", !open && "-rotate-90")} aria-hidden />
        {t("outline")}
      </button>
      {open && (
        <ul className="min-h-0 flex-1 overflow-y-auto">
          {symbols.map((symbol, index) => (
            <li key={index}>
              <button type="button" onClick={() => onPick(file!.id, { line: symbol.line, column: symbol.column })} className="flex h-6 w-full min-w-0 items-center gap-2 rounded-[8px] ps-6 pe-2 text-start text-(--s-body) hover:bg-(--s-fill) hover:text-(--s-ink)">
                <span className="ide-name min-w-0 flex-1 truncate text-[12px]">{symbol.name}</span>
                <span className="shrink-0 text-[11px] text-(--s-faint)">{symbol.line}</span>
              </button>
            </li>
          ))}
          {symbols.length === 0 && <li className="px-6 py-1 text-[12px] text-(--s-subtle)">{t("noOutline")}</li>}
        </ul>
      )}
    </section>
  );
}
