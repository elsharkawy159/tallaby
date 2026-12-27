import { describe, expect, it } from "vitest";
import { MAX_CODE_CSS_BYTES, MAX_CODE_SOURCE_BYTES, normalizeCodeNodeProps } from "../../../code/code-node";
import { readCodeProps } from "../../../code/code-props";
import { storeContext } from "../../../code/from-tree/store.test-lib";
import { renderAsLive } from "../../../code/render-liquid.test-lib";
import { buildCodeScope, renderCodeHtml } from "../../../code/render-code.server";
import { joinSectionFile, splitSectionFile, type SectionFileParts } from "../../../code/section-file";
import { parseSectionSchema } from "../../../code/section-schema";
import { sectionInstanceSchema } from "../../../config/schema";
import { collectCatalogQueries } from "../../../core/registry";
import { LIBRARY_CATEGORY_IDS } from "../../../library/types";
import { storeSectionRegistry } from "../../../render";
import { resolveDemoCatalog } from "../../demo-catalog";
import { NOURA } from "../../noura";
import { composeSection } from "../compose";
import { getLibraryEntry, LIQUID_LIBRARY, libraryCards, libraryEntryInstance } from "./index";
import { codeFileHash, kitSourceHash, liquidSourceTag, parseLiquidSource } from "./source";

