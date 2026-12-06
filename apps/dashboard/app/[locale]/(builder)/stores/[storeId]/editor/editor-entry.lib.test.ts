import { describe, expect, it } from "vitest";
import { aiEditorHref, blocksEditorHref, codeEditorHref, codeFileHref, codeFileLink, codeModeGate, EDIT_WITH_AI_AVAILABLE, manualEditorHref, resolveEditorEntry } from "./editor-entry.lib";

const on = { aiEnabled: true, aiAvailable: true };
const off = { aiEnabled: false, aiAvailable: true };
/** AI on, Edit with AI off in code (owner, 2026-12-01). */
const soon = { aiEnabled: true, aiAvailable: false };

describe("resolveEditorEntry while Edit with AI is off in code", () => {
  it("has no choice left to show: the editor opens", () => {
    expect(resolveEditorEntry({}, soon)).toBe("editor");
  });
  it("opens the editor for ?mode=ai, never the AI editor", () => {
    expect(resolveEditorEntry({ mode: "ai" }, soon)).toBe("editor");
    expect(resolveEditorEntry({ mode: ["ai"] }, soon)).toBe("editor");
    expect(resolveEditorEntry({ mode: "ai", page: "about" }, soon)).toBe("editor");
  });
  it("keeps the other entries", () => {
    expect(resolveEditorEntry({ mode: "manual" }, soon)).toBe("editor");
    expect(resolveEditorEntry({ page: "about" }, soon)).toBe("editor");
    expect(resolveEditorEntry({}, { aiEnabled: false, aiAvailable: false })).toBe("editor");
  });
  it("follows EDIT_WITH_AI_AVAILABLE by default", () => {
    expect(resolveEditorEntry({ mode: "ai" }, { aiEnabled: true })).toBe(EDIT_WITH_AI_AVAILABLE ? "ai" : "editor");
  });
});

describe("resolveEditorEntry", () => {
  it("shows the choice with no param while AI is on", () => {
    expect(resolveEditorEntry({}, on)).toBe("choose");
  });
  it("opens the editor for ?mode=manual", () => {
    expect(resolveEditorEntry({ mode: "manual" }, on)).toBe("editor");
    expect(resolveEditorEntry({ mode: "manual" }, off)).toBe("editor");
  });
  it("goes to the AI editor for ?mode=ai only while AI is on", () => {
    expect(resolveEditorEntry({ mode: "ai" }, on)).toBe("ai");
    expect(resolveEditorEntry({ mode: "ai" }, off)).toBe("editor");
  });
  it("never shows the choice while AI is off", () => {
    expect(resolveEditorEntry({}, off)).toBe("editor");
    expect(resolveEditorEntry({ mode: "choose" }, off)).toBe("editor");
    expect(resolveEditorEntry({ page: "about" }, off)).toBe("editor");
  });
  it("opens the editor directly for any deep-link param", () => {
    for (const key of ["page", "section", "part", "node", "tab", "panel", "anything"]) {
      expect(resolveEditorEntry({ [key]: "x" }, on)).toBe("editor");
    }
    expect(resolveEditorEntry({ page: ["a", "b"] }, on)).toBe("editor");
    expect(resolveEditorEntry({ page: "" }, on)).toBe("editor");
  });
  it("lets an explicit mode win over a deep link", () => {
    expect(resolveEditorEntry({ mode: "ai", page: "about" }, on)).toBe("ai");
    expect(resolveEditorEntry({ mode: "manual", page: "about" }, on)).toBe("editor");
  });
  it("treats an unknown or empty mode as none", () => {
    expect(resolveEditorEntry({ mode: "<x>" }, on)).toBe("choose");
    expect(resolveEditorEntry({ mode: "" }, on)).toBe("choose");
    expect(resolveEditorEntry({ mode: "<x>", section: "s1" }, on)).toBe("editor");
  });
  it("reads the first value of a repeated mode", () => {
    expect(resolveEditorEntry({ mode: ["ai", "manual"] }, on)).toBe("ai");
    expect(resolveEditorEntry({ mode: ["manual", "ai"] }, on)).toBe("editor");
  });
  it("ignores keys with no value", () => {
    expect(resolveEditorEntry({ page: undefined }, on)).toBe("choose");
  });
});

describe("resolveEditorEntry with UI Blocks and the Code Editor on (F-119f)", () => {
  it("shows the choice with no param, whether AI is on or not", () => {
    for (const ai of [on, off, soon]) expect(resolveEditorEntry({}, { ...ai, codeBlocks: true })).toBe("choose");
    expect(resolveEditorEntry({ mode: "<x>" }, { ...off, codeBlocks: true })).toBe("choose");
  });
  it("keeps ?mode=manual and every deep link in the editor", () => {
    for (const ai of [on, off, soon]) {
      expect(resolveEditorEntry({ mode: "manual" }, { ...ai, codeBlocks: true })).toBe("editor");
      expect(resolveEditorEntry({ page: "about" }, { ...ai, codeBlocks: true })).toBe("editor");
    }
  });
  it("opens the AI editor only while AI is on and available", () => {
    expect(resolveEditorEntry({ mode: "ai" }, { ...on, codeBlocks: true })).toBe("ai");
    expect(resolveEditorEntry({ mode: "ai" }, { ...off, codeBlocks: true })).toBe("editor");
    expect(resolveEditorEntry({ mode: "ai" }, { ...soon, codeBlocks: true })).toBe("editor");
  });
  it("never offers a choice with both off", () => {
    for (const params of [{}, { mode: "ai" }, { mode: "manual" }, { mode: "<x>" }]) expect(resolveEditorEntry(params, { ...off, codeBlocks: false })).toBe("editor");
  });
});

describe("codeModeGate", () => {
  it("hides the pages without the builder and sends to the editor with the switch off", () => {
    expect(codeModeGate({ builderEnabled: false, codeBlocks: true })).toBe("notFound");
    expect(codeModeGate({ builderEnabled: true, codeBlocks: false })).toBe("editor");
    expect(codeModeGate({ builderEnabled: true, codeBlocks: true })).toBe("show");
  });
});

describe("a link to one file", () => {
  it("builds the link and reads it back", () => {
    expect(codeFileHref("s1", "header")).toBe("/stores/s1/editor/code?file=header");
    expect(codeFileHref("s1", "page:a&b", { convert: true })).toBe("/stores/s1/editor/code?file=page%3Aa%26b&convert=1");
    expect(codeFileLink({ file: "header" })).toEqual({ openFile: "header" });
    expect(codeFileLink({ file: ["footer", "x"], convert: "1" })).toEqual({ openFile: "footer", askConvert: true });
  });
  it("ignores anything else", () => {
    expect(codeFileLink({})).toEqual({});
    expect(codeFileLink({ convert: "1" })).toEqual({});
    expect(codeFileLink({ file: "x".repeat(201), convert: "1" })).toEqual({});
    expect(codeFileLink({ file: "header", convert: "yes" })).toEqual({ openFile: "header" });
  });
});

describe("editor hrefs", () => {
  it("builds the UI Blocks and Code Editor paths", () => {
    expect(blocksEditorHref("a/b")).toBe("/stores/a%2Fb/editor/blocks");
    expect(codeEditorHref("s1")).toBe("/stores/s1/editor/code");
  });
  it("builds the manual and AI paths from the store id", () => {
    expect(manualEditorHref("s1")).toBe("/stores/s1/editor?mode=manual");
    expect(aiEditorHref("s1")).toBe("/stores/s1/editor/ai");
    expect(aiEditorHref("a/b")).toBe("/stores/a%2Fb/editor/ai");
  });
});
