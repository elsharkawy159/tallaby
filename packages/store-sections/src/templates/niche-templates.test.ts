/**
 * The niche templates (2026-10-28): three per niche (two for beauty and jewelry), each with the fixed
 * 12-slot home (top bar and header, hero, categories, products, about, four
 * "products by category" rows, newsletter, footer). Checks what the brief
 * asks that the shared template tests don't: the slot order, the four rows
 * bound to category places 1–4 with each place's demo category filling its
 * row, no photo used twice, and within a niche no shared header, hero,
 * categories or footer, with at least one video hero and one hero carousel.
 *
 * The look-first pilot templates (docs/systems/plan.md §10, 2026-11-11) leave
 * the fixed 12-slot home: they follow the look-first rhythm instead (hero,
 * categories, at most nine sections, a break between product sections, the
 * newsletter last), and their demo categories need four products, not eight.
 */
import { describe, expect, it } from "vitest";
import type { ComponentNode } from "../config/schema";
import { CODE_TEMPLATES, isLiquidTemplate } from "./catalog";
import { themeKitParts } from "./kit/theme";
import type { TemplateDefinition } from "./types";

/** Niche → its three template keys. */
const NICHES: Record<string, readonly string[]> = {
  // One template per niche (2026-11-12): furniture-bold, furniture-warm, electronics-bold, electronics-warm, grocery-bold,
  // perfumes-luxe, perfumes-warm and gifts-bold were deleted; the groups keep the templates left.
  furniture: ["furniture-luxe"],
  fashion: ["fashion-luxe", "fashion-bold", "fashion-warm"],
  electronics: ["electronics-luxe"],
  kids: ["kids-luxe", "kids-bold", "kids-warm"],
  // beauty-warm removed by the owner (2026-11-03).
  beauty: ["beauty-luxe", "beauty-bold"],
  grocery: ["grocery-luxe", "grocery-warm"],
  perfumes: ["perfumes-bold"],
  // jewelry-bold deleted with the accessories switch (2026-11-12, one template per niche).
  jewelry: ["jewelry-luxe", "jewelry-warm"],
  gifts: ["gifts-luxe", "gifts-warm"],
  // sports-bold left for shoes & bags as the sneakers template and sports-luxe for fashion as the sportswear template (one template per niche, 2026-11-12); sports-warm alone is no niche of three, and the sports wave picks its templates.
};

const walk = (nodes: readonly ComponentNode[] | undefined): ComponentNode[] => (nodes ?? []).flatMap((n) => [n, ...walk(n.children)]);
/** `walk` without a steps section's photo column (`image-text-steps`): it repeats each step's own photo by design, shown in its place on phones. */
const walkShown = (nodes: readonly ComponentNode[] | undefined): ComponentNode[] =>
  (nodes ?? []).flatMap((n) => (n.props.role === "steps-media" ? [] : [n, ...walkShown(n.children)]));
const byKey = new Map(CODE_TEMPLATES.map((t) => [t.key, t]));
const libraryIdOf = (template: TemplateDefinition, sectionId: string) => {
  const design = template.designs.find((d) => d.id === sectionId);
  return design?.libraryId ?? design?.id;
};
const SLOTS = ["hero", "categories", "products", "image-text", "products", "products", "products", "products", "newsletter"];
/** Rebuilt in the look-first pilot: their home follows the look-first rhythm, not the 12 slots. */
const LOOK_FIRST = new Set(["perfumes-bold", "jewelry-warm", "fashion-bold"]);
/**
 * Rebuilt as Liquid themes on the kit (plan task 8): no tree sections to read here. Their own test checks the
 * look-first home (`fashion-luxe/fashion-luxe.test.ts`), and `testLiquidTemplate` the rest.
 */
const LIQUID = new Set(CODE_TEMPLATES.filter((t) => isLiquidTemplate(t.key)).map((t) => t.key));

