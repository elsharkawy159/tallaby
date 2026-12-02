import { describe, expect, it } from "vitest";
import { defaultEditorLinks } from "./editor-links.lib";
import { editorModes } from "./editor-modes.lib";

const links = { aiEditor: "/ai", manualEditor: "/manual", blocksEditor: "/blocks", codeEditor: "/code" };

describe("editorModes", () => {
  it("offers nothing without the host's links", () => {
    expect(editorModes(defaultEditorLinks("s1"), "manual")).toEqual([]);
    expect(editorModes({ manualEditor: "/manual" }, "manual")).toEqual([]);
  });

  it("is the AI and Manual pair while the code modes are off", () => {
    const pair = { aiEditor: "/ai", manualEditor: "/manual", blocksEditor: null, codeEditor: null };
    expect(editorModes(pair, "manual")).toEqual([
      { mode: "ai", label: "ai", href: "/ai" },
      { mode: "manual", label: "manual", href: null },
    ]);
    expect(editorModes(pair, "ai").map((m) => m.href)).toEqual([null, "/manual"]);
  });

  it("is Drag & Drop, UI Blocks and Code Editor with them, in that order", () => {
    const three = { ...links, aiEditor: null };
    expect(editorModes(three, "code")).toEqual([
      { mode: "manual", label: "dragDrop", href: "/manual" },
      { mode: "blocks", label: "blocks", href: "/blocks" },
      { mode: "code", label: "code", href: null },
    ]);
    expect(editorModes(three, "manual").map((m) => m.mode)).toEqual(["manual", "blocks", "code"]);
    expect(editorModes(links, "manual").map((m) => m.mode)).toEqual(["ai", "manual", "blocks", "code"]);
  });
});
