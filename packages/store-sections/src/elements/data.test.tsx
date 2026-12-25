import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ComponentNode } from "../config/schema";
import { collectCatalogQueries, collectContentQueries, collectFormIds } from "../core/registry";
import { DEMO_PRODUCT } from "../core/demo-product";
import type { CategorySummary, RenderContext } from "../core/types";
import { storeSectionRegistry } from "../sections";
import { customSection } from "../sections/custom";
import { CATALOG_LIST_ID, boundValue, listRecords, nodeCatalogQuery, nodeContentQuery, nodeFormId, productCatalogSection, treeDataNeeds } from "./data";
import { renderElementTree } from "./render";
import { canContain, createNode } from "./tree";

const node = (type: string, props: Record<string, unknown> = {}, children: ComponentNode[] = [], id = type): ComponentNode =>
  ({ id, type, props, children }) as ComponentNode;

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
  ...over,
});

const product = { id: "p1", title: "Earbuds", href: "/products/p1", image: "https://cdn.test/p1.jpg", price: 900, compareAtPrice: 1200 };

describe("data node queries", () => {
  it("builds a product query from checked props", () => {
    expect(nodeCatalogQuery(node("productList", { source: "best-sellers", limit: 99, sort: "nope" }))).toEqual({
      kind: "products",
      source: "best-sellers",
      sort: "default",
      limit: 24,
    });
    expect(nodeCatalogQuery(node("productList", { source: "bogus" }))).toMatchObject({ source: "newest", limit: 8 });
    // A category or hand-picked list without its pick asks for nothing.
    expect(nodeCatalogQuery(node("productList", { source: "category" }))).toBeNull();
    // Or a category by its place in the store (1–8); a picked category wins.
    expect(nodeCatalogQuery(node("productList", { source: "category", categoryIndex: 2 }))).toMatchObject({ source: "category", categoryIndex: 2 });
    expect(nodeCatalogQuery(node("productList", { source: "category", categoryIndex: 9 }))).toBeNull();
    expect(nodeCatalogQuery(node("productList", { source: "category", categoryId: "c1", categoryIndex: 2 }))).not.toHaveProperty("categoryIndex");
    expect(nodeCatalogQuery(node("productList", { source: "selected", productIds: ["bad id!", 3] }))).toBeNull();
    expect(nodeCatalogQuery(node("productList", { source: "selected", productIds: ["p1", "p2"] }))).toMatchObject({ productIds: ["p1", "p2"] });
  });

  it("collects queries per node id from tree sections, with forms and blog posts", () => {
    const tree = [
      node("section", {}, [
        node("productList", { source: "newest", limit: 4 }, [], "list-a"),
        node("postList", { limit: 2, offset: 1 }, [], "posts"),
        node("storeForm", { formId: "f1" }, [], "form"),
      ]),
    ];
    const sections = [{ id: "s1", sectionId: "custom-section", version: 1, props: {}, componentTree: tree }];
    expect(collectCatalogQueries(sections, storeSectionRegistry)).toEqual({ "list-a": { kind: "products", source: "newest", sort: "default", limit: 4 } });
    expect(collectContentQueries(sections, storeSectionRegistry)).toEqual({ posts: { collection: "blog", limit: 3 } });
    expect(collectFormIds(sections, storeSectionRegistry)).toEqual(["f1"]);
    expect(treeDataNeeds(tree).sort()).toEqual(["articles", "forms", "products"]);
    expect(nodeContentQuery(node("text"))).toBeNull();
    expect(nodeFormId(node("storeForm", { formId: "../x" }))).toBeNull();
  });
});

