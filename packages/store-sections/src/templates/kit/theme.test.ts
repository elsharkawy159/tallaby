/**
 * `defineTheme` (kit/theme.ts) and the `bind` map (kit/bind.ts): a Liquid
 * theme passes the Liquid template checks, takes niche packs through the same
 * edition machinery as the tree looks, and refuses a bind or a content that
 * cannot work with a clear message. The fixture theme is never registered.
 */
import { describe, expect, it } from "vitest";
import type { SectionInstance, SiteConfig } from "../../config/schema";
import type { Localized } from "../../core/types";
import { L } from "../../designs/_kit";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { isLiquidConfig } from "../_liquid";
import { applyEdition, isEditionReady, lookSlots, missingSlots, packGaps } from "../editions/apply";
import { editionsForLook } from "../editions/index";
import { isKitSlot } from "../editions/kit";
import { BAKERY } from "../editions/packs/food/bakery";
import { DRESSES } from "../editions/packs/fashion/dresses";
import { SKINCARE } from "../editions/packs/beauty/skincare";
import type { Edition } from "../editions/types";
import { FIXTURE_CONTENT, FIXTURE_KEY, FIXTURE_SPEC, FIXTURE_THEME } from "./__fixtures__/theme.fixture";
import { heroBinds, optional } from "./bind";
import { kitSections } from "./compose";
import { footerSection } from "./sections/footer";
import { headerSection } from "./sections/header";
import { heroSplit } from "./sections/hero-split";
import { story } from "./sections/story";
import { defineTheme, themeKitParts, themeLib, type ThemeSpec } from "./theme";
import { SPORTSWEAR } from "../editions/packs/fashion/sportswear";

const libOf = (key: string) => themeLib(key, 4);

testLiquidTemplate(FIXTURE_THEME, { released: false });

/** The pack, approved on the fixture theme (it is in no industry's niche list). */
const onFixture = (pack: Edition): Edition => ({ ...pack, looks: [FIXTURE_KEY, ...pack.looks] });

const code = (config: SiteConfig, id: string, key = FIXTURE_KEY) => {
  const sections = [config.header, config.footer, ...config.pages.flatMap((page) => page.content.sections)].filter((s): s is SectionInstance => !!s);
  const section = sections.find((s) => s.id === `${key}-${id}`)!;
  return section.componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { id: string; type: string; settings: Record<string, unknown> }[] };
};
const settingsOf = (config: SiteConfig, id: string, key = FIXTURE_KEY) => code(config, id, key).settings;

/** The fixture spec with one thing changed, under the same key: each such spec throws before anything is registered. */
const variant = (change: (spec: ThemeSpec) => ThemeSpec): ThemeSpec => change({ ...FIXTURE_SPEC });