describe.each(Object.entries(NICHES))("niche %s", (_niche, keys) => {
  const templates = keys.map((key) => byKey.get(key)!);

  it("has its three templates registered", () => {
    expect(templates.every(Boolean)).toBe(true);
  });

  describe.each(keys.map((key) => [key] as const))("%s", (key) => {
    const template = byKey.get(key)!;
    const config = template.config();
    const home = config.pages.find((p) => p.isHome)!.content.sections;
    const categoryOf = (id: string) => template.designs.find((d) => d.id === id)?.category;

    it.runIf(LOOK_FIRST.has(key) && !LIQUID.has(key))("follows the look-first home: hero, categories, a break between product sections, newsletter last", () => {
      const slots = home.map((s) => categoryOf(s.id));
      expect(slots.slice(0, 2)).toEqual(["hero", "categories"]);
      expect(slots.at(-1)).toBe("newsletter");
      expect(slots.length).toBeLessThanOrEqual(9);
      slots.forEach((slot, i) => expect(slot === "products" && slots[i + 1] === "products", `${home[i]!.id} then ${home[i + 1]?.id}`).toBe(false));
      expect(walk(config.header?.componentTree).some((n) => n.props.role === "announcement")).toBe(true);
      // Every demo category can fill a row of four.
      for (const category of template.demo.categories) {
        expect(template.demo.products.filter((p) => p.categoryId === category.id).length, category.id).toBeGreaterThanOrEqual(4);
      }
    });

    it.skipIf(LOOK_FIRST.has(key) || LIQUID.has(key))("follows the 12-slot home: top bar header, the nine home sections in order, footer", () => {
      expect(home.map((s) => categoryOf(s.id))).toEqual(SLOTS);
      expect(walk(config.header?.componentTree).some((n) => n.props.role === "announcement")).toBe(true);
    });

    it.skipIf(LOOK_FIRST.has(key) || LIQUID.has(key))("binds rows 7–10 to category places 1–4, heading and products alike", () => {
      const rows = home.slice(4, 8);
      rows.forEach((row, i) => {
        const nodes = walk(row.componentTree);
        expect(nodes.find((n) => n.type === "categoryList")?.props.offset ?? 0, row.id).toBe(i);
        expect(nodes.find((n) => n.type === "productList")?.props, row.id).toMatchObject({ source: "category", categoryIndex: i + 1 });
      });
      // Each place's demo category has a full row of its own products.
      for (const category of template.demo.categories.slice(0, 4)) {
        expect(template.demo.products.filter((p) => p.categoryId === category.id).length, category.id).toBeGreaterThanOrEqual(8);
      }
    });

    it("uses no photo twice (products, categories and sections)", () => {
      const urls = [
        ...template.demo.products.map((p) => p.image),
        ...template.demo.categories.map((c) => c.image),
        ...[config.header, config.footer, ...home].flatMap((s) => walkShown(s?.componentTree)).flatMap((n) => [n.props.src, n.props.poster]),
      ].filter((u): u is string => typeof u === "string" && u.startsWith("https://"));
      const ids = urls.map((u) => u.replace(/\?.*$/, ""));
      expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
    });
  });

  // Every template of the niche, Liquid or tree: a kit theme by its kit variants (`themeKitParts`), a tree by its library designs.
  it("no two of its templates, Liquid or tree, share a header, footer or hero", () => {
    const partsOf = (t: TemplateDefinition) => {
      const kit = themeKitParts(t.key);
      if (kit) return { header: `kit:header:${kit.header}`, footer: `kit:footer:${kit.footer}`, hero: `kit:hero:${kit.hero}` };
      const c = t.config();
      const home = c.pages.find((p) => p.isHome)!.content.sections;
      return { header: libraryIdOf(t, c.header!.id), footer: libraryIdOf(t, c.footer!.id), hero: libraryIdOf(t, home[0]!.id) };
    };
    for (const part of ["header", "footer", "hero"] as const) {
      const ids = templates.map((t) => partsOf(t)[part]);
      expect(ids.every(Boolean), `${part}: ${ids.join(", ")}`).toBe(true);
      expect(new Set(ids).size, `${part}: ${ids.join(", ")}`).toBe(templates.length);
    }
  });

  it("shares no header, hero, categories or footer design between its templates", () => {
    // The tree templates of the niche: a Liquid theme's chrome and sections are kit code sections, not library designs.
    const trees = templates.filter((t) => !LIQUID.has(t.key));
    const configs = trees.map((t) => ({ t, c: t.config() }));
    const pick = (fn: (x: (typeof configs)[number]) => string | undefined) => configs.map(fn);
    const homeOf = (x: (typeof configs)[number]) => x.c.pages.find((p) => p.isHome)!.content.sections;
    for (const ids of [
      pick((x) => libraryIdOf(x.t, x.c.header!.id)),
      pick((x) => libraryIdOf(x.t, x.c.footer!.id)),
      pick((x) => libraryIdOf(x.t, homeOf(x)[0]!.id)),
      pick((x) => libraryIdOf(x.t, homeOf(x)[1]!.id)),
    ]) {
      expect(new Set(ids).size, ids.join(", ")).toBe(trees.length);
    }
    // A niche of three offers a video hero and a carousel hero. The groups that lost templates with one template per
    // niche (2026-11-12) keep what is left: no carousel rule for them.
    const heroes = pick((x) => libraryIdOf(x.t, homeOf(x)[0]!.id));
    if (keys.length === 3 && trees.length === 3) {
      expect(heroes).toContain("hero-video");
      expect(heroes.some((id) => id?.startsWith("hero-carousel"))).toBe(true);
    }
  });
});