describe("bindings", () => {
  it("fills record fields and skips missing ones", () => {
    const scope = { kind: "productList" as const, record: product };
    const c = ctx();
    expect(boundValue(scope, "price", c)).toBe("EGP 900");
    // The old price is the amount alone (struck through by the renderer); the badge has no minus sign.
    expect(boundValue(scope, "compareAtPrice", c)).toBe("1,200");
    expect(boundValue(scope, "discount", c)).toBe("25% Off");
    expect(boundValue(scope, "discount", { ...c, locale: "ar" })).toBe("خصم 25%");
    expect(boundValue(scope, "compareAtPrice", { ...c, locale: "ar" })).toBe("1,200");
    expect(boundValue({ kind: "productList", record: { ...product, compareAtPrice: null } }, "compareAtPrice", c)).toBeNull();
    expect(boundValue(scope, "nope", c)).toBeNull();
  });

  it("repeats the template per record and keeps placeholders out", () => {
    const list = node("productList", { source: "newest" }, [
      node("vFlex", { label: "Card" }, [
        node("text", { bind: "title", text: "Product name" }),
        node("text", { bind: "compareAtPrice", text: "was" }),
        node("addToCart"),
      ]),
    ]);
    const html = renderToStaticMarkup(
      <>
        {renderElementTree(
          [list],
          ctx({
            catalog: { products: { productList: [product, { ...product, id: "p2", title: "Charger", compareAtPrice: null }] }, categories: [] },
            renderAddToCart: (p) => <button>add {p.id}</button>,
          }),
        )}
      </>,
    );
    expect(html).toContain("Earbuds");
    expect(html).toContain("Charger");
    expect(html).toContain("add p2");
    expect(html).not.toContain("Product name");
    expect(html.match(/1,200/g)).toHaveLength(1);
    expect(html).toContain("line-through");
  });

  it("keeps the sale badge above a card's hover photo swap", () => {
    const list = node("productList", { source: "newest" }, [
      node("vFlex", { label: "Photo", style: { position: "relative" } }, [
        node("image", { bind: "image", src: "" }),
        node("badge", { bind: "discount", text: "-20%", style: { position: "absolute" } }),
      ]),
    ]);
    const html = renderToStaticMarkup(
      <>{renderElementTree([list], ctx({ catalog: { products: { productList: [{ ...product, secondImage: "https://cdn.test/p1-b.jpg" }] }, categories: [] } }))}</>,
    );
    expect(html).toContain("p1-b.jpg");
    expect(html).toContain("25% Off");
    // The first photo is lifted (z-index 1) over the second; `isolate` keeps that lift inside the swap,
    // so the absolutely placed badge after it still paints on top until hover (owner bug, 2026-10-30).
    const swap = html.match(/<span class="([^"]*group\/pc[^"]*)"/)?.[1] ?? "";
    expect(swap.split(" ")).toContain("isolate");
  });

  it("shows picked categories in the seller's order", () => {
    const categories = ["a", "b", "c"].map((id) => ({ id, key: id, name: id.toUpperCase(), href: `/c/${id}`, image: null }));
    const records = listRecords(node("categoryList", { categoryIds: ["c", "a", "zz"] }), ctx({ catalog: { products: {}, categories } }));
    expect(records.map((r) => r.record.id)).toEqual(["c", "a"]);
  });

  it("skips the first records of a list with an offset (lead and rest designs)", () => {
    const products = ["p1", "p2", "p3", "p4"].map((id) => ({ ...product, id }));
    const rest = node("productList", { source: "featured", limit: 2, offset: 1 }, [], "rest");
    expect(nodeCatalogQuery(rest)).toMatchObject({ limit: 3 });
    expect(listRecords(rest, ctx({ catalog: { products: { rest: products }, categories: [] } })).map((r) => r.record.id)).toEqual(["p2", "p3"]);
    const categories = ["a", "b", "c"].map((id) => ({ id, key: id, name: id, href: `/c/${id}`, image: null }));
    const more = node("categoryList", { limit: 6, offset: 1 });
    expect(nodeCatalogQuery(more)).toEqual({ kind: "categories", limit: 7 });
    expect(listRecords(more, ctx({ catalog: { products: {}, categories } })).map((r) => r.record.id)).toEqual(["b", "c"]);
  });
});

