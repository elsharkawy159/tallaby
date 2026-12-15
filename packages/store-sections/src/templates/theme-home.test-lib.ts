/**
 * The checks every kit theme of a niche shares (F-146h, the fashion batch):
 * its home holds the quality bar (store-templates skill), its library grid is
 * a real grid, a niche pack fills it through its binds and leaves none of the
 * theme's own demo store, and no bound text is an offer or one-sided.
 * Each theme's own test calls `testThemeHome` next to `testLiquidTemplate`.
 * Test-only.
 */
import { describe, expect, it } from "vitest";
import type { ComponentNode, SectionInstance } from "../config/schema";
import { isLiquidSection } from "./_liquid";
import { applyEdition } from "./editions/apply";
import { getEdition } from "./editions/index";
import { validateEdition } from "./editions/validate";
import { homeOf, localOf, shownProducts } from "./kit/home.test-lib";
import { OFFER_COPY } from "./no-discounts";
import type { TemplateDefinition } from "./types";

type Options = {
  /** The home's section ids, in order (kit sections by their placed id, library designs by their design id). */
  home: readonly string[];
  /** The niche pack the theme takes, if any. */
  pack?: string;
  /** Words of the theme's own demo store that must not survive the pack (its name, its own copy). */
  ownWords?: readonly string[];
};

const walk = (nodes: readonly ComponentNode[] | undefined): ComponentNode[] => (nodes ?? []).flatMap((n) => [n, ...walk(n.children)]);
const isProducts = (id: string) => id === "products" || id.startsWith("products-");

/** Every bound text of the Liquid sections: both languages or neither, and no offer copy. */
function checkBoundText(template: TemplateDefinition) {
  const config = template.config();
  for (const section of [config.header!, config.footer!, ...config.pages.flatMap((page) => page.content.sections)].filter(isLiquidSection)) {
    const props = section.componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { settings: Record<string, unknown> }[] };
    for (const value of [...Object.values(props.settings), ...props.blocks.flatMap((block) => Object.values(block.settings))]) {
      if (typeof value !== "object" || value === null || !("ar" in value)) continue;
      const { ar, en } = value as { ar: string; en: string };
      expect(OFFER_COPY.test(`${ar} ${en}`), `${section.id}: ${ar} / ${en}`).toBe(false);
      expect(!ar === !en, `${section.id}: ${ar} / ${en}`).toBe(true);
    }
  }
}

export function testThemeHome(template: TemplateDefinition, { home, pack, ownWords = [] }: Options) {
  const local = localOf(template.key);
  const sections = homeOf(template);
  const ids = sections.map(local);

  describe(`${template.key}: the home follows the quality bar`, () => {
    it("is built as planned: header, footer and home in Liquid, the library designs between them", () => {
      const config = template.config();
      expect(isLiquidSection(config.header!)).toBe(true);
      expect(isLiquidSection(config.footer!)).toBe(true);
      expect(ids).toEqual(home);
    });

    it("has at most 9 sections: one hero first, the categories second, the newsletter last", () => {
      expect(sections.length).toBeLessThanOrEqual(9);
      expect(ids[0]).toBe("hero");
      expect(ids.filter((id) => id.startsWith("hero"))).toEqual(["hero"]);
      expect(ids[1]).toBe("collections");
      expect(ids.at(-1)).toBe("newsletter");
    });

    it("never sets two product sections side by side", () => {
      for (let i = 1; i < ids.length; i++) expect(isProducts(ids[i]!) && isProducts(ids[i - 1]!), `${ids[i - 1]} then ${ids[i]}`).toBe(false);
    });

    it("has a real products grid: the library grid, 4 across on a computer and 2 on a phone", () => {
      const grid = sections.find((section) => local(section) === "products-grid")!;
      const node = walk(grid.componentTree).find((n) => n.type === "productList")!;
      expect(Number(node.props.limit)).toBeGreaterThanOrEqual(4);
      expect(node.style?.columns).toBe(4);
      expect(node.breakpointStyles?.mobile?.columns).toBe(2);
    });

    it("leads its two grids with different products", () => {
      const byId = (id: string) => sections.find((section) => local(section) === id)!;
      const main = shownProducts(template, byId("products"));
      const grid = shownProducts(template, byId("products-grid"));
      expect(main).toHaveLength(4);
      expect(grid.slice(0, 4).filter((title) => main.includes(title))).toEqual([]);
    });

    it("carries no offer copy, and every bound text in both languages", () => checkBoundText(template));
  });

  if (!pack) return;
  describe(`${template.key}: with the ${pack} pack`, () => {
    const edition = getEdition(pack)!;
    const applied = applyEdition(template, edition);
    const text = JSON.stringify({ config: applied.config(), demo: applied.demo });

    it("validates the pack", () => {
      expect(edition.looks).toContain(template.key);
      expect(validateEdition(edition, template)).toEqual([]);
    });

    it("shows the pack's shop, copy and photos, and keeps the same home", () => {
      for (const word of [edition.demo.store.name.ar, edition.demo.store.name.en, edition.copy.hero.title.ar, edition.copy.hero.title.en, edition.photos.story]) expect(text, word).toContain(word);
      expect(homeOf(applied).map(local)).toEqual(home);
      expect(applied.config().designSystem.spacing.productStage).toEqual(edition.productStage);
    });

    it("leaves none of the theme's own demo store", () => {
      for (const word of ownWords) expect(text.includes(word), word).toBe(false);
    });

    it("carries no offer copy, and every bound text in both languages", () => checkBoundText(applied));
  });
}

/** A section of a theme's home by its local id. */
export const homeSection = (template: TemplateDefinition, id: string): SectionInstance => homeOf(template).find((section) => localOf(template.key)(section) === id)!;
