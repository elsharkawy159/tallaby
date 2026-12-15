import { describe, expect, it } from "vitest";
import { codePreviewQueries, prepareCodePreview, renderPreparedCodePreview, type CodePreviewEnv } from "../code/preview-code.server";
import { splitSectionFile } from "../code/section-file";
import { parseSectionSchema } from "../code/section-schema";
import { resolveDemoCatalog } from "../templates/demo-catalog";
import { NOURA } from "../templates/noura";
import { KIT_CATALOG, kitFile } from "./kit-catalog";
import { hardcodedColors, LOOK_COLOR_TOKENS, lookChecks } from "./look-checks";
import { storefrontCssVars } from "./prompt.lib";

const codes = (input: Parameters<typeof lookChecks>[0]) => lookChecks(input).map((i) => i.code);

describe("lookChecks", () => {
  it("passes a plain, token-styled section", () => {
    expect(lookChecks({ html: '<div class="x"><h2>Hello</h2><img src="https://cdn.example/a.jpg" alt=""></div>', css: ".x { color: var(--sf-ink); }", hasTree: false })).toEqual([]);
  });

  describe("look_empty", () => {
    it("flags no html and no tree, and markup with no text or visible element", () => {
      expect(codes({ html: "", css: "", hasTree: false })).toEqual(["look_empty"]);
      expect(codes({ html: '  <div class="a"><span> </span></div><!-- x -->', css: "", hasTree: false })).toEqual(["look_empty"]);
    });
    it("passes a section built around a store element (it waits for the seller's form pick)", () => {
      expect(codes({ html: "", css: "", hasTree: false, file: "{%- if s.form != blank -%}{% store_element 'form', form: s.form %}{%- endif -%}" })).toEqual([]);
      expect(codes({ html: "", css: "", hasTree: false, file: "<div>{{ s.title }}</div>" })).toEqual(["look_empty"]);
    });
    it("passes a tree (forms), a photo-only section and text", () => {
      expect(codes({ html: "", css: "", hasTree: true })).toEqual([]);
      expect(codes({ html: '<img src="/a.jpg" alt="A">', css: "", hasTree: false })).toEqual([]);
      expect(codes({ html: "<p>Hi</p>", css: "", hasTree: false })).toEqual([]);
    });
  });

  describe("look_hardcoded_color", () => {
    it("flags chromatic hex, rgb() and hsl() in values, and names real tokens", () => {
      const issues = lookChecks({ html: "<p>x</p>", css: ".a { color: #e91e63; } .b { background: rgb(20, 120, 220); border-color: hsl(200 80% 40%); }", hasTree: false });
      expect(issues).toHaveLength(1);
      expect(issues[0]).toMatchObject({ code: "look_hardcoded_color" });
      expect(issues[0]!.message).toContain("#e91e63");
      expect(issues[0]!.message).toContain("var(--sf-brand)");
      expect(hardcodedColors(".a{color:#E91E63;fill:#0f0}")).toEqual(["#E91E63", "#0f0"]);
      expect(hardcodedColors(".a { color: rgba(255 0 0 / 0.5) }")).toEqual(["rgba(255 0 0 / 0.5)"]);
    });
    it("ignores var() fallbacks (nested too), keywords, neutrals, selectors, url() and strings", () => {
      expect(hardcodedColors(".a { color: var(--sf-ink, #e91e63); background: var(--x, var(--y, rgb(200 0 0))); }")).toEqual([]);
      expect(hardcodedColors(".a { color: transparent; border-color: currentColor; background: white; }")).toEqual([]);
      expect(hardcodedColors(".a { color: #fff; background: #14110d; box-shadow: 0 1px 2px rgb(10 8 6 / 0.6); outline-color: hsl(0 0% 50%); }")).toEqual([]);
      expect(hardcodedColors("#e91e63 .a, .b:not(#abcdef) { mask: url(#f00); content: '#f00'; }")).toEqual([]);
      expect(hardcodedColors("/* color: #e91e63; */ .a { color: color-mix(in srgb, var(--sf-ink) 40%, transparent); }")).toEqual([]);
    });
    it("names tokens the storefront defines", () => {
      const vars = storefrontCssVars();
      for (const token of LOOK_COLOR_TOKENS) expect(vars).toContain(token);
    });
  });

  describe("look_raw_image", () => {
    const file = '<img src="https://images.example.com/x.jpg" alt="x">\n{% schema %}{}{% endschema %}';
    it("flags a data: URL and an absolute URL written in the file", () => {
      expect(codes({ html: '<img src="data:image/png;base64,AAAA" alt="">', css: "", hasTree: false })).toEqual(["look_raw_image"]);
      expect(codes({ html: '<img src="https://images.example.com/x.jpg" alt="x">', css: "", hasTree: false, file })).toEqual(["look_raw_image"]);
    });
    it("passes a store photo the file doesn't name (it came through image_url) and relative paths", () => {
      expect(codes({ html: '<img src="https://xyz.supabase.co/storage/v1/object/public/sellers/a.jpg" alt="">', css: "", hasTree: false, file })).toEqual([]);
      expect(codes({ html: '<img src="/a.jpg" alt="">', css: "", hasTree: false, file })).toEqual([]);
    });
    it("without the file, checks the host", () => {
      const imageHosts = ["xyz.supabase.co"];
      expect(codes({ html: '<img src="https://xyz.supabase.co/a.jpg" alt="">', css: "", hasTree: false, imageHosts })).toEqual([]);
      expect(codes({ html: '<img src="//images.example.com/a.jpg" alt="">', css: "", hasTree: false, imageHosts })).toEqual(["look_raw_image"]);
      expect(codes({ html: '<img src="https://images.example.com/a.jpg" alt="">', css: "", hasTree: false })).toEqual([]);
    });
  });

  describe("look_missing_alt", () => {
    it("flags an <img> with no alt; an empty alt is fine", () => {
      const issues = lookChecks({ html: '<img src="/a.jpg"><img src="/b.jpg"><img src="/c.jpg" alt="">', css: "", hasTree: false });
      expect(issues.map((i) => i.code)).toEqual(["look_missing_alt"]);
      expect(issues[0]!.message).toContain("2 <img> tags");
      expect(codes({ html: '<img data-alt="x" src="/a.jpg">', css: "", hasTree: false })).toEqual(["look_missing_alt"]);
      expect(codes({ html: '<img src="/a.jpg" alt>', css: "", hasTree: false })).toEqual([]);
    });
  });
});

