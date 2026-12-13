/**
 * Industry-wide packs (ROADMAP F-139): a pack may be shown and installed on
 * any edition-ready look of its industry when it holds every slot the look
 * declares (after the safe derivations of `industry.ts`) and builds there.
 * The matrix below is the guarantee: every pair the runtime offers passes
 * `validateEdition`, the same checks `editions.test.ts` runs on a pack's
 * own `looks`.
 */
import { describe, expect, it } from "vitest";
import { getCodeTemplate } from "../catalog";
import { applyEdition, packGaps } from "./apply";
import { crossLookGaps, EDITIONS, editionOnLook, editionReadyLooks, editionsForLook, editionsForNiche, isIndustryLook, looksOfPack, nicheFirst } from "./index";
import { categoryLink, lookIndustry, NEUTRAL_LABELS, PRIMARY_EYEBROW, sameIndustry, withDerivedSlots } from "./industry";
import { TREE_LOOK } from "./__fixtures__/hareer-tree.fixture";
import { TSHIRTS } from "./tshirts.fixture";
import type { Edition } from "./types";
import { validateEdition } from "./validate";

/** Every registered pack × every edition-ready look of its industry outside its `looks`. */
const industryPairs = (): [edition: Edition, look: string][] =>
  EDITIONS.flatMap((edition) => editionReadyLooks().filter((look) => !edition.looks.includes(look) && sameIndustry(edition.niche, look)).map((look): [Edition, string] => [edition, look]));

describe("industry looks offered at run time are valid", () => {
  const offered = industryPairs().filter(([edition, look]) => isIndustryLook(edition, look));

  it("offers some", () => {
    expect(offered.length).toBeGreaterThan(0);
  });

  it.each(offered.map(([edition, look]): [string, Edition, string] => [`${edition.niche} on ${look}`, edition, look]))("%s is valid", (_name, edition, look) => {
    const problems = validateEdition(edition, getCodeTemplate(look)!);
    expect(problems, problems.join("\n")).toEqual([]);
  });

  it("are the looks of the packs' own industries only", () => {
    for (const [edition, look] of offered) expect(lookIndustry(look), `${edition.niche} on ${look}`).toBeDefined();
    for (const edition of EDITIONS) {
      for (const look of looksOfPack(edition)) {
        if (!edition.looks.includes(look)) expect(sameIndustry(edition.niche, look), `${edition.niche} on ${look}`).toBe(true);
      }
    }
  });
});

describe("crossLookGaps: what the content work has to write", () => {
  const gaps = crossLookGaps();

  it("lists every same-industry pair that is not offered, and only those", () => {
    const listed = new Set(gaps.map((gap) => `${gap.niche}@${gap.look}`));
    for (const [edition, look] of industryPairs()) {
      expect(listed.has(`${edition.niche}@${look}`), `${edition.niche} on ${look}`).toBe(!isIndustryLook(edition, look));
    }
  });

  it("says why each pair is not offered: missing slots, grouped, or what the built look lacks", () => {
    for (const gap of gaps) {
      expect(gap.missing.length > 0 || (gap.problems?.length ?? 0) > 0, `${gap.niche} on ${gap.look}`).toBe(true);
      expect(Object.values(gap.groups).flat().sort()).toEqual([...gap.missing].sort());
      const edition = EDITIONS.find((e) => e.niche === gap.niche)!;
      expect(packGaps(edition, gap.look)).toEqual(gap.missing);
    }
  });
});

