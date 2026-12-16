import { describe, expect, it } from "vitest";
import { validateSiteConfig, type PageContent } from "@workspace/store-sections";
import { CODE_SERVER_CHECKS } from "@workspace/store-sections/code-server";
import { CODE_TEMPLATES, DEFAULT_TEMPLATE, LANDING_CATEGORY, isLiquidTemplate, prepareTemplateForStore, templateEssentials, templateStarter } from "@workspace/store-sections/templates";
import { findHeroBanners } from "@workspace/store-sections/hero-banners";
import { isNotHeroDesign } from "@workspace/store-sections/render";
import { codeSectionNode } from "@workspace/store-sections/agent";
import { pageAsLiquid, startsWithLiquid } from "./liquid-template.lib";

const ids = () => {
  let n = 0;
  return () => `c${++n}`;
};
const options = (isHome: boolean) => ({ defaultLocale: "ar" as const, isHome, makeId: ids(), isNotHero: isNotHeroDesign });
const isCode = (section: PageContent["sections"][number]) => codeSectionNode(section.componentTree) !== null;

describe("templates as Liquid for new sellers (F-121f)", () => {
  it("every template: valid, the same sections in the same order, and the photo hero still works with Store banner", () => {
    let converted = 0;
    let total = 0;
    for (const template of CODE_TEMPLATES) {
      const config = templateEssentials(template.config());
      const makeId = ids();
      const pages = config.pages.map((page) => (page.kind === "product" ? page : { ...page, content: pageAsLiquid(page.content, { ...options(Boolean(page.isHome)), makeId }) }));
      const checked = validateSiteConfig({ ...config, pages }, { serverChecks: CODE_SERVER_CHECKS });
      expect(checked.success ? [] : checked.issues.slice(0, 2), template.key).toEqual([]);
      pages.forEach((page, i) => {
        const before = config.pages[i]!.content.sections;
        expect(page.content.sections.map((s) => [s.id, s.style]), template.key).toEqual(before.map((s) => [s.id, s.style]));
        if (page.kind === "product") return;
        const hero = page.isHome ? findHeroBanners(before, isNotHeroDesign) : null;
        expect(page.isHome ? findHeroBanners(page.content.sections, isNotHeroDesign) : null, template.key).toEqual(hero);
        for (const section of page.content.sections) {
          total++;
          if (isCode(section)) converted++;
          // Only the photo hero and the home page's grid with page numbers stay Drag & Drop.
          else if (section.id !== hero?.sectionId) expect(JSON.stringify(section.componentTree), `${template.key} ${page.slug}`).toContain('"paginate":true');
        }
      });
    }
    expect(converted / total).toBeGreaterThan(0.7);
  }, 120_000);

  it("a template written in Liquid passes the publish checks as a store applies it, in either language", () => {
    const liquid = CODE_TEMPLATES.filter((t) => isLiquidTemplate(t.key));
    expect(liquid.length).toBeGreaterThanOrEqual(2);
    for (const template of liquid) for (const defaultLocale of ["ar", "en"] as const) {
      const fitted = prepareTemplateForStore(templateEssentials(template.config()), { defaultLocale, storeName: "Nada", formIds: { contact: "c", newsletter: "n" } });
      const checked = validateSiteConfig(fitted, { serverChecks: CODE_SERVER_CHECKS });
      expect(checked.success ? [] : checked.issues.slice(0, 2), template.key).toEqual([]);
      // A store theme keeps at least its hero, collections and products, plus any other Liquid section that lists the
      // store's records (Idda's products showcase of its first category); a landing theme its hero and buy panel (ROADMAP F-132).
      const home = fitted.pages.find((p) => p.isHome)!.content.sections.filter(isCode);
      const essentials = templateEssentials(template.config()).pages.find((p) => p.isHome)!.content.sections.filter(isCode);
      expect(home.map((s) => s.id), template.key).toEqual(essentials.map((s) => s.id));
      if (template.category === LANDING_CATEGORY) expect(home, template.key).toHaveLength(2);
      else expect(home.length, template.key).toBeGreaterThanOrEqual(3);
    }
  }, 120_000);

  it("is only for sellers who signed up since the switch was turned on, with both code switches on", () => {
    const row = (key: string, enabled = true, changedAt: string | null = "2026-12-03 10:00:00+00") => ({ key, enabled, changedAt });
    const all = [row("code_sections"), row("code_blocks"), row("liquid_templates")];
    expect(startsWithLiquid(all, "2026-12-03 10:00:01+00")).toBe(true);
    expect(startsWithLiquid(all, "2026-12-03 09:59:59+00")).toBe(false);
    expect(startsWithLiquid(all, null)).toBe(false);
    for (const off of ["code_sections", "code_blocks", "liquid_templates"]) {
      expect(startsWithLiquid(all.map((r) => (r.key === off ? row(off, false) : r)), "2026-12-04 00:00:00+00")).toBe(false);
      expect(startsWithLiquid(all.filter((r) => r.key !== off), "2026-12-04 00:00:00+00")).toBe(false);
    }
    expect(startsWithLiquid([row("code_sections"), row("code_blocks"), row("liquid_templates", true, null)], "2026-12-04 00:00:00+00")).toBe(false);
  });

  it("never converts a section that is Liquid already (Tallaby Classic v11): the same object stays", () => {
    const home = templateStarter(DEFAULT_TEMPLATE.config()).pages.find((p) => p.isHome)!.content;
    const liquid = home.sections.filter(isCode);
    expect(liquid.map((s) => s.id)).toEqual(["tallaby-classic-hero", "tallaby-classic-collections", "tallaby-classic-products", "tallaby-classic-newsletter"]);
    const after = pageAsLiquid(home, options(true));
    for (const section of liquid) expect(after.sections.find((s) => s.id === section.id)).toBe(section);
    // The tree category carousel still becomes code; the paged grid stays a tree.
    expect(after.sections.filter(isCode).length).toBe(liquid.length + 1);
  });

  it("leaves a section it can't convert as it is", () => {
    const content: PageContent = { sections: [{ id: "s", sectionId: "custom-section", version: 1, props: {}, customCss: "h1{color:red}", componentTree: [{ id: "n", type: "section", props: {}, children: [] }] }] };
    expect(pageAsLiquid(content, options(false))).toBe(content);
  });
});
