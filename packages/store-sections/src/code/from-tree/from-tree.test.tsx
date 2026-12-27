import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ComponentNode, SectionInstance } from "../../config/schema";
import { resolveSectionForLocale } from "../../core/locale";
import { collectCatalogQueries, collectContentQueries } from "../../core/registry";
import { DESIGNS, instantiateDesign } from "../../designs";
import { renderElementTree } from "../../elements/render";
import { codeNodeFromFile } from "../code-node.server";
import { treeToCode } from "./index";
import { storeSectionRegistry } from "../../sections";
import { cardButtons, formatDate, formatPrice, sampleCatalog, sampleContent } from "../import/sample-store.test-lib";
import { joinSectionFile } from "../section-file";
import { withContent } from "./interactive.test-lib";
import { drawCode, storeContext, type TestStore } from "./store.test-lib";

const context = (locale: "ar" | "en", instance?: SectionInstance, store: TestStore = "full") => ({
  ...storeContext(locale, store),
  ...cardButtons(locale),
  formatPrice: formatPrice(locale),
  formatDate: formatDate(locale),
  ...(instance && {
    catalog: sampleCatalog(collectCatalogQueries([instance], storeSectionRegistry), locale),
    content: sampleContent(collectContentQueries([instance], storeSectionRegistry), locale),
  }),
});

/** What a visitor reads and clicks, in order. The storefront's English links start with /en when Arabic is the default. */
const content = (raw: string) => contentOf(raw.replaceAll("&#x27;", "'").replaceAll("&quot;", "\""));
const contentOf = (html: string) => ({
  text: html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(),
  links: [...html.matchAll(/<a [^>]*?href="([^"]*)"/g)].map((m) => m[1]!.replace(/^\/en(?=\/|$)/, "") || "/"),
  images: [...html.matchAll(/<img [^>]*?src="([^"]*)"[^>]*?alt="([^"]*)"/g)].map((m) => `${m[1]} ${m[2]}`),
});

const convert = (instance: SectionInstance, first = false) => treeToCode(instance, { defaultLocale: "ar", first });
const designs = DESIGNS.map((design) => ({ design, instance: instantiateDesign(design, { id: "s1", defaultLocale: "ar" }) }));
const section = (children: ComponentNode[], extra: Partial<SectionInstance> = {}): SectionInstance => ({
  id: "s1",
  sectionId: "custom-section",
  version: 1,
  props: {},
  componentTree: [{ id: "n-root", type: "section", props: { label: "Box" }, children }],
  ...extra,
});
const node = (type: string, props: Record<string, unknown> = {}, children: ComponentNode[] = []) => ({ id: `n-${type}`, type, props, children }) as ComponentNode;

afterEach(() => void vi.useRealTimers());

