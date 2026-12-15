/**
 * The shared checks of the shoes & bags Liquid themes (ROADMAP F-146h):
 * `shanta`, `kasr`, `ghorza`, `tasfya`, `sports-bold` and `safar`. Each theme's
 * own test calls `shoesBagsThemeChecks` after `testLiquidTemplate`: the home
 * order of the quality bar, the products grid rule, a photo between product
 * sections, no product twice in the two grids, its niche pack through its
 * binds, no offer copy, and that no two themes of the industry share a hero
 * or the same header and footer pair. Test-only.
 */
import { describe, expect, it } from "vitest";
import type { SectionInstance } from "../config/schema";
import { isLiquidSection } from "./_liquid";
import { getCodeTemplate } from "./catalog";
import { applyEdition, isEditionReady } from "./editions/apply";
import { EDITIONS } from "./editions/index";
import { nicheTemplateFor } from "./editions/niche-templates";
import type { Edition } from "./editions/types";
import { validateEdition } from "./editions/validate";
import { codeSettings, homeOf, localOf, shownProducts, titleOf, walk } from "./kit/home.test-lib";
import { themeKitParts } from "./kit/theme";
import { OFFER_COPY } from "./no-discounts";
import type { TemplateDefinition } from "./types";

export const SHOES_BAGS_THEMES = ["shanta", "kasr", "ghorza", "tasfya", "sports-bold", "safar"] as const;

const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const codeOf = (section: SectionInstance) => section.componentTree![0]!.children[0]!.props as { source: string; settings: Record<string, unknown>; blocks: { settings: Record<string, unknown> }[] };

/** True when a section draws a photo: a kit section with an image set (on itself or a block), or a library design with one. */
export const hasPhoto = (section: SectionInstance): boolean =>
  isLiquidSection(section)
    ? Boolean(codeOf(section).settings.image) || codeOf(section).blocks.some((block) => Boolean(block.settings.image))
    : walk(section.componentTree).some((n) => n.type === "image" && n.props.src);

/** The hero's look: its kit file and its layout setting. */
const heroLook = (template: TemplateDefinition) => {
  const hero = homeOf(template)[0]!;
  const source = codeOf(hero).source;
  return `${/class="(h[a-z]) /.exec(source)?.[1] ?? "?"}:${String(codeSettings(hero).layout ?? codeSettings(hero).image_shape ?? codeSettings(hero).height ?? "")}`;
};

type Options = {
  /** The home's section ids, in order (without the key). */
  home: readonly string[];
  /** The niche pack the theme is the template of (`NICHE_TEMPLATES`), if any. */
  pack?: Edition;
};

