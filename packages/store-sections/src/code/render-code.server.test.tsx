import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ComponentNode, SectionInstance } from "../config/schema";
import { collectCatalogQueries, collectContentQueries } from "../core/registry";
import type { CodeSectionsContext, ProductSummary, RenderContext } from "../core/types";
import { CATALOG_LIST_ID, MAX_CODE_SOURCES, MAX_LIST_LIMIT, codeArticlesKey, codeCollectionKey, codeNodesSection, codeProductsKey, nodeCatalogQuery, nodeCodeCatalogQueries, productCatalogSection } from "../elements/data";
import { renderElementTree } from "../elements/render";
import { collectPageCss } from "../elements/style";
import { PageStyles, SITE_ROOT_CLASS, SectionRenderer } from "../render/render";
import { storeSectionRegistry } from "../sections";
import { toMinorUnits } from "./liquid-objects";
import { clearCodeRenderCache, codeLocalePrefix, codePageCss, codeRenderCacheSize, localizeCodePath, renderCodeNode } from "./render-code.server";

const SCHEMA = {
  name: "Promo",
  settings: [
    { id: "title", type: "text", label: "Title" },
    { id: "body", type: "richtext", label: "Body" },
    { id: "pick", type: "product", label: "Product" },
    { id: "picks", type: "product_list", label: "Products" },
    { id: "shelf", type: "collection", label: "Collection" },
  ],
  blocks: [{ type: "row", name: "Row", settings: [{ id: "label", type: "text", label: "Label" }] }],
};

const codeNode = (source: string, over: Record<string, unknown> = {}, id = "code1"): ComponentNode =>
  ({
    id,
    type: "code",
    props: {
      apiVersion: 1,
      source,
      schema: SCHEMA,
      settings: { title: { ar: "عرض", en: "Offer" }, body: { ar: "<p>نص</p>", en: "<p>Text</p>" } },
      blocks: [
        { id: "b1", type: "row", settings: { label: { ar: "أول", en: "First" } } },
        { id: "b2", type: "row", settings: { label: { ar: "ثاني", en: "Second" } } },
      ],
      ...over,
    },
    children: [],
  }) as ComponentNode;

const CODE_ON: CodeSectionsContext = { enabled: true, storeId: "store-a", pageType: "page", passThrough: false, currency: "EGP" };

const product = (id: string, price: number, extra: Partial<ProductSummary> = {}): ProductSummary => ({
  id,
  title: `Product ${id}`,
  href: `/products/slug-${id}`,
  image: `https://cdn.test/${id}.jpg`,
  price,
  inStock: true,
  ...extra,
});

const ctx = (over: Partial<RenderContext> = {}): RenderContext => ({
  mode: "public",
  locale: "en",
  dir: "ltr",
  store: { name: "Store", url: "https://x.tallaby.com" },
  pages: [],
  catalog: { products: {}, categories: [] },
  Link: ({ href, children }) => <a href={href}>{children}</a>,
  imageUrl: (src) => src || null,
  formatPrice: (n) => `EGP ${n}`,
  codeSections: CODE_ON,
  renderCodeNode,
  ...over,
});

const draw = (node: ComponentNode, c: RenderContext) => renderToStaticMarkup(<>{renderElementTree([node], c)}</>);

const section = (tree: ComponentNode[], extra: Partial<SectionInstance> = {}): SectionInstance =>
  ({ id: "s1", sectionId: "custom-section", version: 1, props: {}, componentTree: [{ id: "root", type: "section", props: {}, children: tree }], ...extra }) as SectionInstance;

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  clearCodeRenderCache();
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());

