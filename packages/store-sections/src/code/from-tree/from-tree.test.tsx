import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ComponentNode, SectionInstance } from "../../config/schema";
import { resolveSectionForLocale } from "../../core/locale";
import type { RenderContext } from "../../core/types";
import { DESIGNS, instantiateDesign } from "../../designs";
import { renderElementTree } from "../../elements/render";
import { codeNodeFromFile } from "../code-node.server";
import { treeToCode } from "./index";
import { drawSection } from "../import/render-import.test-lib";
import { joinSectionFile } from "../section-file";

const context = (locale: "ar" | "en") =>
  ({
    mode: "public",
    locale,
    dir: locale === "ar" ? "rtl" : "ltr",
    imageUrl: (src: string) => src,
    store: { name: "Glow", contact: {} },
    pages: [],
    catalog: { categories: [], products: {} },
    Link: ({ href, children, ...rest }: { href: string; children?: React.ReactNode }) => (
      <a href={href} {...rest}>
        {children}
      </a>
    ),
  }) as unknown as RenderContext;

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

describe("treeToCode", () => {
  it("converts the heroes made of still elements and says why not for the rest", () => {
    const heroes = designs.filter(({ design }) => design.category === "hero").map(({ design, instance }) => [design.id, convert(instance)] as const);
    expect(heroes.filter(([, result]) => result.ok).map(([id]) => id)).toEqual([
      "hero-classic", "hero-ticket", "hero-poster", "hero-inline", "hero-product", "hero-collage", "hero-halves", "hero-fullbleed", "hero-split",
    ]);
    expect(Object.fromEntries(heroes.flatMap(([id, result]) => (result.ok ? [] : [[id, result.blockers]])))).toEqual({
      "hero-carousel": ["carousel"], "hero-carousel-images": ["carousel"], "hero-carousel-panel": ["carousel"], "hero-thumbs": ["carousel"],
      "hero-bento": ["products"], "hero-big-word": ["products"], "hero-search": ["search"], "hero-video": ["video"], "hero-banner": ["countdown"],
    });
  });

  it("keeps every text, link and photo of every library section it converts, in both languages", () => {
    let converted = 0;
    for (const { design, instance } of designs) {
      const result = convert(instance);
      if (!result.ok) continue;
      converted++;
      const { source, css = "", schema, settings } = result.props;
      const saved = codeNodeFromFile(joinSectionFile({ source, css, schema }), { settings, blocks: [] });
      expect(saved.issues, design.id).toEqual([]);
      for (const locale of ["ar", "en"] as const) {
        const before = renderToStaticMarkup(<>{renderElementTree(resolveSectionForLocale(instance, locale, "ar").componentTree, context(locale))}</>);
        const after = drawSection({ key: "c", kind: "section", props: saved.props } as never, locale);
        expect(after.cssIssues, design.id).toBe(0);
        expect(content(after.html), `${design.id} ${locale}`).toEqual(content(before));
      }
    }
    expect(converted).toBeGreaterThanOrEqual(140);
  }, 120_000);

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
    expect(blockers(section([node("storeForm")]))).toEqual(["form"]);
    expect(blockers(section([node("text", { bind: "price" })]))).toEqual(["products"]);
    expect(blockers(section([node("icon", { name: "instagram" })]))).toEqual(["element"]);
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
