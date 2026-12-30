"use client";

/**
 * The Code Editor's text area on a computer (ROADMAP F-119j): Monaco, the
 * editor inside VS Code. One view shows the active tab; every open file keeps
 * its own undo history, cursor and scroll. Loaded with `React.lazy` by
 * `ide-workbench.client.tsx`; phones keep CodeMirror (`ide-editor.client.tsx`).
 */
import { useEffect, useRef } from "react";
import type { CodeIssueView } from "../../adapter.types";
import type { CursorPosition, IdeEditorFile } from "../ide-editor.client";
import type { IdePrefs } from "../ide-prefs.lib";
import { endTagFor } from "./liquid-language";
import { formatting, monaco } from "./monaco-setup.client";
import { monacoTheme } from "./monaco-themes";

export type TextArea = {
  /** Runs one of Monaco's own actions, with the cursor back in the text. */
  run: (action: string) => void;
  focus: () => void;
};

type Kept = { model: monaco.editor.ITextModel; view: monaco.editor.ICodeEditorViewState | null };

const OWNER = "tallaby";
/** Monaco keeps one kind of line end per file, as CodeMirror does. */
const lines = (text: string) => text.replace(/\r\n?/g, "\n");

export default function IdeMonaco({
  file,
  openIds,
  issues,
  readOnly,
  label,
  goTo,
  prefs,
  onReady,
  onChange,
  onCursor,
  onFormatError,
}: {
  file: IdeEditorFile;
  /** Files that still have a tab: the others' histories are forgotten. */
  openIds: readonly string[];
  /** With the seller's-language text as `message`. */
  issues: readonly CodeIssueView[];
  readOnly: boolean;
  label: string;
  goTo: (CursorPosition & { id: string; seq: number }) | null;
  prefs: Pick<IdePrefs, "theme" | "wordWrap" | "minimap" | "fontSize">;
  /** The text area, and null once it is gone. */
  onReady: (area: TextArea | null) => void;
  onChange: (id: string, text: string) => void;
  onCursor: (position: CursorPosition) => void;
  onFormatError: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const kept = useRef(new Map<string, Kept>());
  const shown = useRef<string | null>(null);
  // True while the text is replaced from outside, so that change isn't reported back as an edit.
  const syncing = useRef(false);
  const wentTo = useRef<number | null>(null);
  const handlers = useRef({ onReady, onChange, onCursor, onFormatError });
  useEffect(() => {
    handlers.current = { onReady, onChange, onCursor, onFormatError };
  });

  useEffect(() => {
    if (!host.current) return;
    const models = kept.current;
    const editor = monaco.editor.create(host.current, {
      model: null,
      automaticLayout: true,
      // Ours, in the seller's language (`ide-workbench.client.tsx`).
      contextmenu: false,
      fixedOverflowWidgets: true,
      fontFamily: 'Consolas, "SF Mono", Menlo, "Courier New", monospace',
      fontLigatures: false,
      // Arabic is ordinary text here, not a look-alike to warn about.
      unicodeHighlight: { ambiguousCharacters: false, invisibleCharacters: false, nonBasicASCII: false },
      bracketPairColorization: { enabled: true },
      guides: { indentation: true, bracketPairs: "active" },
      smoothScrolling: true,
      cursorSmoothCaretAnimation: "off",
      padding: { top: 8 },
      scrollBeyondLastLine: true,
      stickyScroll: { enabled: false },
      tabSize: 2,
      insertSpaces: true,
    });
    editorRef.current = editor;
    formatting.onError = () => handlers.current.onFormatError();

    editor.onDidChangeCursorPosition(({ position }) => handlers.current.onCursor({ line: position.lineNumber, column: position.column }));
    editor.onDidChangeModelContent((event) => {
      const model = editor.getModel();
      const id = shown.current;
      if (syncing.current || !model || !id) return;
      handlers.current.onChange(id, model.getValue());
      const typed = event.changes.length === 1 && !event.isUndoing && !event.isRedoing ? event.changes[0]! : null;
      if (typed?.text !== ">" || model.getLanguageId() !== "liquid") return;
      // `<div>` gets its `</div>` after the cursor, once this change is done.
      queueMicrotask(() => {
        const at = editor.getPosition();
        if (editor.getModel() !== model || !at || editor.getSelections()?.length !== 1) return;
        const before = model.getValueInRange({ startLineNumber: Math.max(1, at.lineNumber - 20), startColumn: 1, endLineNumber: at.lineNumber, endColumn: at.column });
        const end = endTagFor(before);
        if (!end || model.getLineContent(at.lineNumber).slice(at.column - 1).startsWith(end)) return;
        editor.executeEdits("end-tag", [{ range: monaco.Range.fromPositions(at), text: end }], [monaco.Selection.fromPositions(at)]);
      });
    });
    // A right click puts the cursor there, unless it is on the selected text.
    editor.onContextMenu(({ target }) => {
      if (target.position && !editor.getSelection()?.containsPosition(target.position)) editor.setPosition(target.position);
    });

    handlers.current.onReady({
      focus: () => editor.focus(),
      run: (action) => {
        editor.focus();
        editor.trigger("menu", action, null);
      },
    });
    return () => {
      handlers.current.onReady(null);
      formatting.onError = null;
      editor.dispose();
      for (const { model } of models.values()) model.dispose();
      models.clear();
      shown.current = null;
      editorRef.current = null;
    };
  }, []);

  useEffect(() => {
    editorRef.current?.updateOptions({ readOnly, ariaLabel: label });
  }, [readOnly, label]);
  useEffect(() => {
    monaco.editor.setTheme(monacoTheme(prefs.theme));
  }, [prefs.theme]);
  useEffect(() => {
    editorRef.current?.updateOptions({ wordWrap: prefs.wordWrap ? "on" : "off", minimap: { enabled: prefs.minimap }, fontSize: prefs.fontSize, lineHeight: Math.round(prefs.fontSize * 1.55) });
  }, [prefs.wordWrap, prefs.minimap, prefs.fontSize]);

  // The active tab, and a text that changed outside the editor (a newer version, replace all, the AI).
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const text = lines(file.text);
    let entry = kept.current.get(file.id);
    if (!entry) {
      const model = monaco.editor.createModel(text, file.kind);
      model.setEOL(monaco.editor.EndOfLineSequence.LF);
      entry = { model, view: null };
      kept.current.set(file.id, entry);
    }
    // A Drag & Drop section that became code keeps its id.
    if (entry.model.getLanguageId() !== file.kind) monaco.editor.setModelLanguage(entry.model, file.kind);
    if (shown.current !== file.id) {
      const last = shown.current && kept.current.get(shown.current);
      if (last) last.view = editor.saveViewState();
      shown.current = file.id;
      editor.setModel(entry.model);
      if (entry.view) editor.restoreViewState(entry.view);
      const at = editor.getPosition();
      handlers.current.onCursor({ line: at?.lineNumber ?? 1, column: at?.column ?? 1 });
    }
    if (entry.model.getValue() === text) return;
    syncing.current = true;
    try {
      entry.model.pushStackElement();
      entry.model.pushEditOperations([], [{ range: entry.model.getFullModelRange(), text }], () => null);
      entry.model.pushStackElement();
    } finally {
      syncing.current = false;
    }
  }, [file.id, file.kind, file.text]);

  useEffect(() => {
    const open = new Set(openIds);
    for (const [id, { model }] of kept.current) {
      if (open.has(id) || id === shown.current) continue;
      model.dispose();
      kept.current.delete(id);
    }
  }, [openIds, file.id]);

  useEffect(() => {
    const model = kept.current.get(file.id)?.model;
    if (!model) return;
    const markers = issues.map((issue): monaco.editor.IMarkerData => {
      const line = Math.min(Math.max(1, issue.line ?? 1), model.getLineCount());
      const column = Math.min(Math.max(1, issue.column ?? 1), model.getLineMaxColumn(line));
      const word = model.getWordAtPosition({ lineNumber: line, column });
      const from = word?.startColumn ?? column;
      return { severity: monaco.MarkerSeverity.Error, message: issue.message, startLineNumber: line, startColumn: from, endLineNumber: line, endColumn: Math.max(word?.endColumn ?? column + 1, from + 1) };
    });
    monaco.editor.setModelMarkers(model, OWNER, markers);
  }, [issues, file.id]);

  useEffect(() => {
    const editor = editorRef.current;
    // Once per `seq`: coming back to this tab later keeps the cursor where it was left.
    if (!editor || !goTo || goTo.id !== file.id || wentTo.current === goTo.seq) return;
    wentTo.current = goTo.seq;
    const at = { lineNumber: goTo.line, column: goTo.column };
    // Past the end is the end.
    const valid = editor.getModel()?.validatePosition(at) ?? at;
    editor.setPosition(valid);
    editor.revealPositionInCenterIfOutsideViewport(valid);
    editor.focus();
  }, [goTo, file.id]);

  return <div ref={host} dir="ltr" className="h-full min-h-0 overflow-hidden text-left" />;
}