describe("the kit passes its own look checks", () => {
  const env = (locale: "ar" | "en"): Omit<CodePreviewEnv, "catalog"> => ({
    locale,
    pageType: "page",
    storeId: "store-a",
    store: { name: "Noura", url: "https://noura.tallaby.com" },
    currency: "EGP",
    imageUrl: (path) => (/^(https?:)?\/\//.test(path) ? path : `https://xyz.supabase.co/storage/v1/object/public/sellers/${path}`),
  });

  /** Every text and photo setting of a schema filled, as a model filling settingsJson/blocksJson would. */
  const filled = (defs: readonly { id?: string; type: string }[]) =>
    Object.fromEntries(
      defs.flatMap((d): [string, unknown][] =>
        !d.id ? [] : d.type === "image_picker" ? [[d.id, "seller/a/photo.jpg"]] : d.type === "text" || d.type === "textarea" ? [[d.id, { ar: "نص تجريبي", en: "Sample text" }]] : [],
      ),
    );

  const draw = (file: string, locale: "ar" | "en", settings: unknown, blocks: unknown) => {
    const prepared = prepareCodePreview({ nodeId: "kit1", file, settings, blocks });
    const catalog = resolveDemoCatalog(codePreviewQueries(prepared), NOURA.demo, locale);
    return renderPreparedCodePreview(prepared, file, { ...env(locale), catalog });
  };

  for (const entry of KIT_CATALOG) {
    for (const locale of ["ar", "en"] as const) {
      it(`${entry.id} (${locale}): defaults, and every text and photo filled, with one block of each type`, () => {
        const file = kitFile(entry.id);
        const { schema } = parseSectionSchema(splitSectionFile(file).schema);
        const blocks = schema.blocks.map((b, i) => ({ id: `b${i}`, type: b.type, settings: filled(b.settings) }));
        const full = draw(file, locale, filled(schema.settings), blocks);
        // Not vacuous: a section with a photo setting draws the photo when it's filled.
        // A section bound to a store form draws nothing here (the preview has no store forms); its photo is tested with a form in its own tests.
        const needsForm = schema.settings.some((d) => d.type === "form");
        if (!needsForm && schema.settings.some((d) => d.type === "image_picker")) expect(full.html).toContain("xyz.supabase.co/storage/v1/object/public/sellers/seller/a/photo.jpg");
        for (const rendered of [draw(file, locale, {}, blocks), full]) {
          expect(rendered.issues).toEqual([]);
          expect(lookChecks({ html: rendered.html, css: rendered.css, hasTree: Boolean(rendered.tree), file, imageHosts: ["xyz.supabase.co"] })).toEqual([]);
        }
        // The kit's own CSS, before scoping.
        expect(hardcodedColors(splitSectionFile(file).css)).toEqual([]);
      });
    }
  }
});
