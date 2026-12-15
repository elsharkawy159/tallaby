import { renderToString } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import type { SectionInstance } from "@workspace/store-sections";
import { libraryCards } from "@workspace/store-sections/liquid-library";
import { LIBRARY_CATEGORIES, SECTION_PRESETS } from "@workspace/store-sections/render";
import { EditorAdapterProvider } from "../../adapter.client";
import type { EditorAdapter } from "../../adapter.types";
import { createEditorCommands } from "../../lib/editor-commands.lib";
import { STARTER_ENTRIES } from "../../lib/liquid-library.lib";
import { createEditorStore } from "../../state/editor.store";
import en from "../../messages/en.json";
import type { SectionPreviewHost } from "./add-panel.client";
import { SectionLibrary } from "./section-library.client";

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

/** An old store: one tree section on the page, no Liquid section. */
const TREE_SECTION = {
  id: "old-tree",
  sectionId: "custom-section",
  version: 1,
  props: {},
  componentTree: [{ id: "root", type: "section", props: {}, children: [{ id: "h", type: "heading", props: { text: "Hello" }, children: [] }] }],
} as unknown as SectionInstance;

const PREVIEW = {
  ctx: { locale: "en", defaultLocale: "en", store: { name: "Shop" } },
  catalog: { products: [], categories: [] },
  posts: [],
  designSystem: { colors: {}, typography: {}, spacing: {} },
  defaultLocale: "en",
  fontClassName: "",
  counts: {},
} as unknown as SectionPreviewHost;

function setup(liquid: boolean, compact = false) {
  const store = createEditorStore({
    pages: [{ id: "p1", slug: "", isHome: true, name: { en: "Home" }, seo: {}, showInNav: true, content: { sections: [TREE_SECTION] }, version: 1 }],
    header: null,
    footer: null,
    designSystem: { colors: {}, typography: {}, spacing: {} },
    designVersion: 1,
    chromeVersion: 1,
    defaultLocale: "en",
    ...(liquid && { liquidLibrary: libraryCards() }),
  });
  const build = vi.fn();
  const adapter = { capabilities: CAPABILITIES, ...(liquid && { buildLibrarySection: build }) } as unknown as EditorAdapter;
  const html = renderToString(
    <NextIntlClientProvider locale="en" messages={en} timeZone="Africa/Cairo">
      <EditorAdapterProvider adapter={adapter}>
        <SectionLibrary store={store} commands={createEditorCommands(store)} uiLocale="en" preview={PREVIEW} compact={compact} />
      </EditorAdapterProvider>
    </NextIntlClientProvider>,
  );
  return { html, store, build };
}

const categoryOrder = (html: string, ids: readonly string[]) =>
  LIBRARY_CATEGORIES.filter((c) => ids.includes(c.id))
    .map((c) => ({ name: c.name.en, at: html.indexOf(`>${c.name.en.replaceAll("&", "&amp;")}<`) }))
    .filter((c) => c.at >= 0);

