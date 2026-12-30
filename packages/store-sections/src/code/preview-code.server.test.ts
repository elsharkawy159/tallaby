import { describe, expect, it, vi } from "vitest";
import type { ThemeFiles } from "../config/theme-files";
import type { ProductSummary } from "../core/types";
import { codeArticlesKey, codeProductsKey } from "../elements/data";
import { codePreviewContentQueries, codePreviewQueries, prepareCodePreview, renderCodePreview, renderPreparedCardPreview, snippetIssues, stylesheetIssues, type CodePreviewEnv } from "./preview-code.server";
import { liquidEngine } from "./liquid.server";
import { joinSectionFile } from "./section-file";

const SCHEMA = {
  name: "Promo",
  settings: [
    { id: "title", type: "text", label: "Title" },
    { id: "pick", type: "product", label: "Product" },
    { id: "shelf", type: "collection", label: "Collection" },
  ],
};

const file = (source: string, css = "") => joinSectionFile({ source, css, schema: SCHEMA });

const product = (id: string, price: number): ProductSummary => ({ id, title: `Product ${id}`, href: `/products/slug-${id}`, image: null, price, inStock: true });

const env = (over: Partial<CodePreviewEnv> = {}): CodePreviewEnv => ({
  locale: "en",
  pageType: "page",
  storeId: "store-a",
  store: { name: "Store", url: "https://x.tallaby.com" },
  currency: "EGP",
  catalog: { products: {}, categories: [] },
  imageUrl: (path) => path,
  ...over,
});

const preview = (source: string, settings: unknown = {}, over: Partial<CodePreviewEnv> = {}, css = "") =>
  renderCodePreview({ nodeId: "code1", file: file(source, css), settings, blocks: [], ...env(over) });

