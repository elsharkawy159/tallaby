import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";
import type { ComponentNode, SectionInstance } from "../config/schema";
import { DEMO_PRODUCT } from "../core/demo-product";
import type { RenderContext } from "../core/types";
import { SectionRenderer } from "../render/render";
import { storeSectionRegistry } from "../sections";
import { checkLiquidSource } from "./liquid.server";
import { clearCodeRenderCache, codePageCss, readThemePage, renderCodeNode } from "./render-code.server";
import { PAGE_ELEMENT_TYPES, STORE_ELEMENT_TYPES, neededPageParts, pageElementKinds } from "./store-elements";

const PRODUCT = { ...DEMO_PRODUCT, id: "p1" };
const context = (over: Partial<RenderContext> = {}, snippets: Record<string, string> | null = {}): RenderContext =>
  ({
    mode: "public",
    locale: "en",
    dir: "ltr",
    store: { name: "Glow", url: "https://glow.tallaby.com" },
    pages: [],
    catalog: { products: {}, categories: [] },
    Link: ({ href, children }) => <a href={href}>{children}</a>,
    imageUrl: (src) => src ?? null,
    formatPrice: (n) => `${n} EGP`,
    codeSections: { enabled: true, storeId: "s1", pageType: "page", passThrough: false, currency: "EGP", ...(snippets && { snippets: new Map(Object.entries(snippets)) }) },
    renderCodeNode,
    renderPagePart: (type) => <b>{type}</b>,
    ...over,
  }) as RenderContext;
const productPage = (over: Partial<RenderContext> = {}, snippets?: Record<string, string> | null) =>
  context({ templatePage: "product", product: PRODUCT, renderProductBuyBox: (_p, props) => <form data-props={JSON.stringify(props)}>BUY</form>, ...over }, snippets);

const code = (source: string, id = "n1"): ComponentNode => ({
  id,
  type: "code",
  props: { apiVersion: 1, source, css: "", schema: { name: "X", settings: [], blocks: [], presets: [] }, settings: {}, blocks: [] },
  children: [],
});
const section = (source: string, id = "n1", over: Partial<SectionInstance> = {}): SectionInstance => ({ id: `s-${id}`, sectionId: "custom-section", version: 1, props: {}, componentTree: [code(source, id)], ...over });
const draw = (ctx: RenderContext, ...sections: SectionInstance[]) =>
  renderToStaticMarkup(
    <>
      {sections.map((s) => (
        <SectionRenderer key={s.id} instance={s} registry={storeSectionRegistry} ctx={ctx} />
      ))}
    </>,
  );

const BUY = "{% store_element 'product_buy_box', add_label: 'Get it', buy_now: false, class: 'buy' %}";
const PAGE = { style: { hidden: true } } as Partial<SectionInstance>;

beforeEach(clearCodeRenderCache);

describe("parts of a shop page in theme files", () => {
  it("are for theme files only: other code can't save or draw one", () => {
    expect(checkLiquidSource(BUY).map((i) => i.code)).toEqual(["element_unknown"]);
    expect(checkLiquidSource(BUY, new Set())).toEqual([]);
    expect(draw(productPage({}, null), section(BUY))).not.toContain("BUY");
    expect(STORE_ELEMENT_TYPES.filter((type) => (PAGE_ELEMENT_TYPES as string[]).includes(type))).toEqual([]);
  });

  it("checks their arguments like any element's", () => {
    const codes = (source: string) => checkLiquidSource(source, new Set()).map((i) => `${i.code} ${Object.values(i.params ?? {}).join(" ")}`);
    expect(codes("{% store_element 'product_buy_box', style: 'neon' %}")).toEqual(["element_arg product_buy_box style"]);
    expect(codes("{% store_element 'cart', total: 5 %}")).toEqual(["element_arg cart total"]);
  });

  it("draw the host's buy box, with the theme's words and class", () => {
    const html = draw(productPage(), section(BUY));
    expect(html).toContain('data-page-part="product_buy_box" class="min-w-0 empty:hidden buy"');
    expect(html).toContain("BUY</form>");
    expect(html).toContain("&quot;addLabel&quot;:&quot;Get it&quot;,&quot;buyNow&quot;:false");
  });

  it("draw from a snippet too", () => {
    const ctx = productPage({}, { buy: BUY });
    expect(draw(ctx, section("{% render 'buy' %}"))).toContain("BUY</form>");
  });

  it("draw once per page, however often they are asked for", () => {
    expect(draw(productPage(), section(BUY), section(BUY, "n2")).match(/BUY<\/form>/g)).toHaveLength(1);
  });

  it("draw on their own page only", () => {
    for (const type of PAGE_ELEMENT_TYPES) {
      const source = `{% store_element '${type}' %}`;
      expect(draw(context({ product: PRODUCT }), section(source)), type).not.toContain("data-page-part");
      const other = pageElementKinds(type).includes("cart") ? "blog" : "cart";
      expect(draw(context({ templatePage: other, product: PRODUCT }), section(source)), type).not.toContain("data-page-part");
    }
    for (const type of ["catalog", "cart", "blog_posts", "article", "login_form", "account"] as const) {
      for (const kind of pageElementKinds(type)) expect(draw(context({ templatePage: kind }), section(`{% store_element '${type}' %}`)), `${type} ${kind}`).toContain(`<b>${type}</b>`);
    }
  });
});

