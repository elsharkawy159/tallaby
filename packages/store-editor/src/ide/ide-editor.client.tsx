"use client";

/**
 * The Code Editor's text area: one CodeMirror view that shows the active tab
 * (ROADMAP F-119f). Every open file keeps its own undo history, cursor and
 * scroll. Loaded with `React.lazy` by `ide.client.tsx`. Always left to right.
 */
import { useEffect, useRef } from "react";
import { basicSetup } from "codemirror";
import { acceptCompletion, autocompletion, completeAnyWord, type CompletionContext, type CompletionResult } from "@codemirror/autocomplete";
import { indentWithTab } from "@codemirror/commands";
import { lintGutter, setDiagnostics } from "@codemirror/lint";
import { EditorState, type Extension } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import type { SiteFile } from "@workspace/lib/store-sites/site-files";
import type { CodeIssueView } from "../adapter.types";
import { issueDiagnostics } from "../code/code-editor.client";
import { liquidSuggestions } from "./completion.lib";
import { languageOf } from "./ide-codemirror.client";

export type IdeEditorFile = { id: string; kind: SiteFile["kind"]; text: string };
export type CursorPosition = { line: number; column: number };

/** How far back a suggestion looks: enough for the loop and block the cursor is in. */
const LOOK_BACK = 20_000;

function suggest(context: CompletionContext): CompletionResult | null {
  const { state, pos } = context;
  const found = liquidSuggestions(state.sliceDoc(Math.max(0, pos - LOOK_BACK), pos), state.doc.toString());
  // Without a letter typed, only after a dot, a pipe, an opened tag or on request.
  if (found && (found.length > 0 || context.explicit || /[.|"-]\s?$|\{[{%]-?\s?$/.test(state.sliceDoc(Math.max(0, pos - 4), pos)))) {
    return { from: pos - found.length, options: found.options, validFor: /^[\w-]*$/ };
  }
  return context.explicit ? (completeAnyWord(context) as CompletionResult | null) : null;
}

export default function IdeEditor({
  file,
  openIds,
  issues,
  readOnly,
  label,
  phrases,
  goTo,
  onChange,
  onCursor,
}: {
  file: IdeEditorFile;
  /** Files that still have a tab: the others' histories are forgotten. */
  openIds: readonly string[];
  /** With the seller's-language text as `message`. */
  issues: readonly CodeIssueView[];
  readOnly: boolean;
  label: string;
  /** CodeMirror's own words (find, replace…) in the seller's language. */
  phrases: Record<string, string>;
  goTo: (CursorPosition & { id: string; seq: number }) | null;
  onChange: (id: string, text: string) => void;
  onCursor: (position: CursorPosition) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const states = useRef(new Map<string, { state: EditorState; scroll: ReturnType<EditorView["scrollSnapshot"]> }>());
  const shown = useRef<IdeEditorFile | null>(null);
  const handlers = useRef({ onChange, onCursor });
  useEffect(() => {
    handlers.current = { onChange, onCursor };
  });
  // True while the document is replaced from outside, so that change isn't reported back as an edit.
  const syncing = useRef(false);

  const common = useRef<Extension>([]);
  const newState = (of: IdeEditorFile) =>
    EditorState.create({ doc: of.text, extensions: [common.current, of.kind === "liquid" ? autocompletion({ override: [suggest], icons: false }) : [], languageOf(of.kind)] });

  const keep = () => {
    const editor = view.current;
    if (editor && shown.current) states.current.set(shown.current.id, { state: editor.state, scroll: editor.scrollSnapshot() });
  };

  useEffect(() => {
    if (!host.current) return;
    common.current = [
      // Before the basic keys: Tab takes a suggestion, else indents (Escape then Tab leaves the editor).
      keymap.of([{ key: "Tab", run: acceptCompletion }, indentWithTab]),
      basicSetup,
      lintGutter(),
      EditorView.lineWrapping,
      EditorState.readOnly.of(readOnly),
      EditorState.phrases.of(phrases),
      EditorView.contentAttributes.of({ "aria-label": label, dir: "ltr" }),
      EditorView.updateListener.of((update) => {
        if (update.docChanged && !syncing.current && shown.current) handlers.current.onChange(shown.current.id, update.state.doc.toString());
        if (update.docChanged || update.selectionSet) {
          const head = update.state.selection.main.head;
          const line = update.state.doc.lineAt(head);
          handlers.current.onCursor({ line: line.number, column: head - line.from + 1 });
        }
      }),
    ];
    // States made with other words or rights can't be used again; their text is the buffers'.
    states.current.clear();
    const editor = new EditorView({ parent: host.current });
    view.current = editor;
    shown.current = null;
    return () => {
      editor.destroy();
      view.current = null;
    };
    // The view is made once; the file, problems and cursor are pushed in below.
  }, [readOnly, label, phrases]);

  // The active tab, and a text that changed outside the editor (a newer version, replace all).
  useEffect(() => {
    const editor = view.current;
    if (!editor) return;
    if (shown.current?.id !== file.id || shown.current.kind !== file.kind) {
      keep();
      const kept = shown.current?.id === file.id ? undefined : states.current.get(file.id);
      shown.current = file;
      editor.setState(kept?.state ?? newState(file));
      if (kept) editor.dispatch({ effects: kept.scroll });
      const head = editor.state.selection.main.head;
      const line = editor.state.doc.lineAt(head);
      handlers.current.onCursor({ line: line.number, column: head - line.from + 1 });
    }
    shown.current = file;
    if (editor.state.doc.toString() === file.text) return;
    syncing.current = true;
    try {
      editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: file.text } });
    } finally {
      syncing.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.id, file.kind, file.text, readOnly, label, phrases]);

  useEffect(() => {
    const open = new Set(openIds);
    for (const id of states.current.keys()) if (!open.has(id)) states.current.delete(id);
  }, [openIds]);

  useEffect(() => {
    const editor = view.current;
    if (editor) editor.dispatch(setDiagnostics(editor.state, issueDiagnostics(editor.state.doc, issues)));
  }, [issues, file.id]);

  useEffect(() => {
    const editor = view.current;
    if (!editor || !goTo || goTo.id !== file.id) return;
    const line = editor.state.doc.line(Math.min(Math.max(1, goTo.line), editor.state.doc.lines));
    const at = Math.min(line.from + Math.max(0, goTo.column - 1), line.to);
    editor.dispatch({ selection: { anchor: at }, effects: EditorView.scrollIntoView(at, { y: "center" }) });
    editor.focus();
    // Asked once per `seq`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goTo?.seq, file.id]);

  return <div ref={host} dir="ltr" className="ide-code h-full min-h-0 overflow-hidden text-start" />;
}
