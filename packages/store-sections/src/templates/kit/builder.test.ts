/**
 * The AI store builder and Liquid themes (plan task 7, kit README "AI builder
 * and Liquid themes"). The builder fills a Liquid theme only through a niche
 * pack (`applyEdition` writes the pack's copy and photos into the bound
 * settings); its site copy step writes tree text only. So it may offer a
 * Liquid theme only when that store's niche has a pack on it, and never the
 * hand-written Liquid templates, which take no packs, except Tallaby Classic,
 * installed as is (`BUILDER_AS_IS_TEMPLATES`). The fixture theme is never
 * registered.
 */
import { describe, expect, it } from "vitest";
import type { SectionInstance, SiteConfig } from "../../config/schema";
import { CODE_TEMPLATES, DEFAULT_TEMPLATE, isLiquidTemplate } from "../catalog";
import { applyEdition, isEditionReady } from "../editions/apply";
import { BUILDER_AS_IS_TEMPLATES, builderChoices, builderOffers, builderTemplates, EDITIONS, editionOnLook, themeShopName } from "../editions/index";
import { DRESSES } from "../editions/packs/fashion/dresses";
import type { Edition } from "../editions/types";
import { templateEssentials } from "../essentials";
import { prepareTemplateForStore, type ShopNameSwap } from "../prepare";
import { shopNameTargets } from "./theme";
import { FIXTURE_CONTENT, FIXTURE_KEY, FIXTURE_THEME } from "./__fixtures__/theme.fixture";
import { CLASSIC_TREE } from "../editions/__fixtures__/classic-tree.fixture";

const onFixture = (pack: Edition): Edition => ({ ...pack, looks: [FIXTURE_KEY, ...pack.looks] });
const PACKS: readonly Edition[] = [onFixture(DRESSES)];
/** The catalog, with the fixture theme in it (it is never registered). */
const lookup = (key: string) => (key === FIXTURE_KEY ? FIXTURE_THEME : CODE_TEMPLATES.find((template) => template.key === key));
/**
 * An edition-ready tree look of the catalogue (the first left); since the food batch (F-146h, 2026-12-15) every
 * edition-ready look is a Liquid theme, so then any other tree template; once none is left (Tallaby Classic, v11, was
 * the last), the test-only tree of Classic v10 under its own key (it is never registered).
 */
const TREE_LOOK = () =>
  CODE_TEMPLATES.find((template) => isEditionReady(template.key) && !isLiquidTemplate(template.key)) ??
  CODE_TEMPLATES.find((template) => template !== DEFAULT_TEMPLATE && !isLiquidTemplate(template.key)) ??
  { ...CLASSIC_TREE, key: "classic-tree" };
/**
 * The hand-written Liquid templates: Liquid, no edition-ready look (a kit theme such as `fashion-luxe` takes packs),
 * and not installed as is like Tallaby Classic (`BUILDER_AS_IS_TEMPLATES`).
 */
const NATIVE_LIQUID = CODE_TEMPLATES.filter(
  (template) => isLiquidTemplate(template.key) && !isEditionReady(template.key) && !BUILDER_AS_IS_TEMPLATES.includes(template.key),
);

