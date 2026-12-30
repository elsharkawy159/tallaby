/**
 * The CodeMirror setup the Code Editor and its compare dialog share (ROADMAP
 * F-119f). Loaded only with them (`React.lazy`), so CodeMirror stays out of the
 * page's first bundle. Colours come from `ide.css`, so light and dark need no
 * second theme.
 */
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { json } from "@codemirror/lang-json";
import { liquid } from "@codemirror/lang-liquid";
import type { Extension } from "@codemirror/state";
import { tags as t } from "@lezer/highlight";
import type { SiteFile } from "@workspace/lib/store-sites/site-files";

const color = (name: string) => `var(--ide-${name})`;

const HIGHLIGHT = HighlightStyle.define([
  { tag: [t.tagName, t.angleBracket, t.labelName, t.className], color: color("tag") },
  { tag: [t.attributeName, t.unit], color: color("attr") },
  { tag: [t.string, t.attributeValue, t.color], color: color("string") },
  { tag: [t.keyword, t.controlKeyword, t.definitionKeyword, t.operatorKeyword, t.moduleKeyword, t.processingInstruction, t.brace], color: color("liquid") },
  { tag: [t.function(t.variableName), t.propertyName], color: color("prop") },
  { tag: [t.variableName, t.content], color: color("name") },
  { tag: [t.number, t.bool, t.null, t.atom], color: color("number") },
  { tag: [t.comment, t.blockComment, t.meta], color: color("comment"), fontStyle: "italic" },
  { tag: t.invalid, color: "var(--destructive)" },
]);

export const languageOf = (kind: SiteFile["kind"]): Extension => [kind === "json" ? json() : kind === "css" ? [] : liquid(), syntaxHighlighting(HIGHLIGHT)];
