import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { EditorCommands } from "../lib/editor-commands.lib";
import { pickHit } from "../canvas/editor-canvas.client";
import type { EditorStore } from "./editor.store";
import { useEditorShortcuts } from "./use-editor-shortcuts.client";

function handlerOf(pickOnly: boolean) {
  const state = { selection: { target: "page", sectionId: "s" }, undo: vi.fn(), redo: vi.fn(), select: vi.fn() };
  const commands = new Proxy({} as Record<string, ReturnType<typeof vi.fn>>, { get: (t, k: string) => (t[k] ??= vi.fn()) });
  const actions = { save: vi.fn(), quickInsert: vi.fn(), showShortcuts: vi.fn() };
  let handle!: (event: KeyboardEvent) => void;
  function Probe() {
    handle = useEditorShortcuts({ getState: () => state } as unknown as EditorStore, commands as unknown as EditorCommands, actions, pickOnly);
    return null;
  }
  renderToString(<Probe />);
  const press = (key: string, mod = false) => handle({ key, ctrlKey: mod, metaKey: false, shiftKey: false, altKey: false, target: null, preventDefault: () => {} } as unknown as KeyboardEvent);
  return { state, commands, actions, press };
}

describe("the preview-only canvas's keys (F-153)", () => {
  it("keeps undo, redo, save and Escape, and never edits the page", () => {
    const { state, commands, actions, press } = handlerOf(true);
    for (const key of ["c", "x", "v", "d", "k"]) press(key, true);
    for (const key of ["Delete", "Backspace", "ArrowUp", "ArrowDown", "?"]) press(key);
    for (const name of ["copy", "cut", "paste", "duplicate", "remove", "move", "selectSibling"]) expect(commands[name]).not.toHaveBeenCalled();
    expect(actions.quickInsert).not.toHaveBeenCalled();
    expect(actions.showShortcuts).not.toHaveBeenCalled();
    press("z", true);
    press("y", true);
    press("s", true);
    press("Escape");
    expect(state.undo).toHaveBeenCalledTimes(1);
    expect(state.redo).toHaveBeenCalledTimes(1);
    expect(actions.save).toHaveBeenCalledTimes(1);
    expect(state.select).toHaveBeenCalledWith(null);
  });

  it("the Drag & Drop editor keeps its keys", () => {
    const { commands, press } = handlerOf(false);
    press("Delete");
    press("d", true);
    expect(commands.remove).toHaveBeenCalledTimes(1);
    expect(commands.duplicate).toHaveBeenCalledTimes(1);
  });
});

describe("pickHit", () => {
  const element = (section: object | null, chrome: object | null = null) => ({ closest: (s: string) => (s === "[data-editor-chrome]" ? chrome : section) }) as unknown as HTMLElement;
  it("is always the whole section, header or footer", () => {
    const section = {} as HTMLElement;
    expect(pickHit({ selection: { target: "page", sectionId: "s", nodeId: "n", focusSetting: "title" } as never, element: element(section) })).toEqual({ selection: { target: "page", sectionId: "s" }, element: section });
    expect(pickHit({ selection: { target: "header", nodeId: "n" } as never, element: element({}, section) })).toEqual({ selection: { target: "header" }, element: section });
    expect(pickHit(null)).toBeNull();
  });
});
