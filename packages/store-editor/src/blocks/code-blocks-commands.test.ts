import { describe, expect, it, vi } from "vitest";
import type { SectionInstance } from "@workspace/store-sections";
import type { CodeImportSection } from "../adapter.types";
import { codePreviewInput, createCodePreviewRunner, createCodePreviewStore } from "../code/code-preview.lib";
import { createEditorCommands } from "../lib/editor-commands.lib";
import { createEditorStore } from "../state/editor.store";
import { codeSectionIdOf, pasteLimits, seedImportedPreviews } from "./code-blocks.client";

const section = (id: string): SectionInstance => ({
  id,
  sectionId: "custom-section",
  version: 1,
  props: {},
  componentTree: [{ id: `${id}-root`, type: "section", props: {}, children: [{ id: `${id}-h`, type: "heading", props: { text: id }, children: [] }] }],
});
const part = (key: string): CodeImportSection => ({
  key,
  name: key,
  kind: "section",
  nodeId: `n-${key}`,
  props: { apiVersion: 1, source: `<p>${key}</p>`, css: "", schema: { name: key, settings: [] }, settings: {}, blocks: [], name: key },
  issues: [],
  notes: [],
  uses: { storeProducts: false, buyProduct: false },
  preview: { html: `<p>${key}</p>`, css: ".x{}" },
});

function setup(ids = ["a", "b"], maxSections?: number) {
  const store = createEditorStore({
    pages: [{ id: "p1", slug: "", isHome: true, name: {}, seo: {}, showInNav: true, content: { sections: ids.map(section) }, version: 1 }],
    header: null,
    footer: null,
    designSystem: { colors: {}, typography: {}, spacing: {} },
    designVersion: 1,
    chromeVersion: 1,
    defaultLocale: "ar",
    ...(maxSections && { maxSections }),
  });
  const sections = () => store.getState().pages[0]!.content.sections;
  const texts = () => sections().map((s) => String(s.componentTree![0]!.children[0]!.props.text ?? s.componentTree![0]!.children[0]!.props.name));
  return { store, commands: createEditorCommands(store), sections, texts };
}

