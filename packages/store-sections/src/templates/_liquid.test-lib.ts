import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { CODE_SERVER_CHECKS } from "../code/code-node.server";
import { readCodeProps } from "../code/code-props";
import { storeContext } from "../code/from-tree/store.test-lib";
import { renderAsLive } from "../code/render-liquid.test-lib";
import { buildCodeScope, renderCodeHtml } from "../code/render-code.server";
import { validateSiteConfig } from "../config/validate";
import { resolveSectionForLocale } from "../core/locale";
import { contrastRatio } from "../core/palette";
import { collectCatalogQueries } from "../core/registry";
import { renderElementTree } from "../elements/render";
import { storeSectionRegistry } from "../render";
import type { SectionInstance } from "../config/schema";
import { isLiquidSection } from "./_liquid";
import { CODE_TEMPLATES, isLiquidTemplate } from "./catalog";
import { templateEssentials } from "./essentials";
import { prepareTemplateForStore, templateFormNeeds } from "./prepare";
import { resolveDemoCatalog } from "./demo-catalog";
import { templateDemoProduct } from "./demo-product";
import type { TemplateDefinition } from "./types";

type Options = {
  /** False while a built theme waits for its release (not in `CODE_TEMPLATES` yet, ROADMAP F-131). */
  released?: boolean;
  /** Single-product home with two purchase points and one cart action. */
  landing?: boolean;
  /** The home sections a store keeps when it applies the theme, without the key prefix. */
  homeEssentials?: string[];
};

/** The code element of a section that is one Liquid section, else undefined. */
const codeOf = (section: SectionInstance) => (isLiquidSection(section) ? section.componentTree![0]!.children[0]! : undefined);