/** Every entry id, sorted. A new entry is added here on purpose; an id is never renamed (stores keep it in `source`). */
const EXPECTED_ENTRIES = [
  "about-before-after",
  "about-circle",
  "about-classic",
  "about-fullbleed",
  "about-inset",
  "about-list",
  "about-overlap",
  "about-panel",
  "about-product-anatomy",
  "about-rows",
  "about-shop-look",
  "about-split-story",
  "about-stories",
  "about-two-tone",
  "about-values",
  "about-wide",
  "blog-bento",
  "blog-classic",
  "blog-dated",
  "blog-feature",
  "blog-headline",
  "blog-index",
  "blog-lead",
  "blog-rail",
  "blog-tiles",
  "bottom-nav-dock",
  "bottom-nav-lift",
  "bottom-nav-rail",
  "bottom-nav-split",
  "bottom-nav-tabs",
  "brands-az",
  "brands-bubbles",
  "brands-cards",
  "brands-featured",
  "brands-row",
  "brands-ruled",
  "brands-tiles",
  "brands-wall",
  "bundle-box",
  "bundle-builder",
  "bundle-list",
  "bundle-plus",
  "bundle-poster",
  "bundle-price-drop",
  "bundle-rail",
  "bundle-tabs",
  "bundle-together",
  "cart-empty",
  "cart-extras",
  "categories-bento",
  "categories-big-type",
  "categories-captioned",
  "categories-chips",
  "categories-circles",
  "categories-classic",
  "categories-counts",
  "categories-feature-list",
  "categories-index",
  "categories-panels",
  "categories-photo-tiles",
  "categories-portrait-labels",
  "categories-rail",
  "categories-ruled",
  "categories-showcase",
  "categories-stories",
  "categories-tiles",
  "contact-bento",
  "contact-big",
  "contact-classic",
  "contact-form",
  "contact-router",
  "contact-strip",
  "contact-whatsapp",
  "faq-cards",
  "faq-chat",
  "faq-classic",
  "faq-columns",
  "faq-help",
  "faq-numbered",
  "faq-panel",
  "faq-side",
  "faq-simple",
  "faq-topics",
  "features-bento",
  "features-checklist",
  "features-classic",
  "features-columns",
  "features-icon-cards",
  "features-orbit",
  "features-ruled",
  "features-side-title",
  "features-steps",
  "features-ticker",
  "features-trust-band",
  "finder-budget",
  "finder-features",
  "finder-guides",
  "finder-matrix",
  "finder-pick",
  "finder-quiz",
  "finder-sentence",
  "finder-this-or-that",
  "finder-use",
  "finder-versus",
  "gallery-bento",
  "gallery-captioned",
  "gallery-feed",
  "gallery-mosaic",
  "gallery-polaroids",
  "gallery-prints",
  "gallery-shop-look",
  "gallery-shoppable",
  "gallery-side",
  "gallery-slider",
  "gallery-social-strip",
  "gallery-strip",
  "hero-banner",
  "hero-bento",
  "hero-big-word",
  "hero-carousel",
  "hero-carousel-images",
  "hero-carousel-panel",
  "hero-classic",
  "hero-collage",
  "hero-fullbleed",
  "hero-halves",
  "hero-inline",
  "hero-poster",
  "hero-product",
  "hero-search",
  "hero-split",
  "hero-thumbs",
  "hero-ticket",
  "hero-video",
  "image-text-steps",
  "newsletter-banner",
  "newsletter-big",
  "newsletter-centered",
  "newsletter-classic",
  "newsletter-interests",
  "newsletter-letter",
  "newsletter-photo",
  "newsletter-ruled",
  "newsletter-sticker",
  "newsletter-strip",
  "page-banner",
  "page-brand",
  "page-centered",
  "page-count",
  "page-header",
  "page-image",
  "page-split",
  "page-subcategories",
  "page-toolbar",
  "pay-faq",
  "pay-methods",
  "pay-open-box",
  "pay-secure",
  "popup-exit",
  "popup-restock",
  "popup-reward",
  "popup-welcome",
  "popup-whatsapp",
  "products-bento",
  "products-boxed",
  "products-campaign",
  "products-carousel",
  "products-category-carousel",
  "products-category-tabs",
  "products-centered-row",
  "products-classic",
  "products-deal",
  "products-feature",
  "products-grid",
  "products-list",
  "products-minimal",
  "products-panel-rail",
  "products-rail",
  "products-rows",
  "products-shelf",
  "products-spotlight",
  "products-tabbed",
  "products-tabs-grid",
  "promises",
  "promo-banner-fullbleed",
  "promo-bento",
  "promo-campaign-tiles",
  "promo-countdown",
  "promo-coupon",
  "promo-deal",
  "promo-marquee",
  "promo-pair",
  "promo-percent",
  "promo-shipping",
  "promo-sticker",
  "promo-ticker",
  "promo-twin",
  "rewards-birthday",
  "rewards-gift",
  "service-booking",
  "service-cards",
  "service-journey",
  "service-price-menu",
  "service-repair-request",
  "service-support",
  "service-warranty",
  "stats-band",
  "stats-big-numbers",
  "stats-classic",
  "stats-photo",
  "stats-ruled",
  "stats-sentence",
  "stats-strip",
  "steps",
  "story-media-end",
  "story-media-start",
  "team-founder",
  "team-grid",
  "team-scenes",
  "team-story",
  "team-values",
  "testimonials-bento",
  "testimonials-carousel",
  "testimonials-chat",
  "testimonials-classic",
  "testimonials-photo-cards",
  "testimonials-photos",
  "testimonials-products",
  "testimonials-quote",
  "testimonials-rating",
  "testimonials-ruled",
  "testimonials-spotlight",
  "testimonials-summary",
  "testimonials-videos",
  "testimonials-wall",
  "text-big-marquee",
  "text-brand-statement",
  "text-callout",
  "text-centered",
  "text-columns",
  "text-lead",
  "text-note",
  "text-policy",
  "text-quote",
  "text-statement",
  "text-steps",
  "text-terms",
  "track-ask",
  "track-problem",
  "track-rate",
  "track-reschedule",
  "track-returns",
  "track-steps",
  "video-chapters",
  "video-cinema",
  "video-film",
  "video-grid",
  "video-playlist",
  "video-reels",
  "video-shop",
  "video-split",
  "video-vertical",
  "video-wide",
];

const BOTH = ["ar", "en"] as const;
const bytes = (text: string) => Buffer.byteLength(text, "utf8");
const bilingual = { ar: expect.stringMatching(/\S/), en: expect.stringMatching(/\S/) };

