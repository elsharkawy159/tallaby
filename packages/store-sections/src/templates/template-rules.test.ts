/**
 * docs/template-rules.md §7: the automated checks for every template that
 * follows the template rules. Tallaby Classic is the first; add a template
 * to RULED once it is brought up to the rules. Bottom navigation (§4.2, gap
 * G1) and brands (§2, gap G3) are not built yet, so they are not checked.
 */
import { describe, expect, it } from "vitest";
import type { ComponentNode, SectionInstance, SiteConfig } from "../config/schema";
import type { CodeNodeProps } from "../code/code-node";
import { footerCreditsTallaby } from "../config/header";
import { planScroll } from "../elements/scroll-plan";
import { normalizeSectionStyle } from "../elements/style";
import { isLiquidSection } from "./_liquid";
import { CODE_TEMPLATES } from "./catalog";
import { CLASSIC } from "./classic";
import { CLASSIC_TREE } from "./editions/__fixtures__/classic-tree.fixture";
import type { TemplateDefinition } from "./types";

// Classic v11 (Liquid page sections) and v10 (its element trees, kept as a test-only fixture), so both readings of the rules stay checked.
const RULED: readonly TemplateDefinition[] = [CLASSIC, CLASSIC_TREE];

const walk = (nodes: readonly ComponentNode[] | undefined): ComponentNode[] => (nodes ?? []).flatMap((n) => [n, ...walk(n.children)]);
const nodesOf = (section: SectionInstance | null | undefined) => walk(section?.componentTree);

/**
 * Since Classic v11 its page sections are Liquid (`classic/liquid.ts`): the
 * rules read a Liquid section's settings where they read a tree's nodes.
 */
const codeOf = (section: SectionInstance | null | undefined) => (section && isLiquidSection(section) ? (section.componentTree![0]!.children[0]!.props as CodeNodeProps) : undefined);
const settingOfType = (section: SectionInstance, type: string): unknown => {
  const code = codeOf(section);
  const def = code?.schema.settings.find((d) => d.type === type && "id" in d);
  return def && "id" in def && def.id ? code!.settings[def.id] : undefined;
};
/** A Liquid section's product list (`product_list` setting), when it has one. */
const codeList = (section: SectionInstance) => settingOfType(section, "product_list") as { source?: string; limit?: number } | undefined;
const listSource = (section: SectionInstance) => nodesOf(section).find((n) => n.type === "productList")?.props.source ?? codeList(section)?.source;
/** A category section: a tree `categoryList`, or a Liquid section that lists categories and no products. */
const listsCategories = (section: SectionInstance) =>
  nodesOf(section).some((n) => n.type === "categoryList") || (settingOfType(section, "collection_list") !== undefined && codeList(section) === undefined);
/** Every `url` setting of a Liquid section and of its blocks. */
const codeUrls = (section: SectionInstance): string[] => {
  const code = codeOf(section);
  if (!code) return [];
  const urls = (defs: readonly { type: string; id?: string }[], values: Record<string, unknown>) =>
    defs.filter((d) => d.type === "url" && d.id && typeof values[d.id] === "string").map((d) => String(values[d.id!]));
  return [...urls(code.schema.settings, code.settings), ...code.blocks.flatMap((b) => urls(code.schema.blocks.find((t) => t.type === b.type)?.settings ?? [], b.settings))];
};
const animation = (section: SectionInstance | null | undefined) => (section ? normalizeSectionStyle(section.style).shell?.animation : undefined);

/** §5: the only link targets a template may use (phone and e-mail links are filled from the store's contact data). */
const ALLOWED_HREF =
  /^(\/|\/products(\?(category=[\w-]+|search=[^&]+|sort=(newest|popularity|rating|price-low|price-high)))?|\/(cart|profile|profile\/wishlist|profile\/orders)|\/(about|contact|faq|privacy|terms|shipping|returns|blog)|https:\/\/(www\.facebook\.com|www\.instagram\.com|wa\.me)\/\d*|https:\/\/www\.tallaby\.com|tel:\+\d+|mailto:[^\s]+)$/;