describe("insertImported", () => {
  it("puts every part after the selection in one undo step and selects the first one, whole (F-146c)", () => {
    const { store, commands, sections, texts } = setup();
    store.getState().select({ target: "page", sectionId: "a" });
    const steps = store.getState().past.length;
    expect(commands.insertImported([part("x"), part("y")])).toBe(true);
    expect(texts()).toEqual(["a", "x", "y", "b"]);
    expect(store.getState().past.length).toBe(steps + 1);
    // A Liquid section is only ever selected whole: its settings, not its code element.
    expect(store.getState().selection).toEqual({ target: "page", sectionId: sections()[1]!.id });
    store.getState().undo();
    expect(texts()).toEqual(["a", "b"]);
  });

  it("goes to the place asked for, with the preview's node id and no section padding", () => {
    const { commands, sections, texts } = setup();
    expect(commands.insertImported([part("x")], 0)).toBe(true);
    expect(texts()).toEqual(["x", "a", "b"]);
    const root = sections()[0]!.componentTree![0]!;
    expect(root.style).toMatchObject({ paddingTop: 0, paddingBottom: 0 });
    expect(root.children).toMatchObject([{ id: "n-x", type: "code", props: { source: "<p>x</p>" } }]);
  });

  it("never repeats an element id that is on the site", () => {
    const { commands, sections } = setup();
    commands.insertImported([part("x")]);
    commands.insertImported([part("x")]);
    const ids = sections().flatMap((s) => [s.id, s.componentTree![0]!.id, s.componentTree![0]!.children[0]!.id]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("changes nothing when the parts don't all fit, or there are none", () => {
    const { store, commands, texts } = setup(["a", "b"], 3);
    expect(commands.insertImported([part("x"), part("y")])).toBe(false);
    expect(commands.insertImported([])).toBe(false);
    expect(texts()).toEqual(["a", "b"]);
    expect(store.getState().past).toHaveLength(0);
    expect(commands.insertImported([part("x")])).toBe(true);
  });
});

describe("replaceWithImported", () => {
  it("takes the section's place in one undo step, also on a full page", () => {
    const { store, commands, sections, texts } = setup(["a", "b"], 3);
    expect(commands.replaceWithImported("a", [part("x"), part("y")])).toBe(true);
    expect(texts()).toEqual(["x", "y", "b"]);
    expect(store.getState().past).toHaveLength(1);
    expect(store.getState().selection).toEqual({ target: "page", sectionId: sections()[0]!.id });
    store.getState().undo();
    expect(texts()).toEqual(["a", "b"]);
  });

  it("keeps the section when the parts don't fit or it is gone", () => {
    const { commands, texts } = setup(["a", "b"], 2);
    expect(commands.replaceWithImported("a", [part("x"), part("y")])).toBe(false);
    expect(commands.replaceWithImported("gone", [part("x")])).toBe(false);
    expect(texts()).toEqual(["a", "b"]);
  });
});

describe("insertBlock", () => {
  it("adds a copy with new ids; the block itself is untouched", () => {
    const { commands, sections, texts } = setup(["a"]);
    const block = { instance: section("saved") };
    expect(commands.insertBlock(block)).toBe(true);
    expect(commands.insertBlock(block)).toBe(true);
    expect(texts()).toEqual(["a", "saved", "saved"]);
    const roots = sections().map((s) => s.componentTree![0]!.id);
    expect(new Set(roots).size).toBe(3);
    expect(roots).not.toContain("saved-root");
    expect(block.instance).toEqual(section("saved"));
  });
  it("refuses on a full page", () => {
    expect(setup(["a"], 1).commands.insertBlock({ instance: section("s") })).toBe(false);
  });
});

describe("the page around it", () => {
  it("counts the room left for an insert, a replacement and a new page", () => {
    const { store, commands } = setup(["a", "b"], 5);
    commands.insertImported([part("x")]);
    const { sectionOf } = { sectionOf: (id: string) => codeSectionIdOf(store, id) };
    const insert = pasteLimits(store, { mode: "insert", index: null });
    const replace = pasteLimits(store, { mode: "replace", sectionId: sectionOf("n-x")! });
    const page = pasteLimits(store, { mode: "page" });
    expect([insert.sections, replace.sections, page.sections]).toEqual([2, 3, 5]);
    expect(page.codeBytes - insert.codeBytes).toBe("<p>x</p>".length);
    expect(replace.codeBytes).toBe(page.codeBytes);
  });

  it("finds the section a code node fills, and only then", () => {
    const { store, commands, sections } = setup();
    commands.insertImported([part("x")], 0);
    expect(codeSectionIdOf(store, "n-x")).toBe(sections()[0]!.id);
    expect(codeSectionIdOf(store, "a-h")).toBeNull();
  });

  it("shows the host's previews at once: the canvas asks for nothing", () => {
    const { store, commands, sections } = setup();
    const preview = vi.fn();
    const previews = createCodePreviewStore();
    const runner = createCodePreviewRunner({ preview, store: previews });
    const target = { locale: "ar" as const, pageId: "p1" };
    commands.insertImported([part("x")], 0);
    seedImportedPreviews(store, { runner, target }, [part("x")], "ar");
    expect(previews.getState().entries["n-x"]).toMatchObject({ status: "ready", html: "<p>x</p>" });
    runner.request(codePreviewInput(sections()[0]!.componentTree![0]!.children[0]!, target));
    expect(preview).not.toHaveBeenCalled();
  });

  it("doesn't show previews made for another language", () => {
    const { store, commands } = setup();
    const seed = vi.fn();
    commands.insertImported([part("x")], 0);
    store.getState().setLocale("en");
    seedImportedPreviews(store, { runner: { seed }, target: { locale: "en" } }, [part("x")], "ar");
    expect(seed).not.toHaveBeenCalled();
  });
});
