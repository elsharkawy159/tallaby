import { renderToString } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import type { SectionInstance } from "@workspace/store-sections";
import { getLibraryEntry, libraryCards, libraryEntryInstance, type LiquidLibraryCard } from "@workspace/store-sections/liquid-library";
import { switchLook } from "../lib/switch-look.lib";
import { EditorAdapterProvider } from "../adapter.client";
import type { EditorAdapter } from "../adapter.types";
import { createEditorCommands } from "../lib/editor-commands.lib";
import { liquidFixture } from "../lib/section-only.test-utils";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import { createEditorStore } from "../state/editor.store";
import { EditorSidebar } from "./editor-sidebar.client";

const CAPABILITIES = {
  pages: true,
  templates: true,
  forms: true,
  explore: true,
  mediaLibrary: true,
  revisions: true,
  unpublish: true,
  preview: true,
  industrySwitcher: false,
  designSystem: true,
  publishLabel: "site",
} as const;

const withCode = { capabilities: CAPABILITIES, code: { preview: vi.fn() } } as unknown as EditorAdapter;
const withoutCode = { capabilities: CAPABILITIES } as unknown as EditorAdapter;

const catalog = { products: [], categories: [], forms: [] };
/** The switch is on when the editor has library cards (their content doesn't matter here). */
const CARDS: LiquidLibraryCard[] = [{ id: "hero-split", category: "hero", name: { ar: "بطل", en: "Hero" }, kit: "hero-split", settings: {}, thumbnail: "" } as LiquidLibraryCard];

const liquid = (): SectionInstance => liquidFixture("liq");
const tree = (): SectionInstance => ({
  id: "tree",
  sectionId: "custom-section",
  version: 1,
  props: {},
  componentTree: [{ id: "tree-root", type: "section", props: {}, children: [{ id: "tree-h", type: "heading", props: { text: "Hello" }, children: [] }] }],
});

function setup(sections: SectionInstance[], liquidLibrary = false) {
  const store = createEditorStore({
    pages: [{ id: "p1", slug: "", isHome: true, name: { en: "Home" }, seo: {}, showInNav: true, content: { sections }, version: 1 }],
    header: null,
    footer: null,
    designSystem: { colors: {}, typography: {}, spacing: {} },
    designVersion: 1,
    chromeVersion: 1,
    defaultLocale: "en",
    ...(liquidLibrary && { liquidLibrary: CARDS }),
  });
  return store;
}

function render(store: ReturnType<typeof setup>, adapter: EditorAdapter = withCode, locale: "en" | "ar" = "en"): string {
  // SSR reads the store's initial state: show the current one.
  store.getInitialState = store.getState;
  const html = renderToString(
    <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : ar} timeZone="Africa/Cairo">
      <EditorAdapterProvider adapter={adapter}>
        <EditorSidebar store={store} commands={createEditorCommands(store)} storeId="s1" readOnly={false} catalog={catalog} uiLocale={locale} />
      </EditorAdapterProvider>
    </NextIntlClientProvider>,
  );
  return html.replace(/<!-- -->/g, "");
}

describe("inspector of a Liquid section (F-146c)", () => {
  it("a selected Liquid section shows its schema inputs, blocks, shell settings and no style panel", () => {
    for (const adapter of [withCode, withoutCode]) {
      const section = liquid();
      const store = setup([section], true);
      // Even a click on its code element selects the section.
      store.getState().select({ target: "page", sectionId: section.id, nodeId: "code-liq" });
      const html = render(store, adapter);
      // Its settings: the first group open, the one under its schema header folded (F-147c).
      for (const text of ["Heading", "What they say", "Look"]) expect(html).toContain(text);
      expect(html.indexOf("Heading")).toBeLessThan(html.indexOf(">Look<"));
      expect(html).toMatch(/aria-expanded="false"[^>]*><span[^>]*>Look</);
      for (const text of ["Layout", "Show stars", "Columns"]) expect(html).not.toContain(text);
      // Its blocks: listed, with add and remove.
      expect(html).toContain(en.storeEditor.code.blocks.title);
      expect(html).toContain("Add Review");
      expect(html).toContain("Remove Review");
      // The section frame (colours, spacing, width, animation).
      expect(html).toContain(en.storeEditor.style.shell.scheme);
      // No Content | Style tabs and no style controls.
      expect(html).not.toContain(`>${en.storeEditor.sidebar.tabs.style}<`);
      expect(html).not.toContain(en.storeEditor.style.groups.typography);
      expect(html).not.toContain(en.storeEditor.style.groups.box);
      // No "older section" notice on a Liquid section.
      expect(html).not.toContain(en.storeEditor.sidebar.olderSection);
      // The code itself only for a host that previews code, folded.
      expect(html.includes(en.storeEditor.code.nameAndCode)).toBe(adapter === withCode);
    }
  });

  it("labels its inputs in the editor's language", () => {
    const section = liquid();
    const store = setup([section], true);
    store.getState().select({ target: "page", sectionId: section.id });
    const html = render(store, withCode, "ar");
    for (const text of ["العنوان", "الشكل"]) expect(html).toContain(text);
    expect(html).toContain(ar.storeEditor.style.shell.scheme);
  });

  it('a tree section with liquidLibrary on shows the "older section" notice and edits as before', () => {
    const before = setup([tree()], false);
    before.getState().select({ target: "page", sectionId: "tree" });
    const old = render(before);
    expect(old).not.toContain(en.storeEditor.sidebar.olderSection);

    const store = setup([tree()], true);
    store.getState().select({ target: "page", sectionId: "tree" });
    const html = render(store);
    expect(html).toContain(en.storeEditor.sidebar.olderSection);
    // Everything else is as without the switch: the same Content | Style tabs and fields.
    expect(html.replace(/<p role="note"[^>]*>[^<]*<\/p>/, "")).toBe(old);
    expect(html).toContain(`>${en.storeEditor.sidebar.tabs.style}<`);

    // An element inside it is still selectable, with its own inspector.
    store.getState().select({ target: "page", sectionId: "tree", nodeId: "tree-h" });
    expect(store.getState().selection).toEqual({ target: "page", sectionId: "tree", nodeId: "tree-h" });
    expect(render(store)).toContain(en.storeEditor.sidebar.olderSection);
  });

  it("has the notice in both languages", () => {
    expect(en.storeEditor.sidebar.olderSection).toBe("This is an older section. Replace it with a new one to edit it with settings.");
    expect(ar.storeEditor.sidebar.olderSection.length).toBeGreaterThan(0);
    expect(ar.storeEditor.sidebar.olderSection).not.toContain("السحب والإفلات");
  });
});