describe("category list levels (F-95)", () => {
  // Store order is the flattened tree: rough, its pipes and wires, then lamps.
  const tree = [
    { id: "rough", parentKey: null, childCount: 2 },
    { id: "pipes", parentKey: "rough", childCount: 0 },
    { id: "wires", parentKey: "rough", childCount: 0 },
    { id: "lamps", parentKey: null, childCount: 0 },
  ].map((c) => ({ ...c, key: c.id, name: c.id, href: `/c/${c.id}`, image: null }));
  const flat = ["a", "b", "c"].map((id) => ({ id, key: id, name: id, href: `/c/${id}`, image: null }));
  const ids = (props: Record<string, unknown>, categories: CategorySummary[] = tree) =>
    listRecords(node("categoryList", props), ctx({ catalog: { products: {}, categories } })).map((r) => r.record.id);

  it("shows every category, flat, without a level (today's lists)", () => {
    expect(ids({})).toEqual(["rough", "pipes", "wires", "lamps"]);
    expect(ids({ level: "all", limit: 2, offset: 1 })).toEqual(["pipes", "wires"]);
    expect(ids({}, flat)).toEqual(["a", "b", "c"]);
    expect(ids({ level: "nonsense" }, flat)).toEqual(["a", "b", "c"]);
    expect(nodeCatalogQuery(node("categoryList", { limit: 4 }))).toEqual({ kind: "categories", limit: 4 });
  });

  it("shows main categories only for top", () => {
    expect(ids({ level: "top" })).toEqual(["rough", "lamps"]);
    // A store with no main categories: every category is a main one.
    expect(ids({ level: "top" }, flat)).toEqual(["a", "b", "c"]);
    expect(ids({ level: "top", limit: 1, offset: 1 })).toEqual(["lamps"]);
  });

  it("shows the categories directly in one at any level (F-125)", () => {
    const deep = [...tree, { ...tree[0]!, id: "pvc", key: "pvc", parentKey: "pipes", childCount: 1 }, { ...tree[0]!, id: "elbows", key: "elbows", parentKey: "pvc", childCount: 0 }];
    expect(ids({ level: "children", parentCategoryId: "pipes" }, deep)).toEqual(["pvc"]);
    expect(ids({ level: "children", parentCategoryId: "pvc" }, deep)).toEqual(["elbows"]);
    expect(ids({ level: "children", parentCategoryId: "rough" }, deep)).toEqual(["pipes", "wires"]);
    expect(ids({ level: "top" }, deep)).toEqual(["rough", "lamps"]);
  });

  it("shows one main category's sub-categories for children, none without a parent", () => {
    expect(ids({ level: "children", parentCategoryId: "rough" })).toEqual(["pipes", "wires"]);
    expect(ids({ level: "children", parentCategoryId: "lamps" })).toEqual([]);
    expect(ids({ level: "children" })).toEqual([]);
  });

  it("keeps hand-picked categories first, whatever the level", () => {
    expect(ids({ level: "top", categoryIds: ["wires", "lamps"] })).toEqual(["wires", "lamps"]);
  });

  it("loads the whole list when a level filters it", () => {
    expect(nodeCatalogQuery(node("categoryList", { level: "top", limit: 4 }))).toEqual({ kind: "categories", limit: 1000 });
    expect(nodeCatalogQuery(node("categoryList", { level: "children", parentCategoryId: "rough" }))).toEqual({ kind: "categories", limit: 1000 });
  });
});

describe("nesting", () => {
  it("never puts a list inside another list", () => {
    let n = 0;
    const makeId = () => `n${++n}`;
    const outer = createNode("productList", makeId);
    const tree = [node("section", {}, [outer], "root")];
    expect(canContain(tree, outer.id, createNode("postList", makeId))).toBe(false);
    expect(canContain(tree, outer.id, createNode("text", makeId))).toBe(true);
    expect(canContain(tree, "root", createNode("postList", makeId))).toBe(true);
  });
});

describe("productCatalogSection", () => {
  const page = (isHome: boolean, tree: ComponentNode[]) =>
    ({ slug: isHome ? "home" : "about", isHome, name: "p", seo: {}, content: { sections: [{ id: `s-${isHome}`, sectionId: "custom-section", version: 1, props: {}, componentTree: tree }] } }) as never;

  it("reuses the home page's product card in a catalog grid", () => {
    const homeCard = node("text", { bind: "title" }, [], "home-title");
    const otherCard = node("text", { bind: "title" }, [], "other-title");
    const homeList = { ...node("productList", { source: "featured", limit: 4 }, [homeCard], "home-list"), style: { gap: 20 }, breakpointStyles: { mobile: { gap: 12 } } } as ComponentNode;
    const instance = productCatalogSection([page(false, [node("section", {}, [node("productList", {}, [otherCard], "other-list")])]), page(true, [node("section", {}, [homeList])])]);
    const list = instance?.componentTree?.[0]?.children[0];
    expect(list?.id).toBe(CATALOG_LIST_ID);
    expect(list?.children).toEqual([homeCard]);
    expect(list?.style).toEqual({ columns: 4, gap: 20 });
    expect(list?.breakpointStyles).toEqual({ tablet: { columns: 3 }, mobile: { columns: 2, gap: 12 } });

    const html = renderToStaticMarkup(<>{renderElementTree(instance!.componentTree, ctx({ catalog: { products: { [CATALOG_LIST_ID]: [product] }, categories: [] } }))}</>);
    expect(html).toContain("Earbuds");
  });

  it("shows the asked columns on desktop, four by default", () => {
    const pages = [page(true, [node("section", {}, [node("productList", {}, [node("text", { bind: "title" }, [], "t")], "home-list")])])];
    const listOf = (opts?: { columns?: 3 | 4 }) => productCatalogSection(pages, opts)?.componentTree?.[0]?.children[0];
    expect(listOf({ columns: 3 })?.style?.columns).toBe(3);
    expect(listOf({ columns: 3 })?.breakpointStyles).toEqual(listOf()?.breakpointStyles);
    expect(productCatalogSection(pages, { columns: 4 })).toEqual(productCatalogSection(pages));
  });

  it("skips a one-column row list for a later grid list", () => {
    const rowCard = node("text", { bind: "title" }, [], "row-title");
    const gridCard = node("text", { bind: "title" }, [], "grid-title");
    const rowList = { ...node("productList", {}, [rowCard], "row-list"), style: { columns: 1, gap: 1 } } as ComponentNode;
    const gridList = { ...node("productList", {}, [gridCard], "grid-list"), style: { columns: 4, gap: 24 } } as ComponentNode;
    const instance = productCatalogSection([page(true, [node("section", {}, [rowList])]), page(false, [node("section", {}, [gridList])])]);
    const list = instance?.componentTree?.[0]?.children[0];
    expect(list?.children).toEqual([gridCard]);
    expect(list?.style).toEqual({ columns: 4, gap: 24 });
  });

  it("keeps a row card in two columns when every list is a row list", () => {
    const rowCard = node("text", { bind: "title" }, [], "row-title");
    const rowList = { ...node("productList", {}, [rowCard], "row-list"), style: { columns: 1, gap: 1 } } as ComponentNode;
    const list = productCatalogSection([page(true, [node("section", {}, [rowList])])])?.componentTree?.[0]?.children[0];
    expect(list?.children).toEqual([rowCard]);
    expect(list?.style).toEqual({ columns: 2, gap: 1 });
    expect(list?.breakpointStyles).toEqual({ tablet: { columns: 2 }, mobile: { columns: 1 } });
  });

  it("is null when the site has no product list", () => {
    expect(productCatalogSection([page(true, [node("section", {}, [node("heading", { text: "Hi" })])])])).toBeNull();
  });
});

