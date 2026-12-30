"use client";

/** Monaco once per page (ROADMAP F-119j): only the languages of store files, our suggestions, formatting and colours. */
import * as monaco from "monaco-editor/editor/editor.api";
import "monaco-editor/features/register.all";
import "monaco-editor/languages/definitions/css/register";
import type { SiteFile } from "@workspace/lib/store-sites/site-files";
import { liquidSuggestions, type Suggestion } from "../completion.lib";
import { IDE_THEMES } from "../ide-prefs.lib";
import { formatCode } from "./format.client";
import { jsonConfiguration, jsonTokens, liquidConfiguration, liquidTokens } from "./liquid-language";
import { MONACO_THEMES, monacoTheme } from "./monaco-themes";

globalThis.MonacoEnvironment = {
  // Not `type: "module"`: the production build's worker file starts with `importScripts`, which a module can't run.
  getWorker: () => new Worker(new URL("./monaco.worker.ts", import.meta.url)),
};

monaco.languages.register({ id: "json" });
monaco.languages.setLanguageConfiguration("json", jsonConfiguration);
monaco.languages.setMonarchTokensProvider("json", jsonTokens);
monaco.languages.register({ id: "liquid" });
monaco.languages.setLanguageConfiguration("liquid", liquidConfiguration);
monaco.languages.setMonarchTokensProvider("liquid", liquidTokens);

for (const theme of IDE_THEMES) monaco.editor.defineTheme(monacoTheme(theme), MONACO_THEMES[theme]);

/** How far back a suggestion looks: enough for the loop and block the cursor is in. */
const LOOK_BACK = 20_000;
const KINDS: Record<Suggestion["type"], monaco.languages.CompletionItemKind> = {
  keyword: monaco.languages.CompletionItemKind.Keyword,
  function: monaco.languages.CompletionItemKind.Function,
  variable: monaco.languages.CompletionItemKind.Variable,
  property: monaco.languages.CompletionItemKind.Property,
  constant: monaco.languages.CompletionItemKind.Constant,
};

monaco.languages.registerCompletionItemProvider("liquid", {
  triggerCharacters: [".", "|", '"', "-", "%", "{", " "],
  provideCompletionItems(model, position, context) {
    const end = model.getOffsetAt(position);
    const from = model.getPositionAt(Math.max(0, end - LOOK_BACK));
    const before = model.getValueInRange({ startLineNumber: from.lineNumber, startColumn: from.column, endLineNumber: position.lineNumber, endColumn: position.column });
    const found = liquidSuggestions(before, model.getValue());
    // Without a letter typed, only after a dot, a pipe, an opened tag or on request.
    const asked = context.triggerKind === monaco.languages.CompletionTriggerKind.Invoke;
    if (!found || !(found.length > 0 || asked || /[.|"-]\s?$|\{[{%]-?\s?$/.test(before.slice(-4)))) return { suggestions: [] };
    const range = { startLineNumber: position.lineNumber, startColumn: position.column - found.length, endLineNumber: position.lineNumber, endColumn: position.column };
    return { suggestions: found.options.map(({ label, type, detail }) => ({ label, kind: KINDS[type], detail, insertText: label, range })) };
  },
});

/** Told when a text can't be formatted (code that isn't closed, mostly). One editor is open at a time. */
export const formatting: { onError: (() => void) | null } = { onError: null };

monaco.languages.registerDocumentFormattingEditProvider(["liquid", "json", "css"], {
  async provideDocumentFormattingEdits(model) {
    const version = model.getVersionId();
    try {
      const text = await formatCode(model.getValue(), model.getLanguageId() as SiteFile["kind"]);
      // Typed on meanwhile: the answer is for an older text.
      return model.isDisposed() || model.getVersionId() !== version ? [] : [{ range: model.getFullModelRange(), text }];
    } catch {
      formatting.onError?.();
      return [];
    }
  },
});

export { monaco };