describe("the derivations", () => {
  const { copy, photos, demo } = TSHIRTS;
  const bare = { ...copy, nav: undefined, labels: undefined, footer: undefined, custom: undefined };
  const slots = ["nav.0", "nav.1", "labels.search", "labels.about", "custom.shop-all", "custom.best-label", "custom.store-short", "products.primary.eyebrow", "footer.line", "photos.about"];

  it("fills only declared slots, from the pack's own data or neutral labels", () => {
    const out = withDerivedSlots(bare, { ...photos, about: undefined }, demo, slots, "newest");
    expect(out.copy.nav).toEqual([categoryLink(demo.categories[0]!.name), categoryLink(demo.categories[1]!.name)]);
    expect(out.copy.nav![0]!.href).toBe(`/products?search=${encodeURIComponent(demo.categories[0]!.name.ar)}`);
    expect(out.copy.labels).toEqual({ search: NEUTRAL_LABELS.search, about: NEUTRAL_LABELS.about });
    expect(out.copy.custom).toEqual({ "shop-all": NEUTRAL_LABELS.shopAll, "best-label": NEUTRAL_LABELS.best, "store-short": demo.store.name });
    expect(out.copy.products.primary.eyebrow).toEqual(PRIMARY_EYEBROW.newest);
    expect(out.copy.footer?.line).toEqual(demo.store.description);
    expect(out.photos.about).toBe(photos.story);
    // Nothing declared: nothing derived, the same objects back.
    const none = withDerivedSlots(bare, photos, demo, ["hero"], "newest");
    expect(none.copy).toBe(bare);
    expect(none.photos).toBe(photos);
  });

  it("never writes over pack content, and skips a category the pack already links", () => {
    const first = demo.categories[0]!.name;
    const own = { ...bare, nav: [{ label: first, href: "/products" }], labels: { search: { ar: "دوّر", en: "Find" } }, custom: { "shop-all": { ar: "كله", en: "Everything" } }, footer: { line: { ar: "سطر", en: "A line" } } };
    const out = withDerivedSlots(own, photos, demo, [...slots, "nav.2"], "featured");
    expect(out.copy.nav).toEqual([own.nav[0], categoryLink(demo.categories[1]!.name), categoryLink(demo.categories[2]!.name)]);
    expect(out.copy.labels!.search).toEqual({ ar: "دوّر", en: "Find" });
    expect(out.copy.custom!["shop-all"]).toEqual({ ar: "كله", en: "Everything" });
    expect(out.copy.footer!.line).toEqual({ ar: "سطر", en: "A line" });
    expect(out.copy.products.primary.eyebrow).toEqual(copy.products.primary.eyebrow ?? PRIMARY_EYEBROW.featured);
    expect(TSHIRTS.copy.nav).toBe(copy.nav);
  });

  it("is never used on an approved look: a pack lacking a slot there still fails", () => {
    const noLabels: Edition = { ...TSHIRTS, copy: { ...TSHIRTS.copy, labels: undefined } };
    // The tree look the fixture is written for requires `labels.about`.
    expect(() => applyEdition(TREE_LOOK, noLabels)).toThrow('lacks slot "labels.about"');
  });
});

describe("the runtime rule", () => {
  // The fixture is a fashion pack approved on `fashion-luxe` only.
  const PACKS = [TSHIRTS];

  it("never crosses an industry", () => {
    expect(isIndustryLook(TSHIRTS, "kabl")).toBe(false);
    expect(editionOnLook("kabl", "tshirts", PACKS)).toBeUndefined();
    expect(() => applyEdition(getCodeTemplate("kabl")!, TSHIRTS)).toThrow('is not approved on look "kabl"');
  });

  it("an approved look is never an industry look, and comes first", () => {
    expect(isIndustryLook(TSHIRTS, "fashion-luxe")).toBe(false);
    const looks = looksOfPack(TSHIRTS);
    expect(looks[0]).toBe("fashion-luxe");
    expect(editionsForNiche("tshirts", PACKS).map((entry) => entry.look)).toEqual(looks);
  });

  it("agrees everywhere: options, packs of a look, the preview rule and the gallery order", () => {
    for (const edition of EDITIONS) {
      const looks = looksOfPack(edition);
      for (const look of editionReadyLooks()) {
        const shown = looks.includes(look);
        expect(editionsForLook(look).includes(edition), `${edition.niche} on ${look}`).toBe(shown);
        expect(editionOnLook(look, edition.niche) === edition, `${edition.niche} on ${look}`).toBe(shown);
      }
      const list = editionReadyLooks().map((key) => ({ key }));
      expect(nicheFirst(list, edition.niche).slice(0, looks.length).map((t) => t.key)).toEqual(looks);
    }
  });

  it("is cached per pack and look", () => {
    const [edition, look] = industryPairs()[0]!;
    const first = isIndustryLook(edition, look);
    const started = performance.now();
    for (let i = 0; i < 100; i++) expect(isIndustryLook(edition, look)).toBe(first);
    expect(performance.now() - started).toBeLessThan(50);
  });
});