describe("defineTheme", () => {
  const own = FIXTURE_THEME.config();

  it("is a Liquid template with a code header and footer, and edition-ready with kit slots only", () => {
    expect(isLiquidConfig(own)).toBe(true);
    expect(own.header?.componentTree?.[0]?.children[0]?.type).toBe("code");
    expect(own.footer?.componentTree?.[0]?.children[0]?.type).toBe("code");
    expect(own.designSystem.colors).toEqual(FIXTURE_SPEC.colors);
    expect(own.designSystem.spacing.productStage).toEqual(FIXTURE_SPEC.productStage);
    expect(isEditionReady(FIXTURE_KEY)).toBe(true);
    expect(lookSlots(FIXTURE_KEY)).toContain("hero.title");
    expect(lookSlots(FIXTURE_KEY).filter((slot) => !isKitSlot(slot))).toEqual([]);
    // Optional binds (FAQ places, nav, the footer line) are not required slots.
    expect(lookSlots(FIXTURE_KEY)).not.toContain("faq.items.4.question");
    expect(FIXTURE_THEME.edition).toBeUndefined();
    // The placeholder chrome libraryTemplate needs is not one of its designs.
    expect(FIXTURE_THEME.designs.map((design) => design.category)).not.toContain("header");
  });

  it("writes its own content into the bound settings", () => {
    expect(settingsOf(own, "hero").heading).toEqual(FIXTURE_CONTENT.hero!.title);
    expect(settingsOf(own, "hero").image).toBe(FIXTURE_CONTENT.photos!.hero!.wide);
    expect(settingsOf(own, "feature").image).toBe(FIXTURE_SPEC.demo.categories[0]!.image);
    expect(settingsOf(own, "promises").title_4).toEqual(FIXTURE_CONTENT.trust![3]!.title);
    expect(settingsOf(own, "header").announcement).toEqual(FIXTURE_CONTENT.announcement![0]);
    expect(code(own, "faq").blocks.map((block) => [block.id, block.settings.question])).toEqual(FIXTURE_CONTENT.faq!.items!.map((item, i) => [`question-${i + 1}`, item.question]));
  });

  it("takes a library design's copy patch the theme lists as neutral", () => {
    const grid = FIXTURE_THEME.designs.find((design) => design.id === `${FIXTURE_KEY}-products-grid`)!;
    expect(grid.libraryRef?.patch?.text).toEqual({ "وصل حديثًا": L("كل المنتجات", "All products") });
    expect(FIXTURE_SPEC.neutral).toContain("products-grid.text.وصل حديثًا");
  });

  it("keeps the settings it does not bind as home.ts wrote them", () => {
    expect(settingsOf(own, "hero").link).toBe("/products");
    expect(settingsOf(own, "header").show_wishlist).toBe(true);
    expect(settingsOf(own, "newsletter").form).toBe("newsletter");
  });
});

describe("themeKitParts", () => {
  it("names the kit variants of a theme's header, footer and hero, for the niche distinctness check", () => {
    expect(themeKitParts(FIXTURE_KEY)).toEqual({ header: "bar", footer: "columns", hero: "split" });
    expect(themeKitParts("fashion-luxe")).toEqual({ header: "centered", footer: "brand", hero: "editorial" });
    expect(themeKitParts("tallaby-classic")).toBeUndefined();
    expect(themeKitParts("no-such-theme")).toBeUndefined();
  });
});

