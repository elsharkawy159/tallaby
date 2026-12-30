/**
 * Every command of the Code Editor on a computer (ROADMAP F-119j): the menus,
 * the command list, the shortcuts and the help all read this one table. Pure.
 *
 * `monaco`: an action of the text area itself, which also knows its own keys;
 * they are written here to be shown. Every other command is run by the
 * workbench, which listens for its keys on the whole page.
 */

type Command = {
  /** VS Code's own shortcut, "Mod" being Ctrl or ⌘. */
  keys?: string;
  /** On a Mac, when it isn't the same. */
  mac?: string;
  /** A second shortcut that also works. */
  also?: string;
  monaco?: string;
  /** A Monaco command that also starts from outside the text area (the browser has its own Find). */
  anywhere?: true;
  /** "file": an open file. "edit": one that can be changed. */
  needs?: "file" | "edit";
};

const define = <T extends Record<string, Command>>(commands: T): { [K in keyof T]: Command } => commands;

export const COMMANDS = define({
  save: { keys: "Mod+S", needs: "edit" },
  saveAll: { keys: "Mod+Shift+S", needs: "edit" },
  newSection: {},
  // The browser keeps Ctrl W, Ctrl N and Ctrl Tab for itself.
  closeFile: { keys: "Alt+W", needs: "file" },
  autoSave: {},
  themeFiles: {},
  publish: {},

  undo: { keys: "Mod+Z", monaco: "undo", needs: "edit" },
  redo: { keys: "Mod+Shift+Z", monaco: "redo", needs: "edit" },
  cut: { keys: "Mod+X", monaco: "editor.action.clipboardCutAction", needs: "edit" },
  copy: { keys: "Mod+C", monaco: "editor.action.clipboardCopyAction", needs: "file" },
  paste: { keys: "Mod+V", monaco: "editor.action.clipboardPasteAction", needs: "edit" },
  find: { keys: "Mod+F", monaco: "actions.find", anywhere: true, needs: "file" },
  replace: { keys: "Mod+H", mac: "Alt+Mod+F", monaco: "editor.action.startFindReplaceAction", anywhere: true, needs: "edit" },
  findInFiles: { keys: "Mod+Shift+F" },
  comment: { keys: "Mod+/", monaco: "editor.action.commentLine", needs: "edit" },
  format: { keys: "Alt+Shift+F", monaco: "editor.action.formatDocument", anywhere: true, needs: "edit" },

  selectAll: { keys: "Mod+A", monaco: "editor.action.selectAll", needs: "file" },
  expandSelection: { keys: "Alt+Shift+Right", mac: "Ctrl+Shift+Mod+Right", monaco: "editor.action.smartSelect.expand", needs: "file" },
  shrinkSelection: { keys: "Alt+Shift+Left", mac: "Ctrl+Shift+Mod+Left", monaco: "editor.action.smartSelect.shrink", needs: "file" },
  copyLineUp: { keys: "Alt+Shift+Up", monaco: "editor.action.copyLinesUpAction", needs: "edit" },
  copyLineDown: { keys: "Alt+Shift+Down", monaco: "editor.action.copyLinesDownAction", needs: "edit" },
  moveLineUp: { keys: "Alt+Up", monaco: "editor.action.moveLinesUpAction", needs: "edit" },
  moveLineDown: { keys: "Alt+Down", monaco: "editor.action.moveLinesDownAction", needs: "edit" },
  cursorAbove: { keys: "Mod+Alt+Up", monaco: "editor.action.insertCursorAbove", needs: "edit" },
  cursorBelow: { keys: "Mod+Alt+Down", monaco: "editor.action.insertCursorBelow", needs: "edit" },
  cursorLineEnds: { keys: "Alt+Shift+I", monaco: "editor.action.insertCursorAtEndOfEachLineSelected", needs: "edit" },
  nextOccurrence: { keys: "Mod+D", monaco: "editor.action.addSelectionToNextFindMatch", needs: "edit" },
  allOccurrences: { keys: "Mod+Shift+L", monaco: "editor.action.selectHighlights", needs: "edit" },

  commands: { keys: "Mod+Shift+P", also: "F1" },
  explorer: { keys: "Mod+Shift+E" },
  problems: { keys: "Mod+Shift+M" },
  ai: {},
  sidebar: { keys: "Mod+B" },
  preview: { keys: "Mod+Shift+V" },
  wordWrap: { keys: "Alt+Z" },
  minimap: {},
  fontBigger: {},
  fontSmaller: {},
  fontNormal: {},
  themeLight: {},
  themeDark: {},
  themeGrey: {},

  goFile: { keys: "Mod+P" },
  goSymbol: { keys: "Mod+Shift+O", needs: "file" },
  goLine: { keys: "Ctrl+G", needs: "file" },
  goBracket: { keys: "Mod+Shift+\\", monaco: "editor.action.jumpToBracket", needs: "file" },
  nextProblem: { keys: "F8", monaco: "editor.action.marker.nextInFiles", needs: "file" },
  previousProblem: { keys: "Shift+F8", monaco: "editor.action.marker.prevInFiles", needs: "file" },
  nextFile: { keys: "Alt+PageDown", needs: "file" },
  previousFile: { keys: "Alt+PageUp", needs: "file" },

  help: {},
});

