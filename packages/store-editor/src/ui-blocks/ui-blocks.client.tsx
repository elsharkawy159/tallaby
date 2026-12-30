"use client";

import "../editor-chrome.css";
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Bookmark, ChevronDown, CircleAlert, CircleCheck, ClipboardPaste, Eye, Info, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "zustand";
import type { SiteLocale } from "@workspace/store-sections";
import { instanceFromBlock, type CodeProps, type SavedBlock } from "@workspace/lib/store-sites/blocks";
import { partState } from "../ide/site-tree.lib";
import { blockFileId, codeNodeOfFile, pageFileId, parseFileId, type SiteDraftPage } from "@workspace/lib/store-sites/site-files";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@workspace/ui/components/alert-dialog";
import { Button } from "@workspace/ui/components/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@workspace/ui/components/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui/components/select";
import { SheetTitle } from "@workspace/ui/components/sheet";
import { cn } from "@workspace/ui/lib/utils";
import { EditorAdapterProvider } from "../adapter.client";
import type { CodeImportSection, EditorAdapter } from "../adapter.types";
import { importedSections } from "../blocks/imported-sections.lib";
import type { PasteAddResult } from "../blocks/paste-code-dialog.client";
import { cardFromGrid } from "../blocks/paste-code.lib";
import { PromptBox } from "../blocks/prompt-box.client";
import { ConfirmDialog, RenameDialog, type ConfirmRequest } from "../ide/ide-dialogs.client";
import { useIdeErrorText } from "../ide/ide-text.client";
import { createIdeStore, type ActionOutcome } from "../ide/ide.store";
import type { IdeInitial } from "../ide/ide.client";
import type { IdeAdapter, IdeErrorKey, IdePart } from "../ide/ide-adapter.types";
import { starterPart } from "../ide/starters.lib";
import { openTab, restoreTabs, serializeTabs, tabsStorageKey } from "../ide/tabs.lib";
import { draftWithValues } from "../ide/values.lib";
import { newId } from "../lib/editor.lib";
import { SAFE_STORAGE } from "../lib/safe-storage.client";
import { EditorSheet } from "../shell/editor-sheet.client";
import { ModeTopbar } from "../shell/mode-topbar.client";
import { useDraftCheck } from "../state/use-draft-check.client";
import { useHydrated } from "../state/use-hydrated.client";
import { useMediaQuery } from "../state/use-media-query.client";
import { useModePage } from "../state/use-mode-page.client";
import { BlockCards, PickBlockDialog, type BlockLook } from "./block-cards.client";
import { PagePreview, type Outline } from "./page-preview.client";
import { SectionList } from "./section-list.client";
import { ChangePartDialog, StoreParts, type PartAction } from "./store-parts.client";
import { idOfSection, isFirstUse, isProductSlug, outlineOf, pageOrder, partRows, roomOn, sectionRows, writtenIn, type RowAction, type SectionRow } from "./ui-blocks.lib";

// The converter's dialog and the fields load when they open: the lists and the preview are there first.
const PasteCodeDialog = lazy(() => import("../blocks/paste-code-dialog.client"));
const EditPanel = lazy(() => import("./edit-panel.client"));

type Names = { ar?: string; en?: string };
export type UiBlocksInitial = IdeInitial & {
  /** What each page is called, by page id. */
  pageNames: Record<string, Names>;
};

type Paste = { mode: "insert"; index: number | null } | { mode: "replace"; row: SectionRow } | { mode: "part"; part: IdePart };
type DialogState =
  | { type: "paste"; paste: Paste }
  | { type: "pick"; index: number | null }
  | { type: "change"; part: IdePart }
  | { type: "confirm"; request: ConfirmRequest }
  | { type: "rename"; row: SectionRow }
  | { type: "saveBlock"; row: SectionRow }
  | { type: "renameBlock"; block: SavedBlock }
  | null;

/** Typing pauses this long before a field is saved. */
const SAVE_DELAY = 900;
const makeNodeId = () => newId("n");

