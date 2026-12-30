/** Liquid files and JSON for Monaco (ROADMAP F-119j): HTML and Liquid, with CSS and JSON inside their own tags. */
import type { languages } from "monaco-editor/editor/editor.api";

const VOID_TAGS = "area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr";

export const liquidConfiguration: languages.LanguageConfiguration = {
  comments: { blockComment: ["{% comment %}", "{% endcomment %}"] },
  brackets: [["<!--", "-->"], ["{", "}"], ["[", "]"], ["(", ")"]],
  autoClosingPairs: [
    { open: "{", close: "}" },
    { open: "{%", close: "%" },
    { open: "[", close: "]" },
    { open: "(", close: ")" },
    { open: '"', close: '"' },
    { open: "'", close: "'" },
    { open: "<!--", close: "-->" },
  ],
  surroundingPairs: [
    { open: "{", close: "}" },
    { open: "[", close: "]" },
    { open: "(", close: ")" },
    { open: '"', close: '"' },
    { open: "'", close: "'" },
    { open: "<", close: ">" },
  ],
  wordPattern: /(-?\d*\.\d\w*)|([^`~!@$^&*()=+[{\]}\\|;:'",.<>/\s]+)/g,
  onEnterRules: [
    // Enter between an opening tag and its end tag opens a line inside.
    {
      beforeText: new RegExp(`<(?!(?:${VOID_TAGS})\\b)([a-z][\\w:-]*)(?:[^<>]*[^/<>])?>$`, "i"),
      afterText: /^<\/[a-z][\w:-]*\s*>/i,
      // `IndentAction.IndentOutdent`; the enum itself would pull the editor into this file.
      action: { indentAction: 2 },
    },
    { beforeText: new RegExp(`<(?!(?:${VOID_TAGS})\\b)([a-z][\\w:-]*)(?:[^<>]*[^/<>])?>$`, "i"), action: { indentAction: 1 } },
    { beforeText: /\{%-?\s*(?:if|unless|case|for|capture)\b[^%]*%\}$/, action: { indentAction: 1 } },
  ],
};

export const liquidTokens: languages.IMonarchLanguage = {
  defaultToken: "",
  tokenPostfix: "",
  ignoreCase: false,
  tokenizer: {
    root: [
      [/\{%-?\s*comment\s*-?%\}/, "comment", "@liquidComment"],
      [/\{%-?\s*schema\s*-?%\}/, { token: "keyword.liquid", next: "@schema", nextEmbedded: "json" }],
      [/\{%-?\s*stylesheet\s*-?%\}/, { token: "keyword.liquid", next: "@stylesheet", nextEmbedded: "css" }],
      { include: "@liquid" },
      [/<!--/, "comment", "@htmlComment"],
      [/(<)(style)\b/, ["delimiter.html", { token: "tag", next: "@styleTag" }]],
      [/(<\/?)([a-zA-Z][\w:-]*)/, ["delimiter.html", { token: "tag", next: "@tag" }]],
      [/[^<{]+/, ""],
      [/[<{]/, ""],
    ],
    schema: [[/\{%-?\s*endschema\s*-?%\}/, { token: "keyword.liquid", next: "@pop", nextEmbedded: "@pop" }]],
    stylesheet: [[/\{%-?\s*endstylesheet\s*-?%\}/, { token: "keyword.liquid", next: "@pop", nextEmbedded: "@pop" }]],
    styleTag: [[/>/, { token: "delimiter.html", switchTo: "@styleBody", nextEmbedded: "css" }], { include: "@attributes" }],
    styleBody: [[/<\/style\s*>/, { token: "tag", next: "@pop", nextEmbedded: "@pop" }]],
    liquidComment: [
      [/\{%-?\s*endcomment\s*-?%\}/, "comment", "@pop"],
      [/[^{]+/, "comment"],
      [/\{/, "comment"],
    ],
    htmlComment: [
      [/-->/, "comment", "@pop"],
      [/[^-]+/, "comment"],
      [/-/, "comment"],
    ],
    tag: [[/\/?>/, "delimiter.html", "@pop"], { include: "@attributes" }],
    attributes: [
      { include: "@liquid" },
      [/[^\s"'=<>/{]+/, "attribute.name"],
      [/=/, "delimiter"],
      [/"/, "attribute.value", "@doubleQuoted"],
      [/'/, "attribute.value", "@singleQuoted"],
      [/\s+/, ""],
      [/./, ""],
    ],
    doubleQuoted: [[/"/, "attribute.value", "@pop"], { include: "@liquid" }, [/[^"{]+/, "attribute.value"], [/\{/, "attribute.value"]],
    singleQuoted: [[/'/, "attribute.value", "@pop"], { include: "@liquid" }, [/[^'{]+/, "attribute.value"], [/\{/, "attribute.value"]],

    liquid: [
      [/\{%-?\s*#/, "comment", "@inlineComment"],
      [/\{\{-?/, "delimiter.liquid", "@output"],
      [/\{%-?/, "delimiter.liquid", "@statement"],
    ],
    inlineComment: [
      [/-?%\}/, "comment", "@pop"],
      [/[^%-]+/, "comment"],
      [/[%-]/, "comment"],
    ],
    output: [[/-?\}\}/, "delimiter.liquid", "@pop"], { include: "@expression" }],
    statement: [
      [/-?%\}/, "delimiter.liquid", "@pop"],
      [/\s+/, ""],
      [/[a-zA-Z_]\w*/, { token: "keyword.liquid", switchTo: "@statementRest" }],
      [/./, { token: "", switchTo: "@statementRest" }],
    ],
    statementRest: [[/-?%\}/, "delimiter.liquid", "@pop"], { include: "@expression" }],
    expression: [
      [/\s+/, ""],
      [/"[^"]*"?/, "string"],
      [/'[^']*'?/, "string"],
      [/(\|)(\s*)(\w+)/, ["delimiter", "", "function"]],
      [/(\.)([a-zA-Z_][\w-]*)/, ["delimiter", "property"]],
      [/-?\d+(?:\.\d+)?/, "number"],
      [/(?:and|or|contains|in|reversed|limit|offset)\b(?!\s*\.)/, "keyword.liquid"],
      [/(?:true|false|nil|null|blank|empty)\b/, "constant"],
      [/[a-zA-Z_][\w-]*(?=\s*:)/, "attribute.name"],
      [/[a-zA-Z_][\w-]*/, "variable"],
      [/[=!<>]+|[:,.|()[\]]/, "delimiter"],
      [/./, ""],
    ],
  },
};

export const jsonConfiguration: languages.LanguageConfiguration = {
  brackets: [["{", "}"], ["[", "]"]],
  autoClosingPairs: [
    { open: "{", close: "}" },
    { open: "[", close: "]" },
    { open: '"', close: '"', notIn: ["string"] },
  ],
};

export const jsonTokens: languages.IMonarchLanguage = {
  defaultToken: "",
  tokenPostfix: "",
  tokenizer: {
    root: [
      [/"(?:[^"\\]|\\.)*"(?=\s*:)/, "property.json"],
      [/"(?:[^"\\]|\\.)*"?/, "string"],
      [/-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/, "number"],
      [/\b(?:true|false|null)\b/, "constant"],
      [/[{}[\],:]/, "delimiter"],
      [/\s+/, ""],
      [/./, ""],
    ],
  },
};

/** The end tag to write after `<tag …>` was just typed at the end of `before`; null for anything else. */
export function endTagFor(before: string): string | null {
  const found = /<([a-z][\w:-]*)(?:\s(?:"[^"]*"|'[^']*'|[^<>"'])*)?>$/i.exec(before);
  if (!found || before.endsWith("/>") || new RegExp(`^(?:${VOID_TAGS})$`, "i").test(found[1]!)) return null;
  return `</${found[1]}>`;
}