describe("Switch look and click to input (F-146d)", () => {
  const LIBRARY = libraryCards();
  const insert = (id: string): SectionInstance => libraryEntryInstance(getLibraryEntry(id)!, { id: "sec-1", defaultLocale: "en" });
  function setupWith(section: SectionInstance, cards: LiquidLibraryCard[] | undefined) {
    return createEditorStore({
      pages: [{ id: "p1", slug: "", isHome: true, name: { en: "Home" }, seo: {}, showInNav: true, content: { sections: [section] }, version: 1 }],
      header: null,
      footer: null,
      designSystem: { colors: {}, typography: {}, spacing: {} },
      designVersion: 1,
      chromeVersion: 1,
      defaultLocale: "en",
      ...(cards && { liquidLibrary: cards }),
    });
  }
  const halves = LIBRARY.find((c) => c.id === "hero-halves")!;

  it("the inspector shows Switch look only when canSwitchLook", () => {
    const section = insert("hero-split");
    const store = setupWith(section, LIBRARY);
    store.getState().select({ target: "page", sectionId: section.id });
    const html = render(store);
    expect(html).toContain(en.storeEditor.code.look.hint);
    // The other looks of the same kit section, by name, and the current one marked.
    expect(html).toContain(halves.name.en);
    expect(html).toContain('aria-pressed="true"');
    expect(html).not.toContain(LIBRARY.find((c) => c.kit !== "hero-split")!.name.en);

    // The seller edited the code: no switch, the settings still there.
    const root = section.componentTree![0]!;
    const code = root.children[0]!;
    const edited = { ...section, componentTree: [{ ...root, children: [{ ...code, props: { ...code.props, source: `${String(code.props.source)}<p>mine</p>` } }] }] };
    const editedStore = setupWith(edited, LIBRARY);
    editedStore.getState().select({ target: "page", sectionId: section.id });
    const editedHtml = render(editedStore);
    expect(editedHtml).not.toContain(en.storeEditor.code.look.hint);
    expect(editedHtml).toContain("Heading");

    // The library switch off: no switch either.
    const off = setupWith(section, undefined);
    off.getState().select({ target: "page", sectionId: section.id });
    expect(render(off)).not.toContain(en.storeEditor.code.look.hint);
  });

  it("one click switches the look and Undo takes it back", () => {
    const section = insert("hero-split");
    const store = setupWith(section, LIBRARY);
    store.getState().editSection({ target: "page", sectionId: section.id }, (i) => switchLook(i, halves, LIBRARY), "look");
    const after = store.getState().pages[0]!.content.sections[0]!;
    expect(after.source).toMatch(/^liquid:hero-halves@/);
    store.getState().undo();
    expect(store.getState().pages[0]!.content.sections[0]!.source).toBe(section.source);
  });

  it("marks every field with its data-setting, and a block's text opens that block", () => {
    const section = insert("testimonials-classic");
    const store = setupWith(section, LIBRARY);
    store.getState().select({ target: "page", sectionId: section.id });
    const closed = render(store);
    expect(closed).toContain('data-setting-field="heading"');
    // Blocks are folded until one is opened.
    expect(closed).not.toContain('data-setting-field="review-1.quote"');
    store.getState().select({ target: "page", sectionId: section.id, focusSetting: "review-1.quote" });
    expect(render(store)).toContain('data-setting-field="review-1.quote"');
  });
});
