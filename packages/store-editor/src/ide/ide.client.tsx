"use client";

import "../editor-chrome.css";
import "./ide.css";
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CircleAlert, CircleHelp, Eye, Files, FolderArchive, LoaderCircle, Save, SaveAll, Search, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "zustand";
import { Button } from "@workspace/ui/components/button";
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
import type { IdeAdapter, IdeSite, ThemeFileType } from "./ide-adapter.types";
import { aiFileSupported, fixableIssues } from "./ide-ai.lib";
import { IdeAiPanel, useIdeAi } from "./ide-ai-panel.client";
import { CompareDialog, ConfirmDialog, HelpDialog, RenameDialog, UnsavedDialog, type ConfirmRequest } from "./ide-dialogs.client";
import type { CursorPosition } from "./ide-editor.client";
import { IdeFiles } from "./ide-files.client";
import { IdeSearch, QuickOpenDialog } from "./ide-find.client";
import { ConflictBanner, IdeTabs, ProblemsPanel, type Problem } from "./ide-panels.client";
import { IdePreview, type IdePreviewStore } from "./ide-preview.client";
import { themeFileNameFrom } from "./ide-paths.lib";
import { dirtyIds, isDirty } from "./ide-sync.lib";
import { isMac, ltr, useCodeMirrorPhrases, useIdeErrorText, useIssueText } from "./ide-text.client";
import { IdeWorkbench } from "./ide-workbench.client";
import { createIdeStore, type ActionOutcome, type SaveOutcome } from "./ide.store";
import { ThemeFilesDialog } from "./ide-theme.client";
import { baseName, findRow, siteTree, type FileAction, type TreeRow } from "./site-tree.lib";
import { starterFile, starterPart, starterSnippet } from "./starters.lib";
import { restoreTabs, serializeTabs, tabsStorageKey } from "./tabs.lib";

// The phone's text area. It loads after the page, as Monaco does on a computer (`ide-workbench.client.tsx`).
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
  /** The name of a new shared file, or a new name for one. */
  | { type: "file"; file: ThemeFileType; from?: NonNullable<TreeRow["shared"]> }
  | { type: "close"; id: string }
  | { type: "leave"; href: string }
  | { type: "compare"; id: string }
  | null;

/** One function for every render that runs the newest `run`, so a part of the screen it is given to isn't drawn again. */
function useSame<A extends unknown[]>(run: (...args: A) => void): (...args: A) => void {
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  });
  return useCallback((...args) => latest.current(...args), []);
}

