import { describe, expect, it } from "vitest";
import type { ComponentNode } from "@workspace/store-sections";
import { LAYOUT_PRESETS, designSlotTree, getDesign, getPreset, storeSectionRegistry } from "@workspace/store-sections/render";
import { presetInstance } from "./editor-library.lib";
import { createEditorCommands } from "./editor-commands.lib";
import { createEditorStore } from "../state/editor.store";

function setup(defaultLocale: "ar" | "en" = "ar") {
  const store = createEditorStore({
    pages: [{ id: "p1", slug: "", isHome: true, name: { ar: "الرئيسية" }, seo: {}, showInNav: true, content: { sections: [] }, version: 1 }],
    header: null,
    footer: null,
    designSystem: { colors: {}, typography: {}, spacing: {} },
    designVersion: 1,
    chromeVersion: 1,
    defaultLocale,
  });
  const sections = () => store.getState().pages[0]!.content.sections;
  return { store, commands: createEditorCommands(store), sections };
}

describe("editor commands", () => {
  it("puts a new element in a new custom section, then inside the selected container", () => {
    const { store, commands, sections } = setup();
    commands.addElement("vFlex");
    expect(sections()).toHaveLength(1);
    expect(sections()[0]!.sectionId).toBe("custom-section");
    const flexId = store.getState().selection!.nodeId!;
    // The new section is a tree section: everything sits inside its section root.
    const root = () => sections()[0]!.componentTree![0]!;
    expect(sections()[0]!.componentTree).toHaveLength(1);
    expect(root().type).toBe("section");
    commands.addElement("heading");
    expect(root().children[0]!.id).toBe(flexId);
    expect(root().children[0]!.children[0]!.type).toBe("heading");
    // A heading is not a container: the next element goes after it.
    commands.addElement("paragraph");
    expect(root().children[0]!.children.map((n) => n.type)).toEqual(["heading", "paragraph"]);
  });

  it("inserts sections after the selection and duplicates with fresh element ids", () => {
    const { store, commands, sections } = setup();
    commands.addSection(storeSectionRegistry.get("custom-section")!);
    // Nothing selected: the layout preset starts its own section.
    store.getState().select(null);
    commands.addPreset(LAYOUT_PRESETS[1]!);
    const custom = sections()[1]!;
    store.getState().select({ target: "page", sectionId: custom.id });
    commands.duplicate();
    expect(sections()).toHaveLength(3);
    expect(sections()[2]!.componentTree![0]!.id).not.toBe(custom.componentTree![0]!.id);
    commands.move(-1);
    expect(sections()[1]!.id).toBe(store.getState().selection && (store.getState().selection as { sectionId: string }).sectionId);
  });

  it("copies and pastes sections and elements with new ids, one undo step each", () => {
    const { store, commands, sections } = setup();
    commands.addSection(storeSectionRegistry.get("custom-section")!);
    expect(commands.copy()).toBe(true);
    commands.paste();
    expect(sections()).toHaveLength(2);
    expect(sections()[0]!.id).not.toBe(sections()[1]!.id);
    store.getState().undo();
    expect(sections()).toHaveLength(1);
  });

  it("hides an element on the current device only", () => {
    const { store, commands, sections } = setup();
    commands.addElement("heading");
    store.getState().setDevice("mobile");
    const heading = () => sections()[0]!.componentTree![0]!.children[0]!;
    commands.toggleHidden();
    expect(heading().breakpointStyles?.mobile?.hidden).toBe(true);
    expect(heading().style?.hidden).toBeUndefined();
    commands.toggleHidden();
    expect(heading().breakpointStyles?.mobile?.hidden).toBeFalsy();
  });

  it("coalesces quick edits with the same key into one undo step", () => {
    const { store, sections } = setup();
    const { addSection } = createEditorCommands(store);
    addSection(storeSectionRegistry.get("custom-section")!);
    const ref = { target: "page" as const, sectionId: sections()[0]!.id };
    for (const text of ["a", "ab", "abc"]) store.getState().editSection(ref, (i) => ({ ...i, props: { ...i.props, title: text } }), "title");
    store.getState().undo();
    expect(sections()[0]!.props.title).not.toBe("ab");
    expect(sections()[0]!.props.title).not.toBe("abc");
  });
});