describe("Liquid library", () => {
  it("entry ids are unique and match /^[a-z][a-z0-9-]{1,47}$/", () => {
    const ids = LIQUID_LIBRARY.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z][a-z0-9-]{1,47}$/);
  });

  it("entry ids are pinned", () => {
    expect(LIQUID_LIBRARY.map((entry) => entry.id).sort()).toEqual(EXPECTED_ENTRIES);
  });

  it("every entry has a library category, a name in both languages and keywords in both scripts", () => {
    for (const entry of LIQUID_LIBRARY) {
      expect(LIBRARY_CATEGORY_IDS, entry.id).toContain(entry.category);
      expect(entry.category, entry.id).not.toMatch(/^(headers|footers|product-page)$/);
      expect(entry.name, entry.id).toMatchObject(bilingual);
      expect(entry.kit, entry.id).toMatch(/^[a-z][a-z0-9-]{1,47}$/);
      expect(entry.keywords.some((k) => /[؀-ۿ]/.test(k)), entry.id).toBe(true);
      expect(entry.keywords.some((k) => /[a-z]/.test(k)), entry.id).toBe(true);
    }
  });

  it("every entry composes within the limits", () => {
    for (const entry of LIQUID_LIBRARY) {
      const section = entry.make();
      const file = composeSection(section);
      expect(bytes(file), entry.id).toBeLessThanOrEqual(MAX_CODE_SOURCE_BYTES);
      expect(bytes(splitSectionFile(file).css), entry.id).toBeLessThanOrEqual(MAX_CODE_CSS_BYTES);
      const { schema, issues } = parseSectionSchema(section.schema);
      expect(issues, entry.id).toEqual([]);
      const ids = new Set(schema.settings.map((def) => ("id" in def ? def.id : undefined)));
      for (const key of Object.keys(entry.settings ?? {})) expect(ids.has(key), `${entry.id}: setting ${key}`).toBe(true);
      const types = new Set(schema.blocks.map((block) => block.type));
      for (const block of entry.blocks ?? []) expect(types.has(block.type), `${entry.id}: block ${block.type}`).toBe(true);
    }
  });

  it("entries of one kit share one file", () => {
    const files = new Map<string, string>();
    for (const entry of LIQUID_LIBRARY) {
      const file = composeSection(entry.make());
      const seen = files.get(entry.kit);
      if (seen === undefined) files.set(entry.kit, file);
      else expect(file, `${entry.id} (kit ${entry.kit})`).toBe(seen);
    }
  });

  it("every setting label and text default has ar and en", () => {
    for (const entry of LIQUID_LIBRARY) {
      const { schema } = parseSectionSchema(entry.make().schema);
      expect(schema.name, entry.id).toMatchObject(bilingual);
      const defs = [...schema.settings, ...schema.blocks.flatMap((block) => block.settings ?? [])];
      for (const def of defs) {
        if ("label" in def && def.label !== undefined) expect(def.label, `${entry.id}: ${"id" in def ? def.id : "label"}`).toMatchObject(bilingual);
        if ((def.type === "text" || def.type === "textarea") && def.default !== undefined) {
          const value = def.default as { ar: string; en: string };
          expect(value, `${entry.id}: ${def.id}`).toMatchObject({ ar: expect.any(String), en: expect.any(String) });
          if (value.ar.trim() || value.en.trim()) expect(value, `${entry.id}: ${def.id}`).toMatchObject(bilingual);
        }
      }
    }
  });

  it("libraryEntryInstance sets source to liquid:<id>@<hash of the composed file>", () => {
    const kitHashes = new Map<string, string>();
    for (const entry of LIQUID_LIBRARY) {
      const instance = libraryEntryInstance(entry, { id: "sec-1", defaultLocale: "ar" });
      // The composed file as the section stores it (normalized schema), so the editor can recompute it from the draft.
      const stored = normalizeCodeNodeProps({ ...splitSectionFile(composeSection(entry.make())), settings: {} }).props as SectionFileParts;
      const hash = kitSourceHash(joinSectionFile(stored));
      expect(instance.source).toBe(`liquid:${entry.id}@${hash}`);
      expect(parseLiquidSource(instance.source)).toEqual({ entryId: entry.id, hash });
      const props = instance.componentTree![0]!.children[0]!.props as SectionFileParts;
      expect(codeFileHash(props), entry.id).toBe(hash);
      // Re-joining the stored code is stable, so the hash survives a save and reload.
      const again = normalizeCodeNodeProps({ ...splitSectionFile(joinSectionFile(props)), settings: {} }).props as SectionFileParts;
      expect(codeFileHash(again), entry.id).toBe(hash);
      // Entries of one kit carry one hash (so "Switch look" can tell them apart from an edited copy).
      expect(hash, entry.id).toBe(kitHashes.get(entry.kit) ?? hash);
      kitHashes.set(entry.kit, hash);
      expect(sectionInstanceSchema.safeParse(instance).success, entry.id).toBe(true);
      expect(instance.id).toBe("sec-1");
      expect(instance.sectionId).toBe("custom-section");
      expect(instance.libraryRef).toBeUndefined();
    }
  });

  it("applies the preset settings and blocks and resolves photo slots for the industry", () => {
    const entry = { ...getLibraryEntry("story-media-start")!, settings: { link: "/about", image: "stock:photo:0" } };
    const fashion = libraryEntryInstance(entry, { id: "s", defaultLocale: "ar", industry: "fashion" });
    const settings = (fashion.componentTree![0]!.children[0]!.props as { settings: Record<string, unknown> }).settings;
    expect(settings.link).toBe("/about");
    expect(String(settings.image)).toMatch(/^https:\/\//);
    expect(String(settings.image)).not.toContain("stock:");
  });

  it("kitSourceHash is FNV-1a 32-bit, 8 lowercase hex chars", () => {
    expect(kitSourceHash("")).toBe("811c9dc5");
    expect(kitSourceHash("a")).toBe("e40c292c");
    expect(kitSourceHash("foobar")).toBe("bf9cf968");
    expect(kitSourceHash("é")).toMatch(/^[0-9a-f]{8}$/);
  });

  it("parseLiquidSource round-trips and refuses anything else", () => {
    const tag = liquidSourceTag("hero-full", "x");
    expect(tag).toBe(`liquid:hero-full@${kitSourceHash("x")}`);
    expect(parseLiquidSource(tag)).toEqual({ entryId: "hero-full", hash: kitSourceHash("x") });
    expect(parseLiquidSource("hero@3")).toBeNull();
    expect(parseLiquidSource(undefined)).toBeNull();
    expect(parseLiquidSource("liquid:hero-full@XYZ")).toBeNull();
    expect(parseLiquidSource("liquid:Hero@0123abcd")).toBeNull();
  });

  it("getLibraryEntry finds an entry by id", () => {
    expect(getLibraryEntry("hero-split")?.id).toBe("hero-split");
    expect(getLibraryEntry("nope")).toBeUndefined();
  });

  it("libraryCards carry no code", () => {
    const cards = libraryCards();
    expect(cards.map((card) => card.id)).toEqual(LIQUID_LIBRARY.map((entry) => entry.id));
    for (const card of cards) {
      expect(Object.keys(card).sort()).toEqual(["category", "id", "kit", "name", "settings", "thumbnail"]);
      expect(JSON.stringify(card)).not.toContain("{%");
      expect(card.thumbnail).toMatch(/^\/[a-z0-9/-]+\.webp$/);
    }
  });

  for (const locale of BOTH) {
    it.each(["empty", "full"])(`renders on an %s store in ${locale}, with no <script>`, (store) => {
      for (const entry of LIQUID_LIBRARY) {
        const instance = libraryEntryInstance(entry, { id: `lib-${entry.id}`, defaultLocale: locale });
        const node = instance.componentTree![0]!.children[0]!;
        const ctx = storeContext(locale, "bare");
        ctx.catalog = resolveDemoCatalog(collectCatalogQueries([instance], storeSectionRegistry, { codeSections: true }), store === "full" ? NOURA.demo : null, locale);
        const code = readCodeProps(node.props)!;
        expect(code, entry.id).not.toBeNull();
        const scope = buildCodeScope(node, code, ctx, ctx.codeSections!, undefined);
        expect(renderAsLive(code.source, scope, { locale, currency: "EGP" }).error, entry.id).toBeUndefined();
        const html = renderCodeHtml(node, ctx);
        expect(html, entry.id).not.toMatch(/<script/i);
        expect(html, entry.id).not.toMatch(/<h2[^>]*>\s*<\/h2>/);
        expect(html, entry.id).not.toMatch(/<img[^>]*src=""/);
        // Best sellers and products on sale need orders and sale prices, which the demo has not (products-library.test.ts draws them).
        const needsSales = /"source":"(best-sellers|discounted)"/.test(JSON.stringify(entry.settings ?? {}));
        if (store === "full" && /^products-/.test(entry.id) && !needsSales) expect(html, entry.id).toContain(NOURA.demo.products[0]!.title[locale]);
      }
    });
  }
});