/**
 * The Code Editor (ROADMAP F-119f, code-blocks design §7.2): the store's draft
 * as files, with tabs, problems, search and a live preview. It edits the same
 * draft as Drag & Drop and UI Blocks, through the host's `IdeAdapter`. A
 * computer gets the VS Code screen (F-119j), a phone its own with sheets.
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
  // The same set while the same files are unsaved: not a new one for every letter.
  const dirtyKey = dirtyIds(buffers).join("\n");
  const dirty = useMemo(() => new Set(dirtyKey ? dirtyKey.split("\n") : []), [dirtyKey]);

  const [sheet, setSheet] = useState<"files" | "search" | "preview" | "problems" | "ai" | null>(null);
  const [aiOpen, setAiOpen] = useState(true);
  const [problemsOpen, setProblemsOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [help, setHelp] = useState(false);
  const [themeFiles, setThemeFiles] = useState(false);
  const [dialog, setDialog] = useState<DialogState>(null);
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
  /** Problems and conflicts show by themselves; only a save that failed is said. */
  const autoSave = useCallback(
    async (id: string) => {
      const outcome = await ide.save(id);
      if (!outcome.ok && outcome.reason === "error") toast.error(errorText(outcome.error), { id: "ide-save" });
    },
    [ide, errorText],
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
    const name = row.shared ? row.name : rowTitle(row);
    if (row.shared && action === "duplicate") return void done(ide.actions.duplicateThemeFile(row.shared));
    if (row.shared && action === "rename") return setDialog({ type: "file", file: row.shared.type, from: row.shared });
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
      case "newSection":
        return void done(ide.actions.addSection(row.page!.id));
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
            body: t(row.blockId ? "dialogs.delete.blockBody" : row.shared ? "dialogs.delete.sharedBody" : "dialogs.delete.body"),
            confirm: t("dialogs.delete.confirm"),
            destructive: true,
            run: () => void done(row.shared ? ide.actions.removeThemeFile(row.shared) : ide.actions.remove(row), t("done.delete", { name })),
          },
        });
    }
  };
  const onRow = (row: TreeRow) => {
    if (row.file) openFile(row.id);
    // The original product card has no file of its own.
    else if (!readOnly) askReplace(row);
  };
  const openRow = useSame(onRow);
  const runAction = useSame(onAction);
  const addSection = useSame((pageId: string) => void done(ide.actions.addSection(pageId)));
  const newFile = useCallback((file: ThemeFileType) => setDialog({ type: "file", file }), []);
  const refresh = useCallback(() => void ide.check(), [ide]);
  const closeFile = useCallback(
    (id: string) => {
      if (isDirty(ide.getState().buffers[id])) setDialog({ type: "close", id });
      else ide.close(id);
    },
    [ide],
  );

  // ---- Shortcuts --------------------------------------------------------------

  // A keyboard on a small screen; on a computer the workbench has all of VS Code's.
  useEffect(() => {
    if (!compact) return;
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
      else if (key === "f" && event.shiftKey) run(() => setSheet("search"));
    };
    // Before the text area's own keys, and before the browser's save, print and find.
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [ide, compact, saveAll, saveFile]);

  // ---- Parts of the screen ------------------------------------------------------

  const texts = useMemo(() => files.map((f) => ({ id: f.id, path: f.path, text: buffers[f.id]?.text ?? f.text })), [files, buffers]);
  const onChecked = useCallback((id: string, text: string, issues: CodeIssueView[]) => ide.setIssues(id, text, issues), [ide]);
  const mod = isMac() ? "⌘" : "Ctrl+";

  const filesPanel = <IdeFiles storeName={initial.storeName} folders={folders} activeId={tabs.active} dirty={dirty} uiLocale={uiLocale} disabled={readOnly || busy} onOpen={openRow} onAction={runAction} onNewSection={addSection} onNewFile={site.draft.theme ? newFile : undefined} onRefresh={refresh} />;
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

  const banner = active?.theirs && <ConflictBanner gone={active.theirs.state === "gone"} onCompare={() => setDialog({ type: "compare", id: active.id })} />;
  const phoneEditor = () => (
    <div className="flex h-full min-h-0 min-w-0 flex-col bg-(--s-surface)">
      <IdeTabs buffers={open} activeId={tabs.active} onSelect={(id) => ide.open(id)} onClose={closeFile} />
      {banner}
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
              onCursor={noCursor}
            />
          </Suspense>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
            <p aria-hidden className="ide-name text-3xl font-bold text-(--s-field-strong)">{"{% %}"}</p>
            <h2 className="text-[15px] font-bold text-(--s-ink)">{t("empty.title")}</h2>
            <p className="max-w-[34ch] text-[13px] leading-6 text-(--s-muted)">{t("empty.body")}</p>
            <div className="mt-2 flex gap-2">
              <Button size="sm" variant="outline" className="rounded-full px-4" onClick={() => setSheet("files")}>
                {t("empty.browse")}
              </Button>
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

  const publishable = !readOnly && (hasChanges || dirty.size > 0);
  const topbar = (
    <ModeTopbar
      mode="code"
      storeName={initial.storeName}
      links={initial.links}
      page={page}
      previewEnabled={initial.previewEnabled && !readOnly}
      canPublish={publishable}
      onBack={(href) => (ide.hasUnsaved() ? setDialog({ type: "leave", href }) : leave(href))}
      tools={!compact && saveButtons}
    />
  );
  // "New section" of the menus: on the open file's page, else on the first one.
  const activeRow = active ? findRow(folders, active.id) : null;
  const newSectionPage = activeRow?.place?.pageId ?? activeRow?.page?.id ?? site.draft.pages[0]?.id;

  return (
    <div className={cn("store-editor-chrome flex h-dvh flex-col overflow-hidden bg-background", initial.view.fontClassName)}>
      {compact ? (
        <>
          {topbar}
          {readOnly && <p className="bg-accent-soft px-4 py-2 text-center text-sm text-accent-ink">{t("readOnly")}</p>}
          <main className="min-h-0 min-w-0 flex-1">{phoneEditor()}</main>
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
        </>
      ) : (
        <IdeWorkbench
          storeId={initial.storeId}
          readOnly={readOnly}
          uiLocale={uiLocale}
          files={files}
          texts={texts}
          buffers={open}
          active={active}
          marks={marks}
          goTo={goTo}
          dirtyCount={dirty.size}
          saving={saving.length > 0}
          problemCount={problemCount}
          problemsOpen={problemsOpen}
          aiOpen={aiOpen}
          canPublish={publishable && !page.publishing}
          topbar={topbar}
          banner={banner}
          panels={{
            files: filesPanel,
            search: searchPanel,
            problems: problemsPanel(() => setProblemsOpen(false)),
            preview,
            ai: ai
              ? aiPanel(
                  <div className="flex h-10 shrink-0 items-center gap-1.5 ps-3.5 pe-2">
                    <Sparkles className="size-4 text-(--s-primary)" aria-hidden />
                    <h2 className="min-w-0 flex-1 truncate text-[13px] font-bold text-(--s-ink)">{t("ai.title")}</h2>
                    <button type="button" aria-label={t("ai.hide")} title={t("ai.hide")} onClick={() => setAiOpen(false)} className="grid size-8 place-items-center rounded-[10px] text-(--s-muted) hover:bg-(--s-fill) hover:text-(--s-ink)">
                      <X className="size-4" aria-hidden />
                    </button>
                  </div>,
                )
              : null,
          }}
          onOpen={openFile}
          onClose={closeFile}
          onChange={ide.setText}
          onSave={(id) => void saveFile(id)}
          onSaveAll={() => void saveAll()}
          onAutoSave={autoSave}
          onProblems={setProblemsOpen}
          onAi={setAiOpen}
          onPublish={() => void page.publish()}
          onHelp={() => setHelp(true)}
          onNewSection={!readOnly && !busy && newSectionPage ? () => void done(ide.actions.addSection(newSectionPage, activeRow?.place?.sectionId)) : undefined}
          onThemeFiles={adapter.theme && (() => setThemeFiles(true))}
        />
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

      {compact && <QuickOpenDialog open={quickOpen} onOpenChange={setQuickOpen} files={files} uiLocale={uiLocale} onPick={openFile} />}
      <HelpDialog open={help} onOpenChange={setHelp} full={!compact} />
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
      {dialog?.type === "file" && (
        <RenameDialog
          name={dialog.from?.name ?? ""}
          texts={{ title: dialog.from ? t("dialogs.rename.title") : t(`tree.newShared.${dialog.file}`), hint: t(`dialogs.file.${dialog.file}`), confirm: t(dialog.from ? "dialogs.rename.confirm" : "dialogs.file.confirm") }}
          onClose={closeDialog}
          onRename={(typed) => {
            const { file, from } = dialog;
            const name = themeFileNameFrom(typed);
            if (!name) return void toast.error(errorText("fileNameInvalid"));
            closeDialog();
            if (name === from?.name) return;
            void done(from ? ide.actions.renameThemeFile(from, name) : ide.actions.addThemeFile(file, name, file === "section" ? starterFile() : starterSnippet(name)));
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

/** The phone's screen has no place for the cursor's line. */
const noCursor = () => {};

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
