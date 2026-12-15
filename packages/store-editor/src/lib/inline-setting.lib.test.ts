import { describe, expect, it } from "vitest";
import type { ComponentNode, SectionInstance } from "@workspace/store-sections";
import { codeSectionNode } from "@workspace/store-sections/agent";
import { createEditorCommands } from "./editor-commands.lib";
import { createEditorStore } from "../state/editor.store";
import { liquidFixture } from "./section-only.test-utils";
import {
  INLINE_TEXT_MAX_LENGTH,
  inlineEditResult,
  inlineSettingOf,
  inlineValue,
  normalizeSpace,
  plainPaste,
  showsSettingValue,
  writeSettingText,
} from "./inline-setting.lib";

/** The fixture's code element, with more setting types next to its text heading. */
function codeNode(): ComponentNode {
  const node = codeSectionNode(liquidFixture().componentTree)!;
  const schema = node.props.schema as { settings: unknown[] };
  return {
    ...node,
    props: {
      ...node.props,
      schema: {
        ...schema,
        settings: [
          ...schema.settings,
          { type: "richtext", id: "body", label: "Body", default: { ar: "<p>نص</p>", en: "<p>Text</p>" } },
          { type: "inline_richtext", id: "tagline", label: "Tagline", default: "Hi" },
          { type: "url", id: "link", label: "Link", default: "/shop" },
          { type: "image_picker", id: "photo", label: "Photo" },
          { type: "textarea", id: "note", label: "Note" },
        ],
      },
    },
  };
}

const AR = { locale: "ar", defaultLocale: "ar", readOnly: false } as const;

describe("inlineSettingOf", () => {
  it("takes plain text and textarea settings, of the section and of its blocks", () => {
    const node = codeNode();
    expect(inlineSettingOf(node, "heading", AR)).toEqual({ mark: "heading", settingId: "heading", multiline: false, maxLength: 1000, value: "ماذا يقولون" });
    expect(inlineSettingOf(node, "review-1.text", AR)).toEqual({
      mark: "review-1.text",
      settingId: "text",
      blockId: "review-1",
      multiline: true,
      maxLength: INLINE_TEXT_MAX_LENGTH.textarea,
      value: "رائع",
    });
    // No value and no default: an empty text.
    expect(inlineSettingOf(node, "note", AR)?.value).toBe("");
  });

  it("refuses rich text, links, photos, other types and unknown marks", () => {
    const node = codeNode();
    for (const mark of ["body", "tagline", "link", "photo", "layout", "show_stars", "columns", "missing", "nope-1.text", "review-1.missing", "<b>", ""]) {
      expect(inlineSettingOf(node, mark, AR), mark).toBeNull();
    }
    expect(inlineSettingOf(null, "heading", AR)).toBeNull();
  });

  it("refuses a read-only store, and reads the language being edited", () => {
    const node = codeNode();
    expect(inlineSettingOf(node, "heading", { ...AR, readOnly: true })).toBeNull();
    // Text is stored per language: translating never locks it.
    expect(inlineSettingOf(node, "heading", { locale: "en", defaultLocale: "ar", readOnly: false })?.value).toBe("What they say");
    expect(inlineSettingOf(node, "review-1.text", { locale: "en", defaultLocale: "ar", readOnly: false })?.value).toBe("Great");
  });
});

describe("showsSettingValue", () => {
  it("matches the shown text once white space is normalised", () => {
    expect(showsSettingValue("\n   ماذا   يقولون \n", "ماذا يقولون")).toBe(true);
    expect(showsSettingValue("a b", "a b")).toBe(true);
    expect(showsSettingValue("", "")).toBe(true);
  });

  it("refuses a text a filter or condition changed", () => {
    expect(showsSettingValue("WHAT THEY SAY", "What they say")).toBe(false);
    expect(showsSettingValue("What they…", "What they say")).toBe(false);
    expect(showsSettingValue(null, "x")).toBe(false);
  });

  it("normalizeSpace folds every run of white space", () => {
    expect(normalizeSpace("  a \n\t b  ")).toBe("a b");
  });
});