describe("which templates the AI store builder may offer", () => {
  it("offers every tree template, with or without a niche", () => {
    // Tallaby Classic v10, the test-only tree fixture (Classic itself is Liquid since v11).
    for (const niche of [null, "dresses", "no-such-niche"]) expect(builderOffers(CLASSIC_TREE, niche)).toBe(true);
    // An edition-ready tree look, whichever is left as the batches turn looks into Liquid themes (`fashion-luxe` and `vella` were ones).
    const tree = TREE_LOOK();
    expect(isLiquidTemplate(tree.key)).toBe(false);
    expect(builderOffers(tree, null)).toBe(true);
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

  it("chooses from every tree template, every Liquid theme that takes packs and Tallaby Classic", () => {
    const pool = builderTemplates([...CODE_TEMPLATES, FIXTURE_THEME]);
    expect(pool).toContain(FIXTURE_THEME);
    expect(pool).toContain(DEFAULT_TEMPLATE);
    for (const template of NATIVE_LIQUID) expect(pool).not.toContain(template);
    expect(pool).toHaveLength(CODE_TEMPLATES.length - NATIVE_LIQUID.length + 1);
  });

  it("offers Tallaby Classic as it did before v11 (a tree then): to every store, with or without a pack, installed as is", () => {
    // Liquid since v11 and it takes no packs, yet the builder installs it with its own content, as it did the tree.
    expect(isLiquidTemplate(DEFAULT_TEMPLATE.key)).toBe(true);
    expect(isEditionReady(DEFAULT_TEMPLATE.key)).toBe(false);
    expect(BUILDER_AS_IS_TEMPLATES).toEqual([DEFAULT_TEMPLATE.key]);
    expect(NATIVE_LIQUID).not.toContain(DEFAULT_TEMPLATE);
    for (const niche of [null, "dresses", "no-such-niche", ...EDITIONS.map((edition) => edition.niche)]) {
      expect(builderOffers(DEFAULT_TEMPLATE, niche), String(niche)).toBe(true);
      expect(builderChoices(CODE_TEMPLATES, niche), String(niche)).toContain(DEFAULT_TEMPLATE);
    }
    // Also when the niche's pack is on a template of the pool, where `builderOffers` drops Liquid themes without it.
    expect(builderChoices([...CODE_TEMPLATES, FIXTURE_THEME], "dresses", PACKS)).toEqual(expect.arrayContaining([FIXTURE_THEME, DEFAULT_TEMPLATE]));
    // No shop name swap on its install, as for the tree: the store's name goes in through `prepareTemplateForStore`, as when seeding.
    for (const niche of [null, "dresses"]) expect(themeShopName(DEFAULT_TEMPLATE.key, niche)).toBeUndefined();
  });
});

/** The settings of the kit section placed as `<key>-<id>`. */
const settingsOf = (config: SiteConfig, id: string) => {
  const sections = [config.header, config.footer, ...config.pages.flatMap((page) => page.content.sections)].filter((s): s is SectionInstance => !!s);
  const section = sections.find((s) => s.id === `${FIXTURE_KEY}-${id}`);
  return (section?.componentTree?.[0]?.children[0]?.props as { settings: Record<string, unknown> } | undefined)?.settings;
};

/** The pack with its demo shop name also used as an ordinary word in the hero ("lace"), as a pack may well write it. */
const LACE: Edition = {
  ...DRESSES,
  looks: [FIXTURE_KEY, ...DRESSES.looks],
  copy: { ...DRESSES.copy, hero: { ...DRESSES.copy.hero, title: { ar: "فستان سهرة دانتيلا", en: "An evening dress in Dantella lace" } } },
};

/** What `applyStoreTemplate` does: the edition, the essentials, then the store's details (`installStoreDetails` → `themeShopName`). */
function install(pack: Edition, storeName = "Nada") {
  const built = applyEdition(FIXTURE_THEME, editionOnLook(FIXTURE_KEY, pack.niche, [pack])!);
  const config = templateEssentials(built.config());
  const shopName = themeShopName(FIXTURE_KEY, pack.niche, [pack], lookup);
  return { built, config, shopName, installed: prepareTemplateForStore(config, { defaultLocale: "ar", storeName, formIds: { contact: "c1", newsletter: "n1" }, ...(shopName && { shopName }) }) };
}

describe("what the builder installs on a Liquid theme (the edition, then the store's own name and forms)", () => {
  const edition = editionOnLook(FIXTURE_KEY, "dresses", PACKS)!;
  const { built, installed } = install(onFixture(DRESSES));
  const config = built.config();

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
    expect(String((settingsOf(installed, "about")!.text as { ar: string }).ar)).not.toContain(demo.ar);
  });
});

describe("the demo shop name is swapped only in the settings bound to a slot that names the shop", () => {
  const { config, installed } = install(LACE);

  it("keeps the word in a hero bound to hero.title, and writes the store's name in the footer and About text", () => {
    expect(settingsOf(installed, "hero")!.heading).toEqual(LACE.copy.hero.title);
    expect(settingsOf(installed, "footer")!.about).toEqual({ ar: DRESSES.copy.footer!.line!.ar.replace("دانتيلا", "Nada"), en: DRESSES.copy.footer!.line!.en.replace("Dantella", "Nada") });
    expect((settingsOf(installed, "about")!.text as { ar: string }).ar).toBe(DRESSES.copy.about.text.ar.replace("دانتيلا", "Nada"));
  });

  it("is idempotent and never changes its input", () => {
    const before = JSON.stringify(config);
    const shopName = themeShopName(FIXTURE_KEY, "dresses", [LACE], lookup)!;
    const again = prepareTemplateForStore(installed, { defaultLocale: "ar", storeName: "Nada", shopName });
    expect(JSON.stringify(again)).toBe(JSON.stringify(installed));
    expect(JSON.stringify(config)).toBe(before);
  });

  it("leaves a shop-name setting that does not name the demo shop as it is", () => {
    const quiet: Edition = { ...LACE, copy: { ...LACE.copy, footer: { line: { ar: "فساتين لكل مناسبة.", en: "Dresses for every occasion." } } } };
    expect(settingsOf(install(quiet).installed, "footer")!.about).toEqual(quiet.copy.footer!.line);
  });
});

