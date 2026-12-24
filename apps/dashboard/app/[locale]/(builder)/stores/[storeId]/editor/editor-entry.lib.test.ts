import { describe, expect, it } from "vitest";
import {
  aiCardHref,
  aiChatEditorHref,
  aiEditorHref,
  blocksEditorHref,
  codeEditorHref,
  codeFileHref,
  codeFileLink,
  codeModeGate,
  DRAG_DROP_AI_AVAILABLE,
  EDIT_WITH_AI_AVAILABLE,
  manualEditorHref,
  opensAiChat,
  resolveEditorEntry,
  showAiChatCard,
  UI_BLOCKS_AVAILABLE,
} from "./editor-entry.lib";

const on = { aiEnabled: true, aiAvailable: true };
const off = { aiEnabled: false, aiAvailable: true };
/** AI on, Edit with AI and the Drag & Drop chat both off in code. */
const soon = { aiEnabled: true, aiAvailable: false, chatAvailable: false };
/** AI on, the Drag & Drop chat on, the Edit with AI page off (F-146g). */
const chat = { aiEnabled: true, aiAvailable: false, chatAvailable: true };

describe("the AI card (F-153)", () => {
  it("opens the Edit with AI page while AI is on", () => {
    expect(aiCardHref("s1", { aiEnabled: true })).toBe("/stores/s1/editor/ai");
    expect(aiCardHref("s1", on)).toBe("/stores/s1/editor/ai");
  });
  it("falls back to the Drag & Drop chat with the page off in code, and hides with both off", () => {
    expect(aiCardHref("s1", chat)).toBe("/stores/s1/editor?mode=manual&ai=1");
    expect(aiCardHref("s1", soon)).toBeNull();
  });
  it("is hidden while AI is off", () => {
    expect(aiCardHref("s1", off)).toBeNull();
  });
});

describe("the central editor (F-146g)", () => {
  it("has the AI page and the Drag & Drop chat on, and UI Blocks hidden, in code", () => {
    expect(DRAG_DROP_AI_AVAILABLE).toBe(true);
    expect(UI_BLOCKS_AVAILABLE).toBe(false);
    expect(EDIT_WITH_AI_AVAILABLE).toBe(true);
  });
  it("shows the choice while AI is on, even with the AI editor off", () => {
    expect(resolveEditorEntry({}, chat)).toBe("choose");
    expect(resolveEditorEntry({ mode: "<x>" }, chat)).toBe("choose");
    expect(resolveEditorEntry({}, { aiEnabled: true })).toBe(DRAG_DROP_AI_AVAILABLE || EDIT_WITH_AI_AVAILABLE ? "choose" : "editor");
  });
  it("never sends ?mode=ai to the AI editor while it is off", () => {
    expect(resolveEditorEntry({ mode: "ai" }, chat)).toBe("editor");
  });
  it("opens the editor for the AI card's link", () => {
    expect(resolveEditorEntry({ mode: "manual", ai: "1" }, chat)).toBe("editor");
    expect(resolveEditorEntry({ ai: "1" }, chat)).toBe("editor");
    expect(resolveEditorEntry({ mode: "manual", ai: "1" }, { ...chat, codeBlocks: true })).toBe("editor");
  });
  it("opens the editor directly with only one way to edit", () => {
    expect(resolveEditorEntry({}, { aiEnabled: false, chatAvailable: true })).toBe("editor");
    expect(resolveEditorEntry({}, soon)).toBe("editor");
  });
  it("shows the AI card only while AI is on and the chat is available", () => {
    expect(showAiChatCard({ aiEnabled: true, chatAvailable: true })).toBe(true);
    expect(showAiChatCard({ aiEnabled: false, chatAvailable: true })).toBe(false);
    expect(showAiChatCard({ aiEnabled: true, chatAvailable: false })).toBe(false);
    expect(showAiChatCard({ aiEnabled: true })).toBe(DRAG_DROP_AI_AVAILABLE);
  });
  it("builds the AI card's link and reads it back", () => {
    expect(aiChatEditorHref("s1")).toBe("/stores/s1/editor?mode=manual&ai=1");
    expect(aiChatEditorHref("a/b")).toBe("/stores/a%2Fb/editor?mode=manual&ai=1");
    expect(opensAiChat({ mode: "manual", ai: "1" })).toBe(true);
    expect(opensAiChat({ ai: ["1", "0"] })).toBe(true);
    expect(opensAiChat({})).toBe(false);
    expect(opensAiChat({ ai: "0" })).toBe(false);
    expect(opensAiChat({ ai: "true" })).toBe(false);
  });
});

describe("resolveEditorEntry while Edit with AI and the Drag & Drop chat are off in code", () => {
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
