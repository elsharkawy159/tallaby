import { describe, expect, it } from "vitest";
import type { ComponentNode, SectionInstance } from "@workspace/store-sections";
import { liquidFixture } from "./section-only.test-utils";
import { createEditorStore } from "../state/editor.store";
import { isSectionOnly, parseSettingMark, sectionLevel, settingMarkAt } from "./section-only.lib";

const liquid = (id = "liq"): SectionInstance => liquidFixture(id);
const codeNodeId = (instance: SectionInstance) => instance.componentTree![0]!.children[0]!.id;

const node = (id: string, type: string, children: ComponentNode[] = []): ComponentNode => ({ id, type, props: {}, children }) as ComponentNode;
const tree = (id = "tree"): SectionInstance => ({
  id,
  sectionId: "custom-section",
  version: 1,
  props: {},
  componentTree: [node(`${id}-root`, "section", [node(`${id}-h`, "heading"), node(`${id}-p`, "paragraph")])],
});

function setup(sections: SectionInstance[], header: SectionInstance | null = null) {
  return createEditorStore({
    pages: [{ id: "p1", slug: "", isHome: true, name: { ar: "الرئيسية" }, seo: {}, showInNav: true, content: { sections }, version: 1 }],
    header,
    footer: null,
    designSystem: { colors: {}, typography: {}, spacing: {} },
    designVersion: 1,
    chromeVersion: 1,
    defaultLocale: "ar",
  });
}

describe("isSectionOnly", () => {
  it("is true for a Liquid section and false for a tree section or nothing", () => {
    expect(isSectionOnly(liquid())).toBe(true);
    expect(isSectionOnly(tree())).toBe(false);
    expect(isSectionOnly(null)).toBe(false);
    expect(isSectionOnly(undefined)).toBe(false);
  });

  it("is true for a seller's own code section (a section root holding one code element)", () => {
    const own: SectionInstance = { ...tree("own"), componentTree: [node("own-root", "section", [{ ...node("own-code", "code"), props: { liquid: "<p>Hi</p>" } }])] };
    expect(isSectionOnly(own)).toBe(true);
    // A code element next to other elements is a tree section with code in it.
    const mixed: SectionInstance = { ...tree("mix"), componentTree: [node("mix-root", "section", [node("mix-code", "code"), node("mix-h", "heading")])] };
    expect(isSectionOnly(mixed)).toBe(false);
  });
});

describe("select", () => {
  it("select with a nodeId inside a Liquid section selects the section", () => {
    const section = liquid();
    const store = setup([section]);
    store.getState().select({ target: "page", sectionId: section.id, nodeId: codeNodeId(section) });
    expect(store.getState().selection).toEqual({ target: "page", sectionId: section.id });
    store.getState().select({ target: "page", sectionId: section.id, part: "heading", focusSetting: "heading" });
    expect(store.getState().selection).toEqual({ target: "page", sectionId: section.id, focusSetting: "heading" });
  });

  it("select inside a tree section keeps the nodeId", () => {
    const section = tree();
    const store = setup([section]);
    store.getState().select({ target: "page", sectionId: section.id, nodeId: "tree-h" });
    expect(store.getState().selection).toEqual({ target: "page", sectionId: section.id, nodeId: "tree-h" });
  });

  it("a store element drawn in code is not selectable", () => {
    // `drawCodePieces` gives a drawn element the id `<code node id>-e<n>` (Review Focus 5).
    const section = liquid();
    const store = setup([section]);
    const drawn = `${codeNodeId(section)}-e0`;
    store.getState().select({ target: "page", sectionId: section.id, nodeId: drawn });
    expect(store.getState().selection).toEqual({ target: "page", sectionId: section.id });
    // The canvas's hover and press use the same rule, so no element outline or drag source shows.
    const source = { content: { sections: [section] }, header: null, footer: null };
    expect(sectionLevel({ target: "page", sectionId: section.id, nodeId: drawn }, source)).toEqual({ target: "page", sectionId: section.id });
  });

  it("selects a Liquid header as a whole", () => {
    const header = liquid("hdr");
    const store = setup([], header);
    store.getState().select({ target: "header", nodeId: codeNodeId(header) });
    expect(store.getState().selection).toEqual({ target: "header" });
  });

  it("leaves a selection of a section that is not on the page as it is", () => {
    const store = setup([]);
    store.getState().select({ target: "page", sectionId: "gone", nodeId: "n" });
    expect(store.getState().selection).toEqual({ target: "page", sectionId: "gone", nodeId: "n" });
  });
});

describe("click a text to its input (F-146d)", () => {
  /** A tiny element tree: enough of the DOM for `closest`, `contains` and attributes. */
  type Fake = { attrs: Record<string, string>; parentElement: Fake | null; closest(selector: string): Fake | null; getAttribute(name: string): string | null };
  const el = (attrs: Record<string, string>, parentElement: Fake | null = null): Fake => ({
    attrs,
    parentElement,
    getAttribute(name) {
      return this.attrs[name] ?? null;
    },
    closest(selector) {
      const name = /^\[([a-z-]+)\]$/.exec(selector)![1]!;
      let at: Fake | null = this;
      while (at && !(name in at.attrs)) at = at.parentElement;
      return at;
    },
  });
  const within = (root: Fake) => ({
    contains(node: Fake) {
      for (let at: Fake | null = node; at; at = at.parentElement) if (at === root) return true;
      return false;
    },
  });

  it("parseSettingMark reads a setting or a block's setting and refuses anything else", () => {
    expect(parseSettingMark("heading")).toEqual({ settingId: "heading" });
    expect(parseSettingMark("slide-2.line")).toEqual({ blockId: "slide-2", settingId: "line" });
    expect(parseSettingMark("")).toBeNull();
    expect(parseSettingMark("Heading")).toBeNull();
    expect(parseSettingMark("a.b.c")).toBeNull();
    expect(parseSettingMark('x"]')).toBeNull();
  });

  it("clicking an element with data-setting selects its section and focuses that input", () => {
    const section = liquid();
    const root = el({ "data-section-id": section.id });
    const heading = el({ "data-setting": "heading" }, root);
    const word = el({}, heading);
    const hit = settingMarkAt(word, within(root));
    expect(hit).toEqual({ element: heading, mark: "heading" });
    const store = setup([section]);
    store.getState().select({ target: "page", sectionId: section.id, nodeId: codeNodeId(section), focusSetting: hit!.mark });
    expect(store.getState().selection).toEqual({ target: "page", sectionId: section.id, focusSetting: "heading" });
  });

  it("a block's text focuses that block's input; a bad mark falls back to the nearest good one", () => {
    const root = el({ "data-section-id": "s" });
    const slide = el({ "data-setting": "slide-1.heading" }, root);
    const bad = el({ "data-setting": "javascript:alert(1)" }, slide);
    expect(settingMarkAt(el({}, bad), within(root))).toEqual({ element: slide, mark: "slide-1.heading" });
  });

  it("finds no mark outside the section or where there is none", () => {
    const outer = el({ "data-setting": "heading" });
    const root = el({ "data-section-id": "s" }, outer);
    expect(settingMarkAt(el({}, root), within(root))).toBeNull();
    expect(settingMarkAt(null, within(root))).toBeNull();
  });
});