describe("renderCodePreview", () => {
  const title = { ar: "عرض", en: "Offer" };

  it("renders the settings in English and Arabic, and returns the normalised props", () => {
    const en = preview(`<h2>{{ section.settings.title }}</h2>`, { title });
    expect(en.html).toBe("<h2>Offer</h2>");
    expect(en.issues).toEqual([]);
    expect(en.props).toMatchObject({ apiVersion: 1, source: "<h2>{{ section.settings.title }}</h2>", settings: { title } });
    expect(preview(`<h2>{{ section.settings.title }}</h2>`, { title }, { locale: "ar" }).html).toBe("<h2>عرض</h2>");
  });

  it("gives the store's menu and contact, as the storefront does", () => {
    const source = "{% for l in menu.links %}{{ l.title }}={{ l.url }};{% endfor %}{{ shop.phone }}";
    const store = { name: "Store", url: "https://x.tallaby.com", contact: { phone: "0100" } };
    expect(preview(source, {}, { store, pages: [{ name: "About", href: "/about", isHome: false }], defaultLocale: "ar" }).html).toBe("About=/en/about;0100");
    expect(preview(`[${source}]`).html).toBe("[]");
  });

  it("drops settings the schema does not define", () => {
    expect(preview(`{{ section.settings.secret }}`, { secret: "x" }).props.settings).not.toHaveProperty("secret");
  });

  it("draws once more when only the time limit stopped it, as the live store does", () => {
    const late = () => {
      throw new Error("template render limit exceeded");
    };
    const render = vi.spyOn(liquidEngine, "renderSync").mockImplementationOnce(late);
    expect(preview("<p>Hi</p>")).toMatchObject({ html: "<p>Hi</p>", issues: [] });
    render.mockClear();
    render.mockImplementation(late);
    expect(preview("<p>Hi</p>").issues).toMatchObject([{ code: "render_limit", params: { reason: "time" } }]);
    expect(render).toHaveBeenCalledTimes(2);
    render.mockRestore();
  });

  it("sets request.design_mode", () => {
    expect(preview(`{% if request.design_mode %}editing{% else %}live{% endif %}`).html).toBe("editing");
  });

  it("resolves a product pick from the store's catalog, and a foreign id to nothing", () => {
    const catalog = { products: { [codeProductsKey("code1")]: [product("p1", 10)] }, categories: [] };
    expect(preview(`[{{ section.settings.pick.title }}]`, { pick: "p1" }, { catalog }).html).toBe("[Product p1]");
    expect(preview(`[{{ section.settings.pick.title }}]`, { pick: "other-store" }, { catalog }).html).toBe("[]");
  });

  it("asks for the picks' catalog rows only", () => {
    const prepared = prepareCodePreview({ nodeId: "code1", file: file(`x`), settings: { pick: "p1", shelf: "c1" }, blocks: [] });
    expect(Object.keys(codePreviewQueries(prepared)).sort()).toEqual(["code1~categories", "code1~c~c1", "code1~products"].sort());
    expect(codePreviewQueries(prepareCodePreview({ nodeId: "code1", file: file(`x`), settings: {}, blocks: [] }))).toEqual({});
  });

  it("removes a script that Liquid builds", () => {
    const { html } = preview(`<p>a</p><scr{% if true %}ipt{% endif %}>alert(1)</script><p>b</p>`);
    expect(html).not.toMatch(/<script/i);
    expect(html).toContain("<p>b</p>");
  });

  it("positions a Liquid parse error in the joined file and draws nothing", () => {
    // The stylesheet sits before the broken tag, so the stored source's lines differ from the file's.
    const text = `<div>\n{% stylesheet %}\n.a { color: red; }\n{% endstylesheet %}\n<p>ok</p>\n{% if %}\n</div>\n{% schema %}\n${JSON.stringify(SCHEMA)}\n{% endschema %}\n`;
    const result = renderCodePreview({ nodeId: "code1", file: text, settings: {}, blocks: [], ...env() });
    expect(result.html).toBe("");
    const issue = result.issues.find((i) => i.code === "liquid_syntax");
    expect(issue).toMatchObject({ line: 6 });
    // Stored-source line 3; the file's line 6 is the broken tag.
    expect(text.split("\n")[(issue?.line ?? 0) - 1]).toBe("{% if %}");
    expect(issue?.column).toBeGreaterThanOrEqual(1);
  });

  it("positions a schema JSON error in the file", () => {
    const text = `<p>x</p>\n{% schema %}\n{ "name": , }\n{% endschema %}\n`;
    const result = renderCodePreview({ nodeId: "code1", file: text, settings: {}, blocks: [], ...env() });
    expect(result.issues.find((i) => i.code === "schema_json")).toMatchObject({ line: 3 });
  });

  it("positions a stylesheet error in the file", () => {
    const text = `<p>x</p>\n{% stylesheet %}\n  .a { color: red; }\n  .b { color: \n{% endstylesheet %}\n`;
    const result = renderCodePreview({ nodeId: "code1", file: text, settings: {}, blocks: [], ...env() });
    const issue = result.issues.find((i) => i.code === "css_syntax");
    expect(issue?.line).toBeGreaterThanOrEqual(3);
    expect(issue?.params?.detail).toEqual(expect.any(String));
  });

  it("scopes the css to the node on the canvas root and prefixes keyframes", () => {
    const { css } = preview(`<p class="a">x</p>`, {}, {}, `.a { color: red; } @keyframes spin { to { opacity: 0 } } .b { animation: spin 1s; }`);
    expect(css).toContain(`.sf-site [data-node-id="code1"] .a`);
    expect(css).toContain("@keyframes ccode1-spin");
    expect(css).not.toMatch(/(^|\})\s*\.a\s*\{/);
  });

  it("draws the page product on the product page, and the demo product without one", () => {
    const html = preview(`{{ product.title }}`, {}, { pageType: "product" }).html;
    expect(html.length).toBeGreaterThan(0);
    expect(preview(`[{{ product.title }}]`).html).toBe("[]");
  });

  it("draws a product card once per product, with one stylesheet", () => {
    const card = (source: string, products: ProductSummary[]) => {
      const text = file(source, ".a { color: red; }");
      return renderPreparedCardPreview(prepareCodePreview({ nodeId: "code1", file: text, settings: {}, blocks: [] }), text, env(), products);
    };
    const source = `<b>{{ product.title }}</b><button data-tl-action="add-to-cart" data-tl-product="{{ product.id }}">{{ product.price | money }}</button><script>x</script>`;
    const result = card(source.replace("<script>x</script>", ""), [product("p1", 10), product("p2", 20)]);
    expect(result.issues).toEqual([]);
    expect(Object.keys(result.cards)).toEqual(["p1", "p2"]);
    expect(result.cards.p2).toContain("<b>Product p2</b>");
    expect(result.cards.p2).toContain('data-tl-product="p2"');
    expect(result.css).toContain('[data-node-id="code1"] .a');
    expect(result).not.toHaveProperty("html");
    // Cleaned like every other render.
    expect(card(source, [product("p1", 10)]).cards.p1).not.toMatch(/<script/i);
    // A store with no products still sees its card, and a problem is reported once.
    expect(Object.values(card(source, []).cards)).toHaveLength(1);
    expect(card("{% if %}", [product("p1", 1), product("p2", 2)]).issues).toHaveLength(1);
  });

  it("draws a list of posts from what the host loaded, with the storefront's dates", () => {
    const text = `{% for article in section.settings.posts %}[{{ article.title }}|{{ article.date }}]{% endfor %}\n{% schema %}{"settings":[{"type":"article_list","id":"posts","label":"Posts","default":{"source":"newest","limit":2}}]}{% endschema %}`;
    const prepared = prepareCodePreview({ nodeId: "code1", file: text, settings: {}, blocks: [] });
    expect(prepared.issues).toEqual([]);
    expect(codePreviewContentQueries(prepared)).toEqual({ [codeArticlesKey("code1")]: { collection: "blog", limit: 2 } });
    const articles = { [codeArticlesKey("code1")]: [{ id: "b1", title: "First", href: "/blog/b1", publishedAt: "2026-11-01T10:00:00Z" }] };
    expect(renderCodePreview({ nodeId: "code1", file: text, settings: {}, blocks: [], ...env(), locale: "en", catalog: { products: {}, categories: [], articles } }).html).toBe("[First|1 November 2026]");
  });

  it("never throws on a bad node id or garbage input", () => {
    const bad = renderCodePreview({ nodeId: "a b", file: file(`x`), settings: null, blocks: "x", ...env() });
    expect(bad.html).toBe("");
    expect(bad.issues.some((i) => i.code === "invalid_node")).toBe(true);
    const garbage = renderCodePreview({ nodeId: "code1", file: 42 as unknown as string, settings: [1], blocks: {}, ...env() });
    expect(garbage.html).toBe("");
  });
});