describe("code node render", () => {
  const source = `<h2>{{ section.settings.title }}</h2>{{ section.settings.body }}<ul>{% for block in section.blocks %}<li {{ block.attributes }}>{{ block.settings.label }}</li>{% endfor %}</ul>`;

  it("draws settings and blocks in English and Arabic, in one wrapper", () => {
    expect(draw(codeNode(source), ctx())).toBe(
      `<div data-node-id="code1" class="code-node"><h2>Offer</h2><p>Text</p><ul><li data-block-id="b1">First</li><li data-block-id="b2">Second</li></ul></div>`,
    );
    expect(draw(codeNode(source), ctx({ locale: "ar", dir: "rtl" }))).toContain("<h2>عرض</h2><p>نص</p><ul><li data-block-id=\"b1\">أول</li>");
  });

  it("falls back to the other language when the request's is empty", () => {
    const node = codeNode(`{{ section.settings.title }}`, { settings: { title: { ar: "", en: "Only English" } } });
    expect(draw(node, ctx({ locale: "ar", dir: "rtl" }))).toContain("Only English");
  });

  it("escapes text settings and removes a script Liquid builds", () => {
    const node = codeNode(`<p>{{ section.settings.title }}</p><scr{% if true %}ipt{% endif %}>alert(1)</script><p>after</p>`, {
      settings: { title: { ar: "<b>x</b>", en: "<img src=x onerror=alert(1)>" } },
    });
    const html = draw(node, ctx());
    expect(html).not.toMatch(/<script|<img/i);
    expect(html).not.toContain("</script>");
    expect(html).toContain("&lt;img");
    expect(html).toContain("<p>after</p>");
  });

  it("resolves a product setting from the page catalog, in minor units", () => {
    const node = codeNode(`{{ section.settings.pick.title }}|{{ section.settings.pick.price }}|{{ section.settings.pick.handle }}|{{ section.settings.picks.size }}`, {
      settings: { pick: "p1", picks: ["p1", "p2"] },
    });
    const c = ctx({ catalog: { products: { [codeProductsKey("code1")]: [product("p1", 249.5), product("p2", 1.1)] }, categories: [] } });
    expect(draw(node, c)).toContain("Product p1|24950|slug-p1|2");
    expect(toMinorUnits(1.1)).toBe(110);
    expect(toMinorUnits(19.99)).toBe(1999);
    expect(toMinorUnits(-2.5)).toBe(-250);
  });

  it("renders nothing for a product id the store did not return", () => {
    const node = codeNode(`[{{ section.settings.pick.title }}]{% if section.settings.pick == blank %}none{% endif %}[{{ section.settings.picks.size }}]`, {
      settings: { pick: "foreign", picks: ["foreign", "p1"] },
    });
    const c = ctx({ catalog: { products: { [codeProductsKey("code1")]: [product("p1", 10)] }, categories: [] } });
    expect(draw(node, c)).toContain("[]none[1]");
  });

  it("resolves a collection only when it is one of the store's categories", () => {
    const node = codeNode(`{{ section.settings.shelf.title }}:{% for p in section.settings.shelf.products %}{{ p.id }},{% endfor %}`, { settings: { shelf: "c1" } });
    const products = { [codeCollectionKey("code1", "c1")]: [product("p3", 5)] };
    const mine = ctx({ catalog: { products, categories: [{ id: "c1", key: "c1", name: "Mugs", href: "/products?category=c1", image: null }] } });
    expect(draw(node, mine)).toContain("Mugs:p3,");
    expect(draw(node, ctx({ catalog: { products, categories: [] } }))).toBe(`<div data-node-id="code1" class="code-node">:</div>`);
  });

  it("gets the list card's product inside a product list", () => {
    const list = { id: "list", type: "productList", props: { source: "newest", limit: 2 }, children: [codeNode(`<i>{{ product.title }}={{ product.price }}</i>`)] } as ComponentNode;
    const html = draw(list, ctx({ catalog: { products: { list: [product("p1", 3), product("p2", 4)] }, categories: [] } }));
    expect(html).toContain("<i>Product p1=300</i>");
    expect(html).toContain("<i>Product p2=400</i>");
  });

  it("draws nothing and logs one line without the template on a render error", () => {
    const html = draw(codeNode(`{% if %}secret-template{% endif %}`), ctx());
    expect(html).toBe("");
    expect(warn).toHaveBeenCalledTimes(1);
    const line = String(warn.mock.calls[0]?.[0]);
    expect(line).toBe("[code-section] render failed store=store-a node=code1 kind=parse");
    expect(line).not.toContain("secret-template");
  });

  it("draws nothing when the switch is off, on a pass-through route or another page type", () => {
    const node = codeNode(source);
    expect(draw(node, ctx({ codeSections: { ...CODE_ON, enabled: false } }))).toBe("");
    expect(draw(node, ctx({ codeSections: { ...CODE_ON, passThrough: true } }))).toBe("");
    expect(draw(node, ctx({ codeSections: { ...CODE_ON, pageType: "chrome" } }))).toBe("");
    expect(draw(node, ctx({ codeSections: { ...CODE_ON, pageType: "catalog" } }))).toContain("<h2>Offer</h2>");
    expect(draw(node, ctx({ codeSections: { ...CODE_ON, pageType: "product" } }))).toContain("<h2>Offer</h2>");
    expect(draw(node, ctx({ codeSections: undefined }))).toBe("");
    // Wrong API version or no source: nothing.
    expect(draw(codeNode(source, { apiVersion: 2 }), ctx())).toBe("");
    expect(draw(codeNode("", {}), ctx())).toBe("");
  });

  it("shows a still box in the editor canvas and nothing on a public page without the server renderer", () => {
    const edit = draw(codeNode(source), ctx({ mode: "edit", renderCodeNode: undefined }));
    expect(edit).toContain("Code section, preview coming soon");
    expect(edit).not.toContain("Offer");
    expect(draw(codeNode(source), ctx({ renderCodeNode: undefined }))).toBe("");
  });

  it("caches per store and never in a preview", () => {
    const node = codeNode(source);
    draw(node, ctx());
    draw(node, ctx());
    expect(codeRenderCacheSize()).toBe(1);
    draw(node, ctx({ codeSections: { ...CODE_ON, storeId: "store-b" } }));
    expect(codeRenderCacheSize()).toBe(2);
    clearCodeRenderCache();
    draw(node, ctx({ codeSections: { ...CODE_ON, preview: true } }));
    expect(codeRenderCacheSize()).toBe(0);
  });
});

