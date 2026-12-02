/** Sections that show store records, as code: the same records, texts, links and photos as the renderer's (ROADMAP F-121). */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ComponentNode, SectionInstance } from "../../config/schema";
import { resolveSectionForLocale } from "../../core/locale";
import { collectCatalogQueries, collectContentQueries } from "../../core/registry";
import { DESIGNS, instantiateDesign } from "../../designs";
import { isDataList, walkNodes } from "../../elements/data";
import { renderElementTree } from "../../elements/render";
import { storeSectionRegistry } from "../../sections";
import { codeNodeFromFile } from "../code-node.server";
import { cardButtons, formatDate, formatPrice, sampleCatalog, sampleContent } from "../import/sample-store.test-lib";
import { joinSectionFile } from "../section-file";
import { treeToCode } from "./index";
import { drawCode, storeContext } from "./store.test-lib";

const context = (instance: SectionInstance, locale: "ar" | "en", empty = false) => ({
  ...storeContext(locale),
  ...cardButtons(locale),
  formatPrice: formatPrice(locale),
  formatDate: formatDate(locale),
  catalog: sampleCatalog(collectCatalogQueries([instance], storeSectionRegistry), locale, empty),
  content: sampleContent(collectContentQueries([instance], storeSectionRegistry), locale, empty),
});

/** What a visitor reads and clicks, in order. The storefront's English links start with /en when Arabic is the default. */
const content = (raw: string) => {
  const html = raw.replaceAll("&#x27;", "'").replaceAll("&quot;", '"');
  return {
    text: html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(),
    links: [...html.matchAll(/<a [^>]*?href="([^"]*)"/g)].map((m) => m[1]!.replace(/^\/en(?=\/|$)/, "") || "/"),
    images: [...html.matchAll(/<img [^>]*?src="([^"]*)"[^>]*?alt="([^"]*)"/g)].map((m) => `${m[1]} ${m[2]}`),
  };
};

const before = (instance: SectionInstance, locale: "ar" | "en", empty = false) =>
  renderToStaticMarkup(<>{renderElementTree(resolveSectionForLocale(instance, locale, "ar").componentTree, context(instance, locale, empty))}</>);

const node = (type: string, props: Record<string, unknown> = {}, children: ComponentNode[] = [], extra: object = {}) =>
  ({ id: `n-${type}-${JSON.stringify(props).replace(/[^a-z0-9]/gi, "").slice(0, 40)}`, type, props, children, ...extra }) as ComponentNode;
const section = (children: ComponentNode[]): SectionInstance => ({ id: "s1", sectionId: "custom-section", version: 1, props: {}, componentTree: [{ id: "n-root", type: "section", props: { label: "Shop" }, children }] });
const convert = (instance: SectionInstance) => treeToCode(instance, { defaultLocale: "ar" });
const code = (instance: SectionInstance) => {
  const result = convert(instance);
  if (!result.ok) throw new Error(result.blockers.join());
  return result.props;
};
const title = node("text", { bind: "title", text: "Demo" });

const withLists = DESIGNS.map((design) => ({ design, instance: instantiateDesign(design, { id: "s1", defaultLocale: "ar" }) })).filter(({ instance }) => {
  let lists = 0;
  walkNodes(instance.componentTree, (n) => void (lists += isDataList(n.type) ? 1 : 0));
  return lists > 0;
});