/** The values of the `form` settings of a section's code element (kit newsletter and contact page). */
function codeFormIds(section: SectionInstance): unknown[] {
  const code = codeOf(section);
  const props = code?.props as { schema?: { settings?: { id?: string; type?: string }[] }; settings?: Record<string, unknown> } | undefined;
  return (props?.schema?.settings ?? []).filter((def) => def.type === "form" && def.id).map((def) => props?.settings?.[def.id!]);
}

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function testLiquidTemplate(template: TemplateDefinition, { released = true, landing = false, homeEssentials = ["hero", "collections", "products", "products-category-carousel", "products-grid"] }: Options = {}) {
  const site = template.config();
  // A kit theme's header and footer are Liquid too (`placeChrome`): they are checked with the Liquid sections.
  const liquidChrome = [site.header!, site.footer!].filter(isLiquidSection);

  it("keeps the text legible on the theme surfaces and buttons", () => {
    const colors = site.designSystem.colors;
    for (const ink of [colors.primary!, colors.foreground!, colors.muted!]) {
      for (const paper of [colors.background!, colors.secondary!]) expect(contrastRatio(ink, paper)).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrastRatio("#ffffff", colors.primary!)).toBeGreaterThanOrEqual(4.5);
  });

  it(released ? "passes publish checks and is in the catalogue as a Liquid template" : "passes publish checks and stays outside the catalogue", () => {
    const result = validateSiteConfig(site, { serverChecks: CODE_SERVER_CHECKS });
    expect(result.success ? [] : result.issues).toEqual([]);
    if (released) {
      expect(CODE_TEMPLATES).toContain(template);
      expect(isLiquidTemplate(template.key)).toBe(true);
    } else {
      expect(CODE_TEMPLATES.some(entry => entry.key === template.key)).toBe(false);
    }
  });

  it("carries the seller's own name and forms, never the demo shop's", () => {
    expect(templateFormNeeds(site).sort()).toEqual(["contact", "newsletter"]);
    const applied = prepareTemplateForStore(site, { defaultLocale: "ar", storeName: "Nada", formIds: { contact: "c1", newsletter: "n1" } });
    const pages = applied.pages.map(page => page.content.sections.map(section => section.componentTree));
    const shown = JSON.stringify([applied.header?.componentTree, applied.footer?.componentTree, pages]);
    for (const name of [template.name.ar, template.name.en]) {
      for (const [, value] of shown.matchAll(/"(?:text|alt|title)":"([^"]*)"/g)) expect(value).not.toContain(name);
    }
    // A library form gets the store's form id; a kit section's `form` setting gets it too.
    const codeForms = [applied.header, applied.footer, ...applied.pages.flatMap(page => page.content.sections)].flatMap(section => (section ? codeFormIds(section) : []));
    for (const id of ["c1", "n1"]) expect(shown.includes(`"formId":"${id}"`) || codeForms.includes(id), id).toBe(true);
    for (const section of [...liquidChrome, ...site.pages.flatMap(page => page.content.sections)]) {
      const code = codeOf(section);
      if (code) {
        for (const name of [template.name.ar, template.name.en]) expect(JSON.stringify(code.props)).not.toContain(name);
      }
    }
  });

  it("can still be converted and resized: no custom CSS on sections, and every photo says how wide it is", () => {
    for (const section of [site.header!, site.footer!, ...site.pages.flatMap(page => page.content.sections)]) {
      expect(section.customCss).toBeUndefined();
      const code = section.componentTree?.[0]?.children[0];
      if (code?.type !== "code") continue;
      for (const [img] of String(code.props.source).matchAll(/<img\b[^>]*>/g)) expect(img).toMatch(/ sizes="/);
      expect(code.props.source).not.toContain("<source");
    }
  });

  it("keeps its Liquid header, category and product sections when a store applies it, and drops its demo photos sections", () => {
    const ids = (slug: string) => templateEssentials(site).pages.find(page => page.slug === slug)!.content.sections.map(section => section.id.replace(`${template.key}-`, ""));
    expect(ids("home")).toEqual(homeEssentials);
    expect(ids("about")).toEqual(["about"]);
    expect(ids("contact")).toEqual(["contact", "contact-form"]);
    expect(ids("faq")).toEqual(["faq"]);
  });

  for (const locale of ["ar", "en"] as const) {
    it(`renders the library chrome and product sections in ${locale}`, () => {
      const ctx = storeContext(locale, "bare");
      ctx.product = templateDemoProduct(template.demo, { locale });
      ctx.formatPrice = price => String(price);
      const productPage = site.pages.find(page => page.kind === "product")!;
      const sections = [site.header!, ...productPage.content.sections, site.footer!].filter(section => !liquidChrome.includes(section));
      ctx.catalog = resolveDemoCatalog(collectCatalogQueries(sections, storeSectionRegistry, { product: ctx.product }), template.demo, locale);
      for (const section of sections) {
        const tree = resolveSectionForLocale(section, locale, "ar").componentTree;
        expect(JSON.stringify(tree)).not.toContain('"type":"code"');
        const html = renderToStaticMarkup(renderElementTree(tree, ctx, 1, { kind: "product", record: ctx.product }));
        expect(html).not.toMatch(/Fast delivery|We confirm your order by call/);
      }
    });

    it.each(["full", "sparse", "empty"])(`renders every authored section in ${locale} with a %s catalogue`, catalogue => {
      const sparse = { ...template.demo, categories: [], products: [{ ...template.demo.products[0]!, image: null }] };
      const demo = catalogue === "sparse" ? sparse : catalogue === "full" ? template.demo : null;
      for (const page of site.pages.filter(page => page.kind !== "product")) {
        // The library sections between them are checked with every other template's.
        const sections = [...liquidChrome, ...page.content.sections.filter(isLiquidSection)];
        const ctx = storeContext(locale, "bare");
        ctx.catalog = resolveDemoCatalog(collectCatalogQueries(sections, storeSectionRegistry, { codeSections: true }), demo, locale);
        let html = "";
        let bytes = 0;
        for (const section of sections) {
          expect(section.sectionId).toBe("custom-section");
          expect(section.componentTree).toHaveLength(1);
          const root = section.componentTree![0]!;
          expect(root.type).toBe("section");
          expect(root.children).toHaveLength(1);
          const node = root.children[0]!;
          expect(node.type).toBe("code");
          expect(node.children).toHaveLength(0);
          const code = readCodeProps(node.props)!;
          const bilingual = { ar: expect.stringMatching(/\S/), en: expect.stringMatching(/\S/) };
          expect(code.schema.name).toMatchObject(bilingual);
          for (const def of code.schema.settings) {
            if ("label" in def) expect(def.label).toMatchObject(bilingual);
            if (def.type === "text" || def.type === "textarea") {
              // Both languages, or neither: a kit setting left empty hides its part (or falls back to the store's own data).
              const value = code.settings[def.id] as { ar: string; en: string };
              expect(value, def.id).toMatchObject({ ar: expect.any(String), en: expect.any(String) });
              if (value.ar.trim() || value.en.trim()) expect(value, def.id).toMatchObject(bilingual);
            }
          }
          expect(Buffer.byteLength(code.source)).toBeLessThanOrEqual(65536);
          expect(Buffer.byteLength(code.css)).toBeLessThanOrEqual(32768);
          bytes += Buffer.byteLength(code.source + code.css);
          const scope = buildCodeScope(node, code, ctx, ctx.codeSections!, undefined);
          expect(renderAsLive(code.source, scope, { locale, currency: "EGP" }).error, node.id).toBeUndefined();
          html += renderCodeHtml(node, ctx);
        }
        expect(bytes).toBeLessThanOrEqual(300 * 1024);
        expect(html.match(/<h1[ >]/g)).toHaveLength(1);
        if (page.isHome) {
          expect(html.match(/data-tl-action="add-to-cart"/g) ?? []).toHaveLength(Math.min(landing ? 1 : 4, demo?.products.length ?? 0));
          if (landing) expect(html.match(/data-tl-action="buy-now"/g) ?? []).toHaveLength(demo ? 2 : 0);
          if (demo) {
            const first = demo.products[0]!;
            expect(html).toContain(`href="${locale === "ar" ? "" : "/en"}/products/${first.slug}"`);
            expect(html).toContain(`data-tl-product="${first.id}"`);
          }
          if (catalogue === "full") {
            expect(html).toContain(template.demo.products[0]!.title[locale]);
            if (!landing) for (const group of template.demo.categories) expect(html).toContain(escapeHtml(group.name[locale]));
          }
        }
      }
    });
  }
}
