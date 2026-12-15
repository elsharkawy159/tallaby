/**
 * A new store's starting site (`seedStarterSite`), without the database: the
 * default template (Tallaby Classic) with or without its niche pack (F-139),
 * `templateStarter`, the forms it asks for and `fitStarterSite`. Since Classic
 * v11 its page sections are Liquid and its header and footer element trees.
 */
import { describe, expect, it } from "vitest";
import { validateSiteConfig, type SectionInstance, type SiteConfig } from "@workspace/store-sections";
import { CODE_SERVER_CHECKS } from "@workspace/store-sections/code-server";
import { DEFAULT_TEMPLATE, getEdition, isLiquidSection, prepareTemplateForStore, templateEssentials, templateFormNeeds, templateStarter } from "@workspace/store-sections/templates";
import { codeTemplateConfig, loadDefaultTemplate } from "../store-sites/template-rows.server";
import { installStoreDetails } from "../store-sites/templates.server";
import { fitStarterSite, starterLocale } from "./starter-site.lib";

type Node = { type: string; props: Record<string, unknown>; children?: Node[] };
const walk = (nodes: readonly Node[] | undefined): Node[] => (nodes ?? []).flatMap((n) => [n, ...walk(n.children)]);
const treeOf = (section: SectionInstance | null | undefined) => walk(section?.componentTree as Node[] | undefined);
const settingsOf = (section: SectionInstance) => (section.componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { type: string; settings: Record<string, unknown> }[] });
const sectionsOf = (site: SiteConfig, slug: string) => site.pages.find((p) => p.slug === slug)!.content.sections;

/** What `seedStarterSite` writes, with made-up form ids for the forms it would create. */
async function seeded(store: { name: string; defaultLocale: string }, niche?: string) {
  const template = (await loadDefaultTemplate(undefined, niche))!;
  const config = templateStarter(template.config);
  const kinds = templateFormNeeds(config);
  const formIds = Object.fromEntries(kinds.map((kind) => [kind, `form-${kind}`]));
  return { kinds, site: fitStarterSite(config, store, formIds)! };
}

describe("a new store's starting site (Tallaby Classic v11)", () => {
  it("is the default template, with Liquid page sections and the tree header, footer and product page", async () => {
    const { site } = await seeded({ name: "Nour Shop", defaultLocale: "ar" });
    expect(site).not.toBeNull();
    expect(DEFAULT_TEMPLATE.key).toBe("tallaby-classic");
    const checked = validateSiteConfig(site, { serverChecks: CODE_SERVER_CHECKS });
    expect(checked.success ? [] : checked.issues).toEqual([]);
    // The seller's Header & footer page reaches tree chrome only (F-143i).
    expect(isLiquidSection(site.header!)).toBe(false);
    expect(isLiquidSection(site.footer!)).toBe(false);
    const home = sectionsOf(site, "home");
    expect(home.filter(isLiquidSection).map((s) => s.id)).toEqual(["tallaby-classic-hero", "tallaby-classic-collections", "tallaby-classic-products", "tallaby-classic-newsletter"]);
    for (const slug of ["about", "contact", "faq", "privacy", "terms"]) expect(sectionsOf(site, slug).every(isLiquidSection), slug).toBe(true);
    expect(site.pages.find((p) => p.kind === "product")!.content.sections.some(isLiquidSection)).toBe(false);
    // The home's main grid (a tree) shows 12 products a page.
    expect(home.flatMap(treeOf).filter((n) => n.props.paginate === true)).toHaveLength(1);
  });

  it("binds the newsletter and contact forms it creates, and writes the store's name into the header and footer", async () => {
    const { kinds, site } = await seeded({ name: "Nour Shop", defaultLocale: "ar" });
    expect(kinds).toEqual(["newsletter", "contact"]);
    expect(settingsOf(sectionsOf(site, "home").find((s) => s.id === "tallaby-classic-newsletter")!).settings.form).toBe("form-newsletter");
    expect(settingsOf(sectionsOf(site, "contact").find((s) => s.id === "tallaby-classic-contact")!).settings.form).toBe("form-contact");
    const header = treeOf(site.header);
    expect(header.find((n) => n.props.role === "storeName")!.props.text).toBe("Nour Shop");
    expect(new Set(header.filter((n) => n.props.role === "storeWelcome").map((n) => n.props.text))).toEqual(new Set(["أهلًا بك في Nour Shop"]));
    expect(String(treeOf(site.footer).find((n) => n.props.role === "copyright")!.props.text)).toContain("Nour Shop");
    // No demo shop name anywhere the store shows.
    expect(JSON.stringify(site)).not.toMatch(/كلاسيك ستور|Classic Store/);
  });

  it("gives an English-default store English first, and both languages in its Liquid sections", async () => {
    expect(starterLocale("en")).toBe("en");
    expect(starterLocale("fr")).toBe("ar");
    const { site } = await seeded({ name: "Nour Shop", defaultLocale: "en" });
    expect(treeOf(site.header).find((n) => n.props.role === "storeWelcome")!.props.text).toBe("Welcome to Nour Shop");
    const hero = settingsOf(sectionsOf(site, "home").find((s) => s.id === "tallaby-classic-hero")!);
    expect(hero.blocks[0]!.settings.heading).toEqual({ ar: "كل ما تحتاجه في مكان واحد", en: "Everything you need, one place" });
  });

  it("starts a store with a pack for its niche with the pack's hero in the Liquid hero (F-139)", async () => {
    const tshirts = getEdition("tshirts")!;
    const { site } = await seeded({ name: "Nour Shop", defaultLocale: "ar" }, "tshirts");
    const hero = settingsOf(sectionsOf(site, "home").find((s) => s.id === "tallaby-classic-hero")!);
    expect(hero.blocks[0]!.settings.heading).toEqual(tshirts.copy.hero.title);
    expect(hero.blocks[0]!.settings.image).toBe(tshirts.photos.hero.wide);
    expect(settingsOf(sectionsOf(site, "about").find((s) => s.id === "tallaby-classic-about-header")!).settings.line).toEqual(tshirts.copy.about.line);
    expect(validateSiteConfig(site, { serverChecks: CODE_SERVER_CHECKS }).success).toBe(true);
  });

  it("is what an install of Classic with no edition (the AI builder's, `applyStoreTemplate`) puts in each section it keeps", async () => {
    const store = { name: "Nour Shop", defaultLocale: "ar" };
    const { site } = await seeded(store);
    const essentials = templateEssentials(codeTemplateConfig(DEFAULT_TEMPLATE.key)!);
    const formIds = Object.fromEntries(templateFormNeeds(essentials).map((kind) => [kind, `form-${kind}`]));
    const details = installStoreDetails(DEFAULT_TEMPLATE.key, null, { name: store.name, locale: "ar", formIds });
    // Like seeding: the store's language, name and forms, and no Liquid theme's shop name swap.
    expect(details).toEqual({ defaultLocale: "ar", storeName: store.name, formIds });
    const installed = prepareTemplateForStore(essentials, details);
    expect(installed.header).toEqual(site.header);
    expect(installed.footer).toEqual(site.footer);
    for (const page of installed.pages) {
      const seededSections = new Map(site.pages.find((p) => p.slug === page.slug)!.content.sections.map((s) => [s.id, s]));
      for (const section of page.content.sections) expect(section, `${page.slug} ${section.id}`).toEqual(seededSections.get(section.id));
    }
  });
});