describe("the shop name an install swaps (`themeShopName`, `shopNameTargets`)", () => {
  it("binds the fixture theme's footer line and About text, the slots that name the shop, and nothing else", () => {
    expect(shopNameTargets(FIXTURE_KEY)).toEqual([
      { section: `${FIXTURE_KEY}-footer`, setting: "about" },
      { section: `${FIXTURE_KEY}-about`, setting: "text" },
    ]);
    expect(shopNameTargets("no-such-theme")).toEqual([]);
  });

  it("is the pack's demo shop with an edition, the theme's own without one, with the theme's targets", () => {
    const targets = shopNameTargets(FIXTURE_KEY);
    expect(themeShopName(FIXTURE_KEY, "dresses", PACKS, lookup)).toEqual({ demo: { ar: "دانتيلا", en: "Dantella" }, targets });
    expect(FIXTURE_THEME.demo.store.name).not.toEqual(DRESSES.demo.store.name);
    for (const niche of [null, undefined, "skincare"]) expect(themeShopName(FIXTURE_KEY, niche, PACKS, lookup), String(niche)).toEqual({ demo: FIXTURE_THEME.demo.store.name, targets });
    // Not in the catalog it was given: nothing.
    expect(themeShopName(FIXTURE_KEY, "dresses", PACKS)).toBeUndefined();
  });

  it("is only a Liquid theme's: tree templates and hand-written Liquid templates keep their copy as it is", () => {
    expect(themeShopName(DEFAULT_TEMPLATE.key)).toBeUndefined();
    expect(themeShopName(TREE_LOOK().key)).toBeUndefined();
    for (const template of NATIVE_LIQUID) expect(themeShopName(template.key), template.key).toBeUndefined();
    expect(themeShopName("no-such-template")).toBeUndefined();
  });
});

describe("prepareTemplateForStore with a shop name swap", () => {
  const own = FIXTURE_THEME.config();
  const footer = own.footer!;
  const root = footer.componentTree![0]!;
  const code = root.children[0]!;
  const SWAP: ShopNameSwap = { demo: { ar: "دانتيلا", en: "Dantella" }, targets: [{ section: footer.id, setting: "about" }] };
  const swap = (config: SiteConfig, shopName: ShopNameSwap = SWAP) => prepareTemplateForStore(config, { defaultLocale: "ar", storeName: "Nada", shopName });
  const withSettings = (settings: Record<string, unknown>): SiteConfig => ({
    ...own,
    footer: { ...footer, componentTree: [{ ...root, children: [{ ...code, props: { ...code.props, settings: { ...(code.props.settings as object), ...settings } } }] }] },
  });
  const settingsOfFooter = (config: SiteConfig) => config.footer!.componentTree![0]!.children[0]!.props.settings as Record<string, unknown>;

  it("swaps the demo name, as a whole word, in a target setting", () => {
    expect(settingsOfFooter(swap(withSettings({ about: { ar: "دانتيلا: فساتين.", en: "Dantella: dresses. Dantellas stay." } }))).about).toEqual({ ar: "Nada: فساتين.", en: "Nada: dresses. Dantellas stay." });
    expect(settingsOfFooter(swap(withSettings({ about: "Dantella sells dresses" }))).about).toBe("Nada sells dresses");
  });

  it("never touches a setting that is not a target, even one that names the demo shop", () => {
    const settings = settingsOfFooter(swap(withSettings({ about: "Dantella", copyright: { ar: "دانتيلا", en: "Dantella" } })));
    expect(settings.about).toBe("Nada");
    expect(settings.copyright).toEqual({ ar: "دانتيلا", en: "Dantella" });
    // The same setting id in another section is not a target either.
    expect(settingsOfFooter(swap(withSettings({ about: "Dantella" }), { ...SWAP, targets: [{ section: "other-section", setting: "about" }] })).about).toBe("Dantella");
  });

  it("swaps a target block setting by its block id only", () => {
    const blocks = [
      { id: "link-1", type: "link", settings: { label: "Dantella" } },
      { id: "link-2", type: "link", settings: { label: "Dantella" } },
    ];
    const config: SiteConfig = { ...own, footer: { ...footer, componentTree: [{ ...root, children: [{ ...code, props: { ...code.props, blocks } }] }] } };
    const out = swap(config, { ...SWAP, targets: [{ section: footer.id, setting: "label", block: "link-2" }] });
    const labels = (out.footer!.componentTree![0]!.children[0]!.props.blocks as { settings: { label: string } }[]).map((block) => block.settings.label);
    expect(labels).toEqual(["Dantella", "Nada"]);
    expect(blocks[1]!.settings.label).toBe("Dantella");
  });

  it("leaves everything as it is with no store name, and a tree text that names the demo shop alone", () => {
    expect(settingsOfFooter(prepareTemplateForStore(withSettings({ about: "Dantella" }), { defaultLocale: "ar", shopName: SWAP })).about).toBe("Dantella");
    const tree: SiteConfig = { ...own, footer: { ...footer, componentTree: [{ id: "t", type: "text", props: { text: "Dantella", about: "Dantella" }, children: [] }] } };
    expect(swap(tree).footer!.componentTree![0]!.props).toEqual({ text: "Dantella", about: "Dantella" });
  });
});