describe("treeToCode", () => {
  it("converts every library section but the product page's own parts, and says why not", () => {
    const refused = designs.flatMap(({ design, instance }) => {
      const result = convert(instance);
      return result.ok ? [] : [[design.id, result.blockers]];
    });
    expect(Object.fromEntries(refused)).toEqual({
      "product-main": ["element", "products"], "product-cross-sell": ["element"], "product-content": ["element"], "product-reviews": ["element"],
    });
  });

  it("keeps every text, link and photo of every library section it converts, in both languages", () => {
    // A deal's countdown must not tick between the two drawings.
    vi.useFakeTimers({ toFake: ["Date"] });
    let converted = 0;
    for (const { design, instance: plain } of designs) {
      // Headers and footers are converted as they are drawn: `parts.test.tsx`.
      if (design.category === "headers" || design.category === "footers") continue;
      const instance = withContent(plain);
      const result = convert(instance);
      if (!result.ok) continue;
      converted++;
      const { source, css = "", schema, settings, blocks } = result.props;
      const saved = codeNodeFromFile(joinSectionFile({ source, css, schema }), { settings, blocks });
      expect(saved.issues, design.id).toEqual([]);
      for (const store of ["full", "bare"] as const) {
        for (const locale of ["ar", "en"] as const) {
          const ctx = context(locale, instance, store);
          const before = renderToStaticMarkup(<>{renderElementTree(resolveSectionForLocale(instance, locale, "ar").componentTree, ctx)}</>);
          const after = drawCode(saved.props, ctx);
          expect(after.cssIssues, design.id).toEqual([]);
          expect(content(after.html), `${design.id} ${locale} ${store}`).toEqual(content(before));
        }
      }
    }
    expect(converted).toBeGreaterThanOrEqual(290);
  }, 180_000);

  it("writes one field per text, link and photo, with the section's own values", () => {
    const result = convert(designs.find(({ design }) => design.id === "hero-split")!.instance);
    if (!result.ok) throw new Error("not converted");
    expect(result.props.schema.settings.map((s) => s.id)).toEqual(["image", "image_alt", "eyebrow", "title", "subtitle", "cta_label", "cta_link", "cta2_label", "cta2_link"]);
    expect(result.props.settings).toMatchObject({ title: { ar: "مختارة بعناية", en: "Carefully chosen" }, cta_link: "/products" });
    expect(result.props.source).toContain('<h1 class="hero__title">{{ section.settings.title }}</h1>');
    expect(result.props.css).not.toContain("data-node-id");
  });

  it("gives its helper classes and the section's elements different names", () => {
    const result = convert(section([{ ...node("linkBlock", { role: "link", href: "/products" }, [node("text", { text: "Shop" })]), style: { marginTop: 8 } }]));
    if (!result.ok) throw new Error("not converted");
    expect(result.props.source).toContain('<a class="box__link"');
    expect(result.props.source).toContain('<span class="box__link-2"');
  });

  it("plays entrance motion only where the storefront does", () => {
    const text = section([node("paragraph", { text: "Hi" })]);
    const source = (instance: SectionInstance, first = false) => {
      const result = convert(instance, first);
      return result.ok ? result.props.source : "";
    };
    expect(source(text)).toContain('data-reveal="fade-up"');
    expect(source(text, true)).not.toContain("data-reveal");
    expect(source({ ...text, style: { shell: { animation: "none" } } })).not.toContain("data-reveal");
  });

  it("refuses what it would lose", () => {
    const blockers = (instance: SectionInstance) => {
      const result = convert(instance);
      return result.ok ? [] : result.blockers;
    };
    expect(blockers(section([], { customCss: "h1{color:red}" }))).toEqual(["element"]);
    expect(blockers({ ...section([]), componentTree: undefined })).toEqual(["element"]);
    expect(blockers(section([node("text", { bind: "price" })]))).toEqual(["products"]);
    expect(blockers(section([node("icon", { name: "nope" })]))).toEqual(["element"]);
    expect(blockers(section([{ ...node("text", { text: "x" }), customCss: ":root{color:red}" }]))).toEqual(["element"]);
    expect(blockers(section(Array.from({ length: 41 }, (_, i) => ({ ...node("text", { text: `${i}` }), id: `n${i}` }))))).toEqual(["tooBig"]);
  });

  it("the renderer's own classes are the ones BASE was written from (changed one? change BASE in from-tree.ts too)", () => {
    const types: [string, Record<string, unknown>][] = [
      ["container", {}], ["div", {}], ["vFlex", {}], ["hFlex", {}], ["grid", {}], ["heading", { level: "h1", text: "x" }], ["heading", { level: "h2", text: "x" }],
      ["heading", { level: "h3", text: "x" }], ["heading", { level: "h4", text: "x" }], ["paragraph", { text: "x" }], ["text", { text: "x" }], ["badge", { text: "x" }],
      ["blockQuote", { text: "x" }], ["image", { src: "https://a.b/c.jpg" }], ["icon", { name: "check" }], ["divider", {}], ["spacer", {}],
      ["linkBlock", { href: "/a" }], ["textLink", { href: "/a", text: "x" }], ["button", { href: "/a", label: "x" }], ["button", { href: "/a", label: "x", variant: "outline" }],
      ["button", { href: "/a", label: "x", variant: "light" }],
    ];
    const classes = types.map(([type, props]) => {
      const html = renderToStaticMarkup(<>{renderElementTree([node(type, props)], context("en"))}</>);
      return `${type}${props.level ?? props.variant ? ` ${props.level ?? props.variant}` : ""}: ${[...html.replace(/<svg[\s\S]*<\/svg>/, "").matchAll(/class="([^"]*)"/g)].map((m) => m[1]).join(" | ")}`;
    });
    expect(classes).toMatchSnapshot();
  });
});
