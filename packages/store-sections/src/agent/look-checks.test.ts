import { describe, expect, it } from "vitest";
import { codePreviewQueries, prepareCodePreview, renderPreparedCodePreview, type CodePreviewEnv } from "../code/preview-code.server";
import { splitSectionFile } from "../code/section-file";
import { parseSectionSchema } from "../code/section-schema";
import { resolveDemoCatalog } from "../templates/demo-catalog";
import { NOURA } from "../templates/noura";
import { KIT_CATALOG, kitFile } from "./kit-catalog";
import { hardcodedColors, hardcodedTexts, LOOK_COLOR_TOKENS, lookChecks } from "./look-checks";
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
      const issues = lookChecks({ html: "<h2>x</h2>", css: ".a { color: #e91e63; } .b { background: rgb(20, 120, 220); border-color: hsl(200 80% 40%); }", hasTree: false });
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
  describe("look_hardcoded_text", () => {
    const fileOf = (source: string) => `${source}\n{% stylesheet %}.a{max-inline-size:var(--sf-max-width)}{% endstylesheet %}\n{% schema %}{"name":"X","settings":[]}{% endschema %}`;
    it("flags words written into the HTML, in any script", () => {
      const issues = lookChecks({ html: "<h2>a</h2>", css: "", hasTree: false, file: fileOf('<div class="a"><h2>Our story</h2><p>{{ section.settings.text }}</p><a href="/x">اطلب الآن</a></div>') });
      expect(issues.map((i) => i.code)).toEqual(["look_hardcoded_text"]);
      expect(issues[0]!.message).toContain('"Our story"');
      expect(issues[0]!.message).toContain('"اطلب الآن"');
      expect(hardcodedTexts(fileOf("<p>One</p><p>Two</p><p>Three</p><p>Four</p><p>Five</p>"))).toHaveLength(4);
    });
    it("passes Liquid output, the t filter, attributes, comments, captures, signs, short bilingual labels and brand names", () => {
      const source = [
        '<div class="a {% if x %}a--on{% endif %}" style="--c: {{ section.settings.c }}" title="Hello">',
        "{%- capture cls -%} item--{{ forloop.index }} big{%- endcapture -%}",
        "{% comment %}Write the headline here{% endcomment %}<!-- a note -->",
        '<h2>{{ section.settings.title }}</h2><span>{{ "add_to_cart" | t }}</span><span>×</span><span>1 / 2</span>',
        '<span>{{ c.products_count }} {% if shop.locale == "ar" %}منتج{% else %}products{% endif %}</span><b>WhatsApp</b>',
        '<svg viewBox="0 0 10 10"><title>icon</title><path d="M0 0h10"/></svg>',
      ].join("\n");
      expect(hardcodedTexts(fileOf(source))).toEqual([]);
    });
    it("a long text in a locale branch is still copy", () => {
      expect(hardcodedTexts(fileOf('<h2>{% if shop.locale == "ar" %}أفضل منتجات العناية بالبشرة في مصر كلها{% else %}The best skin care products in all of Egypt{% endif %}</h2>'))).toHaveLength(1);
    });
    it("needs the file", () => {
      expect(codes({ html: "<h2>Hello</h2>", css: "", hasTree: false })).toEqual([]);
    });
  });

  describe("every screen size", () => {
    const wrap = ".w { max-inline-size: var(--sf-max-width); margin-inline: auto; }";
    it("passes a mobile-first section with tablet and computer rules", () => {
      const css = `${wrap} .g { display: grid; grid-template-columns: 1fr; gap: 16px; } @media (min-width: 768px) { .g { grid-template-columns: repeat(2, 1fr); } } @media (min-width: 1024px) { .g { grid-template-columns: repeat(4, 1fr); width: 960px; } }`;
      expect(codes({ html: '<div class="w"><div class="g"><p>a</p></div></div>', css, hasTree: false })).toEqual([]);
    });

    describe("look_phone_only", () => {
      it("flags a grid or flex layout with no width query and nothing fluid", () => {
        expect(codes({ html: "<h2>a</h2>", css: `${wrap} .g { display: grid; grid-template-columns: 1fr 1fr; }`, hasTree: false })).toEqual(["look_phone_only"]);
        expect(codes({ html: "<h2>a</h2>", css: `${wrap} .r { display: flex; gap: 8px; } @media (prefers-reduced-motion: reduce) { .r { transition: none; } }`, hasTree: false })).toEqual(["look_phone_only"]);
      });
      it("passes desktop-first and range queries, auto-fit grids, clamp() sizes and wrapping flex", () => {
        const g = ".g { display: grid; }";
        for (const extra of [
          "@media (max-width: 699px) { .g { gap: 8px; } }",
          "@media (width >= 900px) { .g { gap: 24px; } }",
          ".g { grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); }",
          ".g { gap: clamp(12px, 3vw, 32px); }",
          ".g { flex-wrap: wrap; }",
        ]) expect(codes({ html: "<h2>a</h2>", css: `${wrap} ${g} ${extra}`, hasTree: false })).toEqual([]);
      });
      it("passes a section with no layout at all (text and a photo)", () => {
        expect(codes({ html: "<h2>a</h2>", css: ".t { color: var(--sf-ink); }", hasTree: false })).toEqual([]);
      });
    });

    describe("look_no_container", () => {
      it("flags paragraphs or lists with no width cap", () => {
        expect(codes({ html: "<p>Long text</p>", css: ".t { color: var(--sf-ink); }", hasTree: false })).toEqual(["look_no_container"]);
        expect(codes({ html: "<ul><li>a</li></ul>", css: ".t { color: var(--sf-ink); }", hasTree: false })).toEqual(["look_no_container"]);
      });
      it("passes max-width, max-inline-size, the store width token, min() and ch caps", () => {
        for (const css of [".t { max-width: 640px; }", ".t { max-inline-size: 70ch; }", ".t { width: min(100%, 720px); }", ".t { --w: var(--sf-max-width); }", ".t { inline-size: 60ch; }"]) {
          expect(codes({ html: "<p>a</p>", css, hasTree: false })).toEqual([]);
        }
        expect(codes({ html: "<p>a</p>", css: ".t { max-width: 100%; }", hasTree: false })).toEqual(["look_no_container"]);
      });
      it("leaves a section with no CSS to the other checks", () => {
        expect(codes({ html: "<p>Hi</p>", css: "", hasTree: false })).toEqual([]);
      });
    });

    describe("look_fixed_width", () => {
      it("flags widths and fixed grid tracks over a phone outside a min-width query", () => {
        const issues = lookChecks({ html: "<h2>a</h2>", css: `${wrap} .a { width: 600px; } .b { grid-template-columns: 240px 240px; } @media (max-width: 699px) { .c { min-width: 400px; } }`, hasTree: false });
        expect(issues.map((i) => i.code)).toEqual(["look_fixed_width"]);
        expect(issues[0]!.message).toContain("width: 600px");
        expect(issues[0]!.message).toContain("240px 240px");
      });
      it("passes small widths, max-width, %, min() and wide values inside a min-width query or keyframes", () => {
        const css = `${wrap} .a { width: 320px; max-width: 900px; } .b { width: 100%; } .c { width: min(100%, 800px); } @media (min-width: 1024px) { .d { width: 980px; } } @keyframes k { from { width: 900px; } }`;
        expect(codes({ html: "<h2>a</h2>", css, hasTree: false })).toEqual([]);
      });
    });

    describe("look_cramped_phone", () => {
      it("flags 4+ fixed columns outside a min-width query", () => {
        expect(codes({ html: "<h2>a</h2>", css: `${wrap} .g { display: grid; grid-template-columns: repeat(4, 1fr); } @media (min-width: 768px) { .g { gap: 1rem; } }`, hasTree: false })).toEqual(["look_cramped_phone"]);
        expect(codes({ html: "<h2>a</h2>", css: `${wrap} .g { display: grid; grid-template-columns: 1fr 1fr 1fr 1fr; flex-wrap: wrap; }`, hasTree: false })).toEqual(["look_cramped_phone"]);
      });
      it("passes desktop-first: 4 columns and a wide width that a max-width query sets again for the same selector", () => {
        const css = `${wrap} .end__grid { display: grid; grid-template-columns: 2fr 1fr 1fr 1fr; width: 900px; } @media (max-width: 800px) { .end__grid { grid-template-columns: 1fr 1fr; width: auto; } }`;
        expect(codes({ html: "<h2>a</h2>", css, hasTree: false })).toEqual([]);
        // Another selector narrowed doesn't excuse this one.
        expect(codes({ html: "<h2>a</h2>", css: `${wrap} .a { display: grid; grid-template-columns: repeat(5, 1fr); } @media (max-width: 800px) { .b { grid-template-columns: 1fr; } }`, hasTree: false })).toEqual(["look_cramped_phone"]);
      });
      it("passes 3 columns, auto-fit, and 4+ columns inside a min-width query", () => {
        const css = `${wrap} .a { display: grid; grid-template-columns: repeat(3, 1fr); } .b { grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); } @media (min-width: 1024px) { .a { grid-template-columns: repeat(6, 1fr); } }`;
        expect(codes({ html: "<h2>a</h2>", css, hasTree: false })).toEqual([]);
      });
    });

    describe("look_physical_sides", () => {
      it("flags left/right margins, paddings, borders, text-align, float and a lone offset", () => {
        const issues = lookChecks({ html: "<h2>a</h2>", css: ".a { margin-left: 8px; padding-right: 4px; border-left: 2px solid; text-align: left; float: right; } .b { position: absolute; left: 0; }", hasTree: false });
        expect(issues.map((i) => i.code)).toEqual(["look_physical_sides"]);
        expect(issues[0]!.message).toContain("margin-left");
        expect(issues[0]!.message).toContain("margin-inline-start");
      });
      it("passes logical properties and a symmetric left/right pair", () => {
        expect(codes({ html: "<h2>a</h2>", css: ".a { margin-inline-start: 8px; text-align: start; border-inline-start: 2px solid; } .b { position: absolute; left: 0; right: 0; }", hasTree: false })).toEqual([]);
      });
    });

    describe("look_hover_only", () => {
      it("flags what a hover shows while its normal state hides it", () => {
        const issues = lookChecks({ html: "<h2>a</h2>", css: ".card .card__btn { opacity: 0; } .card:hover .card__btn { opacity: 1; } .m { display: none; } .n:hover > .m, .x:hover .y { display: block; }", hasTree: false });
        expect(issues.map((i) => i.code)).toEqual(["look_hover_only"]);
        expect(issues[0]!.message).toContain(".card:hover .card__btn");
      });
      it("passes hover effects inside @media (hover: hover), and hovers that don't reveal anything hidden", () => {
        const css = ".a .b { opacity: 0; } @media (hover: hover) { .a:hover .b { opacity: 1; } } .c { opacity: 0.8; } .c:hover { opacity: 1; } .d:hover { transform: scale(1.02); }";
        expect(codes({ html: "<h2>a</h2>", css, hasTree: false })).toEqual([]);
      });
    });

    it("ignores CSS it can't parse", () => {
      expect(codes({ html: "<h2>a</h2>", css: ".a { display: grid; ", hasTree: false })).toEqual([]);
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