describe("a code product card on the /products catalog (F-119b)", () => {
  const card = codeNode(
    `<a href="{{ product.url }}">{{ product.title }}</a><button data-tl-action="add-to-cart" data-tl-product="{{ product.id }}">Add</button><i>{{ section.settings.pick.title }}</i>`,
    { settings: { pick: "p9" }, css: "a{color:red}" },
  );
  const homeList = { id: "home-list", type: "productList", props: { source: "featured", limit: 4 }, children: [card] } as ComponentNode;
  const instance = productCatalogSection([{ slug: "home", isHome: true, name: "Home", seo: {}, content: { sections: [section([homeList])] } } as never])!;
  const cs = { ...CODE_ON, pageType: "catalog" };
  const rows = Array.from({ length: MAX_LIST_LIMIT }, (_, i) => product(`r${i}`, i + 1));
  const catalogCtx = () => ctx({ codeSections: cs, catalog: { products: { [CATALOG_LIST_ID]: rows, [codeProductsKey("code1")]: [product("p9", 9)] }, categories: [] } });
  const page = (c: RenderContext) => renderToStaticMarkup(<SectionRenderer instance={instance} registry={storeSectionRegistry} ctx={c} />);

  it("draws every row's product with its CSS and its picks", () => {
    const html = page(catalogCtx());
    expect(html.match(/class="code-node"/g)).toHaveLength(MAX_LIST_LIMIT);
    expect(html).toContain('<button type="button" data-tl-action="add-to-cart" data-tl-product="r23">Add</button><i>Product p9</i>');
    expect(codePageCss([instance], cs)).toContain('[data-node-id="code1"] a');
  });

  it("loads only the code card's picks, not the list again, and nothing for a card without code", () => {
    const queries = (i: SectionInstance) => collectCatalogQueries(codeNodesSection(i), storeSectionRegistry, { codeSections: true });
    expect(Object.keys(queries(instance))).toEqual([codeProductsKey("code1")]);
    expect(codeNodesSection(section([{ ...homeList, children: [{ id: "t", type: "text", props: {}, children: [] } as ComponentNode] }]))).toEqual([]);
  });

  it("is drawn once per product, then comes from the cache", () => {
    const first = page(catalogCtx());
    expect(codeRenderCacheSize()).toBe(MAX_LIST_LIMIT);
    expect(page(catalogCtx())).toBe(first);
    expect(codeRenderCacheSize()).toBe(MAX_LIST_LIMIT);
  });
});