describe("paginated product lists", () => {
  const card = node("text", { bind: "title", text: "Name" }, [], "title");
  const list = node("productList", { source: "newest", limit: 12, offset: 2, paginate: true }, [card], "grid");

  it("asks for one page of `limit` products and skips no lead record", () => {
    expect(nodeCatalogQuery(list)).toEqual({ kind: "products", source: "newest", sort: "default", limit: 12, paginate: true });
    const records = Array.from({ length: 12 }, (_, i) => ({ ...product, id: `p${i}`, title: `P${i}` }));
    expect(listRecords(list, ctx({ catalog: { products: { grid: records }, categories: [] } }))[0]?.record).toMatchObject({ id: "p0" });
  });

  it("draws page links from the host's page state", () => {
    const html = renderToStaticMarkup(
      <>
        {renderElementTree(
          [list],
          ctx({
            catalog: { products: { grid: [product] }, categories: [], productPages: { grid: { page: 2, totalPages: 5 } } },
            productPageHref: (n) => (n > 1 ? `/?page=${n}` : "/"),
          }),
        )}
      </>,
    );
    expect(html).toContain('data-part="pager"');
    expect(html).toContain('href="/"');
    expect(html).toContain('href="/?page=3"');
    expect(html).toContain('href="/?page=5"');
    expect(html).toContain('aria-current="page"');
    // One page, or no page links from the host: no pager.
    const single = ctx({ catalog: { products: { grid: [product] }, categories: [], productPages: { grid: { page: 1, totalPages: 1 } } }, productPageHref: () => "/" });
    expect(renderToStaticMarkup(<>{renderElementTree([list], single)}</>)).not.toContain("pager");
    expect(renderToStaticMarkup(<>{renderElementTree([list], ctx({ catalog: { products: { grid: [product] }, categories: [] } }))}</>)).not.toContain("pager");
  });
});

