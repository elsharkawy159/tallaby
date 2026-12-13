/**
 * The AI store builder and Liquid themes (plan task 7, kit README "AI builder
 * and Liquid themes"). The builder fills a Liquid theme only through a niche
 * pack (`applyEdition` writes the pack's copy and photos into the bound
 * settings); its site copy step writes tree text only. So it may offer a
 * Liquid theme only when that store's niche has a pack on it, and never the
 * hand-written Liquid templates, which take no packs. The fixture theme is
 * never registered.
 */
import { describe, expect, it } from "vitest";
import type { SectionInstance, SiteConfig } from "../../config/schema";
import { CODE_TEMPLATES, DEFAULT_TEMPLATE, isLiquidTemplate } from "../catalog";
import { applyEdition } from "../editions/apply";
import { builderOffers, builderTemplates, EDITIONS, editionOnLook, themeDemoStoreName } from "../editions/index";
import { DRESSES } from "../editions/packs/fashion/dresses";
import type { Edition } from "../editions/types";
import { templateEssentials } from "../essentials";
import { prepareTemplateForStore } from "../prepare";
import { FIXTURE_CONTENT, FIXTURE_KEY, FIXTURE_THEME } from "./__fixtures__/theme.fixture";

const onFixture = (pack: Edition): Edition => ({ ...pack, looks: [FIXTURE_KEY, ...pack.looks] });
const PACKS: readonly Edition[] = [onFixture(DRESSES)];
/** The catalog, with the fixture theme in it (it is never registered). */
const lookup = (key: string) => (key === FIXTURE_KEY ? FIXTURE_THEME : CODE_TEMPLATES.find((template) => template.key === key));
const NATIVE_LIQUID = CODE_TEMPLATES.filter((template) => isLiquidTemplate(template.key));

describe("which templates the AI store builder may offer", () => {
  it("offers every tree template, with or without a niche", () => {
    for (const niche of [null, "dresses", "no-such-niche"]) expect(builderOffers(DEFAULT_TEMPLATE, niche)).toBe(true);
    const fashionLuxe = CODE_TEMPLATES.find((template) => template.key === "fashion-luxe")!;
    expect(builderOffers(fashionLuxe, null)).toBe(true);
  });

  it("never offers a hand-written Liquid template: it takes no packs, so the builder could not fill it", () => {
    expect(NATIVE_LIQUID.map((template) => template.key)).toEqual(expect.arrayContaining(["yasmin", "noura", "dafa", "mihna"]));
    for (const template of NATIVE_LIQUID) {
      for (const niche of [null, ...EDITIONS.map((edition) => edition.niche)]) expect(builderOffers(template, niche), `${template.key} ${niche}`).toBe(false);
      expect(builderTemplates()).not.toContain(template);
    }
  });

  it("offers a Liquid theme only to a store whose niche has a pack on it", () => {
    expect(builderOffers(FIXTURE_THEME, "dresses", PACKS)).toBe(true);
    expect(builderOffers(FIXTURE_THEME, null, PACKS)).toBe(false);
    expect(builderOffers(FIXTURE_THEME, "skincare", PACKS)).toBe(false);
    expect(builderOffers(FIXTURE_THEME, "dresses", [DRESSES])).toBe(false);
  });

  it("chooses from every tree template and every Liquid theme that takes packs", () => {
    const pool = builderTemplates([...CODE_TEMPLATES, FIXTURE_THEME]);
    expect(pool).toContain(FIXTURE_THEME);
    expect(pool).toContain(DEFAULT_TEMPLATE);
    for (const template of NATIVE_LIQUID) expect(pool).not.toContain(template);
    expect(pool).toHaveLength(CODE_TEMPLATES.length - NATIVE_LIQUID.length + 1);
  });
});

/** The settings of the kit section placed as `<key>-<id>`. */
const settingsOf = (config: SiteConfig, id: string) => {
  const sections = [config.header, config.footer, ...config.pages.flatMap((page) => page.content.sections)].filter((s): s is SectionInstance => !!s);
  const section = sections.find((s) => s.id === `${FIXTURE_KEY}-${id}`);
  return (section?.componentTree?.[0]?.children[0]?.props as { settings: Record<string, unknown> } | undefined)?.settings;
};

