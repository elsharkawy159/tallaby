"use client";

import "../editor-chrome.css";
import "./ide.css";
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CircleAlert, CircleHelp, Eye, EyeOff, Files, FolderArchive, LoaderCircle, Save, SaveAll, Search, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "zustand";
import { Button } from "@workspace/ui/components/button";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup, useResizableLayout } from "@workspace/ui/components/resizable";
import { SheetTitle } from "@workspace/ui/components/sheet";
import { cn } from "@workspace/ui/lib/utils";
import type { CodeIssueView } from "../adapter.types";
import type { EditorLinks } from "../lib/editor-links.lib";
import { SAFE_STORAGE } from "../lib/safe-storage.client";
import { EditorSheet } from "../shell/editor-sheet.client";
import { ModeTopbar, TopbarAction } from "../shell/mode-topbar.client";
import { useDraftCheck } from "../state/use-draft-check.client";
import { useHydrated } from "../state/use-hydrated.client";
import { useIsBelowLg } from "../state/use-media-query.client";
import { useModePage } from "../state/use-mode-page.client";
import { replaceInText } from "./find.lib";
import type { IdeAdapter, IdeSite } from "./ide-adapter.types";
import { aiFileSupported, fixableIssues } from "./ide-ai.lib";
import { IdeAiPanel, useIdeAi } from "./ide-ai-panel.client";
import { CompareDialog, ConfirmDialog, HelpDialog, RenameDialog, UnsavedDialog, type ConfirmRequest } from "./ide-dialogs.client";
import type { CursorPosition } from "./ide-editor.client";
import { IdeFiles } from "./ide-files.client";
import { IdeSearch, QuickOpenDialog } from "./ide-find.client";
import { ConflictBanner, IdeTabs, ProblemsPanel, StatusBar, type Problem } from "./ide-panels.client";
import { IdePreview, type IdePreviewStore } from "./ide-preview.client";
import { dirtyIds, isDirty } from "./ide-sync.lib";
import { isMac, ltr, useCodeMirrorPhrases, useIdeErrorText, useIssueText } from "./ide-text.client";
import { createIdeStore, type ActionOutcome, type SaveOutcome } from "./ide.store";
import { ThemeFilesDialog } from "./ide-theme.client";
import { baseName, findRow, siteTree, type FileAction, type TreeRow } from "./site-tree.lib";
import { starterPart } from "./starters.lib";
import { restoreTabs, serializeTabs, tabsStorageKey } from "./tabs.lib";

// CodeMirror loads after the page: the file list and the preview are there first.
const IdeEditor = lazy(() => import("./ide-editor.client"));

export type IdeInitial = {
  storeId: string;
  storeName: string;
  readOnly: boolean;
  isLive: boolean;
  hasUnpublishedChanges: boolean;
  /** "Preview on my store" is set up. */
  previewEnabled: boolean;
  links: EditorLinks;
  site: IdeSite;
  view: IdePreviewStore;
  /** A link to one file: it opens in front of the last visit's tabs. A file the store doesn't have is ignored. */
  openFile?: string;
  /** With `openFile` the header or footer: asks to turn its Drag & Drop design into code. */
  askConvert?: boolean;
};

type DialogState =
  | { type: "confirm"; request: ConfirmRequest }
  | { type: "rename"; row: TreeRow; name: string }
  | { type: "close"; id: string }
  | { type: "leave"; href: string }
  | { type: "compare"; id: string }
  | null;

/**
 * The Code Editor (ROADMAP F-119f, code-blocks design §7.2): the store's draft
 * as files, with tabs, problems, search and a live preview. It edits the same
 * draft as Drag & Drop and UI Blocks, through the host's `IdeAdapter`.
 */
export function StoreIde({ initial, adapter }: { initial: IdeInitial; adapter: IdeAdapter }) {
  const hydrated = useHydrated();
  const t = useTranslations("storeEditor.ide");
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
  return <Ide initial={initial} adapter={adapter} />;
}