describe("a preview with a theme's shared files (F-148)", () => {
  const theme: ThemeFiles = { version: 1, sections: {}, snippets: { badge: "<b>{{ settings.word }}</b>" }, settings: { schema: [], values: {} }, words: { ar: {}, en: { hi: "Hello" } }, css: ".x { color: red; }" };
  const draw = (source: string, over: Partial<ThemeFiles> = {}) => {
    const files = { ...theme, ...over };
    return renderCodePreview({ nodeId: "code1", file: file(source, ".x { color: blue; }"), settings: {}, blocks: [], ...env({ theme: files }) });
  };

  it("draws snippets, and puts the theme's styles before the section's own", () => {
    const { html, css, issues } = draw(`<p>{% render 'badge' %}</p>`, { snippets: { badge: "<b>new</b>" } });
    expect(issues).toEqual([]);
    expect(html).toContain("<b>new</b>");
    expect(css.indexOf("red")).toBeGreaterThan(-1);
    expect(css.indexOf("red")).toBeLessThan(css.indexOf("blue"));
  });

  it("reports a snippet that isn't there, and one without a theme", () => {
    expect(draw(`{% render 'nope' %}`).issues[0]?.code).toBe("snippet_unknown");
    expect(preview(`{% render 'badge' %}`).issues.length).toBeGreaterThan(0);
  });

  it("checks an unsaved snippet and stylesheet in their own text", () => {
    expect(snippetIssues(theme, "badge")).toEqual([]);
    expect(snippetIssues({ ...theme, snippets: { badge: "ok\n{% if %}" } }, "badge")[0]?.line).toBe(2);
    expect(stylesheetIssues(theme)).toEqual([]);
    expect(stylesheetIssues({ ...theme, css: "@import url(https://evil.test/a.css);" }).length).toBeGreaterThan(0);
  });
});