describe("what the builder installs on a Liquid theme (the edition, then the store's own name and forms)", () => {
  const edition = editionOnLook(FIXTURE_KEY, "dresses", PACKS)!;
  const built = applyEdition(FIXTURE_THEME, edition);
  const config = built.config();
  // As `applyStoreTemplate` does: the essentials, then the store's name (in place of the pack's demo shop's too) and forms.
  const installed = prepareTemplateForStore(templateEssentials(config), {
    defaultLocale: "ar",
    storeName: "Nada",
    // What `applyStoreTemplate` passes (`installStoreDetails`): the pack's demo shop, found from the theme and the niche.
    demoStoreName: themeDemoStoreName(FIXTURE_KEY, "dresses", PACKS, lookup),
    formIds: { contact: "c1", newsletter: "n1" },
  });

  it("finds the pack the shortlist offered", () => {
    expect(edition.niche).toBe("dresses");
  });

  it("fills the hero with the pack's title and photo, never the theme's own", () => {
    const hero = settingsOf(installed, "hero")!;
    expect(hero.heading).toEqual(DRESSES.copy.hero.title);
    expect(hero.image).toBe(DRESSES.photos.hero.wide);
    expect(JSON.stringify(installed)).not.toContain(FIXTURE_CONTENT.hero!.title!.ar);
  });

  it("gives the categories the pack's photos and keeps the store's own category list", () => {
    expect(settingsOf(config, "feature")!.image).toBe(DRESSES.photos.tiles[0]);
    expect(built.demo.categories.map((category) => category.image)).toEqual(DRESSES.photos.tiles);
    expect(settingsOf(installed, "collections")).toBeDefined();
  });

  it("carries the store's own name and forms, never the demo shop's", () => {
    const shown = JSON.stringify([installed.header?.componentTree, installed.footer?.componentTree, installed.pages.map((page) => page.content.sections)]);
    for (const name of [FIXTURE_THEME.name.ar, FIXTURE_THEME.name.en, built.demo.store.name.ar, built.demo.store.name.en, FIXTURE_THEME.demo.store.name.ar, FIXTURE_THEME.demo.store.name.en]) {
      expect(shown, name).not.toContain(name);
    }
    // The newsletter is not kept on apply (essentials); the contact page's library form gets the store's form.
    expect(shown).toContain(`"formId":"c1"`);
  });

  it("writes the store's name where the pack's copy names its demo shop", () => {
    const line = DRESSES.copy.footer!.line!;
    const demo = DRESSES.demo.store.name;
    // "دانتيلا: فساتين لكل مناسبة، مختارة بعناية." names the pack's demo shop, Dantella.
    expect(line.ar).toContain(demo.ar);
    expect(settingsOf(installed, "footer")!.about).toEqual({ ar: line.ar.replace(demo.ar, "Nada"), en: line.en.replace(demo.en, "Nada") });
  });
});

describe("the demo shop name an install swaps for the store's (`themeDemoStoreName`)", () => {
  it("is the pack's demo shop with an edition, the theme's own without one", () => {
    expect(themeDemoStoreName(FIXTURE_KEY, "dresses", PACKS, lookup)).toEqual({ ar: "دانتيلا", en: "Dantella" });
    expect(DRESSES.demo.store.name).toEqual({ ar: "دانتيلا", en: "Dantella" });
    expect(FIXTURE_THEME.demo.store.name).not.toEqual(DRESSES.demo.store.name);
    for (const niche of [null, undefined, "skincare"]) expect(themeDemoStoreName(FIXTURE_KEY, niche, PACKS, lookup), String(niche)).toEqual(FIXTURE_THEME.demo.store.name);
    // Not in the catalog it was given: nothing.
    expect(themeDemoStoreName(FIXTURE_KEY, "dresses", PACKS)).toBeUndefined();
  });

  it("is only a Liquid theme's: tree templates and hand-written Liquid templates keep their copy as it is", () => {
    expect(themeDemoStoreName(DEFAULT_TEMPLATE.key)).toBeUndefined();
    expect(themeDemoStoreName("fashion-luxe", "dresses")).toBeUndefined();
    for (const template of NATIVE_LIQUID) expect(themeDemoStoreName(template.key), template.key).toBeUndefined();
    expect(themeDemoStoreName("no-such-template")).toBeUndefined();
  });
});

describe("prepareTemplateForStore with a demo shop name", () => {
  const DEMO = { ar: "دانتيلا", en: "Dantella" };
  const swap = (config: SiteConfig) => prepareTemplateForStore(config, { defaultLocale: "ar", storeName: "Nada", demoStoreName: DEMO });
  const own = FIXTURE_THEME.config();
  const footer = own.footer!;
  const root = footer.componentTree![0]!;
  const code = root.children[0]!;
  const withAbout = (about: unknown): SiteConfig => ({
    ...own,
    footer: { ...footer, componentTree: [{ ...root, children: [{ ...code, props: { ...code.props, settings: { ...(code.props.settings as object), about } } }] }] },
  });
  const aboutOf = (config: SiteConfig) => (config.footer!.componentTree![0]!.children[0]!.props.settings as Record<string, unknown>).about;

  it("swaps the demo name, as a whole word, in a Liquid section's text settings", () => {
    expect(aboutOf(swap(withAbout({ ar: "دانتيلا: فساتين.", en: "Dantella: dresses. Dantellas stay." })))).toEqual({ ar: "Nada: فساتين.", en: "Nada: dresses. Dantellas stay." });
    expect(aboutOf(swap(withAbout("Dantella sells dresses")))).toBe("Nada sells dresses");
  });

  it("leaves a setting that names no demo shop, and an install with no store name, as they are", () => {
    expect(aboutOf(swap(withAbout({ ar: "فساتين", en: "Dresses" })))).toEqual({ ar: "فساتين", en: "Dresses" });
    expect(aboutOf(prepareTemplateForStore(withAbout("Dantella"), { defaultLocale: "ar", demoStoreName: DEMO }))).toBe("Dantella");
  });

  it("leaves a tree text that names the demo shop alone (tree templates keep their behaviour)", () => {
    const tree: SiteConfig = { ...own, footer: { ...footer, componentTree: [{ id: "t", type: "text", props: { text: "Dantella" }, children: [] }] } };
    expect(swap(tree).footer!.componentTree![0]!.props.text).toBe("Dantella");
  });
});