describe("menu and shop contact (F-119b)", () => {
  const source =
    "{% for l in menu.links %}[{{ l.title }}|{{ l.url }}|{{ l.active }}]{% endfor %}" +
    "{{ shop.description }}|{{ shop.phone }}|{{ shop.email }}|{% if shop.whatsapp %}wa{% else %}none{% endif %}{% for s in store.social %}|{{ s.platform }}={{ s.url }}{% endfor %}";
  const over: Partial<RenderContext> = {
    pages: [
      { name: "About", href: "/about", isHome: false },
      { name: "Home", href: "/", isHome: true },
    ],
    store: {
      name: "Store",
      url: "https://x.tallaby.com",
      description: "Mugs <b>",
      contact: { phone: "0100", email: "a@b.c", whatsapp: "  " },
      social: [{ platform: "instagram", url: "https://www.instagram.com/x" }],
    },
  };

  it("lists the nav pages home first, in the page language, and the public contact", () => {
    expect(draw(codeNode(source), ctx(over))).toContain(
      "[Home|/en|false][About|/en/about|false]Mugs &lt;b&gt;|0100|a@b.c|none|instagram=https://www.instagram.com/x",
    );
    expect(draw(codeNode(source), ctx({ ...over, locale: "ar", dir: "rtl" }))).toContain("[Home|/|false][About|/about|false]");
  });

  it("gives contact links, social icons and payment methods, escaped and cleaned like the rest (F-121)", () => {
    const links =
      "{{ shop.phone_url }}|{{ shop.email_url }}|{{ shop.whatsapp_url }}|{{ shop.whatsapp_number }}" +
      "{% for s in shop.social %}|{{ s.name }}{{ s.icon }}{% endfor %}{% for m in shop.payment_methods %}|{{ m.type }}:{{ m.name }}:{{ m.image }}:{{ m.is_card }}{{ m.icon }}{% endfor %}";
    const store = {
      name: "Store",
      url: "https://x.tallaby.com",
      contact: { phone: "0100 123 4568", email: 'a"><script>@b.c', whatsapp: null },
      social: [
        { platform: "instagram", url: "https://www.instagram.com/x" },
        { platform: "<b>other</b>", url: "https://other.example/x" },
      ],
      paymentMethods: [{ key: "visa" }, { key: "cash_on_delivery" }, { key: "mystery", label: "<img src=x onerror=alert(1)>" }, { key: "nameless" }],
    };
    const html = draw(codeNode(links), ctx({ store }));
    expect(html).toContain("tel:+201001234568|mailto:a\"&gt;&lt;script&gt;@b.c|https://wa.me/201001234568|01001234568|Instagram<svg");
    expect(html).toContain("|&lt;b&gt;other&lt;/b&gt;|visa:Visa:/icons/payments/visa.svg:true|cash_on_delivery:Cash on delivery::false<svg");
    expect(html).toContain("|mystery:&lt;img src=x onerror=alert(1)&gt;::false<svg");
    expect(html).not.toContain("nameless");
    expect(html).not.toMatch(/<script|<img|<b>/);
    expect(draw(codeNode(links), ctx())).toBe('<div data-node-id="code1" class="code-node">|||</div>');
  });

  it("shows a logo stored as a path of the seller's media, as the store's own header does", () => {
    const html = draw(codeNode("{{ shop.logo | image_url }}"), ctx({ store: { name: "S", url: "https://s.tallaby.com", logoUrl: "logos/a.png" }, imageUrl: (src) => (src ? `https://cdn.example.com/${src}` : null) }));
    expect(html).toContain("https://cdn.example.com/logos/a.png");
  });

  it("is empty for a store with none of it", () => {
    expect(draw(codeNode(source), ctx())).toBe('<div data-node-id="code1" class="code-node">|||none</div>');
  });
});