describe("canvas drops through commands (P4B-12)", () => {
  it("inserts a dropped section as one undo step and selects it", () => {
    const { store, commands, sections } = setup();
    commands.addSection(storeSectionRegistry.get("custom-section")!);
    const first = sections()[0]!.id;
    expect(commands.applyDrop({ kind: "section", sectionId: "custom-section", presetId: "hero.classic" }, { kind: "insert-section", index: 0 })).toBe(true);
    expect(sections()).toHaveLength(2);
    expect(sections()[0]!.source).toBe("hero-classic@1");
    expect(store.getState().selection).toEqual({ target: "page", sectionId: sections()[0]!.id });
    store.getState().undo();
    expect(sections().map((s) => s.id)).toEqual([first]);
  });

  it("drops a preset from the editor's library list with the store's industry photos", () => {
    const { store, commands, sections } = setup();
    const design = getDesign("hero-classic")!;
    const { designId: _code, ...base } = getPreset("hero.classic")!;
    store.setState({ industry: "food", presets: [{ ...base, id: "hero.db-only", designKey: design.id, tree: designSlotTree(design), version: 3 }] });
    expect(commands.applyDrop({ kind: "section", sectionId: "custom-section", presetId: "hero.db-only" }, { kind: "insert-section", index: 0 })).toBe(true);
    expect(sections()[0]!.source).toBe("hero-classic@3");
    const srcs = (value: unknown) => JSON.stringify(value).match(/"src":"[^"]*"/g);
    expect(JSON.stringify(sections()[0]!.componentTree)).not.toContain("\"stock:");
    expect(srcs(sections()[0]!.componentTree)).toEqual(srcs(presetInstance(getPreset("hero.classic")!, "x", "ar", "food")!.componentTree));
    expect(srcs(sections()[0]!.componentTree)).not.toEqual(srcs(presetInstance(getPreset("hero.classic")!, "x", "ar", "fashion")!.componentTree));
  });

  it("refuses a stale plan without writing anything", () => {
    const { store, commands } = setup();
    const before = store.getState().past.length;
    expect(commands.applyDrop({ kind: "move-section", instanceId: "gone" }, { kind: "move-section", instanceId: "gone", to: 0 })).toBe(false);
    expect(commands.applyDrop({ kind: "photo", photo: { photoId: "1", thumbUrl: "", alt: "" } }, { kind: "new-section", index: 0 })).toBe(false);
    expect(store.getState().past.length).toBe(before);
  });

  it("replaces only the image src of the target element", () => {
    const { store, commands, sections } = setup();
    commands.addElement("image");
    const sel = store.getState().selection as { sectionId: string; nodeId: string };
    const image = () => sections()[0]!.componentTree![0]!.children[0]!;
    const style = image().style;
    const ok = commands.applyDrop(
      { kind: "media", src: "https://cdn/new.jpg", thumbUrl: "", alt: "New" },
      { kind: "replace-image", target: { ref: { target: "page", sectionId: sel.sectionId }, nodeId: sel.nodeId }, candidate: 0 },
    );
    expect(ok).toBe(true);
    expect(image().props).toMatchObject({ src: "https://cdn/new.jpg", alt: "New" });
    expect(image().style).toEqual(style);
    expect(sections()).toHaveLength(1);
  });
});