export function shoesBagsThemeChecks(template: TemplateDefinition, { home, pack }: Options) {
  const local = localOf(template.key);
  const byId = (t: TemplateDefinition, id: string) => homeOf(t).find((section) => local(section) === id)!;
  const builds: [string, TemplateDefinition][] = [["its own content", template], ...(pack ? [[`the ${pack.niche} pack`, applyEdition(template, pack)] as [string, TemplateDefinition]] : [])];

  describe(`${template.key} is a shoes & bags Liquid theme`, () => {
    it("keeps its key and industry, is edition-ready, and its pack validates on it", () => {
      expect(getCodeTemplate(template.key)).toBe(template);
      expect(template.category).toBe("shoes-bags");
      expect(isEditionReady(template.key)).toBe(true);
      if (pack) {
        expect(nicheTemplateFor(pack.niche)).toMatchObject({ template: template.key, edition: pack.niche, status: "ready" });
        expect(pack.looks).toContain(template.key);
        expect(validateEdition(pack, template)).toEqual([]);
      }
    });

    it("builds its home as Liquid, the library grid and category carousel between the kit sections", () => {
      const config = template.config();
      expect(isLiquidSection(config.header!)).toBe(true);
      expect(isLiquidSection(config.footer!)).toBe(true);
      expect(homeOf(template).map(local)).toEqual(home);
      expect(homeOf(template).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
    });

    it("shows no rating or other invented figure in its own demo", () => {
      for (const product of template.demo.products) expect(product.rating ?? null, product.slug).toBeNull();
    });

    it("has at most 9 sections: one hero first, the categories second, the newsletter last", () => {
      expect(home.length).toBeLessThanOrEqual(9);
      expect(home[0]).toBe("hero");
      expect(home.filter((id) => id.startsWith("hero"))).toEqual(["hero"]);
      expect(home[1]).toBe("collections");
      expect(home.at(-1)).toBe("newsletter");
    });

    it("has a real products grid: the library grid, 4 across on a computer, 2 on a phone", () => {
      const node = walk(byId(template, "products-grid").componentTree).find((n) => n.type === "productList")!;
      expect(Number(node.props.limit)).toBeGreaterThanOrEqual(4);
      expect(node.style?.columns).toBe(4);
      expect(node.breakpointStyles?.mobile?.columns).toBe(2);
    });

    it("differs from every other shoes & bags theme: its hero, its header and footer pair, its product cards", () => {
      const others = SHOES_BAGS_THEMES.filter((key) => key !== template.key).map((key) => getCodeTemplate(key)!);
      const mine = themeKitParts(template.key)!;
      const card = (t: TemplateDefinition) => ["card_style", "tone", "photo_ratio", "links"].map((key) => String(codeSettings(byIdOf(t, "products"))[key] ?? "")).join("/");
      for (const other of others) {
        const theirs = themeKitParts(other.key);
        if (!theirs) continue;
        expect(heroLook(template), other.key).not.toBe(heroLook(other));
        expect(`${mine.header}/${mine.footer}`, other.key).not.toBe(`${theirs.header}/${theirs.footer}`);
        expect(homeOf(template).map(local), other.key).not.toEqual(homeOf(other).map(localOf(other.key)));
        expect(`${card(template)}`, other.key).not.toBe(`${card(other)}`);
      }
    });
  });

  describe.each(builds)(`${template.key}: the home does not repeat itself, with %s`, (_name, build) => {
    const sections = homeOf(build);
    const ids = sections.map(local);

    it("keeps the home order", () => {
      expect(ids).toEqual(home);
    });

    it("puts a section with a photo between any two product sections", () => {
      const at = ids.flatMap((id, i) => (isProducts(id) ? [i] : []));
      expect(at.length).toBeGreaterThanOrEqual(3);
      for (let n = 1; n < at.length; n++) expect(sections.slice(at[n - 1]! + 1, at[n]).some(hasPhoto), `${ids[at[n - 1]!]} then ${ids[at[n]!]}`).toBe(true);
    });

    it("the main grid and the library grid show four products each, none twice", () => {
      const main = shownProducts(build, byId(build, "products"));
      const grid = shownProducts(build, byId(build, "products-grid"));
      expect(main).toHaveLength(4);
      expect(grid).toHaveLength(4);
      expect(grid.filter((title) => main.includes(title))).toEqual([]);
    });

    it("the category carousel opens with none of the main grid's products, nor the library grid's first", () => {
      const rail = shownProducts(build, byId(build, "products-category-carousel"));
      const grid = shownProducts(build, byId(build, "products-grid"));
      expect(rail.length).toBeGreaterThanOrEqual(3);
      expect(shownProducts(build, byId(build, "products"))).not.toContain(rail[0]);
      expect(rail[0]).not.toBe(grid[0]);
    });

    it("no two adjacent sections share a title", () => {
      const titles = sections.map((section) => titleOf(build, section));
      for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
      expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(5);
    });

    it("carries no offer or discount copy, and every bound text in both languages", () => {
      const config = build.config();
      for (const section of [config.header!, config.footer!, ...config.pages.flatMap((page) => page.content.sections)].filter(isLiquidSection)) {
        const props = codeOf(section);
        for (const value of [...Object.values(props.settings), ...props.blocks.flatMap((block) => Object.values(block.settings))]) {
          if (typeof value !== "object" || value === null || !("ar" in value)) continue;
          const { ar, en } = value as { ar: string; en: string };
          expect(OFFER_COPY.test(`${ar} ${en}`), `${section.id}: ${ar} / ${en}`).toBe(false);
          expect(!ar === !en, `${section.id}: ${ar} / ${en}`).toBe(true);
        }
      }
    });
  });

  if (pack) {
    describe(`${template.key} with the ${pack.niche} pack`, () => {
      const applied = applyEdition(template, pack);
      // What the site says: every tree and every kit section's settings and blocks, not the kit's own code and schema labels.
      const sections = (config: ReturnType<TemplateDefinition["config"]>) => [config.header!, config.footer!, ...config.pages.flatMap((page) => page.content.sections)];
      const said = (section: SectionInstance) => (isLiquidSection(section) ? { settings: codeOf(section).settings, blocks: codeOf(section).blocks } : section.componentTree);
      const text = JSON.stringify({ site: sections(applied.config()).map(said), demo: applied.demo });

      it("shows the pack's shop, copy and photos and its product stage", () => {
        expect(applied.edition).toBe(pack.niche);
        for (const word of [pack.demo.store.name.en, pack.demo.store.name.ar, pack.copy.hero.title.en, pack.photos.story]) expect(text, word).toContain(word);
        expect(applied.config().designSystem.spacing.productStage).toEqual(pack.productStage);
      });

      it("leaves no other niche's shop", () => {
        for (const other of EDITIONS.filter((edition) => edition.niche !== pack.niche)) {
          for (const name of [other.demo.store.name.en, other.demo.store.name.ar]) expect(text.includes(`"${name}`) || text.includes(` ${name} `), `${other.niche}: ${name}`).toBe(false);
        }
      });
    });
  }
}

const byIdOf = (template: TemplateDefinition, id: string) => homeOf(template).find((section) => localOf(template.key)(section) === id)!;
