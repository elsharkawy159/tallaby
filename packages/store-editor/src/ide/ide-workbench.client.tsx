"use client";

/**
 * The Code Editor's screen on a computer (ROADMAP F-119j), laid out as VS Code:
 * activity bar, Explorer or Search, tabs, path, Monaco, the preview, problems
 * and the status bar, with menus, a command list and VS Code's shortcuts. It is
 * always left to right; texts keep the seller's language. The state and every
 * write stay in `ide.client.tsx`.
 */
import "./ide-workbench.css";
import { Fragment, Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Check, ChevronRight, CircleAlert, Files, FolderArchive, LoaderCircle, Menu, PanelRight, Search, Settings, Sparkles, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import type { SiteFile } from "@workspace/lib/store-sites/site-files";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuShortcut, ContextMenuTrigger } from "@workspace/ui/components/context-menu";
import { DirectionProvider } from "@workspace/ui/components/direction";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { cn } from "@workspace/ui/lib/utils";
import type { CodeIssueView } from "../adapter.types";
import { SAFE_STORAGE } from "../lib/safe-storage.client";
import { COMMANDS, CONTEXT_ITEMS, MENUS, OPTION_ITEMS, commandOf, keysOf, keysText, type CommandId } from "./ide-commands.lib";
import { WhenOpen } from "./ide-dialogs.client";
import type { CursorPosition } from "./ide-editor.client";
import { IdeOutline } from "./ide-files.client";
import { IdeTabs, SaveStatus } from "./ide-panels.client";
import { FONT_SIZE, IDE_THEMES, PREFS_STORAGE_KEY, PREVIEW_WIDTH, SIDEBAR_WIDTH, clamp, readPrefs, type IdePrefs, type IdeTheme } from "./ide-prefs.lib";
import { QuickInput } from "./ide-quick-input.client";
import { isDirty, type IdeBuffer } from "./ide-sync.lib";
import { isMac } from "./ide-text.client";
import type { TextArea } from "./monaco/ide-monaco.client";
import { setMonacoWords } from "./monaco/monaco-words.lib";
import { pushRecent, readRecent, recentStorageKey } from "./quick-input.lib";

// Monaco is heavy: it loads after the page, on computers only. The workbench gives it its words first.
const IdeMonaco = lazy(() => import("./monaco/ide-monaco.client"));

/** Auto save waits for a pause this long. */
const AUTO_SAVE_DELAY = 1200;
const THEME_COMMANDS: Record<IdeTheme, CommandId> = { light: "themeLight", dark: "themeDark", grey: "themeGrey" };

export type WorkbenchProps = {
  storeId: string;
  readOnly: boolean;
  uiLocale: string;
  files: readonly SiteFile[];
  /** Every file as it is in the editor. */
  texts: readonly { id: string; path: string; text: string }[];
  /** The open files, in tab order. */
  buffers: readonly IdeBuffer[];
  active: IdeBuffer | null;
  marks: readonly CodeIssueView[];
  goTo: (CursorPosition & { id: string; seq: number }) | null;
  dirtyCount: number;
  saving: boolean;
  problemCount: number;
  problemsOpen: boolean;
  aiOpen: boolean;
  canPublish: boolean;
  topbar: ReactNode;
  /** Above the text: the file changed elsewhere. */
  banner: ReactNode;
  panels: { files: ReactNode; search: ReactNode; problems: ReactNode; preview: ReactNode; ai: ReactNode | null };
  onOpen: (id: string, at?: CursorPosition) => void;
  onClose: (id: string) => void;
  onChange: (id: string, text: string) => void;
  onSave: (id: string) => void;
  onSaveAll: () => void;
  /** Saves without a word unless the save itself fails. */
  onAutoSave: (id: string) => void;
  onProblems: (open: boolean) => void;
  onAi: (open: boolean) => void;
  onPublish: () => void;
  onHelp: () => void;
  /** Absent: not possible here. */
  onNewSection?: () => void;
  onThemeFiles?: () => void;
};