describe("plain text in and out", () => {
  it("pastes plain text: no control characters, one line for a text setting", () => {
    expect(plainPaste("one\r\ntwo\u0000\u0007\tthree", true)).toBe("one\ntwo three");
    expect(plainPaste("one\r\n  two\nthree", false)).toBe("one two three");
    // Markup stays as typed letters: it is only ever written as text.
    expect(plainPaste("<b>bold</b>", false)).toBe("<b>bold</b>");
  });

  it("keeps the edited text trimmed, on one line for text, cut at the length", () => {
    expect(inlineValue("  hello \n world  ", { multiline: false, maxLength: 1000 })).toBe("hello world");
    expect(inlineValue("\n line one\nline two \n", { multiline: true, maxLength: 5000 })).toBe("line one\nline two");
    expect(inlineValue("abcdef", { multiline: false, maxLength: 3 })).toBe("abc");
  });

  it("Escape, nothing typed or the same text keep the old text; a change keeps the new one", () => {
    const setting = { multiline: false, maxLength: 1000, value: "Old" };
    expect(inlineEditResult({ commit: false, dirty: true, text: "New" }, setting)).toBeNull();
    expect(inlineEditResult({ commit: true, dirty: false, text: "New" }, setting)).toBeNull();
    expect(inlineEditResult({ commit: true, dirty: true, text: " Old " }, setting)).toBeNull();
    expect(inlineEditResult({ commit: true, dirty: true, text: " New\ntitle " }, setting)).toBe("New title");
  });
});

describe("writeSettingText", () => {
  it("writes one language and keeps the other, like the sidebar's field", () => {
    const node = codeNode();
    const ar = writeSettingText(node, "heading", "ar", "عنوان جديد");
    expect((ar.props.settings as Record<string, unknown>).heading).toEqual({ ar: "عنوان جديد", en: "What they say" });
    const en = writeSettingText(ar, "heading", "en", "New heading");
    expect((en.props.settings as Record<string, unknown>).heading).toEqual({ ar: "عنوان جديد", en: "New heading" });
  });

  it("writes a block's text and leaves the others", () => {
    const next = writeSettingText(codeNode(), "review-1.text", "en", "Lovely");
    expect(next.props.blocks).toEqual([{ id: "review-1", type: "review", settings: { text: { ar: "رائع", en: "Lovely" } } }]);
  });

  it("changes nothing for a mark it can't write, and cuts at the length", () => {
    const node = codeNode();
    expect(writeSettingText(node, "link", "ar", "x")).toBe(node);
    expect(writeSettingText(node, "body", "ar", "x")).toBe(node);
    const long = writeSettingText(node, "heading", "ar", "a".repeat(1200));
    expect(((long.props.settings as Record<string, { ar: string }>).heading!.ar).length).toBe(1000);
  });
});

describe("commitSettingText", () => {
  function setup(locale: "ar" | "en" = "ar") {
    const section = liquidFixture();
    const store = createEditorStore({
      pages: [{ id: "p1", slug: "", isHome: true, name: { ar: "الرئيسية" }, seo: {}, showInNav: true, content: { sections: [section] }, version: 1 }],
      header: null,
      footer: null,
      designSystem: { colors: {}, typography: {}, spacing: {} },
      designVersion: 1,
      chromeVersion: 1,
      defaultLocale: "ar",
    });
    store.getState().setLocale(locale);
    const commands = createEditorCommands(store);
    const code = () => codeSectionNode((store.getState().pages[0]!.content.sections[0] as SectionInstance).componentTree)!;
    return { store, commands, code, ref: { target: "page" as const, sectionId: section.id } };
  }

  it("writes through the section edit: one undo step that undo takes back", () => {
    const { store, commands, code, ref } = setup();
    expect(commands.commitSettingText(ref, "heading", "عنوان جديد")).toBe(true);
    expect((code().props.settings as Record<string, unknown>).heading).toEqual({ ar: "عنوان جديد", en: "What they say" });
    expect(store.getState().past).toHaveLength(1);
    expect(store.getState().dirtyPages).toEqual({ p1: true });
    store.getState().undo();
    expect((code().props.settings as Record<string, unknown>).heading).toBeUndefined();
    store.getState().redo();
    expect((code().props.settings as Record<string, unknown>).heading).toEqual({ ar: "عنوان جديد", en: "What they say" });
  });

  it("writes the language being edited", () => {
    const { commands, code, ref } = setup("en");
    expect(commands.commitSettingText(ref, "review-1.text", "Lovely")).toBe(true);
    expect(code().props.blocks).toEqual([{ id: "review-1", type: "review", settings: { text: { ar: "رائع", en: "Lovely" } } }]);
  });

  it("writes nothing for the same text, another type or an unknown section", () => {
    const { store, commands, ref } = setup();
    expect(commands.commitSettingText(ref, "heading", "ماذا يقولون")).toBe(false);
    expect(commands.commitSettingText(ref, "layout", "quote")).toBe(false);
    expect(commands.commitSettingText({ target: "page", sectionId: "nope" }, "heading", "x")).toBe(false);
    expect(store.getState().past).toHaveLength(0);
  });
});