describe.each(RULED.map((template) => [`${template.key} v${template.version}`, template] as const))("template rules: %s", (_key, template) => {
  const config: SiteConfig = template.config();
  const home = config.pages.find((p) => p.isHome)!.content.sections;

  it("§2: home has at most 8 sections and opens with a hero carousel", () => {
    expect(home.length).toBeLessThanOrEqual(8);
    const code = codeOf(home[0]);
    if (code) {
      // A Liquid slideshow: its `slide` blocks, each with one button (its text and its link).
      const slides = code.blocks.filter((b) => b.type === "slide");
      expect(code.schema.blocks.some((b) => b.type === "slide")).toBe(true);
      expect(slides.length).toBeGreaterThanOrEqual(2);
      expect(slides.length).toBeLessThanOrEqual(3);
      for (const slide of slides) {
        expect((slide.settings.button as { ar?: string } | undefined)?.ar, slide.id).toBeTruthy();
        expect(slide.settings.link, slide.id).toMatch(/^\//);
        expect((slide.settings.button2 as { ar?: string } | undefined)?.ar ?? "", slide.id).toBe("");
      }
      return;
    }
    expect(nodesOf(home[0]).some((n) => n.type === "carousel")).toBe(true);
    const slides = nodesOf(home[0]).filter((n) => n.type === "slide");
    expect(slides.length).toBeGreaterThanOrEqual(2);
    expect(slides.length).toBeLessThanOrEqual(3);
    // One button per slide.
    for (const slide of slides) expect(walk(slide.children).filter((n) => n.props.role === "cta")).toHaveLength(1);
  });

  it("§2: categories, best sellers and new arrivals come in the standard order, with no offers section", () => {
    const at = (test: (s: SectionInstance) => boolean) => home.findIndex(test);
    const categories = at(listsCategories);
    const bestSellers = at((s) => listSource(s) === "best-sellers");
    const newest = at((s) => listSource(s) === "newest");
    expect([categories, bestSellers, newest].every((i) => i > 0)).toBe(true);
    expect(categories).toBeLessThan(bestSellers);
    expect(bestSellers).toBeLessThan(newest);
    // Templates promise no discounts (owner, 2026-10-27; no-discounts.ts).
    expect(at((s) => listSource(s) === "discounted")).toBe(-1);
    // Product rails: 4 on desktop, 2 on phones, never more than 8.
    for (const list of home.flatMap(nodesOf).filter((n) => n.type === "productList")) {
      expect(Number(list.props.limit)).toBeLessThanOrEqual(8);
      expect(list.style?.columns).toBe(4);
      expect(list.breakpointStyles?.mobile?.columns).toBe(2);
    }
    // A Liquid product row: at most 8, four across on a computer (the kit draws two across, or a rail, on phones).
    for (const section of home.filter((s) => codeList(s))) {
      expect(Number(codeList(section)!.limit), section.id).toBeLessThanOrEqual(8);
      expect(codeOf(section)!.settings.columns, section.id).toBe(4);
    }
  });

  it("§4.1 and §4.3: the header has cart, search and account; the footer has the Powered by link", () => {
    const header = nodesOf(config.header);
    expect(header.some((n) => n.props.href === "/cart")).toBe(true);
    expect(header.some((n) => n.props.href === "/profile")).toBe(true);
    expect(header.some((n) => n.props.href === "/products" && walk(n.children).some((c) => c.type === "icon" && c.props.name === "search"))).toBe(true);
    expect(nodesOf(config.footer).some((n) => n.props.href === "https://www.tallaby.com")).toBe(true);
    // So the storefront skips its floating badge; a header (no credit) would keep it.
    expect(footerCreditsTallaby(config.footer)).toBe(true);
    expect(footerCreditsTallaby(config.header)).toBe(false);
  });

  it("§5: every link is an allowed target", () => {
    const sections = [config.header!, config.footer!, ...config.pages.flatMap((p) => p.content.sections)];
    for (const node of sections.flatMap(nodesOf)) {
      const href = node.props.href;
      if (typeof href === "string") expect(href, node.id).toMatch(ALLOWED_HREF);
      expect(href, node.id).not.toBe("#");
    }
    for (const section of sections) for (const url of codeUrls(section)) expect(url, section.id).toMatch(ALLOWED_HREF);
  });

  it("§3: the product page has the buy box with Buy now", () => {
    const product = config.pages.find((p) => p.kind === "product");
    const buyBox = product?.content.sections.flatMap(nodesOf).find((n) => n.type === "productBuyBox");
    expect(buyBox).toBeDefined();
    expect(buyBox!.props.buyNow).not.toBe(false);
  });

  it("§6a: motion is on by default, so no home section switches its reveal off", () => {
    for (const section of home) expect(animation(section), section.id).not.toBe("none");
  });
});

/**
 * Motion v2 (docs/motion-v2-plan.md §5.5, §6), for every code template: one
 * "wow" per page, so at most two sections of a page have a scroll effect
 * (photo parallax or zoom, fade-exit, steps or a progress bar), and the
 * hero `h1` never reveals (LCP; the renderer also refuses it).
 */
describe.each(CODE_TEMPLATES.map((template) => [template.key, template] as const))("motion v2 rules: %s", (_key, template) => {
  const config: SiteConfig = template.config();

  it("at most two sections per page have a scroll effect", () => {
    for (const page of config.pages) {
      const moving = page.content.sections.filter((section, i) =>
        (section.componentTree ?? []).some((root) => planScroll(root, normalizeSectionStyle(section.style).shell?.scrollEffect, { isFirstSection: i === 0 })),
      );
      expect(moving.length, page.slug).toBeLessThanOrEqual(2);
    }
  });

  it("no h1 asks for a reveal", () => {
    for (const node of config.pages.flatMap((p) => p.content.sections).flatMap(nodesOf)) {
      if (node.type === "heading" && node.props.level === "h1") expect(node.props.reveal ?? "auto", node.id).toMatch(/^(auto|none)$/);
    }
  });
});