/** The options, kept on this device. */
function usePrefs() {
  const [prefs, setPrefs] = useState<IdePrefs>(() => readPrefs(SAFE_STORAGE.getItem(PREFS_STORAGE_KEY), document.documentElement.classList.contains("dark")));
  const change = useCallback((next: Partial<IdePrefs>) => setPrefs((now) => ({ ...now, ...next })), []);
  useEffect(() => SAFE_STORAGE.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs)), [prefs]);
  // On `body`: menus and dialogs are drawn outside the editor.
  useLayoutEffect(() => {
    document.body.dataset.ideTheme = prefs.theme;
    return () => {
      delete document.body.dataset.ideTheme;
    };
  }, [prefs.theme]);
  return [prefs, change] as const;
}

export function IdeWorkbench(props: WorkbenchProps) {
  const { readOnly, uiLocale, files, buffers, active, panels, onAutoSave, onOpen, storeId } = props;
  const t = useTranslations("storeEditor.ide");
  const w = useTranslations("storeEditor.ide.workbench");
  const phrases = useTranslations("storeEditor.ide.phrases");
  const uiDir = uiLocale === "en" ? "ltr" : "rtl";
  const mac = isMac();
  const [prefs, change] = usePrefs();
  const [side, setSide] = useState<"files" | "search">("files");
  const [quick, setQuick] = useState<string | null>(null);
  const [cursor, setCursor] = useState<CursorPosition>({ line: 1, column: 1 });
  const [recent, setRecent] = useState(() => readRecent(SAFE_STORAGE.getItem(recentStorageKey(storeId))));
  const area = useRef<TextArea | null>(null);
  /** The text area was asked for the cursor while it was still loading. */
  const focusWhenReady = useRef(false);
  const sidebar = useRef<HTMLElement>(null);

  // Monaco reads its words once, while it loads, so they are ready before it is asked for.
  useState(() => {
    const own = ["preserveCase", "inSelection", "toggleReplace", "noResults", "expand", "collapse", "problem", "viewProblem", "noFixes", "loading", "noSuggestions"] as const;
    const isOwn = (key: string): key is (typeof own)[number] => (own as readonly string[]).includes(key);
    setMonacoWords((key) => (key === "count" ? w("monaco.count", { current: "{0}", total: "{1}" }) : isOwn(key) ? w(`monaco.${key}`) : phrases(key)));
  });

  const activeId = active?.id ?? null;
  // Adjusted during render: the active file is the one opened last.
  if (activeId && recent[0] !== activeId) setRecent(pushRecent(recent, activeId));
  useEffect(() => SAFE_STORAGE.setItem(recentStorageKey(storeId), JSON.stringify(recent)), [recent, storeId]);

  // The file on the screen is last: Ctrl P then Enter goes back to the one before it.
  const quickRecent = useMemo(() => (recent.length > 1 ? [...recent.slice(1), recent[0]!] : recent), [recent]);

  // ---- Auto save -------------------------------------------------------------

  // A text that was refused isn't sent again until it changes.
  const tried = useRef(new Map<string, string>());
  useEffect(() => {
    if (!prefs.autoSave || readOnly) return;
    const timer = setTimeout(() => {
      for (const buffer of buffers) {
        if (!isDirty(buffer) || buffer.theirs || tried.current.get(buffer.id) === buffer.text) continue;
        tried.current.set(buffer.id, buffer.text);
        onAutoSave(buffer.id);
      }
    }, AUTO_SAVE_DELAY);
    return () => clearTimeout(timer);
  }, [prefs.autoSave, readOnly, buffers, onAutoSave]);

  // ---- Commands --------------------------------------------------------------

  const isHidden = (id: CommandId) => (id === "ai" && !panels.ai) || (id === "themeFiles" && !props.onThemeFiles) || (id === "newSection" && !props.onNewSection);
  const canRun = (id: CommandId): boolean => {
    if (isHidden(id)) return false;
    const { needs } = COMMANDS[id];
    if (needs && !active) return false;
    if (needs === "edit" && readOnly) return false;
    if (id === "autoSave") return !readOnly;
    if (id === "publish") return props.canPublish;
    if (id === "nextFile" || id === "previousFile") return buffers.length > 1;
    return true;
  };
  const isOn = (id: CommandId): boolean =>
    id === "autoSave" || id === "wordWrap" || id === "minimap" || id === "sidebar" || id === "preview"
      ? prefs[id]
      : id === "problems"
        ? props.problemsOpen
        : id === "ai"
          ? props.aiOpen
          : id === THEME_COMMANDS[prefs.theme];

  const showSide = (next: "files" | "search") => {
    setSide(next);
    change({ sidebar: true });
    if (next === "search") requestAnimationFrame(() => sidebar.current?.querySelector<HTMLInputElement>('input[type="search"]')?.select());
  };
  const step = (by: 1 | -1) => {
    const at = buffers.findIndex((buffer) => buffer.id === activeId);
    onOpen(buffers[(at + by + buffers.length) % buffers.length]!.id);
  };
  const run = (id: CommandId) => {
    if (!canRun(id)) return;
    const { monaco } = COMMANDS[id];
    if (monaco) return area.current?.run(monaco);
    switch (id) {
      case "save":
        return props.onSave(active!.id);
      case "saveAll":
        return props.onSaveAll();
      case "newSection":
        return props.onNewSection?.();
      case "closeFile":
        return props.onClose(active!.id);
      case "themeFiles":
        return props.onThemeFiles?.();
      case "publish":
        return props.onPublish();
      case "autoSave":
      case "wordWrap":
      case "minimap":
      case "sidebar":
      case "preview":
        return change({ [id]: !prefs[id] });
      case "explorer":
        return showSide("files");
      case "findInFiles":
        return showSide("search");
      case "problems":
        return props.onProblems(!props.problemsOpen);
      case "ai":
        return props.onAi(!props.aiOpen);
      case "fontBigger":
      case "fontSmaller":
        return change({ fontSize: clamp(prefs.fontSize + (id === "fontBigger" ? 1 : -1), FONT_SIZE) });
      case "fontNormal":
        return change({ fontSize: FONT_SIZE.normal });
      case "themeLight":
        return change({ theme: "light" });
      case "themeDark":
        return change({ theme: "dark" });
      case "themeGrey":
        return change({ theme: "grey" });
      case "goFile":
        return setQuick("");
      case "commands":
        return setQuick(">");
      case "goSymbol":
        return setQuick("@");
      case "goLine":
        return setQuick(":");
      case "nextFile":
        return step(1);
      case "previousFile":
        return step(-1);
      case "help":
        return props.onHelp();
    }
  };

  const runRef = useRef(run);
  useEffect(() => {
    runRef.current = run;
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const id = commandOf(event, mac);
      if (!id) return;
      const { monaco, anywhere } = COMMANDS[id];
      const inText = event.target instanceof Element && event.target.closest(".monaco-editor") !== null;
      // The text area knows its own keys; a field keeps copy, undo and the like.
      if (monaco && (inText || !anywhere)) return;
      event.preventDefault();
      event.stopPropagation();
      // A question on the screen is answered first.
      if (document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]')) return;
      runRef.current(id);
    };
    // Before the text area's own keys, and before the browser's save, print and find.
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [mac]);

  /**
   * A command picked in a menu or the command list runs once that has closed:
   * closing gives the focus away, and most commands need it in the text.
   */
  const picked = useRef<CommandId | null>(null);
  const afterClose = () => {
    const id = picked.current;
    picked.current = null;
    // First, so a command that moves the cursor elsewhere (search, a box) still does.
    focusWhenReady.current = area.current === null;
    area.current?.focus();
    if (id) run(id);
  };
  const menuClosed = (event: Event) => {
    event.preventDefault();
    afterClose();
  };

  const rows = (items: readonly (CommandId | "-")[], Item: typeof DropdownMenuItem | typeof ContextMenuItem, Line: typeof DropdownMenuSeparator | typeof ContextMenuSeparator, Keys: typeof DropdownMenuShortcut | typeof ContextMenuShortcut) =>
    items
      .filter((id) => id === "-" || !isHidden(id))
      .map((id, index) => {
        if (id === "-") return <Line key={index} />;
        const keys = keysOf(id, mac);
        return (
          <Item key={id} disabled={!canRun(id)} onSelect={() => (picked.current = id)}>
            <Check aria-hidden className={cn("size-3.5!", !isOn(id) && "invisible")} />
            <span>{w(`commands.${id}`)}</span>
            {isOn(id) && <span className="sr-only">{w("on")}</span>}
            {keys && (
              <Keys className="ps-6 tracking-normal" dir="ltr">
                {keysText(keys, mac)}
              </Keys>
            )}
          </Item>
        );
      });
  const menuRows = (items: readonly (CommandId | "-")[]) => rows(items, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuShortcut);

  const label = (id: CommandId) => {
    const keys = keysOf(id, mac);
    return keys ? `${w(`commands.${id}`)} (${keysText(keys, mac)})` : w(`commands.${id}`);
  };

  // Monaco's effects must not run for a new function on every render of this screen.
  const onReady = useCallback((ready: TextArea | null) => {
    area.current = ready;
    // Not away from something the seller moved to meanwhile.
    if (ready && focusWhenReady.current && document.activeElement === document.body) ready.focus();
  }, []);
  const onFormatError = () => toast.error(w("formatFailed"), { id: "ide-format" });

  const path = active?.path.split("/") ?? [];
  return (
    <DirectionProvider dir="ltr">
      <div dir="ltr" className="ide-workbench flex min-h-0 flex-1 flex-col">
        {props.topbar}
        {readOnly && (
          <p dir={uiDir} className="bg-accent-soft px-4 py-2 text-center text-sm text-accent-ink">
            {t("readOnly")}
          </p>
        )}
        <div className="flex min-h-0 flex-1">
          <nav aria-label={w("bar")} className="ide-side flex w-12 shrink-0 flex-col items-center border-e border-(--s-field)">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <BarButton icon={Menu} label={w("menu")} />
              </DropdownMenuTrigger>
              <DropdownMenuContent side="right" align="start" className="w-52" onCloseAutoFocus={menuClosed}>
                {MENUS.map((menu) => (
                  <DropdownMenuSub key={menu.id}>
                    <DropdownMenuSubTrigger>{w(`menus.${menu.id}`)}</DropdownMenuSubTrigger>
                    <DropdownMenuSubContent className="max-h-[85vh] min-w-72 overflow-y-auto"><WhenOpen draw={() => menuRows(menu.items)} /></DropdownMenuSubContent>
                  </DropdownMenuSub>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <BarButton icon={Files} label={label("explorer")} on={prefs.sidebar && side === "files"} onClick={() => (prefs.sidebar && side === "files" ? change({ sidebar: false }) : showSide("files"))} />
            <BarButton icon={Search} label={label("findInFiles")} on={prefs.sidebar && side === "search"} onClick={() => (prefs.sidebar && side === "search" ? change({ sidebar: false }) : showSide("search"))} />
            {panels.ai && <BarButton icon={Sparkles} label={w("commands.ai")} on={props.aiOpen} onClick={() => run("ai")} />}
            {props.onThemeFiles && <BarButton icon={FolderArchive} label={w("commands.themeFiles")} onClick={() => run("themeFiles")} />}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <BarButton icon={Settings} label={w("options")} className="mt-auto" />
              </DropdownMenuTrigger>
              <DropdownMenuContent side="right" align="end" className="min-w-72" onCloseAutoFocus={menuClosed}>
                <WhenOpen draw={() => menuRows(OPTION_ITEMS)} />
              </DropdownMenuContent>
            </DropdownMenu>
          </nav>

          {prefs.sidebar && (
            <>
              <aside ref={sidebar} aria-label={side === "files" ? w("explorer") : t("find")} style={{ width: prefs.sidebarWidth }} className="ide-side flex shrink-0 flex-col">
                <h2 dir={uiDir} className="flex h-9 shrink-0 items-center px-4 text-[11.5px] font-semibold text-(--s-muted)">
                  {side === "files" ? w("explorer") : t("find")}
                </h2>
                {side === "files" ? (
                  <>
                    {panels.files}
                    <IdeOutline file={active} onPick={onOpen} />
                  </>
                ) : (
                  <div dir={uiDir} className="flex min-h-0 flex-1 flex-col">
                    {panels.search}
                  </div>
                )}
              </aside>
              <SplitHandle label={w("resizeSidebar")} width={prefs.sidebarWidth} limits={SIDEBAR_WIDTH} grows={1} onWidth={(sidebarWidth) => change({ sidebarWidth })} />
            </>
          )}

          <main className="flex min-w-0 flex-1 flex-col">
            <div className="flex min-h-0 flex-1">
              <div className="flex min-w-[280px] flex-1 flex-col bg-(--s-surface)">
                <IdeTabs
                  buffers={buffers}
                  activeId={activeId}
                  onSelect={(id) => onOpen(id)}
                  onClose={props.onClose}
                  end={
                    <button
                      type="button"
                      aria-pressed={prefs.preview}
                      aria-label={t(prefs.preview ? "preview.hide" : "preview.show")}
                      title={label("preview")}
                      onClick={() => run("preview")}
                      className={cn("grid w-10 shrink-0 place-items-center hover:bg-(--s-fill) hover:text-(--s-ink)", prefs.preview ? "text-(--s-ink)" : "text-(--s-muted)")}
                    >
                      <PanelRight className="size-4" aria-hidden />
                    </button>
                  }
                />
                {active && (
                  <button type="button" title={label("goSymbol")} onClick={() => run("goSymbol")} className="flex h-6 min-w-0 shrink-0 items-center gap-0.5 px-4 text-[12px] text-(--s-subtle) hover:text-(--s-ink)">
                    {path.map((part, index) => (
                      <Fragment key={index}>
                        {index > 0 && <ChevronRight className="size-3 shrink-0" aria-hidden />}
                        <span className="ide-name truncate">{part}</span>
                      </Fragment>
                    ))}
                  </button>
                )}
                {props.banner && <div dir={uiDir}>{props.banner}</div>}
                <div className="min-h-0 flex-1">
                  {active ? (
                    <ContextMenu>
                      <ContextMenuTrigger asChild>
                        <div className="h-full">
                          <Suspense fallback={<LoaderCircle className="mx-auto mt-16 size-5 animate-spin text-(--s-subtle) motion-reduce:animate-none" aria-label={t("loading")} />}>
                            <IdeMonaco
                              file={active}
                              openIds={buffers.map((buffer) => buffer.id)}
                              issues={props.marks}
                              readOnly={readOnly}
                              label={active.path}
                              goTo={props.goTo}
                              prefs={prefs}
                              onReady={onReady}
                              onChange={props.onChange}
                              onCursor={setCursor}
                              onFormatError={onFormatError}
                            />
                          </Suspense>
                        </div>
                      </ContextMenuTrigger>
                      <ContextMenuContent className="min-w-72" onCloseAutoFocus={menuClosed}>
                        <WhenOpen draw={() => rows(CONTEXT_ITEMS, ContextMenuItem, ContextMenuSeparator, ContextMenuShortcut)} />
                      </ContextMenuContent>
                    </ContextMenu>
                  ) : (
                    <Welcome title={t("empty.title")} items={(["commands", "goFile", "findInFiles", "preview"] as const).map((id) => ({ id, text: w(`commands.${id}`), keys: keysText(keysOf(id, mac)!, mac), run: () => run(id) }))} />
                  )}
                </div>
              </div>
              {prefs.preview && (
                <>
                  <SplitHandle label={t("tabs.resize")} width={prefs.previewWidth} limits={PREVIEW_WIDTH} grows={-1} onWidth={(previewWidth) => change({ previewWidth })} />
                  <div dir={uiDir} style={{ width: prefs.previewWidth }} className="min-w-[280px] shrink overflow-hidden">
                    {panels.preview}
                  </div>
                </>
              )}
            </div>
            {props.problemsOpen && (
              <div dir={uiDir} className="h-[168px] shrink-0 border-t border-(--s-field)">
                {panels.problems}
              </div>
            )}
          </main>

          {panels.ai && props.aiOpen && (
            <aside dir={uiDir} aria-label={t("ai.title")} className="flex w-[340px] shrink-0 flex-col border-s border-(--s-field) bg-(--s-surface) max-xl:w-[300px]">
              {panels.ai}
            </aside>
          )}
        </div>

        <footer className="flex h-6 shrink-0 items-stretch gap-1 border-t border-(--s-field) bg-(--s-solid) px-2 text-[11.5px] text-(--s-solid-fg)">
          <span dir={uiDir} className="flex items-center px-1.5">
            <SaveStatus saving={props.saving} unsaved={props.dirtyCount} />
          </span>
          <StatusButton label={label("problems")} expanded={props.problemsOpen} onClick={() => run("problems")}>
            <CircleAlert className={cn("size-3.5", props.problemCount > 0 && "text-destructive")} aria-hidden />
            <span dir={uiDir}>{t("status.problems", { count: props.problemCount })}</span>
          </StatusButton>
          <span className="ms-auto flex items-stretch gap-1">
            {active && (
              <>
                <StatusButton label={label("goLine")} onClick={() => run("goLine")}>
                  <span dir={uiDir} className="tabular-nums">
                    {t("status.position", { line: cursor.line, column: cursor.column })}
                  </span>
                </StatusButton>
                <span className="flex items-center px-1.5">{{ json: "JSON", css: "CSS", liquid: "Liquid" }[active.kind]}</span>
              </>
            )}
            <StatusButton label={w("nextTheme")} onClick={() => run(THEME_COMMANDS[IDE_THEMES[(IDE_THEMES.indexOf(prefs.theme) + 1) % IDE_THEMES.length]!])}>
              <span dir={uiDir}>{w(`commands.${THEME_COMMANDS[prefs.theme]}`)}</span>
            </StatusButton>
          </span>
        </footer>
      </div>

      <QuickInput
        value={quick}
        onValue={setQuick}
        files={files}
        texts={props.texts}
        recent={quickRecent}
        active={active}
        uiLocale={uiLocale}
        canRun={canRun}
        onPick={onOpen}
        onCommand={(id) => (picked.current = id)}
        onClosed={afterClose}
      />
    </DirectionProvider>
  );
}

function BarButton({ icon: Icon, label, on, className, ...props }: { icon: LucideIcon; label: string; on?: boolean } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={on}
      {...props}
      className={cn("relative grid h-11 w-full shrink-0 place-items-center text-(--s-subtle) transition-colors hover:text-(--s-ink)", on && "text-(--s-ink) before:absolute before:inset-y-1.5 before:start-0 before:w-0.5 before:bg-(--s-primary)", className)}
    >
      <Icon className="size-[21px]" strokeWidth={1.6} aria-hidden />
    </button>
  );
}

function StatusButton({ label, expanded, onClick, children }: { label: string; expanded?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" title={label} aria-expanded={expanded} onClick={onClick} className="inline-flex items-center gap-1.5 px-1.5 hover:bg-(--s-hover) hover:text-(--s-ink)">
      {children}
    </button>
  );
}

/** With no file open: what to press. */
function Welcome({ title, items }: { title: string; items: { id: string; text: string; keys: string; run: () => void }[] }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 p-6">
      <p aria-hidden className="ide-name text-4xl font-bold text-(--s-field-strong)">{"{% %}"}</p>
      <h2 className="text-[15px] font-semibold text-(--s-muted)">{title}</h2>
      <ul className="space-y-1">
        {items.map((item) => (
          <li key={item.id}>
            <button type="button" onClick={item.run} className="flex w-full items-center justify-between gap-8 rounded px-3 py-1.5 text-[13px] text-(--s-muted) hover:bg-(--s-fill) hover:text-(--s-ink)">
              {item.text}
              <kbd className="ide-name rounded border border-(--s-field) bg-(--s-fill) px-1.5 text-[11.5px] leading-5">{item.keys}</kbd>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A line to drag, or to move with the arrow keys. `grows`: whether dragging right makes its panel wider (1) or narrower (-1). */
function SplitHandle({ label, width, limits, grows, onWidth }: { label: string; width: number; limits: { min: number; max: number; normal: number }; grows: 1 | -1; onWidth: (width: number) => void }) {
  const from = useRef<{ x: number; width: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const stop = () => {
    from.current = null;
    setDragging(false);
  };
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={label}
      aria-valuemin={limits.min}
      aria-valuemax={limits.max}
      aria-valuenow={width}
      title={label}
      // Captured, so the drag goes on over the preview's frame.
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        // The panel can be narrower than asked for in a small window: start from what is seen.
        const panel = grows === 1 ? event.currentTarget.previousElementSibling : event.currentTarget.nextElementSibling;
        from.current = { x: event.clientX, width: panel?.getBoundingClientRect().width ?? width };
        setDragging(true);
      }}
      onPointerMove={(event) => from.current && onWidth(clamp(from.current.width + grows * (event.clientX - from.current.x), limits))}
      onPointerUp={stop}
      onPointerCancel={stop}
      onDoubleClick={() => onWidth(limits.normal)}
      onKeyDown={(event: ReactKeyboardEvent) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        onWidth(clamp(width + grows * (event.key === "ArrowRight" ? 24 : -24), limits));
      }}
      className={cn("relative z-10 w-px shrink-0 cursor-col-resize touch-none bg-(--s-field) after:absolute after:inset-y-0 after:-inset-x-1 hover:after:bg-(--s-primary)/50 focus-visible:after:bg-(--s-primary)", dragging && "after:bg-(--s-primary)")}
    />
  );
}