describe("new elements in the store's default language", () => {
  const added = (locale: "ar" | "en", run: (commands: ReturnType<typeof setup>["commands"]) => unknown) => {
    const { store, commands, sections } = setup(locale);
    run(commands);
    const nodeId = (store.getState().selection as { nodeId?: string }).nodeId;
    const root = sections()[0]!.componentTree![0]!;
    return nodeId ? root.children.find((n) => n.id === nodeId)! : root;
  };

  it("adds an element with English text and the Arabic overlay in an English store", () => {
    expect(added("en", (c) => c.addElement("heading")).props).toMatchObject({ text: "New heading", translations: { ar: { text: "عنوان جديد" } } });
    expect(added("en", (c) => c.addElement("button")).props).toMatchObject({ label: "Shop now", translations: { ar: { label: "تسوّق الآن" } } });
  });

  it("keeps an Arabic store's new element exactly as before", () => {
    const heading = added("ar", (c) => c.addElement("heading"));
    expect(heading.props.text).toBe("عنوان جديد");
    expect(heading.props.translations).toBeUndefined();
  });

  it("drops an element from the add panel in the store's default language", () => {
    const heading = added("en", (c) => c.applyDrop({ kind: "element", elementType: "heading" }, { kind: "new-section", index: 0 }));
    expect(heading.props).toMatchObject({ text: "New heading", translations: { ar: { text: "عنوان جديد" } } });
    const arabic = added("ar", (c) => c.applyDrop({ kind: "element", elementType: "heading" }, { kind: "new-section", index: 0 }));
    expect(arabic.props.text).toBe("عنوان جديد");
  });

  it("inserts a library design with an English base in an English store", () => {
    const { commands, sections } = setup("en");
    expect(commands.applyDrop({ kind: "section", sectionId: "custom-section", presetId: "hero.classic" }, { kind: "insert-section", index: 0 })).toBe(true);
    const texts: string[] = [];
    const walk = (node: ComponentNode) => {
      for (const value of [node.props.text, node.props.label]) if (typeof value === "string" && value.trim()) texts.push(value);
      node.children.forEach(walk);
    };
    sections()[0]!.componentTree!.forEach(walk);
    expect(texts.length).toBeGreaterThan(0);
    expect(texts.filter((text) => /[؀-ۿ]/.test(text))).toEqual([]);
  });
});

describe("Liquid library sections (F-146b)", () => {
  const built = async () => {
    const { LIQUID_LIBRARY, libraryEntryInstance } = await import("@workspace/store-sections/liquid-library");
    return libraryEntryInstance(LIQUID_LIBRARY[0]!, { id: "s-server", defaultLocale: "ar" });
  };

  it("inserts at the drop index and selects the new section, with new ids and its source tag", async () => {
    const { store, commands, sections } = setup();
    commands.addSection(storeSectionRegistry.get("custom-section")!);
    commands.addSection(storeSectionRegistry.get("custom-section")!);
    const section = await built();
    expect(commands.addLibrarySection(section, { pageId: "p1", index: 1 })).toBe(true);
    const added = sections()[1]!;
    expect(sections()).toHaveLength(3);
    expect(added.source).toBe(section.source);
    expect(added.id).not.toBe(section.id);
    expect(added.componentTree![0]!.id).not.toBe(section.componentTree![0]!.id);
    // The code element the canvas previews from the server, as for an inserted code section.
    expect(added.componentTree![0]!.children[0]!.type).toBe("code");
    expect(store.getState().selection).toEqual({ target: "page", sectionId: added.id });
    // One undo step.
    store.getState().undo();
    expect(sections()).toHaveLength(2);
  });

  it("goes after the selected section, or at the end of the page, on click", async () => {
    const { store, commands, sections } = setup();
    commands.addSection(storeSectionRegistry.get("custom-section")!);
    commands.addSection(storeSectionRegistry.get("custom-section")!);
    const first = sections()[0]!.id;
    store.getState().select({ target: "page", sectionId: first });
    commands.addLibrarySection(await built());
    expect(sections()[1]!.source).toMatch(/^liquid:/);
    store.getState().select(null);
    commands.addLibrarySection(await built());
    expect(sections()[3]!.source).toMatch(/^liquid:/);
  });

  it("does nothing when the page is gone or full", async () => {
    const { commands, sections } = setup();
    expect(commands.addLibrarySection(await built(), { pageId: "gone", index: 0 })).toBe(false);
    expect(sections()).toHaveLength(0);
  });
});
