import { describe, expect, it } from "vitest";
import { CODE_TEMPLATES, type ComponentNode } from "@workspace/store-sections";
import { LIQUID_LIBRARY, libraryEntryInstance } from "@workspace/store-sections/liquid-library";
import { DESIGNS, instantiateDesign } from "@workspace/store-sections/render";
import { isThinBar } from "./thin-bar.lib";

const n = (type: string, children: ComponentNode[] = [], rest: Partial<ComponentNode> = {}): ComponentNode => ({ id: `n-${type}`, type: type as ComponentNode["type"], props: {}, children, ...rest });
const section = (...children: ComponentNode[]) => [n("section", children)];
const code = (props: Record<string, unknown>) => section(n("code", [], { props }));

describe("isThinBar", () => {
  it("takes no hero, product, category or gallery section of the library or the designs", () => {
    const tall = new Set(["hero", "products", "categories", "gallery", "video", "image-text", "testimonials", "newsletter"]);
    const kit = LIQUID_LIBRARY.filter((e) => tall.has(e.category) && isThinBar(libraryEntryInstance(e, { id: "s", defaultLocale: "ar" }).componentTree));
    const designs = DESIGNS.filter((d) => tall.has(d.category) && isThinBar(instantiateDesign(d, { id: "s" }).componentTree));
    expect(kit.map((e) => e.id)).toEqual([]);
    expect(designs.map((d) => d.id)).toEqual([]);
  });

  it("takes no hero of any template", () => {
    const heroes = CODE_TEMPLATES.flatMap((t) => t.config().pages.flatMap((p) => p.content.sections)).filter((s) => /hero/.test(s.id));
    expect(heroes.length).toBeGreaterThan(20);
    expect(heroes.filter((s) => isThinBar(s.componentTree)).map((s) => s.id)).toEqual([]);
  }, 30_000);

  it("takes the bars: message strips, tickers and scrolling words", () => {
    for (const id of ["promo-shipping", "promo-ticker", "promo-marquee", "text-big-marquee"]) {
      const entry = LIQUID_LIBRARY.find((e) => e.id === id)!;
      expect(isThinBar(libraryEntryInstance(entry, { id: "s", defaultLocale: "ar" }).componentTree), id).toBe(true);
    }
    for (const id of ["promo-ticker", "promo-marquee"]) expect(isThinBar(instantiateDesign(DESIGNS.find((d) => d.id === id)!, { id: "s" }).componentTree), id).toBe(true);
  });

  it("counts lines: a swipe of texts is one, a stack of texts is not", () => {
    expect(isThinBar(section(n("carousel", [n("slide", [n("heading")]), n("slide", [n("text")]), n("slide", [n("text")])])))).toBe(true);
    expect(isThinBar(section(n("text"), n("hFlex", [n("text"), n("icon"), n("button")])))).toBe(true);
    expect(isThinBar(section(n("text"), n("heading"), n("button")))).toBe(false);
    expect(isThinBar(section(n("carousel", [n("slide", [n("text"), n("heading"), n("button")])])))).toBe(false);
  });

  it("refuses photos, unknown elements, tall styles on any device, and an empty tree", () => {
    expect(isThinBar(section(n("image")))).toBe(false);
    expect(isThinBar(section(n("something-new")))).toBe(false);
    expect(isThinBar(section(n("div", [n("text")], { style: { minHeight: 480 } })))).toBe(false);
    expect(isThinBar(section(n("div", [n("text")], { breakpointStyles: { mobile: { paddingTop: 120 } } })))).toBe(false);
    expect(isThinBar(undefined)).toBe(false);
    expect(isThinBar([])).toBe(false);
  });

  it("refuses code with a heading, a photo, products or a full-screen height", () => {
    const bar = { source: "<p>{{ section.settings.text }}</p>", css: ".a { padding: 8px; }", schema: { settings: [{ type: "text", id: "text" }] } };
    expect(isThinBar(code(bar))).toBe(true);
    expect(isThinBar(code({ ...bar, source: "<h1>Hi</h1>" }))).toBe(false);
    expect(isThinBar(code({ ...bar, source: `<img src="x">` }))).toBe(false);
    expect(isThinBar(code({ ...bar, source: "{% for p in collection.products %}{% endfor %}" }))).toBe(false);
    expect(isThinBar(code({ ...bar, css: ".a { min-height: 80svh; }" }))).toBe(false);
    expect(isThinBar(code({ ...bar, css: ".a { background: url(x.jpg); }" }))).toBe(false);
    expect(isThinBar(code({ ...bar, schema: { blocks: [{ type: "b", settings: [{ type: "image_picker", id: "i" }] }] } }))).toBe(false);
  });
});