describe("code node data", () => {
  it("adds its picks to the page's up-front queries only when asked", () => {
    const node = codeNode("x", { settings: { pick: "p1", picks: ["p2", "p1", "bad id!"], shelf: "c1" } });
    expect(nodeCodeCatalogQueries(node)).toEqual({
      [codeProductsKey("code1")]: { kind: "products", source: "selected", productIds: ["p1", "p2"], sort: "default", limit: 2 },
      [codeCollectionKey("code1", "c1")]: { kind: "products", source: "category", categoryId: "c1", sort: "default", limit: 24 },
      "code1~categories": { kind: "categories", limit: 1000 },
    });
    const sections = [section([node])];
    expect(collectCatalogQueries(sections, storeSectionRegistry)).toEqual({});
    expect(Object.keys(collectCatalogQueries(sections, storeSectionRegistry, { codeSections: true }))).toHaveLength(3);
  });
});

describe("lists with a source", () => {
  const list = (id: string, type = "product_list") => ({ id, type, label: "L" });
  const lists = (defs: object[], settings: Record<string, unknown>, source = "x", id = "code1") => codeNode(source, { schema: { name: "Lists", settings: defs }, settings, blocks: [] }, id);

  it("asks for what the Drag & Drop list with the same choice asks for, once per different query", () => {
    const lead = { source: "best-sellers", limit: 1 };
    const rest = { source: "best-sellers", limit: 4, offset: 1 };
    const node = lists([list("a"), list("b"), list("c"), list("d")], { a: lead, b: rest, c: { ...lead }, d: { source: "category", category_index: 2, sort: "rating" } });
    const dnd = (props: object) => nodeCatalogQuery({ id: "n", type: "productList", props, children: [] } as unknown as ComponentNode);
    expect(Object.values(nodeCodeCatalogQueries(node))).toEqual([dnd(lead), dnd(rest), dnd({ source: "category", categoryIndex: 2, sort: "rating" })]);
    // "Related" reads the page's product, else it is the newest, as in Drag & Drop.
    const related = lists([list("a")], { a: { source: "related", limit: 2 } });
    const page = { id: "p1", category: { id: "c9", name: "C" } } as never;
    expect(Object.values(nodeCodeCatalogQueries(related, { product: page }))).toEqual([{ kind: "products", source: "related", relatedTo: { productId: "p1", categoryId: "c9" }, sort: "default", limit: 2 }]);
    expect(Object.values(collectCatalogQueries([section([related])], storeSectionRegistry, { codeSections: true, product: page }))[0]).toMatchObject({ source: "related" });
    expect(Object.values(nodeCodeCatalogQueries(related))).toEqual([{ kind: "products", source: "newest", sort: "default", limit: 2 }]);
  });

  it("caps the queries of one node, loads the store's categories once and its posts once", () => {
    const defs = Array.from({ length: 12 }, (_, i) => list(`l${i}`));
    const many = lists(defs, Object.fromEntries(defs.map((d, i) => [d.id, { source: "newest", limit: i + 1 }])));
    expect(Object.keys(nodeCodeCatalogQueries(many))).toHaveLength(MAX_CODE_SOURCES);
    const shelves = lists([list("a", "collection_list"), list("b", "collection_list")], { a: { source: "all", limit: 4 }, b: { source: "all", limit: 3, offset: 4 } });
    expect(nodeCodeCatalogQueries(shelves)).toEqual({ "code1~categories": { kind: "categories", limit: 7 } });
    const posts = lists([list("a", "article_list"), list("b", "article_list")], { a: { source: "newest", limit: 1 }, b: { source: "newest", limit: 3, offset: 1 } });
    expect(collectContentQueries([section([posts])], storeSectionRegistry, { codeSections: true })).toEqual({ [codeArticlesKey("code1")]: { collection: "blog", limit: 4 } });
    expect(collectContentQueries([section([posts])], storeSectionRegistry)).toEqual({});
  });

  it("draws only what the host loaded for this very source", () => {
    const value = { source: "newest", limit: 2, offset: 1 };
    const node = lists([list("a")], { a: value }, "{% for product in section.settings.a %}[{{ product.title }}|{{ product.discount_percent }}|{{ product.has_options }}|{{ product.trending }}]{% endfor %}");
    const [key] = Object.keys(nodeCodeCatalogQueries(node));
    const rows = [product("p1", 10), product("p2", 75, { compareAtPrice: 100, trending: true }), product("p3", 10, { hasOptions: true }), product("p4", 10)];
    expect(draw(node, ctx({ catalog: { products: { [key!]: rows }, categories: [] } }))).toContain("[Product p2|25|false|true][Product p3||true|false]</div>");
    expect(draw(node, ctx({ catalog: { products: { other: rows }, categories: [] } }))).toBe("");
  });

  it("draws categories and posts in the page's language, and a change of them is not served from the cache", () => {
    const node = lists(
      [list("a", "collection_list"), list("b", "article_list")],
      { a: { source: "children", parent: "c1", limit: 5 }, b: { source: "newest", limit: 1 } },
      "{% for c in section.settings.a %}[{{ c.title }}|{{ c.url }}|{{ c.products_count }}]{% endfor %}{% for article in section.settings.b %}({{ article.title }}|{{ article.url }}|{{ article.date }}|{{ article.image.src }}|{{ article.excerpt }}){% endfor %}",
    );
    const category = (id: string, parentKey: string | null) => ({ id, key: id, name: `Cat ${id}`, href: `/products?category=${id}`, image: null, productCount: 3, parentKey });
    const over = (title: string) =>
      ctx({
        catalog: { products: {}, categories: [category("c1", null), category("c2", "c1"), category("c3", null)] },
        content: { items: { [codeArticlesKey("code1")]: [{ id: "b1", title, href: "/blog/b1", publishedAt: "2026-11-01T00:00:00Z", image: "b1.jpg", excerpt: "<i>" }] } },
        formatDate: () => "1 November",
      });
    expect(draw(node, over("Post"))).toContain("[Cat c2|/en/products?category=c2|3](Post|/en/blog/b1|1 November|b1.jpg|&lt;i&gt;)");
    expect(draw(node, over("New title"))).toContain("(New title|");
  });

  it("draws the store's currency symbol, through the cleaner", () => {
    const icon = '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Saudi riyal" width="1em" height="1em" viewBox="0 0 24 24" style="display:inline-block;vertical-align:-0.125em"><path d="M4 16"/></svg>';
    const html = draw(codeNode("{{ 5000 | money_with_symbol }}"), ctx({ codeSections: { ...CODE_ON, currency: "SAR", currencyIcon: icon } }));
    expect(html).toContain('50 <svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Saudi riyal" width="1em" height="1em" viewBox="0 0 24 24" style="display: inline-block; vertical-align: -0.125em"><path d="M4 16"></path></svg>');
  });
});