describe("readThemePage", () => {
  const placed = (ctx: RenderContext, ...sections: SectionInstance[]) => [...readThemePage(sections, ctx, "ar").parts];

  it("reads what the finished sections hold", () => {
    expect(placed(productPage(), section(`<div>${BUY}</div>{% store_element 'product_offers' %}`))).toEqual(["product_buy_box", "product_offers"]);
    expect(placed(productPage({}, { buy: BUY }), section("{% render 'buy' %}"))).toEqual(["product_buy_box"]);
  });

  it("leaves out what a shopper wouldn't get: an `if`, an error, a wrong place, a hidden section", () => {
    expect(placed(productPage(), section(`{% if false %}${BUY}{% endif %}`))).toEqual([]);
    expect(placed(productPage(), section(`${BUY}{{ 1 | nope }}`))).toEqual([]);
    expect(placed(productPage(), section(`<p>${BUY}</p>`))).toEqual([]);
    expect(placed(productPage(), section(BUY, "n1", PAGE))).toEqual([]);
    expect(placed(productPage(), section(BUY, "n1", { breakpointStyles: { mobile: { hidden: true } } } as Partial<SectionInstance>))).toEqual([]);
    expect(placed(productPage({}, null), section(BUY))).toEqual([]);
  });

  it("tells a page that shows nothing", () => {
    const visible = (source: string) => readThemePage([section(source)], context({ templatePage: "not-found" }), "ar").visible;
    expect(visible("<h1>Gone</h1>")).toBe(true);
    expect(visible('<img src="https://a.b/c.jpg" alt="">')).toBe(true);
    expect(visible("<div></div>")).toBe(false);
    expect(visible("{{ 1 | nope }}")).toBe(false);
  });

  it("gives the page's own words to Liquid, escaped, and only there", () => {
    const words = section("<h1>{{ page.title }}</h1><i>{{ page.tags | join: '+' }}</i>{{ request.page_type }}");
    const pageInfo = { title: "Tips <b>&", tags: ["a", "b"] };
    expect(draw(context({ templatePage: "article", pageInfo }), words)).toContain("<h1>Tips &lt;b&gt;&amp;</h1><i>a+b</i>article");
    expect(draw(context(), words)).toContain("<h1></h1><i></i>page");
  });

  it("doesn't use up the page's one buy box", () => {
    const ctx = productPage();
    const page = section(BUY);
    expect(placed(ctx, page)).toEqual(["product_buy_box"]);
    expect(draw(ctx, page)).toContain("BUY</form>");
  });
});

it("knows what each page can't be without", () => {
  expect(neededPageParts("product")).toEqual(["product_price", "product_buy_box"]);
  expect(neededPageParts("product", { hasOptions: true })).toContain("product_options");
  expect((["collection", "search", "cart", "blog", "article", "login", "account"] as const).map((kind) => neededPageParts(kind).join())).toEqual(["catalog", "catalog", "cart", "blog_posts", "article", "login_form", "account"]);
  expect(neededPageParts("not-found")).toEqual([]);
});

describe("snippets on the storefront", () => {
  it("are part of the output's cache key", () => {
    const page = section("{% render 'hi' %}");
    expect(draw(productPage({}, { hi: "<p>one</p>" }), page)).toContain("one");
    expect(draw(productPage({}, { hi: "<p>two</p>" }), page)).toContain("two");
  });
});

describe("the theme's words, settings and stylesheet", () => {
  const theme = {
    words: { ar: { "cart.empty": "السلة فارغة", "cart.go": "تسوّق" }, en: { "cart.empty": "Empty" } },
    settings: { schema: [{ name: "Cards", settings: [{ type: "checkbox", id: "badge", label: "Badge", default: true }] }], values: {} },
    css: ".card { color: red }",
  };
  const themed = (over: Partial<RenderContext> = {}, files: object = theme) => {
    const ctx = productPage(over);
    return { ...ctx, codeSections: { ...ctx.codeSections!, defaultLocale: "ar", theme: files } } as RenderContext;
  };

  it("reach every file: a missing word is the main language's", () => {
    const words = section("<p>{{ 'cart.empty' | t }}|{{ 'cart.go' | t }}|{{ 'cart.nope' | t }}|{{ settings.badge }}</p>");
    expect(draw(themed(), words)).toContain("<p>Empty|تسوّق|");
    expect(draw(themed(), words)).toContain("|true</p>");
    expect(draw(themed({ locale: "ar", dir: "rtl" }), words)).toContain("<p>السلة فارغة|تسوّق|");
  });

  it("change what is drawn at once", () => {
    const words = section("<p>{{ 'cart.empty' | t }} {{ settings.badge }}</p>");
    expect(draw(themed(), words)).toContain("Empty true");
    expect(draw(themed({}, { ...theme, words: { ar: {}, en: { "cart.empty": "Nothing yet" } }, settings: { ...theme.settings, values: { badge: false } } }), words)).toContain("Nothing yet false");
  });

  it("style only a page that uses the theme's files, before the section's own CSS", () => {
    const file = section("<p></p>");
    const node = file.componentTree![0]!;
    const own = { ...file, componentTree: [{ ...node, props: { ...node.props, file: "x", css: ".card { color: blue }" } }] };
    const css = codePageCss([own], themed().codeSections);
    expect(css.indexOf("red")).toBeGreaterThan(-1);
    expect(css.indexOf("red")).toBeLessThan(css.indexOf("blue"));
    expect(codePageCss([file], themed().codeSections)).not.toContain("red");
  });
});