describe("lists as code", () => {
  it("shows the same records, and hides the section in an empty store as the renderer does", () => {
    let converted = 0;
    for (const { design, instance } of withLists) {
      const result = convert(instance);
      // A header is converted with the store's options (`chromeToCode`).
      if (!result.ok || design.category === "headers") continue;
      converted++;
      const { source, css = "", schema, settings } = result.props;
      const saved = codeNodeFromFile(joinSectionFile({ source, css, schema }), { settings, blocks: [] });
      expect(saved.issues, design.id).toEqual([]);
      for (const locale of ["ar", "en"] as const) {
        const ctx = context(instance, locale);
        const after = drawCode(saved.props, ctx);
        expect(after.cssIssues, design.id).toEqual([]);
        const seen = content(before(instance, locale));
        expect(seen.text, design.id).not.toBe("");
        expect(content(after.html), `${design.id} ${locale}`).toEqual(seen);
        expect(content(drawCode(saved.props, ctx, true).html), `${design.id} ${locale}, empty store`).toEqual(content(before(instance, locale, true)));
      }
    }
    expect(converted).toBeGreaterThanOrEqual(65);
  }, 120_000);

  it("writes the card once, in a loop over a setting that says which records", () => {
    const props = code(section([node("productList", { source: "best-sellers", sort: "price-asc", limit: 4, offset: 1, label: "الأفضل", translations: { en: { label: "Best" } } }, [title])]));
    expect(props.source).toContain("{% for product in section.settings.products %}");
    expect(props.source.match(/product\.title/g)).toHaveLength(1);
    const value = { source: "best-sellers", limit: 4, offset: 1, sort: "price-asc" };
    expect(props.settings.products).toEqual(value);
    // The file holds it too, so a copied file shows records at once.
    expect(props.schema.settings[0]).toEqual({ type: "product_list", id: "products", label: { ar: "الأفضل", en: "Best" }, default: value });
  });

  it("keeps what a list is set to show", () => {
    const setting = (type: string, props: object) => Object.values(code(section([node(type, { ...props }, [node("text", { bind: type === "categoryList" ? "name" : "title" })])])).settings)[0];
    expect(setting("productList", {})).toEqual({ source: "newest", limit: 8 });
    expect(setting("productList", { source: "category", categoryId: "c2", categoryIndex: 3 })).toEqual({ source: "category", limit: 8, category: "c2" });
    expect(setting("productList", { source: "selected", productIds: ["p2", "p1"] })).toEqual(["p2", "p1"]);
    expect(setting("categoryList", { level: "children", parentCategoryId: "c1", limit: 3 })).toEqual({ source: "children", limit: 3, parent: "c1" });
    expect(setting("categoryList", { categoryIds: ["c3", "c1"], limit: 1 })).toEqual(["c3", "c1"]);
    expect(setting("postList", { offset: 2 })).toEqual({ source: "newest", limit: 3, offset: 2 });
  });

  it("shows hand-picked products and categories in the seller's order", () => {
    const picked = section([
      node("productList", { source: "selected", productIds: ["item-3", "item-1"] }, [title]),
      node("categoryList", { categoryIds: ["c4", "c2"] }, [node("text", { bind: "name", text: "Demo" })]),
    ]);
    expect(content(drawCode(code(picked), context(picked, "en")).html)).toEqual(content(before(picked, "en")));
  });

  it("hides the section without its required records only", () => {
    const list = (optional: boolean) => node("productList", { optional, limit: optional ? 2 : 3 }, [title]);
    expect(code(section([list(false), list(true)])).source).toMatch(/^\{% if section\.settings\.products\.size > 0 %\}\n/);
    expect(code(section([list(false), node("postList", {}, [title])])).source).toMatch(/^\{% if section\.settings\.products\.size > 0 and section\.settings\.articles\.size > 0 %\}\n/);
    expect(code(section([list(true), node("postList", { optional: true }, [title])])).source).toMatch(/^\{% if section\.settings\.products\.size > 0 or section\.settings\.articles\.size > 0 %\}\n/);
  });

  it("gives each card its place in the stagger", () => {
    const { source } = code(section([node("productList", {}, [node("vFlex", {}, [title])])]));
    expect(source).toContain('data-reveal="fade-up" data-reveal-step="{{ forloop.index0 | at_most: 5 }}"');
  });

  it("writes a row with arrows for the store's carousel script, and phones swipe", () => {
    const rail = code(section([node("productList", { rail: true }, [title])]));
    expect(rail.source).toContain("data-rail-wrap");
    expect(rail.source).toMatch(/data-rail data-sf-rail>/);
    expect(rail.source).toContain(`data-rail-step="-1" aria-label="{{ 'previous' | t }}"`);
    const phone = code(section([node("productList", { mobileRail: true }, [title])]));
    expect(phone.source).not.toContain("data-rail");
    expect(phone.css).toContain("scroll-snap-type: x mandatory");
  });

  it("draws every cart button look and the wishlist heart for the store's script, with one text for all of them", () => {
    const cards = section([node("productList", {}, [...["button", "outline", "icon", "text"].map((look) => node("addToCart", { look })), node("wishlistButton")])]);
    const props = code(cards);
    expect(props.source.match(/data-tl-action="add-to-cart" data-tl-product="\{\{ product\.id \}\}"/g)).toHaveLength(4);
    expect(props.source).toContain('data-tl-action="wishlist" data-tl-product="{{ product.id }}"');
    expect(props.schema.settings.filter((s) => s.type === "text")).toHaveLength(1);
    const { html } = drawCode(props, context(cards, "en"));
    expect(html).toContain('data-tl-action="wishlist" data-tl-product="item-1"');
    // Sold out, unless its options are on its own page.
    expect(html).not.toContain('data-tl-action="add-to-cart" data-tl-product="item-4"');
    expect(html).toContain('data-tl-action="add-to-cart" data-tl-product="item-5"');
  });

  it("refuses what it can't show the same", () => {
    const blockers = (...children: ComponentNode[]) => {
      const result = convert(section(children));
      return result.ok ? [] : result.blockers;
    };
    expect(blockers(title)).toEqual(["products"]);
    expect(blockers(node("addToCart"))).toEqual(["products"]);
    expect(blockers(node("productList", { paginate: true }, [title]))).toEqual(["products"]);
    expect(blockers(node("productList", { source: "selected", productIds: ["a", "b"], limit: 1 }, [title]))).toEqual(["products"]);
    expect(blockers(...Array.from({ length: 9 }, (_, i) => node("productList", { limit: i + 1 }, [title])))).toEqual(["tooBig"]);
  });
});