describe("code node URLs follow the page language", () => {
  const LINKS =
    "{{ routes.root_url }}|{{ routes.collections_url }}|{{ routes.cart_url }}|{{ routes.search_url }}|{{ section.settings.pick.url }}|{{ section.settings.shelf.url }}|{{ section.settings.link }}|{{ section.settings.away }}";
  const schema = {
    ...SCHEMA,
    settings: [...SCHEMA.settings, { id: "link", type: "url", label: "Link" }, { id: "away", type: "url", label: "Away" }],
  };
  const node = codeNode(`<p>${LINKS}</p>`, { schema, settings: { pick: "p1", shelf: "c1", link: "/pages/about", away: "https://x.example/a" } });
  const catalog = {
    products: { [codeProductsKey("code1")]: [product("p1", 10)], [codeCollectionKey("code1", "c1")]: [] },
    categories: [{ id: "c1", key: "shoes", name: "Shoes", href: "/products?category=shoes", image: null }],
  } as unknown as RenderContext["catalog"];
  const linksOf = (locale: "ar" | "en", defaultLocale?: "ar" | "en") =>
    /<p>([^<]*)<\/p>/.exec(draw(node, ctx({ locale, dir: locale === "ar" ? "rtl" : "ltr", catalog, codeSections: { ...CODE_ON, defaultLocale } })))?.[1]?.split("|");

  it("prefixes /en on the English page of an Arabic-default store", () => {
    expect(linksOf("en", "ar")).toEqual([
      "/en", "/en/products", "/en/cart", "/en/products", "/en/products/slug-p1", "/en/products?category=shoes", "/en/pages/about", "https://x.example/a",
    ]);
    // No defaultLocale is an Arabic-default store, as the storefront's routing.
    expect(linksOf("en")).toEqual(linksOf("en", "ar"));
  });

  it("keeps the default language unprefixed", () => {
    expect(linksOf("ar", "ar")).toEqual(["/", "/products", "/cart", "/products", "/products/slug-p1", "/products?category=shoes", "/pages/about", "https://x.example/a"]);
    expect(linksOf("en", "en")).toEqual(linksOf("ar", "ar"));
  });

  it("prefixes /ar on the Arabic page of an English-default store", () => {
    expect(linksOf("ar", "en")?.slice(0, 4)).toEqual(["/ar", "/ar/products", "/ar/cart", "/ar/products"]);
  });

  it("leaves links that already name a language, or point elsewhere, alone", () => {
    expect(localizeCodePath("/en/products", "/en")).toBe("/en/products");
    expect(localizeCodePath("/ar", "/en")).toBe("/ar");
    expect(localizeCodePath("//evil.example/x", "/en")).toBe("//evil.example/x");
    expect(localizeCodePath("#top", "/en")).toBe("#top");
    expect(localizeCodePath("mailto:a@b.c", "/en")).toBe("mailto:a@b.c");
    expect(localizeCodePath("/arabic", "/en")).toBe("/en/arabic");
    expect(codeLocalePrefix("en", null)).toBe("/en");
    expect(codeLocalePrefix("ar", "en")).toBe("/ar");
  });
});