function Ide({ initial, adapter }: { initial: IdeInitial; adapter: IdeAdapter }) {
  const t = useTranslations("storeEditor.ide");
  const uiLocale = useLocale();
  const errorText = useIdeErrorText();
  const issueText = useIssueText();
  const phrases = useCodeMirrorPhrases();
  const { readOnly } = initial;
  const compact = useIsBelowLg();

  const [ide] = useState(() => {
    const store = createIdeStore({ site: initial.site, adapter, hasChanges: initial.hasUnpublishedChanges });
    const known = new Set(store.getState().files.map((f) => f.id));
    const tabs = restoreTabs(SAFE_STORAGE.getItem(tabsStorageKey(initial.storeId)), known);
    for (const id of tabs.open) store.open(id);
    if (tabs.active) store.open(tabs.active);
    if (initial.openFile && known.has(initial.openFile)) store.open(initial.openFile);
    return store;
  });
  const { site, files, buffers, tabs, saving, busy, hasChanges, goTo } = useStore(ide);
  const folders = useMemo(() => siteTree(site.draft, files), [site.draft, files]);
  const open = useMemo(() => tabs.open.flatMap((id) => buffers[id] ?? []), [tabs.open, buffers]);
  const active = (tabs.active !== null && buffers[tabs.active]) || null;
  const dirty = useMemo(() => new Set(dirtyIds(buffers)), [buffers]);

  const [side, setSide] = useState<"files" | "search">("files");
  const [sheet, setSheet] = useState<"files" | "search" | "preview" | "problems" | "ai" | null>(null);
  const [aiOpen, setAiOpen] = useState(true);
  const [previewOpen, setPreviewOpen] = useState(true);
  const [problemsOpen, setProblemsOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [help, setHelp] = useState(false);
  const [themeFiles, setThemeFiles] = useState(false);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [cursor, setCursor] = useState<CursorPosition>({ line: 1, column: 1 });
  const leaving = useRef(false);
  // The AI panel (F-142p): only when the host gives it (the AI is on for this seller) and the store can be edited.
  const ai = useIdeAi(readOnly ? undefined : adapter.ai, ide, uiLocale);

  useEffect(() => SAFE_STORAGE.setItem(tabsStorageKey(initial.storeId), serializeTabs(tabs)), [tabs, initial.storeId]);

  const problems = useMemo<Problem[]>(() => open.flatMap((file) => file.issues.map((issue) => ({ file, issue }))), [open]);
  // A long list is cut and its last line counts the rest.
  const problemCount = problems.reduce((sum, { issue }) => sum + (issue.code === "more_issues" ? Number(issue.params?.count ?? 0) : 1), 0);
  // The marks in the text say it in the seller's language too.
  const marks = useMemo(
    () =>
      (active?.issues ?? []).filter((issue) => issue.code !== "more_issues").map((issue) => {
        const { text, detail, fallback } = issueText(issue);
        return { ...issue, message: [text, detail ?? fallback].filter(Boolean).join(" ") };
      }),
    [active?.issues, issueText],
  );

  // ---- Saving -------------------------------------------------------------

  /** Says why a file wasn't saved; true when it was. */
  const report = useCallback(
    (outcome: SaveOutcome): boolean => {
      if (outcome.ok) return true;
      const id = ide.getState().tabs.active;
      if (outcome.reason === "conflict") {
        if (id) setDialog({ type: "compare", id });
      } else if (outcome.reason === "issues") {
        setProblemsOpen(true);
        const path = (id && ide.getState().buffers[id]?.path) || "";
        toast.error(t("toasts.fixFirst", { name: ltr(baseName(path)) }), { id: "ide-save" });
      } else toast.error(errorText(outcome.error), { id: "ide-save" });
      return false;
    },
    [ide, t, errorText],
  );
  const saveFile = useCallback(
    async (id: string) => {
      if (readOnly) return false;
      const outcome = await ide.save(id);
      if (!outcome.ok) ide.open(id);
      return report(outcome);
    },
    [ide, readOnly, report],
  );
  const saveAll = useCallback(async () => readOnly || report(await ide.saveAll()), [ide, readOnly, report]);

  const page = useModePage({ publish: adapter.publish, previewLink: adapter.previewLink, flush: saveAll, isLive: initial.isLive, onPublishStart: ide.publishStarted });

  const leave = (href: string) => {
    leaving.current = true;
    window.location.assign(href);
  };
  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!leaving.current && ide.hasUnsaved()) event.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [ide]);

  // ---- Changes made elsewhere -----------------------------------------------

  // Files with nothing unsaved just show the newer text; the others get the banner and a mark on their tab.
  useDraftCheck(ide.check);

  // ---- The file list --------------------------------------------------------

  const openFile = useCallback(
    (id: string, at?: CursorPosition) => {
      ide.open(id, at);
      setSheet(null);
    },
    [ide],
  );
  const done = async (running: Promise<ActionOutcome>, message?: string) => {
    const outcome = await running;
    if (!outcome.ok) return void toast.error(errorText(outcome.error));
    setSheet(null);
    if (!message) return;
    const { undo } = outcome;
    toast.success(message, undo && { duration: 8000, action: { label: t("done.undo"), onClick: () => void done(undo(), t("done.undone")) } });
  };

  const rowTitle = (row: TreeRow): string => (row.part ? t(`parts.${row.part.key}`) : row.file?.title ? (uiLocale === "en" ? row.file.title.en : row.file.title.ar) : row.name);
  const askReplace = (row: TreeRow) => {
    const name = rowTitle(row);
    const part = row.part?.key;
    setDialog({
      type: "confirm",
      request: {
        title: t("dialogs.replace.title", { name }),
        body: `${t("dialogs.replace.body")}${part ? ` ${t(`dialogs.replace.${part}`)}` : ""}`,
        confirm: t("dialogs.replace.confirm"),
        run: () => void done(part ? ide.actions.replacePart(part, starterPart(part, { translated: initial.view.locales.length > 1 })) : ide.actions.replaceSection(row.place!), t("done.replaceWithCode")),
      },
    });
  };
  /** The section's own design as a Liquid file (F-121), or what stops it from looking the same. */
  const askConvert = async (row: TreeRow) => {
    const { place } = row;
    const part = row.part && row.part.key !== "card" ? row.part.key : null;
    const { draft } = ide.getState().site;
    const section = part ? draft[part] : draft.pages.find((page) => page.id === place?.pageId)?.content.sections.find((s) => s.id === place?.sectionId);
    if (!section) return;
    const name = rowTitle(row);
    const defaultLocale = draft.defaultLocale === "en" ? "en" : "ar";
    const { view } = initial;
    const { chromeToCode, treeToCode } = await import("@workspace/store-sections/code-from-tree");
    const result = part
      ? chromeToCode(part, section, { defaultLocale, name, translated: view.locales.length > 1, hasLogo: Boolean(view.store.logoUrl), appInstall: view.appInstall })
      : treeToCode(section, { defaultLocale, name, first: place?.index === 0 });
    if (!result.ok) {
      const reasons = result.blockers.map((blocker) => t(`convert.blockers.${blocker}`)).join(t("convert.separator"));
      return void toast.error(t("convert.refused", { name }), { description: t("convert.why", { reasons }), duration: 10_000 });
    }
    setDialog({
      type: "confirm",
      request: {
        title: t("convert.title", { name }),
        body: part ? `${t("convert.body")} ${t(`convert.${part}`)}` : t("convert.body"),
        confirm: t("convert.confirm"),
        run: () =>
          void (part
            ? done(ide.actions.replacePart(part, result.props, { converted: true }), t("convert.donePart", { name }))
            : place && done(ide.actions.replaceSection(place, result.props, { converted: true }), t("convert.done"))),
      },
    });
  };

  // A link to one file (`openFile`) is used once: without its parameters a reload neither asks nor jumps again.
  const linkUsed = useRef(false);
  useEffect(() => {
    if (linkUsed.current || !initial.openFile) return;
    linkUsed.current = true;
    const url = new URL(window.location.href);
    url.searchParams.delete("file");
    url.searchParams.delete("convert");
    window.history.replaceState(window.history.state, "", url);
    const row = initial.askConvert && !readOnly ? findRow(folders, initial.openFile) : null;
    if (row?.part && row.file?.kind === "json") void askConvert(row);
  });

  const onAction = (action: FileAction, row: TreeRow) => {
    const { place } = row;
    const name = rowTitle(row);
    switch (action) {
      case "convertToCode":
        return void askConvert(row);
      case "replaceWithCode":
        return askReplace(row);
      case "backToOriginal":
        return setDialog({
          type: "confirm",
          request: { title: t("dialogs.original.title"), body: t("dialogs.original.body"), confirm: t("dialogs.original.confirm"), run: () => void done(ide.actions.restorePart(row.part!.key), t("done.backToOriginal")) },
        });
      case "newBelow":
        return void done(ide.actions.addSection(place!.pageId, place!.sectionId));
      case "duplicate":
        return void done(ide.actions.duplicate(place!));
      case "rename":
        return setDialog({ type: "rename", row, name });
      case "moveUp":
      case "moveDown":
        return void done(ide.actions.move(place!, action === "moveUp" ? -1 : 1));
      case "hide":
      case "show":
        return void done(ide.actions.setHidden(place!, action === "hide"));
      case "delete":
        return setDialog({
          type: "confirm",
          request: {
            title: t("dialogs.delete.title", { name }),
            body: t(row.blockId ? "dialogs.delete.blockBody" : "dialogs.delete.body"),
            confirm: t("dialogs.delete.confirm"),
            destructive: true,
            run: () => void done(ide.actions.remove(row), t("done.delete", { name })),
          },
        });
    }
  };
  const onRow = (row: TreeRow) => {
    if (row.file) openFile(row.id);
    // The original product card has no file of its own.
    else if (!readOnly) askReplace(row);
  };
  const closeFile = useCallback(
    (id: string) => {
      if (isDirty(ide.getState().buffers[id])) setDialog({ type: "close", id });
      else ide.close(id);
    },
    [ide],
  );

  // ---- Shortcuts --------------------------------------------------------------

  const showSearch = useCallback(() => {
    setSide("search");
    if (compact) setSheet("search");
  }, [compact]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      const run = (action: () => void) => {
        event.preventDefault();
        event.stopPropagation();
        action();
      };
      if (key === "s" && event.shiftKey) run(() => void saveAll());
      else if (key === "s")
        run(() => {
          const id = ide.getState().tabs.active;
          if (id) void saveFile(id);
        });
      else if (key === "p" && !event.shiftKey) run(() => setQuickOpen(true));
      else if (key === "f" && event.shiftKey) run(showSearch);
    };
    // Before the text area's own keys, and before the browser's save, print and find.
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [ide, saveAll, saveFile, showSearch]);

  // ---- Parts of the screen ------------------------------------------------------

  const texts = useMemo(() => files.map((f) => ({ id: f.id, path: f.path, text: buffers[f.id]?.text ?? f.text })), [files, buffers]);
  const onChecked = useCallback((id: string, text: string, issues: CodeIssueView[]) => ide.setIssues(id, text, issues), [ide]);
  const mod = isMac() ? "⌘" : "Ctrl+";

  const filesPanel = <IdeFiles folders={folders} activeId={tabs.active} dirty={dirty} uiLocale={uiLocale} disabled={readOnly || busy} onOpen={onRow} onAction={onAction} onNewSection={(pageId) => void done(ide.actions.addSection(pageId))} />;
  const searchPanel = (
    <IdeSearch
      texts={texts}
      canReplace={!readOnly && active !== null}
      onPick={openFile}
      onReplace={(query, replacement, matchCase) => {
        if (!active) return;
        const replaced = replaceInText(active.text, query, replacement, matchCase);
        ide.setText(active.id, replaced.text);
        toast.info(t("search.replaced", { count: replaced.count }), { id: "ide-replaced" });
      }}
    />
  );
  const askAiFix =
    ai &&
    (({ file, issue }: Problem) => {
      openFile(file.id, { line: issue.line ?? 1, column: issue.column ?? 1 });
      setAiOpen(true);
      if (compact) setSheet("ai");
      ai.fix(issue);
    });
  const problemsPanel = (onClose?: () => void) => (
    <ProblemsPanel
      problems={problems}
      onClose={onClose}
      onPick={({ file, issue }) => openFile(file.id, { line: issue.line ?? 1, column: issue.column ?? 1 })}
      onAskAi={askAiFix ? (problem) => (aiFileSupported(buffers[problem.file.id]) && fixableIssues([problem.issue]).length > 0 ? () => askAiFix(problem) : null) : undefined}
    />
  );
  const aiPanel = (header?: ReactNode) => <IdeAiPanel controller={ai} ide={ide} buffer={active} phrases={phrases} creditsHref={initial.links.aiCredits ?? "/settings/plan"} header={header} />;
  const preview = <IdePreview site={site} buffer={active} view={initial.view} adapter={adapter} onChecked={onChecked} />;

  const saveButtons = !readOnly && (
    <>
      {dirty.size > 1 && (
        <TopbarAction label={`${t("saveAll")} (${mod}Shift+S)`} onClick={() => void saveAll()} disabled={saving.length > 0}>
          <SaveAll className="size-4" aria-hidden />
        </TopbarAction>
      )}
      <Button
        variant="outline"
        size="sm"
        title={`${t("save")} (${mod}S)`}
        onClick={() => tabs.active && void saveFile(tabs.active)}
        disabled={!active || !dirty.has(active.id) || saving.includes(active.id)}
        className="h-[38px] rounded-full border-(--s-field) px-4 text-[13px] font-bold"
      >
        {active && saving.includes(active.id) ? <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Save aria-hidden />}
        {t("save")}
      </Button>
    </>
  );

  const editor = (
    <div className="flex h-full min-h-0 min-w-0 flex-col bg-(--s-surface)">
      <IdeTabs
        buffers={open}
        activeId={tabs.active}
        onSelect={(id) => ide.open(id)}
        onClose={closeFile}
        end={
          !compact && (
            <button
              type="button"
              aria-pressed={previewOpen}
              aria-label={t(previewOpen ? "preview.hide" : "preview.show")}
              title={t(previewOpen ? "preview.hide" : "preview.show")}
              onClick={() => setPreviewOpen((on) => !on)}
              className="grid w-10 shrink-0 place-items-center border-s border-(--s-field) text-(--s-muted) hover:bg-(--s-fill) hover:text-(--s-ink)"
            >
              {previewOpen ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
            </button>
          )
        }
      />
      {active?.theirs && <ConflictBanner gone={active.theirs.state === "gone"} onCompare={() => setDialog({ type: "compare", id: active.id })} />}
      <div className="min-h-0 flex-1">
        {active ? (
          <Suspense fallback={<LoaderCircle className="mx-auto mt-16 size-5 animate-spin text-(--s-subtle) motion-reduce:animate-none" aria-label={t("loading")} />}>
            <IdeEditor
              file={active}
              openIds={tabs.open}
              issues={marks}
              readOnly={readOnly}
              label={active.path}
              phrases={phrases}
              goTo={goTo}
              onChange={ide.setText}
              onCursor={setCursor}
            />
          </Suspense>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
            <p aria-hidden className="ide-name text-3xl font-bold text-(--s-field-strong)">{"{% %}"}</p>
            <h2 className="text-[15px] font-bold text-(--s-ink)">{t("empty.title")}</h2>
            <p className="max-w-[34ch] text-[13px] leading-6 text-(--s-muted)">{t("empty.body")}</p>
            <div className="mt-2 flex gap-2">
              {compact && (
                <Button size="sm" variant="outline" className="rounded-full px-4" onClick={() => setSheet("files")}>
                  {t("empty.browse")}
                </Button>
              )}
              <Button size="sm" variant="outline" className="rounded-full px-4" onClick={() => setQuickOpen(true)}>
                {t("quickOpen.title")}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  const dialogBuffer = dialog?.type === "close" || dialog?.type === "compare" ? buffers[dialog.id] : undefined;
  const closeDialog = () => setDialog(null);

  return (
    <div className={cn("store-editor-chrome flex h-dvh flex-col overflow-hidden bg-background", initial.view.fontClassName)}>
      <ModeTopbar
        mode="code"
        storeName={initial.storeName}
        links={initial.links}
        page={page}
        previewEnabled={initial.previewEnabled && !readOnly}
        canPublish={!readOnly && (hasChanges || dirty.size > 0)}
        onBack={(href) => (ide.hasUnsaved() ? setDialog({ type: "leave", href }) : leave(href))}
        tools={
          !compact && (
            <>
              {ai && (
                <TopbarAction label={t(aiOpen ? "ai.hide" : "ai.show")} onClick={() => setAiOpen((on) => !on)}>
                  <Sparkles className="size-4" aria-hidden />
                </TopbarAction>
              )}
              <TopbarAction label={t("help")} onClick={() => setHelp(true)}>
                <CircleHelp className="size-4" aria-hidden />
              </TopbarAction>
              {saveButtons}
            </>
          )
        }
      />
      {readOnly && <p className="bg-accent-soft px-4 py-2 text-center text-sm text-accent-ink">{t("readOnly")}</p>}

      <div className="flex min-h-0 flex-1">
        {!compact && (
          <aside aria-label={t(side === "files" ? "files" : "find")} className="flex w-[288px] shrink-0 flex-col border-e border-(--s-field) bg-(--s-surface) max-xl:w-[248px]">
            <div className="flex h-10 shrink-0 items-center gap-0.5 ps-3.5 pe-2">
              <h2 className="min-w-0 flex-1 truncate text-[13px] font-bold text-(--s-ink)">{t(side === "files" ? "files" : "find")}</h2>
              {(
                [
                  ["files", Files, t("files")],
                  ["search", Search, `${t("find")} (${mod}Shift+F)`],
                ] as const
              ).map(([value, Icon, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={side === value}
                  aria-label={label}
                  title={label}
                  onClick={() => setSide(value)}
                  className={cn("grid size-8 place-items-center rounded-[10px] transition-colors", side === value ? "bg-(--s-hover) text-(--s-ink)" : "text-(--s-muted) hover:bg-(--s-fill)")}
                >
                  <Icon className="size-4" aria-hidden />
                </button>
              ))}
              {adapter.theme && (
                <button type="button" aria-label={t("themeFiles.title")} title={t("themeFiles.title")} onClick={() => setThemeFiles(true)} className="grid size-8 place-items-center rounded-[10px] text-(--s-muted) transition-colors hover:bg-(--s-fill)">
                  <FolderArchive className="size-4" aria-hidden />
                </button>
              )}
            </div>
            {side === "files" ? filesPanel : searchPanel}
          </aside>
        )}

        <main className="flex min-w-0 flex-1 flex-col">
          <div className="min-h-0 flex-1">
            {compact ? editor : <EditorSplit dir={uiLocale === "en" ? "ltr" : "rtl"} label={t("tabs.resize")} editor={editor} preview={previewOpen ? preview : null} />}
          </div>
          {!compact && problemsOpen && <div className="h-[168px] shrink-0 border-t border-(--s-field)">{problemsPanel(() => setProblemsOpen(false))}</div>}
        </main>

        {!compact && ai && aiOpen && (
          <aside aria-label={t("ai.title")} className="flex w-[360px] shrink-0 flex-col border-s border-(--s-field) bg-(--s-surface) max-xl:w-[320px]">
            {aiPanel(
              <div className="flex h-10 shrink-0 items-center gap-1.5 ps-3.5 pe-2">
                <Sparkles className="size-4 text-(--s-primary)" aria-hidden />
                <h2 className="min-w-0 flex-1 truncate text-[13px] font-bold text-(--s-ink)">{t("ai.title")}</h2>
                <button type="button" aria-label={t("ai.hide")} title={t("ai.hide")} onClick={() => setAiOpen(false)} className="grid size-8 place-items-center rounded-[10px] text-(--s-muted) hover:bg-(--s-fill) hover:text-(--s-ink)">
                  <X className="size-4" aria-hidden />
                </button>
              </div>,
            )}
          </aside>
        )}
      </div>

      {compact ? (
        <nav aria-label={t("title")} className="flex shrink-0 items-stretch border-t border-(--s-field) bg-(--s-surface) pb-[env(safe-area-inset-bottom)]">
          <PhoneTab icon={<Files aria-hidden />} label={t("files")} onClick={() => setSheet("files")} />
          <PhoneTab icon={<Eye aria-hidden />} label={t("preview.label")} onClick={() => setSheet("preview")} />
          {ai && <PhoneTab icon={<Sparkles aria-hidden />} label={t("ai.title")} onClick={() => setSheet("ai")} />}
          <PhoneTab icon={<CircleAlert aria-hidden className={cn(problemCount > 0 && "text-destructive")} />} label={t("problemsTitle")} count={problemCount} onClick={() => setSheet("problems")} />
          <PhoneTab icon={<CircleHelp aria-hidden />} label={t("help")} onClick={() => setHelp(true)} />
          {!readOnly && (
            <PhoneTab
              icon={saving.length ? <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Save aria-hidden />}
              label={t(dirty.size > 1 ? "saveAll" : "save")}
              strong={dirty.size > 0}
              disabled={dirty.size === 0 || saving.length > 0}
              onClick={() => void saveAll()}
            />
          )}
        </nav>
      ) : (
        <StatusBar saving={saving.length > 0} unsaved={dirty.size} problems={problemCount} problemsOpen={problemsOpen} onProblems={() => setProblemsOpen((on) => !on)} file={active} cursor={cursor} />
      )}

      {compact && (
        <EditorSheet open={sheet !== null} onOpenChange={(isOpen) => !isOpen && setSheet(null)} height={sheet === "preview" || sheet === "ai" ? "h-[88dvh]" : "h-[72dvh]"} className={initial.view.fontClassName}>
          <div className="flex h-10 shrink-0 items-center gap-2 px-4 pe-14">
            <SheetTitle className="text-[15px] font-bold text-(--s-ink)">{sheet && t(sheet === "files" ? "files" : sheet === "search" ? "find" : sheet === "preview" ? "preview.label" : sheet === "ai" ? "ai.title" : "problemsTitle")}</SheetTitle>
            {(sheet === "files" || sheet === "search") && (
              <button type="button" aria-label={t(sheet === "files" ? "find" : "files")} onClick={() => setSheet(sheet === "files" ? "search" : "files")} className="ms-auto grid size-9 place-items-center rounded-[11px] text-(--s-muted) hover:bg-(--s-fill)">
                {sheet === "files" ? <Search className="size-4" aria-hidden /> : <Files className="size-4" aria-hidden />}
              </button>
            )}
            {sheet === "files" && adapter.theme && (
              <button
                type="button"
                aria-label={t("themeFiles.title")}
                onClick={() => {
                  setSheet(null);
                  setThemeFiles(true);
                }}
                className="grid size-9 place-items-center rounded-[11px] text-(--s-muted) hover:bg-(--s-fill)"
              >
                <FolderArchive className="size-4" aria-hidden />
              </button>
            )}
          </div>
          <div className="flex min-h-0 flex-1 flex-col pb-[env(safe-area-inset-bottom)]">
            {sheet === "files" && filesPanel}
            {sheet === "search" && searchPanel}
            {sheet === "preview" && preview}
            {sheet === "problems" && problemsPanel()}
            {sheet === "ai" && aiPanel()}
          </div>
        </EditorSheet>
      )}

      <QuickOpenDialog open={quickOpen} onOpenChange={setQuickOpen} files={files} uiLocale={uiLocale} onPick={openFile} />
      <HelpDialog open={help} onOpenChange={setHelp} />
      {themeFiles && adapter.theme && (
        <ThemeFilesDialog
          theme={adapter.theme}
          storeName={initial.storeName}
          readOnly={readOnly}
          uiLocale={uiLocale}
          flush={saveAll}
          onImport={async (zip) => {
            const outcome = await ide.actions.importTheme(zip);
            if (!outcome.ok) return outcome.error;
            setThemeFiles(false);
            void done(Promise.resolve(outcome), t("themeFiles.done"));
            return null;
          }}
          onClose={() => setThemeFiles(false)}
        />
      )}
      <ConfirmDialog request={dialog?.type === "confirm" ? dialog.request : null} onClose={closeDialog} />
      {dialog?.type === "rename" && (
        <RenameDialog
          name={dialog.name}
          onClose={closeDialog}
          onRename={(name) => {
            closeDialog();
            // The row as it is now: the list may have changed while the dialog was open.
            const row = findRow(folders, dialog.row.id);
            if (row) void done(ide.actions.rename(row, name));
          }}
        />
      )}
      {dialog?.type === "close" && dialogBuffer && (
        <UnsavedDialog
          title={t("dialogs.close.title", { name: ltr(baseName(dialogBuffer.path)) })}
          body={t("dialogs.close.body")}
          save={t("dialogs.close.save")}
          discard={t("dialogs.close.discard")}
          stay={t("dialogs.cancel")}
          onClose={closeDialog}
          onDiscard={() => {
            closeDialog();
            ide.close(dialog.id);
          }}
          onSave={() => {
            closeDialog();
            void saveFile(dialog.id).then((saved) => saved && ide.close(dialog.id));
          }}
        />
      )}
      {dialog?.type === "leave" && (
        <UnsavedDialog
          title={t("dialogs.leave.title")}
          body={t("dialogs.leave.body", { count: dirty.size })}
          save={t("dialogs.leave.save")}
          discard={t("dialogs.leave.discard")}
          stay={t("dialogs.leave.stay")}
          onClose={closeDialog}
          onDiscard={() => leave(dialog.href)}
          onSave={() => {
            closeDialog();
            void saveAll().then((saved) => saved && leave(dialog.href));
          }}
        />
      )}
      {dialog?.type === "compare" && dialogBuffer?.theirs && (
        <CompareDialog
          buffer={dialogBuffer}
          phrases={phrases}
          busy={saving.includes(dialog.id)}
          onClose={closeDialog}
          onAnswer={(answer) => {
            const { id } = dialog;
            void ide.resolve(id, answer).then((outcome) => {
              closeDialog();
              report(outcome);
            });
          }}
        />
      )}
    </div>
  );
}

function PhoneTab({ icon, label, count = 0, strong = false, disabled, onClick }: { icon: ReactNode; label: string; count?: number; strong?: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn("flex h-[54px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-(--s-muted) disabled:opacity-45 [&_svg]:size-[18px]", strong && "text-(--s-primary)")}
    >
      {icon}
      <span className="max-w-full truncate px-1">
        {label}
        {count > 0 && ` (${count})`}
      </span>
    </button>
  );
}

/**
 * The editor beside the preview, with a handle between them. Laid out left to
 * right whatever the page direction (the library measures a drag from the
 * left), with the order and each side's own direction set by hand.
 */
function EditorSplit({ dir, label, editor, preview }: { dir: "rtl" | "ltr"; label: string; editor: ReactNode; preview: ReactNode }) {
  const layout = useResizableLayout({ id: "tallaby-code-editor", storage: SAFE_STORAGE });
  if (!preview) return editor;
  const editorPanel = (
    <ResizablePanel key="editor" id="editor" defaultSize="54%" minSize={320}>
      <div dir={dir} className="h-full">
        {editor}
      </div>
    </ResizablePanel>
  );
  const previewPanel = (
    <ResizablePanel key="preview" id="preview" defaultSize="46%" minSize={260}>
      <div dir={dir} className="h-full">
        {preview}
      </div>
    </ResizablePanel>
  );
  const handle = (
    <ResizableHandle key="handle" aria-label={label} className="w-1 bg-(--s-field) transition-colors hover:bg-(--s-field-strong) focus-visible:bg-(--s-primary) data-[separator=active]:bg-(--s-primary)" />
  );
  return (
    <ResizablePanelGroup dir="ltr" orientation="horizontal" defaultLayout={layout.defaultLayout} onLayoutChange={layout.onLayoutChange}>
      {dir === "rtl" ? [previewPanel, handle, editorPanel] : [editorPanel, handle, previewPanel]}
    </ResizablePanelGroup>
  );
}