/**
 * UI Blocks (ROADMAP F-119g, code-blocks design §7.1): the website as plain
 * lists (store parts, a page's sections, My Blocks) for a seller who has code
 * from ChatGPT and doesn't read it. The same draft as Drag & Drop and the Code
 * Editor, through the Code Editor's store and host.
 */
export function StoreUiBlocks({ initial, adapter, editor }: { initial: UiBlocksInitial; adapter: IdeAdapter; /** Drag & Drop's host: the converter and the media library. */ editor: EditorAdapter }) {
  const hydrated = useHydrated();
  const t = useTranslations("storeEditor.uiBlocks");
  if (!hydrated) {
    return (
      <div className="store-editor-chrome grid h-dvh place-items-center bg-background" aria-busy>
        <p className="flex items-center gap-2 text-sm text-(--s-muted)">
          <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
          {t("loading")}
        </p>
      </div>
    );
  }
  return (
    <EditorAdapterProvider adapter={editor}>
      <UiBlocks initial={initial} adapter={adapter} editor={editor} />
    </EditorAdapterProvider>
  );
}

function UiBlocks({ initial, adapter, editor }: { initial: UiBlocksInitial; adapter: IdeAdapter; editor: EditorAdapter }) {
  const t = useTranslations("storeEditor.uiBlocks");
  const tParts = useTranslations("storeEditor.ide.parts");
  const uiLocale = useLocale();
  const ideErrorText = useIdeErrorText();
  const { readOnly, view, links } = initial;
  const compact = useMediaQuery("(max-width: 767.98px)");

  const [ide] = useState(() => createIdeStore({ site: initial.site, adapter, hasChanges: initial.hasUnpublishedChanges }));
  const { site, values, saving, busy, hasChanges } = useStore(ide);
  // What the seller typed shows at once, saved or not.
  const draft = useMemo(() => draftWithValues(site.draft, values, makeNodeId), [site.draft, values]);

  const [pageId, setPageId] = useState<string | null>(null);
  const page: SiteDraftPage | null = draft.pages.find((p) => p.id === pageId) ?? draft.pages.find((p) => p.isHome) ?? draft.pages[0] ?? null;
  const [locale, setLocale] = useState<SiteLocale>(draft.defaultLocale);
  // A section or a store part, by file id.
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [previewSheet, setPreviewSheet] = useState(false);
  const closeDialog = () => setDialog(null);

  const rows = useMemo(() => sectionRows(draft, page, uiLocale), [draft, page, uiLocale]);
  const parts = useMemo(() => partRows(draft), [draft]);
  const firstUse = isFirstUse(draft);
  const disabled = readOnly || busy;
  const pageName = (p: SiteDraftPage) => {
    const name = initial.pageNames[p.id];
    return (uiLocale === "en" ? name?.en || name?.ar : name?.ar || name?.en) || (p.isHome ? t("page.home") : isProductSlug(p) ? t("page.product") : p.slug);
  };
  const nameOf = (id: string): string => {
    const ref = parseFileId(id);
    return ref?.type === "page" ? (rows.find((row) => row.id === id)?.name ?? "") : ref && ref.type !== "theme" && ref.type !== "block" ? tParts(ref.type) : "";
  };
  const errorText = useCallback((error: IdeErrorKey) => (error === "versionConflict" || error === "notFound" ? t("errors.changedElsewhere") : ideErrorText(error)), [t, ideErrorText]);

  // ---- Saving the fields ------------------------------------------------------

  const [failed, setFailed] = useState<IdeErrorKey | null>(null);
  const pending = Object.keys(values).length > 0;
  const saveFields = useCallback(async (): Promise<boolean> => {
    const outcome = await ide.saveAllValues();
    // A conflict asks by itself (below).
    setFailed(!outcome.ok && outcome.reason === "error" ? outcome.error : null);
    return outcome.ok;
  }, [ide]);
  useEffect(() => {
    if (!Object.values(values).some((edit) => !edit.conflict)) return;
    const timer = setTimeout(() => void saveFields(), SAVE_DELAY);
    return () => clearTimeout(timer);
  }, [values, saveFields]);
  /** Before a change to the lists, a preview, a publish or another editor: everything is saved, or the seller is told. */
  const flush = useCallback(async (): Promise<boolean> => {
    await ide.settled();
    const saved = await saveFields();
    if (!saved && !Object.values(ide.getState().values).some((edit) => edit.conflict)) toast.error(t("save.failed"), { id: "ui-blocks-save" });
    return saved;
  }, [ide, saveFields, t]);
  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (ide.hasUnsaved() || ide.getState().busy) event.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [ide]);

  // Changes made elsewhere just show; fields changed here and there ask.
  useDraftCheck(ide.check);
  const conflict = Object.entries(values).find(([, edit]) => edit.conflict);

  const mode = useModePage({ publish: adapter.publish, previewLink: adapter.previewLink, flush, isLive: initial.isLive, onPublishStart: ide.publishStarted });

  // ---- Changes to the lists -----------------------------------------------------

  const done = async (run: () => Promise<ActionOutcome>, message?: string): Promise<boolean> => {
    if (!(await flush())) return false;
    const outcome = await run();
    if (!outcome.ok) {
      toast.error(errorText(outcome.error));
      return false;
    }
    if (message) {
      const { undo } = outcome;
      toast.success(message, undo && { duration: 8000, action: { label: t("done.undo"), onClick: () => void done(undo, t("done.undone")) } });
    }
    return true;
  };
  /** A store part changed, with the way back to what it was. */
  const changePart = (part: IdePart, run: () => Promise<ActionOutcome>) => {
    const { draft: now } = ide.getState().site;
    // A part drawn from the theme's file has no code of its own to put back.
    const before = partState(now, part) === "code" ? codeNodeOfFile(now, part)?.props : undefined;
    const undo = () => (before ? ide.actions.replacePart(part, before as CodeProps) : ide.actions.restorePart(part));
    return async (): Promise<ActionOutcome> => {
      const outcome = await run();
      return outcome.ok ? { ok: true, undo } : outcome;
    };
  };
  const pick = (id: string | null) => {
    setSelected(id);
    setHovered(null);
  };
  const openEdit = (id: string) => {
    pick(id);
    setEditing(id);
    // A page ChatGPT wrote in the store's other language: its fields open in that one, not empty.
    const node = codeNodeOfFile(draft, id);
    if (node) setLocale(writtenIn(node, locale, view.locales));
  };
  /** The Code Editor, with this section's code open. */
  const editCode = (id: string) => {
    if (!links.codeEditor) return;
    const key = tabsStorageKey(initial.storeId);
    const tabs = restoreTabs(SAFE_STORAGE.getItem(key), new Set(ide.getState().files.map((file) => file.id)));
    SAFE_STORAGE.setItem(key, serializeTabs(openTab(tabs, id)));
    void mode.switchMode(links.codeEditor);
  };

  const onAdd = async (sections: CodeImportSection[]): Promise<PasteAddResult> => {
    if (dialog?.type !== "paste") return { ok: false, message: t("errors.changedElsewhere") };
    const { paste } = dialog;
    if (!(await flush())) return { ok: false, message: t("save.failed") };
    const now = ide.getState().site.draft;
    if (paste.mode === "part") {
      const { part } = paste;
      const code = part === "card" ? cardFromGrid(sections[0]!.props) : sections[0]!.props;
      if (!code) return { ok: false, message: t("errors.changedElsewhere") };
      const run = changePart(part, () => ide.actions.replacePart(part, code));
      const outcome = await run();
      if (!outcome.ok) return { ok: false, message: errorText(outcome.error) };
      void done(async () => outcome, t("done.part", { name: tParts(part) }));
      pick(part);
      return { ok: true };
    }
    const used = [...now.pages.flatMap((p) => p.content.sections), now.header, now.footer];
    const instances = importedSections(sections, used, makeNodeId, () => newId("s"));
    const target = paste.mode === "replace" ? paste.row.place.pageId : page!.id;
    const outcome = await ide.actions.putSections(target, instances, paste.mode === "replace" ? { replaces: paste.row.place.sectionId } : { index: paste.index });
    if (!outcome.ok) return { ok: false, message: errorText(outcome.error) };
    void done(async () => outcome, t(paste.mode === "replace" ? "done.replaced" : "done.added", { count: instances.length }));
    pick(pageFileId(target, instances[0]!.id));
    return { ok: true };
  };
  const addBlock = async (block: SavedBlock, index: number | null) => {
    if (!page) return;
    closeDialog();
    const instance = instanceFromBlock(block, makeNodeId);
    if (await done(() => ide.actions.putSections(page.id, [instance], { index }), t("done.added", { count: 1 }))) pick(pageFileId(page.id, instance.id));
  };

  const onRowAction = (action: RowAction, row: SectionRow) => {
    const { place, name } = row;
    switch (action) {
      case "edit":
        return openEdit(row.id);
      case "dragDrop":
        return void (links.manualEditor && mode.switchMode(links.manualEditor));
      case "replace":
        return setDialog({ type: "paste", paste: { mode: "replace", row } });
      case "duplicate":
        return void done(() => ide.actions.duplicate(place), t("done.duplicated", { name }));
      case "rename":
        return setDialog({ type: "rename", row });
      case "saveBlock":
        return setDialog({ type: "saveBlock", row });
      case "moveUp":
      case "moveDown":
        return void done(() => ide.actions.move(place, action === "moveUp" ? -1 : 1));
      case "editCode":
        return editCode(row.id);
      case "delete":
        return void done(() => ide.actions.remove(row), t("done.deleted", { name })).then((ok) => ok && pick(null));
    }
  };
  const onPartAction = (action: PartAction, part: IdePart) => {
    switch (action) {
      case "change":
        pick(part);
        return setDialog({ type: "change", part });
      case "edit":
        return openEdit(part);
      case "editCode":
        return editCode(part);
      case "restore":
        return setDialog({
          type: "confirm",
          request: {
            title: t("parts.restoreTitle", { name: tParts(part) }),
            body: t("parts.restoreBody"),
            confirm: t("parts.restore"),
            run: () => void done(changePart(part, () => ide.actions.restorePart(part)), t("done.restored", { name: tParts(part) })),
          },
        });
    }
  };

  // ---- Parts of the screen ----------------------------------------------------------

  const editNode = editing ? codeNodeOfFile(draft, editing) : null;
  // Deleted or replaced elsewhere: back to the lists.
  if (editing && !editNode && !values[editing]) setEditing(null);

  const status = (
    <span role="status" className="flex items-center gap-1.5">
      {failed && pending && !saving.length ? (
        <>
          <CircleAlert className="size-3.5 shrink-0 text-destructive" aria-hidden />
          <span className="text-destructive">{t("save.failedShort")}</span>
          <button type="button" className="font-semibold underline underline-offset-2" onClick={() => void saveFields()}>
            {t("save.retry")}
          </button>
        </>
      ) : pending || saving.length || busy ? (
        <>
          <LoaderCircle className="size-3.5 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden />
          {t("save.saving")}
        </>
      ) : (
        <>
          <CircleCheck className="size-3.5 shrink-0 text-(--success)" aria-hidden />
          {t("save.saved")}
        </>
      )}
    </span>
  );

  const shown = hovered ?? selected;
  const outline: Outline | null = shown ? { key: shown, selectors: outlineOf(draft, page, shown), name: nameOf(shown), show: hovered && hovered !== selected ? "far" : "always" } : null;
  const preview = (
    <PagePreview
      draft={draft}
      page={page}
      view={view}
      adapter={adapter}
      locale={locale}
      onLocale={setLocale}
      outline={outline}
      onPick={(sectionId) => {
        const id = page && idOfSection(draft, page, sectionId);
        if (!id) return;
        pick(id);
        setPreviewSheet(false);
        // The fields on screen follow to the pressed section, when it has any.
        if (!editing || editing === id) return;
        if (rows.some((row) => row.id === id && row.editable) || parts.some((p) => p.part === id && p.editable)) openEdit(id);
        else setEditing(null);
      }}
    />
  );
  const look: BlockLook = useMemo(
    () => ({ view, designSystem: draft.designSystem, defaultLocale: draft.defaultLocale, locale, adapter }),
    [view, draft.designSystem, draft.defaultLocale, locale, adapter],
  );
  const paste = (index: number | null) => setDialog({ type: "paste", paste: { mode: "insert", index } });

  const lists = (
    <div className="space-y-7 p-4 pb-12 max-md:pb-6">
      {firstUse && !readOnly && <HowTo storeName={initial.storeName} siteLocale={draft.defaultLocale} disabled={disabled} onPaste={() => paste(null)} />}

      <Group title={t("parts.title")} hint={t("parts.hint")}>
        <StoreParts rows={parts} selected={selected} disabled={disabled} onSelect={pick} onHover={setHovered} onAction={onPartAction} />
      </Group>

      <Group title={t("page.title")}>
        {page && (
          <Select
            value={page.id}
            onValueChange={(id) => {
              setPageId(id);
              pick(null);
            }}
          >
            <SelectTrigger aria-label={t("page.label")} className="h-11 w-full border-(--s-field) bg-(--s-surface) text-[13.5px] font-semibold text-(--s-ink)">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {pageOrder(draft.pages).map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {pageName(p)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {page && isProductSlug(page) && (
          <p className="flex items-start gap-2 rounded-xl bg-(--s-tint) p-3 text-xs leading-relaxed text-(--s-muted)">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {t("page.productNote")}
          </p>
        )}
        {rows.length > 0 ? (
          <SectionList
            rows={rows}
            selected={selected}
            disabled={disabled}
            onSelect={pick}
            onHover={setHovered}
            onAction={onRowAction}
            onHide={(row) => void done(() => ide.actions.setHidden(row.place, !row.hidden))}
            onMove={async (row, toIndex) => void (await done(() => ide.actions.moveTo(row.place, toIndex)))}
            insert={(index, trigger) => (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
                <DropdownMenuContent align="center">
                  <DropdownMenuItem onSelect={() => setTimeout(() => paste(index), 0)}>
                    <ClipboardPaste aria-hidden />
                    {t("sections.paste")}
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setTimeout(() => setDialog({ type: "pick", index }), 0)}>
                    <Bookmark aria-hidden />
                    {t("sections.fromBlocks")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          />
        ) : (
          <p className="rounded-[14px] border border-dashed border-(--s-field-strong) p-4 text-center text-[13px] leading-relaxed text-(--s-muted)">{t("sections.empty")}</p>
        )}
        {!readOnly && (
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={disabled} onClick={() => paste(null)} className="h-11 flex-auto rounded-[13px]">
              <ClipboardPaste aria-hidden />
              {t("sections.paste")}
            </Button>
            {draft.blocks.length > 0 && (
              <Button type="button" variant="outline" disabled={disabled} onClick={() => setDialog({ type: "pick", index: null })} className="h-11 flex-auto rounded-[13px]">
                <Bookmark aria-hidden />
                {t("sections.fromBlocks")}
              </Button>
            )}
          </div>
        )}
      </Group>

      <Group title={t("blocks.title")} hint={draft.blocks.length ? t("blocks.hint") : undefined}>
        {draft.blocks.length > 0 ? (
          <BlockCards
            blocks={draft.blocks}
            look={look}
            disabled={disabled}
            onAdd={(block) => void addBlock(block, null)}
            onRename={(block) => setDialog({ type: "renameBlock", block })}
            onDelete={(block) => void done(() => ide.actions.remove({ id: blockFileId(block.id), blockId: block.id }), t("done.deleted", { name: block.name }))}
          />
        ) : (
          <p className="rounded-[14px] border border-dashed border-(--s-field-strong) p-4 text-[13px] leading-relaxed text-(--s-muted)">{t("blocks.empty")}</p>
        )}
      </Group>

      {!firstUse && !readOnly && (
        <details className="group rounded-[16px] border border-(--s-line) px-4">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 text-[13px] font-semibold text-(--s-ink) [&::-webkit-details-marker]:hidden">
            <span className="flex-1">{t("start.again")}</span>
            <ChevronDown className="size-4 text-(--s-muted) transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
          </summary>
          <div className="pb-4">
            <PromptBox storeName={initial.storeName} siteLocale={draft.defaultLocale} bare />
          </div>
        </details>
      )}
    </div>
  );

  const column = editing && editNode ? (
    <Suspense fallback={<LoaderCircle className="mx-auto mt-16 size-5 animate-spin text-(--s-subtle) motion-reduce:animate-none" aria-label={t("loading")} />}>
      <EditPanel
        node={editNode}
        name={nameOf(editing)}
        storeId={initial.storeId}
        readOnly={readOnly}
        catalog={view.catalog}
        locales={view.locales}
        locale={locale}
        onLocale={setLocale}
        onChange={(change) => ide.editValues(editing, change)}
        onBack={() => setEditing(null)}
        status={status}
      />
    </Suspense>
  ) : null;

  return (
    <div className={cn("store-editor-chrome flex h-dvh flex-col overflow-hidden bg-background", view.fontClassName)}>
      <h1 className="sr-only">{t("title")}</h1>
      <ModeTopbar
        mode="blocks"
        storeName={initial.storeName}
        links={links}
        page={mode}
        previewEnabled={initial.previewEnabled && !readOnly}
        canPublish={!readOnly && (hasChanges || pending)}
        tools={!compact && !readOnly && <div className="me-1 text-xs text-(--s-muted) max-lg:hidden">{status}</div>}
      />
      {readOnly && <p className="bg-accent-soft px-4 py-2 text-center text-sm text-accent-ink">{t("readOnly")}</p>}

      <div className="flex min-h-0 flex-1">
        <aside aria-label={t("title")} className="flex w-[400px] shrink-0 flex-col border-e border-(--s-field) bg-(--s-surface-2) max-xl:w-[360px] max-lg:w-[330px] max-md:w-full max-md:border-e-0">
          {column}
          {/* Kept while the fields are open, so the lists are where the seller left them. */}
          <div hidden={column !== null} className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
            {lists}
          </div>
        </aside>
        {!compact && <main className="min-w-0 flex-1">{preview}</main>}
      </div>

      {compact && (
        <>
          <div className="flex shrink-0 gap-2 border-t border-(--s-field) bg-(--s-surface) p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
            <Button type="button" variant="outline" onClick={() => setPreviewSheet(true)} className="h-12 flex-1 rounded-[14px] text-sm">
              <Eye aria-hidden />
              {t("preview.open")}
            </Button>
          </div>
          <EditorSheet open={previewSheet} onOpenChange={setPreviewSheet} height="h-[88dvh]" className={view.fontClassName}>
            <div className="flex h-10 shrink-0 items-center px-4 pe-14">
              <SheetTitle className="truncate text-[15px] font-bold text-(--s-ink)">{page ? pageName(page) : t("preview.label")}</SheetTitle>
            </div>
            <div className="min-h-0 flex-1 pb-[env(safe-area-inset-bottom)]">{preview}</div>
          </EditorSheet>
        </>
      )}

      {/* ---- Dialogs ---- */}
      {dialog?.type === "paste" && editor.code?.importHtml && page && (
        <Suspense fallback={null}>
          <PasteCodeDialog
            open
            onOpenChange={(open) => !open && closeDialog()}
            mode={dialog.paste.mode}
            part={dialog.paste.mode === "part" ? dialog.paste.part : undefined}
            importHtml={editor.code.importHtml}
            locale={locale}
            catalog={view.catalog}
            site={{ store: view.store, designSystem: draft.designSystem, defaultLocale: draft.defaultLocale, fontClassName: view.fontClassName }}
            limits={dialog.paste.mode === "part" ? undefined : roomOn(draft, page, dialog.paste.mode === "replace" ? dialog.paste.row.place.sectionId : undefined)}
            onAdd={onAdd}
          />
        </Suspense>
      )}
      {dialog?.type === "pick" && <PickBlockDialog blocks={draft.blocks} look={look} onAdd={(block) => void addBlock(block, dialog.index)} onClose={closeDialog} />}
      {dialog?.type === "change" && (
        <ChangePartDialog
          part={dialog.part}
          hasProducts={view.catalog.products.length > 0}
          onPaste={() => setDialog({ type: "paste", paste: { mode: "part", part: dialog.part } })}
          onReady={() => {
            const { part } = dialog;
            closeDialog();
            void done(changePart(part, () => ide.actions.replacePart(part, starterPart(part, { translated: view.locales.length > 1 }))), t("done.part", { name: tParts(part) }));
          }}
          onClose={closeDialog}
        />
      )}
      <ConfirmDialog request={dialog?.type === "confirm" ? dialog.request : null} onClose={closeDialog} />
      {dialog?.type === "rename" && (
        <RenameDialog
          name={dialog.row.name}
          onClose={closeDialog}
          onRename={(name) => {
            closeDialog();
            void done(() => ide.actions.rename(dialog.row, name));
          }}
        />
      )}
      {dialog?.type === "renameBlock" && (
        <RenameDialog
          name={dialog.block.name}
          onClose={closeDialog}
          onRename={(name) => {
            closeDialog();
            void done(() => ide.actions.rename({ id: blockFileId(dialog.block.id), blockId: dialog.block.id }, name));
          }}
        />
      )}
      {dialog?.type === "saveBlock" && (
        <RenameDialog
          name={dialog.row.name}
          texts={{ title: t("blocks.saveTitle"), hint: t("blocks.saveHint"), confirm: t("blocks.saveConfirm") }}
          onClose={closeDialog}
          onRename={(name) => {
            closeDialog();
            void done(() => ide.actions.saveBlock(dialog.row.place, name), t("done.saved", { name }));
          }}
        />
      )}
      {conflict && <ConflictDialog gone={conflict[1].conflict === "gone"} onAnswer={(answer) => void ide.resolveValues(conflict[0], answer)} />}
    </div>
  );
}

function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-2.5">
      <div>
        <h2 className="text-[14px] font-bold text-(--s-ink)">{title}</h2>
        {hint && <p className="mt-0.5 text-xs leading-relaxed text-(--s-muted)">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

/** The first visit: how a design from ChatGPT gets into the store, with its first step right there. */
function HowTo({ storeName, siteLocale, disabled, onPaste }: { storeName: string; siteLocale: SiteLocale; disabled: boolean; onPaste: () => void }) {
  const t = useTranslations("storeEditor.uiBlocks.start");
  return (
    <section className="rounded-[18px] border-[1.5px] border-(--s-primary) bg-(--s-surface) p-4">
      <h2 className="text-base font-bold text-balance text-(--s-ink)">{t("title")}</h2>
      <ol className="mt-4 space-y-5">
        <Step number={1} title={t("copy")}>
          <PromptBox storeName={storeName} siteLocale={siteLocale} bare />
        </Step>
        <Step number={2} title={t("paste")}>
          <Button type="button" disabled={disabled} onClick={onPaste} className="h-11 w-full rounded-[13px]">
            <ClipboardPaste aria-hidden />
            {t("pasteAction")}
          </Button>
        </Step>
        <Step number={3} title={t("publish")} />
      </ol>
    </section>
  );
}

function Step({ number, title, children }: { number: number; title: string; children?: ReactNode }) {
  return (
    <li className="grid grid-cols-[28px_minmax(0,1fr)] gap-x-3 gap-y-2.5">
      <span aria-hidden className="grid size-7 place-items-center rounded-full bg-(--s-hover) font-montserrat text-[13px] font-bold text-(--s-link)">
        {number}
      </span>
      <p className="self-center text-[13.5px] leading-snug font-semibold text-(--s-ink)">{title}</p>
      {children && <div className="col-start-2">{children}</div>}
    </li>
  );
}

/** The same text was changed here and in another tab. */
function ConflictDialog({ gone, onAnswer }: { gone: boolean; onAnswer: (answer: "mine" | "theirs") => void }) {
  const t = useTranslations("storeEditor.uiBlocks.conflict");
  const newest = useRef<HTMLButtonElement>(null);
  return (
    <AlertDialog open>
      <AlertDialogContent onOpenAutoFocus={() => newest.current?.focus()}>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("title")}</AlertDialogTitle>
          <AlertDialogDescription>{t(gone ? "gone" : "body")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          {!gone && <AlertDialogCancel onClick={() => onAnswer("mine")}>{t("mine")}</AlertDialogCancel>}
          <AlertDialogAction ref={newest} onClick={() => onAnswer("theirs")}>
            {t("newest")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