describe("code CSS", () => {
  const styled = section(
    [
      { id: "box", type: "div", props: {}, children: [], customCss: ".x{color:red}" } as ComponentNode,
      codeNode("<p>hi</p>", { css: "p{color:blue}@keyframes spin{to{opacity:0}}.p{animation:spin 1s}" }),
      { id: "bad id", type: "div", props: {}, children: [], customCss: "a{color:green}" } as ComponentNode,
    ],
    { customCss: "h2{margin:0}" },
  );

  it("scopes section, element and code node CSS into the page style block", () => {
    const css = codePageCss([styled], CODE_ON);
    expect(css).toContain(`.${SITE_ROOT_CLASS} [data-section-id="s1"] h2`);
    expect(css).toContain(`.${SITE_ROOT_CLASS} [data-node-id="box"] .x`);
    expect(css).toContain(`.${SITE_ROOT_CLASS} [data-node-id="code1"] p`);
    expect(css).toContain("ccode1-spin");
    expect(css).not.toContain("green");
    const html = renderToStaticMarkup(<PageStyles sections={[styled]} extraCss={css} />);
    expect(html).toContain(`.${SITE_ROOT_CLASS} [data-node-id="box"] .x`);
  });

  it("adds no CSS when code sections are off or on a pass-through route", () => {
    expect(codePageCss([styled], { ...CODE_ON, enabled: false })).toBe("");
    expect(codePageCss([styled], { ...CODE_ON, passThrough: true })).toBe("");
    expect(codePageCss([styled], undefined)).toBe("");
    // Custom CSS still applies on a page type that draws no code, but the code node's own CSS doesn't.
    const other = codePageCss([styled], { ...CODE_ON, pageType: "chrome" });
    expect(other).toContain(`[data-node-id="box"]`);
    expect(other).not.toContain(`[data-node-id="code1"]`);
  });

  it("leaves a page with no code and no custom CSS unchanged", () => {
    const plain = section([{ id: "t", type: "text", props: { text: "Hello" }, style: { color: "brand" }, children: [] } as ComponentNode]);
    expect(codePageCss([plain], CODE_ON)).toBe("");
    const before = renderToStaticMarkup(<PageStyles sections={[plain]} />);
    expect(renderToStaticMarkup(<PageStyles sections={[plain]} extraCss={codePageCss([plain], CODE_ON)} />)).toBe(before);
    expect(before).toContain(collectPageCss([plain]).slice(0, 20));
    const base = ctx({ codeSections: undefined, renderCodeNode: undefined });
    const page = (c: RenderContext) => renderToStaticMarkup(<SectionRenderer instance={plain} registry={storeSectionRegistry} ctx={c} />);
    expect(page(ctx())).toBe(page(base));
  });
});