describe("a niche pack on a Liquid theme", () => {
  const dresses = applyEdition(FIXTURE_THEME, onFixture(DRESSES));
  const config = dresses.config();

  it("writes the pack's hero copy and photos, and a category photo, into the bound settings", () => {
    expect(dresses.key).toBe(FIXTURE_KEY);
    expect(dresses.edition).toBe("dresses");
    const hero = settingsOf(config, "hero");
    expect(hero.heading).toEqual(DRESSES.copy.hero.title);
    expect(hero.button).toEqual(DRESSES.copy.hero.cta);
    expect(hero.image).toBe(DRESSES.photos.hero.wide);
    expect(hero.image_tall).toBe(DRESSES.photos.hero.tall);
    expect(settingsOf(config, "feature").image).toBe(DRESSES.photos.tiles[0]);
    expect(dresses.demo.categories.map((c) => c.image)).toEqual(DRESSES.photos.tiles);
    expect(config.designSystem.spacing.productStage).toEqual(DRESSES.productStage);
  });

  it("leaves every setting it does not bind as the theme has it", () => {
    const own = FIXTURE_THEME.config();
    for (const [id, bound] of [["hero", ["heading", "line", "button", "image", "image_tall", "image_alt"]], ["header", ["announcement"]], ["products", ["heading", "line", "items", "link"]]] as const) {
      const unbound = (settings: Record<string, unknown>) => Object.fromEntries(Object.entries(settings).filter(([key]) => !(bound as readonly string[]).includes(key)));
      expect(unbound(settingsOf(config, id)), id).toEqual(unbound(settingsOf(own, id)));
    }
    expect(settingsOf(config, "hero").link).toBe("/products");
    // The main products section's `items` and `link` follow the journey (next test).
  });

  it("fills optional places the pack has and drops those it lacks", () => {
    const three = onFixture({ ...DRESSES, copy: { ...DRESSES.copy, faq: { ...DRESSES.copy.faq, items: DRESSES.copy.faq.items!.slice(0, 3) } } });
    const faq = code(applyEdition(FIXTURE_THEME, three).config(), "faq");
    expect(faq.blocks.map((block) => block.settings.question)).toEqual(DRESSES.copy.faq.items!.slice(0, 3).map((item) => item.question));
    // No footer line in the pack: the setting is cleared, so the footer shows the store's own description.
    const { footer: _footer, ...copy } = DRESSES.copy;
    expect(settingsOf(applyEdition(FIXTURE_THEME, onFixture({ ...DRESSES, copy })).config(), "footer").about).toEqual({ ar: "", en: "" });
  });

  it("throws the text missingSlots gives when the pack lacks a required slot", () => {
    const pack = onFixture({ ...DRESSES, copy: { ...DRESSES.copy, hero: { ...DRESSES.copy.hero, title: undefined as unknown as Localized } } });
    const missing = missingSlots({ ...pack.copy, store: pack.demo.store, photos: pack.photos }, lookSlots(FIXTURE_KEY));
    expect(missing).toEqual(["hero.title"]);
    expect(() => applyEdition(FIXTURE_THEME, pack)).toThrow(`edition "dresses" lacks slot "hero.title" for look "${FIXTURE_KEY}"`);
    expect(packGaps(pack, FIXTURE_KEY)).toEqual(missing);
    expect(packGaps(onFixture(DRESSES), FIXTURE_KEY)).toEqual([]);
  });

  it("shares no string between two packs, nor with the theme's own content", () => {
    const strings = (value: unknown, out: string[] = []): string[] => {
      if (typeof value === "string") out.push(value);
      else if (Array.isArray(value)) value.forEach((item) => strings(item, out));
      else if (value && typeof value === "object") Object.values(value).forEach((item) => strings(item, out));
      return out;
    };
    const copyOf = (pack: Edition) => new Set(strings([pack.copy, pack.demo.store]).filter((s) => s.length > 8));
    const built = (pack: Edition) => {
      const template = applyEdition(FIXTURE_THEME, onFixture(pack));
      return JSON.stringify({ config: template.config(), demo: template.demo });
    };
    const packs = [DRESSES, SKINCARE, BAKERY];
    const own = new Set(strings(FIXTURE_CONTENT).filter((s) => s.length > 8));
    // Words the theme shows with no pack at all (kit and library labels, a placeholder phone) are no pack's.
    const generic = JSON.stringify({ config: FIXTURE_THEME.config(), demo: FIXTURE_THEME.demo });
    // A whole string value: a slot leaks as one, and a shorter phrase inside a longer line is not a leak.
    const inJson = (json: string, s: string) => json.includes(JSON.stringify(s));
    for (const pack of packs) {
      const json = built(pack);
      const others = packs.filter((other) => other !== pack);
      const theirs = [...new Set(others.flatMap((other) => [...copyOf(other)]))].filter((s) => !copyOf(pack).has(s) && !inJson(generic, s));
      expect(theirs.length, pack.niche).toBeGreaterThan(20);
      expect(theirs.filter((s) => inJson(json, s)), pack.niche).toEqual([]);
      expect([...own].filter((s) => inJson(json, s)), pack.niche).toEqual([]);
      expect(inJson(json, pack.copy.hero.title.ar)).toBe(true);
    }
  });

  it("shows what the pack's journey says in the main products section, with its link", () => {
    const products = (pack: Edition) => settingsOf(applyEdition(FIXTURE_THEME, pack).config(), "products");
    // Skincare writes no journey: its approved look (pure) shows best sellers, under its "Best sellers" heading.
    expect(SKINCARE.journey).toBeUndefined();
    expect(products(onFixture(SKINCARE))).toMatchObject({ items: { source: "best-sellers" }, link: "/products?sort=popularity" });
    // A journey the pack writes wins.
    expect(products(onFixture(SPORTSWEAR))).toMatchObject({ items: { source: "newest" }, link: "/products?sort=newest" });
    expect(products(onFixture({ ...DRESSES, journey: { primary: "best-sellers" } }))).toMatchObject({ items: { source: "best-sellers" } });
    // No journey and no other approved look: the theme's own default (the fixture's: newest), never its approved look's.
    expect(products({ ...DRESSES, looks: [FIXTURE_KEY] })).toMatchObject({ items: { source: "newest" }, link: "/products?sort=newest" });
    expect(products(onFixture(DRESSES))).toMatchObject({ items: { source: "best-sellers" } });
    // The limit stays the theme's.
    expect((products(onFixture(SKINCARE)).items as { limit: number }).limit).toBe((settingsOf(FIXTURE_THEME.config(), "products").items as { limit: number }).limit);
  });

  it("is found by the gallery helpers like any edition-ready look", () => {
    expect(editionsForLook(FIXTURE_KEY, [onFixture(DRESSES), SKINCARE])).toEqual([onFixture(DRESSES)].map((pack) => expect.objectContaining({ niche: pack.niche })));
  });

  it("adds a pack's extras after the products and before the newsletter", () => {
    const pack = onFixture({ ...DRESSES, extras: [{ slot: "before-newsletter", design: "testimonials-classic" }, { slot: "after-products", design: "text-statement" }] });
    const ids = applyEdition(FIXTURE_THEME, pack).config().pages[0]!.content.sections.map((s) => s.id.replace(`${FIXTURE_KEY}-`, ""));
    expect(ids.indexOf("edition-text-statement")).toBe(ids.indexOf("products") + 1);
    expect(ids.indexOf("edition-testimonials-classic")).toBe(ids.indexOf("newsletter") - 1);
  });
});