describe("product scope", () => {
  const detail = { ...DEMO_PRODUCT, title: "Pro Headset", price: 900, compareAtPrice: 1200 };
  const page = (tree: ComponentNode[], over: Partial<RenderContext> = {}) =>
    renderToStaticMarkup(
      <customSection.Component props={{}} instance={{ id: "s", sectionId: "custom-section", version: 1, props: {}, componentTree: tree }} ctx={ctx(over)} />,
    );

  it("bound heading inside a section shows ctx.product title", () => {
    const html = page([node("section", {}, [node("heading", { bind: "title", text: "Product name" })])], { product: detail });
    expect(html).toContain("Pro Headset");
    expect(html).not.toContain("Product name");
  });

  it("bound price null compareAt hides the node", () => {
    const tree = [node("section", {}, [node("text", { bind: "price", text: "p" }), node("text", { bind: "compareAtPrice", text: "was" })])];
    const html = page(tree, { product: { ...detail, compareAtPrice: null } });
    expect(html).toContain("EGP 900");
    expect(html).not.toContain("was");
    expect(boundValue({ kind: "product", record: detail }, "discount", ctx())).toBe("25% Off");
    expect(boundValue({ kind: "product", record: detail }, "brand", ctx())).toBe(detail.brand);
    expect(boundValue({ kind: "product", record: { ...detail, reviewCount: 0 } }, "reviewCount", ctx())).toBeNull();
  });

  it("no ctx.product: bound nodes render nothing in public, authored text in edit", () => {
    const tree = [node("section", {}, [node("heading", { bind: "title", text: "Product name" })])];
    expect(page(tree)).not.toContain("Product name");
    expect(page(tree, { mode: "edit" })).toContain("Product name");
  });

  it("addToCart in product scope calls renderAddToCart with a product without variants", () => {
    const html = page([node("section", {}, [node("addToCart")])], { product: { ...detail, variants: [] }, renderAddToCart: (p) => <button>add {p.id}</button> });
    expect(html).toContain("add demo-product");
  });

  it("a productList inside still re-scopes its children", () => {
    const tree = [node("section", {}, [node("productList", { source: "newest" }, [node("text", { bind: "title" })])])];
    const html = page(tree, { product: detail, catalog: { products: { productList: [product] }, categories: [] } });
    expect(html).toContain("Earbuds");
    expect(html).not.toContain("Pro Headset");
  });
});

describe("addToCart look", () => {
  const card = (props: Record<string, unknown>, over: Partial<RenderContext> = {}) =>
    renderToStaticMarkup(
      <>
        {renderElementTree(
          [node("productList", { source: "newest" }, [node("vFlex", {}, [node("addToCart", props)])])],
          ctx({ catalog: { products: { productList: [product] }, categories: [] }, ...over }),
        )}
      </>,
    );

  it("passes no options for the default look, so hosts draw what they drew before", () => {
    const calls: unknown[][] = [];
    const hook = (...args: unknown[]) => {
      calls.push(args);
      return <button>add</button>;
    };
    const plain = card({}, { renderAddToCart: hook });
    expect(card({ look: "button" }, { renderAddToCart: hook })).toBe(plain);
    expect(card({ look: "bogus" }, { renderAddToCart: hook })).toBe(plain);
    expect(card({ look: 3 }, { renderAddToCart: hook })).toBe(plain);
    expect(calls.every((args) => args.length === 1)).toBe(true);
  });

  it("hands the chosen look to renderAddToCart", () => {
    for (const look of ["outline", "icon", "text"] as const) {
      const seen: unknown[] = [];
      card({ look }, { renderAddToCart: (_p, options) => (seen.push(options), <button>add</button>) });
      expect(seen).toEqual([{ look }]);
    }
  });

  it("draws the editor still per look, the solid one unchanged", () => {
    const still = (props: Record<string, unknown>) =>
      renderToStaticMarkup(<>{renderElementTree([node("section", {}, [node("addToCart", props)])], ctx({ mode: "edit" }))}</>);
    const solid =
      '<span class="inline-flex h-9 items-center justify-center rounded-(--sf-radius,12px) bg-(--sf-brand) px-4 text-xs font-semibold text-(--sf-brand-ink,#fff) opacity-70">Add to cart</span>';
    expect(still({})).toContain(solid);
    expect(still({ look: "nope" })).toContain(solid);
    expect(still({ look: "outline" })).toContain("border-(--sf-brand)");
    expect(still({ look: "outline" })).not.toContain("opacity-70");
    // The round icon has no visible text, but keeps its name for screen readers.
    const icon = still({ look: "icon" });
    expect(icon).toContain("rounded-full");
    expect(icon).toContain('<span class="sr-only">Add to cart</span>');
    expect(still({ look: "text" })).toContain("underline");
  });

  it("stretches the button only when the node is full width", () => {
    const hook = { renderAddToCart: () => <button>add</button> };
    expect(card({}, hook)).toContain('class="flex"><button>');
    const wide = renderToStaticMarkup(
      <>
        {renderElementTree(
          [node("productList", { source: "newest" }, [node("vFlex", {}, [{ ...node("addToCart", { look: "outline" }), style: { width: "100%" } }])])],
          ctx({ catalog: { products: { productList: [product] }, categories: [] }, ...hook }),
        )}
      </>,
    );
    expect(wide).toContain('class="flex *:flex-1"><button>');
  });
});