describe("Add › Sections", () => {
  it("with liquidLibrary set, lists only Liquid cards grouped by category, in library order", () => {
    const { html, store, build } = setup(true);
    expect(html).toContain("data-liquid-library");
    const cards = libraryCards();
    const used = [...new Set(cards.map((c) => c.category))];
    const shown = categoryOrder(html, used);
    // Every category that has cards, and only those, in LIBRARY_CATEGORIES order.
    expect(shown.map((c) => c.name)).toEqual(LIBRARY_CATEGORIES.filter((c) => used.includes(c.id)).map((c) => c.name.en));
    expect(shown.map((c) => c.at)).toEqual([...shown.map((c) => c.at)].sort((a, b) => a - b));
    const unused = LIBRARY_CATEGORIES.filter((c) => !used.includes(c.id));
    for (const c of unused) expect(html).not.toContain(`>${c.name.en.replaceAll("&", "&amp;")}<`);
    // No industry: the starter list comes first and open; its cards are Liquid entries (drag payload by entry id), never tree presets.
    expect(html).toContain("Good places to start");
    expect(html.indexOf("Good places to start")).toBeLessThan(shown[0]!.at);
    for (const id of STARTER_ENTRIES) expect(html).toContain(`data-entry-id="${id}"`);
    // Categories start folded, so the list stays short.
    expect(html.match(/data-entry-id=/g)).toHaveLength(STARTER_ENTRIES.length);
    expect(html).not.toContain("library:");
    // No picture yet: the placeholder with the name shows, never a broken image alone.
    expect(html).toContain("data-placeholder");
    // An old tree-only store: nothing is built or changed until the seller acts.
    expect(build).not.toHaveBeenCalled();
    expect(store.getState().pages[0]!.content.sections).toEqual([TREE_SECTION]);
    expect(store.getState().saveStatus).toBe("saved");
  });

  it("puts the store industry's picks first, and none of a kind the page already has", () => {
    const store = createEditorStore({
      pages: [{ id: "p1", slug: "", isHome: true, name: { en: "Home" }, seo: {}, showInNav: true, content: { sections: [{ ...TREE_SECTION, id: "h", source: "liquid:hero-split@0000abcd" }] }, version: 1 }],
      header: null,
      footer: null,
      designSystem: { colors: {}, typography: {}, spacing: {} },
      designVersion: 1,
      chromeVersion: 1,
      defaultLocale: "en",
      industry: "electronics",
      liquidLibrary: libraryCards(),
    });
    const html = renderToString(
      <NextIntlClientProvider locale="en" messages={en} timeZone="Africa/Cairo">
        <EditorAdapterProvider adapter={{ capabilities: CAPABILITIES, buildLibrarySection: vi.fn() } as unknown as EditorAdapter}>
          <SectionLibrary store={store} commands={createEditorCommands(store)} uiLocale="en" preview={PREVIEW} />
        </EditorAdapterProvider>
      </NextIntlClientProvider>,
    );
    expect(html).toContain("Recommended for your store");
    expect(html).toContain('data-entry-id="finder-matrix"');
    expect(html).not.toContain('data-entry-id="hero-carousel"');
  });

  it("on a phone, shows the recommended list open, two a row, with every category folded under it (F-147h)", () => {
    const { html } = setup(true, true);
    expect(html).toContain("data-recommended-phone");
    expect(html).toContain("grid grid-cols-2");
    // Not a folding group: no toggle for it, and the categories under it start folded.
    expect(html).not.toContain("aria-controls=\"library-recommended\"");
    expect(html.indexOf("Good places to start")).toBeLessThan(html.indexOf("aria-expanded"));
    expect(html.match(/data-entry-id=/g)).toHaveLength(STARTER_ENTRIES.length);
    expect(html).not.toContain("aria-expanded=\"true\"");
    // No hover on a phone: the Add badge always shows on the cards.
    expect(html).not.toContain("opacity-0 group-hover/card:opacity-100");
  });

  it("on a phone without the Liquid library, opens the first section category so a card is one tap away", () => {
    const desktop = setup(false).html;
    expect(desktop).not.toContain("aria-expanded=\"true\"");
    const phone = setup(false, true).html;
    expect(phone.match(/aria-expanded="true"/g)).toHaveLength(1);
  });

  it("without it, lists SECTION_PRESETS as today", () => {
    const { html } = setup(false);
    expect(html).not.toContain("data-liquid-library");
    expect(html).not.toContain("data-entry-id");
    const presetCategories = [...new Set(SECTION_PRESETS.map((p) => p.category))];
    expect(categoryOrder(html, presetCategories).length).toBeGreaterThan(categoryOrder(html, [...new Set(libraryCards().map((c) => c.category))]).length);
  });

  it("stays on the presets when the host can't build Liquid sections", () => {
    const store = createEditorStore({
      pages: [{ id: "p1", slug: "", isHome: true, name: { en: "Home" }, seo: {}, showInNav: true, content: { sections: [] }, version: 1 }],
      header: null,
      footer: null,
      designSystem: { colors: {}, typography: {}, spacing: {} },
      designVersion: 1,
      chromeVersion: 1,
      defaultLocale: "en",
      liquidLibrary: libraryCards(),
    });
    const html = renderToString(
      <NextIntlClientProvider locale="en" messages={en} timeZone="Africa/Cairo">
        <EditorAdapterProvider adapter={{ capabilities: CAPABILITIES } as unknown as EditorAdapter}>
          <SectionLibrary store={store} commands={createEditorCommands(store)} uiLocale="en" preview={PREVIEW} />
        </EditorAdapterProvider>
      </NextIntlClientProvider>,
    );
    expect(html).not.toContain("data-liquid-library");
  });
});