describe("defineTheme refuses what cannot work, with a clear message", () => {
  const place = (key: string) => kitSections(key);
  const cases: [name: string, spec: () => ThemeSpec, message: string | RegExp][] = [
    ["a bind to a section it does not have", () => variant((s) => ({ ...s, bind: { ...s.bind, "banner.heading": "banner.title" } })), /bind "banner\.heading": no Liquid section "banner"/],
    ["a bind to a setting the section does not have", () => variant((s) => ({ ...s, bind: { ...s.bind, "hero.eyebrow": "hero.eyebrow" } })), /bind "hero\.eyebrow": section "hero" has no setting "eyebrow"/],
    ["a bind to a block type the section does not have", () => variant((s) => ({ ...s, bind: { ...s.bind, "faq.answer.0.answer": "faq.items.0.answer" } })), /bind "faq\.answer\.0\.answer": section "faq" has no block "answer"/],
    ["a photo bound to a text setting", () => variant((s) => ({ ...s, bind: { ...s.bind, "hero.heading": "photos.story" } })), /bind "hero\.heading": a photo slot needs an image_picker setting, "heading" is text/],
    ["copy bound to a photo setting", () => variant((s) => ({ ...s, bind: { ...s.bind, "hero.image": "hero.title" } })), /bind "hero\.image": "hero\.title" is copy, "image" is image_picker/],
    ["a required slot outside the kit", () => variant((s) => ({ ...s, bind: { ...s.bind, "story.eyebrow": "custom.story-label" } })), /bind "story\.eyebrow": "custom\.story-label" is not a kit slot/],
    ["default content that lacks a required slot", () => variant((s) => ({ ...s, content: { ...s.content, hero: { ...s.content.hero, title: undefined } } })), 'theme "test-theme": its default content lacks slot "hero.title" for look "test-theme"'],
    ["copy written in home.ts for a bound setting", () => variant((s) => ({ ...s, home: s.home.map((item, i) => (i === 6 ? place(s.key)("story", story(), { link: "/about", heading: L("عنوان", "A heading") }) : item)) })), /section "story": "heading" is bound to "story\.title"; write its copy in content, not in home\.ts/],
    [
      "copy written in home.ts that no bind replaces",
      () => variant((s) => ({ ...s, bind: Object.fromEntries(Object.entries(s.bind).filter(([target]) => target !== "story.heading")), home: s.home.map((item, i) => (i === 6 ? place(s.key)("story", story(), { link: "/about", heading: L("عنوان", "A heading") }) : item)) })),
      /section "story": "heading" is written in the theme but not bound, so it would show with every niche pack/,
    ],
    ["a section placed with another theme's key", () => variant((s) => ({ ...s, home: [...s.home, place("other")("extra", story())] })), /section "other-extra" is not placed with kitSections\("test-theme"\)/],
    [
      "copy patched into a library design",
      () => variant((s) => ({ ...s, neutral: [], home: s.home.map((item) => ("tree" in item && item.id === `${s.key}-products-grid` ? libOf(s.key)("products-grid", { text: { "وصل حديثًا": L("خبز الصبح", "Morning bread") } }) : item)) })),
      /library design "products-grid": its text patch "وصل حديثًا" is copy that would show with every niche pack \(list "products-grid\.text\.وصل حديثًا" in neutral/,
    ],
    [
      "a photo patched into a library design",
      () => variant((s) => ({ ...s, home: [...s.home.slice(0, -1), libOf(s.key)("about-two-tone", { photo: [undefined, undefined, FIXTURE_CONTENT.photos!.story!] }), s.home.at(-1)!] })),
      /library design "about-two-tone": its photo patch "2" is a photo that would show with every niche pack/,
    ],
    [
      "a copy prop patched into a library design's node",
      () => variant((s) => ({ ...s, home: s.home.map((item) => ("tree" in item && item.id === `${s.key}-products-grid` ? libOf(s.key)("products-grid", { nodes: { المنتجات: { props: { emptyText: "Fresh bread every morning" } } } }) : item)) })),
      /library design "products-grid": its nodes patch "المنتجات\.emptyText" is copy/,
    ],
    ["two Liquid sections with one id",() => variant((s) => ({ ...s, pages: [...s.pages, { slug: "more", name: L("المزيد", "More"), sections: [place(s.key)("story", story())] }] })), /two Liquid sections have the id "story"/],
  ];

  it.each(cases)("%s", (_name, spec, message) => {
    expect(() => defineTheme(spec())).toThrow(message);
  });

  it("takes a neutral setting the theme writes itself, and an optional slot outside the kit", () => {
    // A whole theme in a few lines: chrome, one hero, its binds and its content.
    const key = "test-theme-small";
    const placeSmall = kitSections(key);
    const theme = defineTheme({
      ...FIXTURE_SPEC,
      key,
      header: placeSmall("header", headerSection("bar"), { categories_label: L("الأقسام", "Departments") }),
      footer: footerSection("line"),
      home: [placeSmall("hero", heroSplit(), { link: "/products" }), placeSmall("story", story())],
      pages: [],
      neutral: ["header.categories_label"],
      content: { hero: FIXTURE_CONTENT.hero, photos: { hero: FIXTURE_CONTENT.photos!.hero } },
      bind: { ...heroBinds(), "story.eyebrow": optional("custom.story-label") },
    });
    const config = theme.config();
    expect(settingsOf(config, "story", key).eyebrow).toEqual({ ar: "", en: "" });
    expect(settingsOf(config, "header", key).categories_label).toEqual(L("الأقسام", "Departments"));
    expect(settingsOf(config, "hero", key).heading).toEqual(FIXTURE_CONTENT.hero!.title);
    expect(lookSlots(key)).not.toContain("custom.story-label");
    expect(isEditionReady(key)).toBe(true);
  });

  it("refuses a theme defined twice", () => {
    expect(() => defineTheme(FIXTURE_SPEC)).toThrow(`defineTheme: theme "${FIXTURE_KEY}" is defined twice`);
  });
});

