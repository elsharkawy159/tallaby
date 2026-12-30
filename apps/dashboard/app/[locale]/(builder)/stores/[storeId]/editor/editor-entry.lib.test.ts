import { describe, expect, it } from "vitest";
import {
  aiEditHref,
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
  UI_BLOCKS_AVAILABLE,
} from "./editor-entry.lib";

const on = { aiEnabled: true, aiAvailable: true };
const off = { aiEnabled: false, aiAvailable: true };
/** AI on, Edit with AI and the Drag & Drop chat both off in code. */
const soon = { aiEnabled: true, aiAvailable: false, chatAvailable: false };
/** AI on, the Drag & Drop chat on, the Edit with AI page off (F-146g). */
const chat = { aiEnabled: true, aiAvailable: false, chatAvailable: true };

describe("Edit with AI in the menu (F-153)", () => {
  it("opens the Edit with AI page while AI is on", () => {
    expect(aiEditHref("s1", { aiEnabled: true })).toBe("/stores/s1/editor/ai");
    expect(aiEditHref("s1", on)).toBe("/stores/s1/editor/ai");
  });
  it("falls back to the Drag & Drop chat with the page off in code, and hides with both off", () => {
    expect(aiEditHref("s1", chat)).toBe("/stores/s1/editor?mode=manual&ai=1");
    expect(aiEditHref("s1", soon)).toBeNull();
  });
  it("is hidden while AI is off", () => {
    expect(aiEditHref("s1", off)).toBeNull();
  });
});

describe("the central editor (F-146g)", () => {
  it("has the AI page and the Drag & Drop chat on, and UI Blocks hidden, in code", () => {
    expect(DRAG_DROP_AI_AVAILABLE).toBe(true);
    expect(UI_BLOCKS_AVAILABLE).toBe(false);
    expect(EDIT_WITH_AI_AVAILABLE).toBe(true);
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

describe("resolveEditorEntry", () => {
  it("opens Drag & Drop with no param or any deep link: nothing asks how to edit", () => {
    for (const ai of [on, off, soon, chat])
      for (const params of [{}, { mode: "" }, { mode: "<x>" }, { mode: "choose" }, { mode: "manual" }, { ai: "1" }, { page: "about" }, { page: ["a", "b"] }, { page: undefined }])
        expect(resolveEditorEntry(params, ai)).toBe("editor");
  });
  it("goes to the AI editor for ?mode=ai only while AI is on and available", () => {
    expect(resolveEditorEntry({ mode: "ai" }, on)).toBe("ai");
    expect(resolveEditorEntry({ mode: "ai", page: "about" }, on)).toBe("ai");
    expect(resolveEditorEntry({ mode: "ai" }, off)).toBe("editor");
    expect(resolveEditorEntry({ mode: "ai" }, soon)).toBe("editor");
    expect(resolveEditorEntry({ mode: "ai" }, { aiEnabled: true })).toBe(EDIT_WITH_AI_AVAILABLE ? "ai" : "editor");
  });
  it("reads the first value of a repeated mode", () => {
    expect(resolveEditorEntry({ mode: ["ai", "manual"] }, on)).toBe("ai");
    expect(resolveEditorEntry({ mode: ["manual", "ai"] }, on)).toBe("editor");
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