export type CommandId = keyof typeof COMMANDS;
export const COMMAND_IDS = Object.keys(COMMANDS) as CommandId[];
export const isCommandId = (id: string): id is CommandId => Object.hasOwn(COMMANDS, id);

/** The menus in order; "-" is a line between groups. */
export const MENUS = [
  { id: "file", items: ["save", "saveAll", "autoSave", "-", "newSection", "themeFiles", "-", "closeFile", "-", "publish"] },
  { id: "edit", items: ["undo", "redo", "-", "cut", "copy", "paste", "-", "find", "replace", "findInFiles", "-", "comment", "format"] },
  {
    id: "selection",
    items: ["selectAll", "expandSelection", "shrinkSelection", "-", "copyLineUp", "copyLineDown", "moveLineUp", "moveLineDown", "-", "cursorAbove", "cursorBelow", "cursorLineEnds", "-", "nextOccurrence", "allOccurrences"],
  },
  { id: "view", items: ["commands", "-", "explorer", "problems", "ai", "-", "sidebar", "preview", "-", "wordWrap", "minimap", "-", "fontBigger", "fontSmaller", "fontNormal", "-", "themeLight", "themeDark", "themeGrey"] },
  { id: "go", items: ["goFile", "goSymbol", "goLine", "goBracket", "-", "nextProblem", "previousProblem", "-", "nextFile", "previousFile"] },
  { id: "help", items: ["commands", "help"] },
] as const satisfies readonly { id: string; items: readonly (CommandId | "-")[] }[];
export type MenuId = (typeof MENUS)[number]["id"];

/** The right-click menu of the text area. */
export const CONTEXT_ITEMS = ["cut", "copy", "paste", "-", "nextOccurrence", "allOccurrences", "comment", "format", "-", "goSymbol", "commands"] as const satisfies readonly (CommandId | "-")[];

/** Behind the gear. */
export const OPTION_ITEMS = ["themeLight", "themeDark", "themeGrey", "-", "autoSave", "wordWrap", "minimap", "-", "fontBigger", "fontSmaller", "fontNormal", "-", "commands", "help"] as const satisfies readonly (CommandId | "-")[];

/** Which menu a command belongs to; the command list writes it before the name. */
export const menuOf = (id: CommandId): MenuId => MENUS.find((menu) => (menu.items as readonly string[]).includes(id))!.id;

// ---- Keys ------------------------------------------------------------------

const CODES: Record<string, string> = { "/": "Slash", "\\": "Backslash", Up: "ArrowUp", Down: "ArrowDown", Left: "ArrowLeft", Right: "ArrowRight" };
const SYMBOLS: Record<string, string> = { Up: "↑", Down: "↓", Left: "←", Right: "→" };

type KeyPress = Pick<KeyboardEvent, "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">;

/** Whether these keys were pressed. By the key's place, so it also works while the keyboard writes Arabic. */
export function keysMatch(event: KeyPress, keys: string, mac: boolean): boolean {
  const parts = keys.split("+");
  const key = parts.pop()!;
  const code = CODES[key] ?? (/^[A-Z]$/.test(key) ? `Key${key}` : key);
  const mod = parts.includes("Mod");
  return (
    event.code === code &&
    event.ctrlKey === (parts.includes("Ctrl") || (mod && !mac)) &&
    event.metaKey === (mod && mac) &&
    event.altKey === parts.includes("Alt") &&
    event.shiftKey === parts.includes("Shift")
  );
}

export const keysOf = (id: CommandId, mac: boolean): string | undefined => (mac && COMMANDS[id].mac) || COMMANDS[id].keys;

export function commandOf(event: KeyPress, mac: boolean): CommandId | null {
  return COMMAND_IDS.find((id) => [keysOf(id, mac), COMMANDS[id].also].some((keys) => keys && keysMatch(event, keys, mac))) ?? null;
}

/** "Ctrl+Shift+P", or "⇧⌘P" on a Mac. */
export function keysText(keys: string, mac: boolean): string {
  const parts = keys.split("+").map((part) => SYMBOLS[part] ?? part);
  if (!mac) return parts.map((part) => (part === "Mod" ? "Ctrl" : part)).join("+");
  const order = ["Ctrl", "Alt", "Shift", "Mod"];
  const signs: Record<string, string> = { Ctrl: "⌃", Alt: "⌥", Shift: "⇧", Mod: "⌘" };
  const key = parts.at(-1)!;
  return order.filter((part) => parts.slice(0, -1).includes(part)).map((part) => signs[part]).join("") + key;
}
