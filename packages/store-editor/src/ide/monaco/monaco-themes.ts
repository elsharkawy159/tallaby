/** The text area in the editor's three colour modes (ROADMAP F-119j), with VS Code's own code colours. The rest of the screen is in `ide-workbench.css`. */
import type { editor } from "monaco-editor/editor/editor.api";
import type { IdeTheme } from "../ide-prefs.lib";

const rules = (colors: Record<string, string>): editor.ITokenThemeRule[] => Object.entries(colors).map(([token, foreground]) => ({ token, foreground }));

const LIGHT_CODE = rules({
  tag: "800000",
  "attribute.name": "e50000",
  "attribute.value": "0000ff",
  "delimiter.html": "800000",
  "delimiter.liquid": "af00db",
  "keyword.liquid": "af00db",
  string: "a31515",
  function: "795e26",
  variable: "001080",
  property: "0451a5",
  constant: "0000ff",
  number: "098658",
  comment: "008000",
});
const DARK_CODE = rules({
  tag: "569cd6",
  "attribute.name": "9cdcfe",
  "attribute.value": "ce9178",
  "delimiter.html": "808080",
  "delimiter.liquid": "c586c0",
  "keyword.liquid": "c586c0",
  string: "ce9178",
  function: "dcdcaa",
  variable: "9cdcfe",
  property: "4fc1ff",
  constant: "569cd6",
  number: "b5cea8",
  comment: "6a9955",
});

const dark = (background: string, widget: string, border: string, line: string): editor.IStandaloneThemeData => ({
  base: "vs-dark",
  inherit: true,
  rules: DARK_CODE,
  colors: {
    "editor.background": background,
    "editor.foreground": "#d4d4d4",
    "editorLineNumber.foreground": "#7d8590",
    "editorLineNumber.activeForeground": "#d4d4d4",
    "editor.lineHighlightBackground": line,
    "editor.lineHighlightBorder": "#00000000",
    "editorWidget.background": widget,
    "editorWidget.border": border,
    "editorSuggestWidget.background": widget,
    "editorHoverWidget.background": widget,
    "input.background": background,
    "input.border": border,
    focusBorder: "#0078d4",
  },
});

export const MONACO_THEMES: Record<IdeTheme, editor.IStandaloneThemeData> = {
  light: {
    base: "vs",
    inherit: true,
    rules: LIGHT_CODE,
    colors: {
      "editor.background": "#ffffff",
      "editor.foreground": "#3b3b3b",
      "editorLineNumber.foreground": "#6e7681",
      "editorLineNumber.activeForeground": "#171184",
      "editor.lineHighlightBackground": "#f5f5f5",
      "editor.lineHighlightBorder": "#00000000",
      "editorWidget.background": "#f8f8f8",
      "editorWidget.border": "#e5e5e5",
      focusBorder: "#005fb8",
    },
  },
  dark: dark("#1f1f1f", "#202020", "#3c3c3c", "#282828"),
  grey: dark("#303030", "#3a3a3a", "#505050", "#393939"),
};

export const monacoTheme = (theme: IdeTheme) => `tallaby-${theme}`;
