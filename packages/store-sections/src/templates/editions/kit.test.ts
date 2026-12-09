/**
 * The niche content kit (ROADMAP F-139e,
 * `docs/superpowers/specs/2026-12-09-niche-content-kit.md`): a look may
 * require only kit slots, so one pack works on every look of its industry.
 * Looks not converted yet are listed in `KIT_PENDING_LOOKS`, which only
 * shrinks.
 */
import { describe, expect, it } from "vitest";
import { getCodeTemplate } from "../catalog";
import { applyEdition, lookSlots, packGaps } from "./apply";
import { EDITIONS, editionReadyLooks } from "./index";
import { kitPhotoFallbacks, NEUTRAL_LABELS, withDerivedSlots, withKitDerivations } from "./industry";
import { isKitSlot, KIT_COUNTS, KIT_SLOTS } from "./kit";
import { KIT_PENDING_LOOKS } from "./kit-pending";
import { TSHIRTS } from "./tshirts.fixture";
import type { Edition } from "./types";
import { editionPhotos, kitCopyProblems, kitCoverage } from "./validate";

const nonKit = (look: string) => lookSlots(look).filter((slot) => !isKitSlot(slot));

describe("the kit", () => {
  it("lists each slot once, with every place expanded", () => {
    expect(new Set(KIT_SLOTS).size).toBe(KIT_SLOTS.length);
    for (const [group, count] of [
      ["hero.badges", KIT_COUNTS.heroBadges],
      ["slides", KIT_COUNTS.slides],
      ["features.items", KIT_COUNTS.features],
      ["faq.items", KIT_COUNTS.faqItems],
      ["newsletter.interests", KIT_COUNTS.interests],
      ["photos.lookbook", KIT_COUNTS.lookbook],
    ] as const) {
      expect(KIT_SLOTS.some((slot) => slot.startsWith(`${group}.${count - 1}`)), group).toBe(true);
      expect(KIT_SLOTS.some((slot) => slot.startsWith(`${group}.${count}`)), group).toBe(false);
    }
  });

  it("isKitSlot: kit slots, their parts and kit-only groups; nothing else", () => {
    for (const slot of ["hero.title", "trust.0.title", "nav.1.href", "hero", "about", "faq.items", "photos.hero", "photos.slides.1", "storeShort", "labels.shopAll"]) {
      expect(isKitSlot(slot), slot).toBe(true);
    }
    for (const slot of ["custom.shop-all", "photos.custom.banner-2", "look", "photos.look.src", "finder", "rows.0.title", "products.primary.cta", "products", "photos.hero.video", "trust.4", "nav.4"]) {
      expect(isKitSlot(slot), slot).toBe(false);
    }
  });
});

describe("a look requires only kit slots", () => {
  const looks = editionReadyLooks();

  it.each(looks.filter((look) => !(look in KIT_PENDING_LOOKS)))("%s", (look) => {
    expect(nonKit(look)).toEqual([]);
  });

  it("the pending list only shrinks: each listed look is edition-ready and its list is exactly what it still requires", () => {
    for (const [look, slots] of Object.entries(KIT_PENDING_LOOKS)) {
      expect(looks, look).toContain(look);
      const now = nonKit(look);
      expect(now.length, `${look} conforms now: remove it from KIT_PENDING_LOOKS`).toBeGreaterThan(0);
      expect([...now].sort(), `${look}: update its KIT_PENDING_LOOKS entry (it may only lose slots)`).toEqual([...slots].sort());
    }
  });
});

describe("kit derivations", () => {
  const { copy, photos, demo } = TSHIRTS;
  const kitPhotos = ["photos.slides", "photos.features", "photos.lookbook"];

  it("photo fallbacks are the pack's own photos, in the spec's order", () => {
    const out = withKitDerivations(copy, photos, demo, kitPhotos);
    expect(out.photos.slides).toEqual([photos.story, photos.banner]);
    expect(out.photos.features).toEqual(photos.tiles.slice(0, 4));
    expect(out.photos.lookbook).toEqual([...photos.tiles, photos.story].slice(0, 5));
  });

  it("every derived kit photo of every registered pack is one of its photos", () => {
    for (const pack of EDITIONS) {
      const own = new Set(editionPhotos(pack).map(([, url]) => url));
      const { dark: _dark, ...light } = pack.photos;
      const fallbacks = kitPhotoFallbacks(light);
      const derived = withKitDerivations(pack.copy, light, pack.demo, kitPhotos).photos;
      for (const group of ["slides", "features", "lookbook"] as const) {
        expect(derived[group]?.length, `${pack.niche}: photos.${group}`).toBe(fallbacks[group].length);
        for (const url of derived[group] ?? []) expect(own.has(url), `${pack.niche}: photos.${group} ${url}`).toBe(true);
      }
    }
  });

  it("fills only declared places, never over pack content, and leaves the pack as it was otherwise", () => {
    const own: Edition["photos"] = { ...photos, slides: ["https://example.com/own.jpg"] };
    const out = withKitDerivations(copy, own, demo, ["photos.slides.1", "photos.features.0"]);
    expect(out.photos.slides).toEqual(["https://example.com/own.jpg", photos.banner]);
    expect(out.photos.features).toEqual([photos.tiles[0]]);
    expect(out.photos.lookbook).toBeUndefined();
    const none = withKitDerivations(copy, photos, demo, ["hero.title"]);
    expect(none.copy).toBe(copy);
    expect(none.photos).toBe(photos);
  });

  it("labels and the short name: the pack's own custom wording first, then neutral ones", () => {
    const bare = { ...copy, labels: undefined, custom: undefined, storeShort: undefined };
    const neutral = withKitDerivations(bare, photos, demo, ["labels.shopAll", "labels.best", "storeShort"]).copy;
    expect(neutral.labels).toEqual({ shopAll: NEUTRAL_LABELS.shopAll, best: NEUTRAL_LABELS.best });
    expect(neutral.storeShort).toEqual(demo.store.name);
    const shop = { ar: "كله", en: "Everything" };
    const fromCustom = withKitDerivations({ ...bare, custom: { "shop-all": shop, "shelf-best-label": shop, "store-short": shop } }, photos, demo, ["labels.shopAll", "labels.best", "storeShort"]).copy;
    expect(fromCustom.labels).toEqual({ shopAll: shop, best: shop });
    expect(fromCustom.storeShort).toEqual(shop);
    // And a look still on the custom keys reads the kit wording a pack wrote.
    const toCustom = withDerivedSlots({ ...bare, labels: { shopAll: shop }, storeShort: shop }, photos, demo, ["custom.shop-all", "custom.store-short"], "newest").copy;
    expect(toCustom.custom).toEqual({ "shop-all": shop, "store-short": shop });
  });

  it("apply on an approved look too, without changing what today's looks build", () => {
    // No look requires a kit photo or label yet: the approved build is the pack's own, slot for slot.
    for (const pack of EDITIONS) {
      for (const look of pack.looks) {
        if (!getCodeTemplate(look) || !lookSlots(look).length) continue;
        expect(packGaps(pack, look), `${pack.niche} on ${look}`).toEqual([]);
      }
    }
    expect(applyEdition(getCodeTemplate("fashion-luxe")!, TSHIRTS).edition).toBe("tshirts");
  });
});

describe("validator", () => {
  const L = (ar: string, en: string) => ({ ar, en });

  it("checks the kit's counts and lengths", () => {
    expect(kitCopyProblems(TSHIRTS.copy)).toEqual([]);
    const bad = {
      ...TSHIRTS.copy,
      hero: { ...TSHIRTS.copy.hero, badges: [L("قطن مصري ناعم جدًا", "Very soft Egyptian cotton"), L("مقاس", "Fit"), L("لون", "Colour"), L("قص", "Cut")] },
      faq: { ...TSHIRTS.copy.faq, items: [{ question: L("سؤال؟", "A question?"), answer: L(" ", "") }] },
      slides: [],
      newsletter: { ...TSHIRTS.copy.newsletter, interests: [L("قطن", "Cotton")] },
      features: { eyebrow: L("ا", "a"), title: L("ا", "a"), line: L("ا", "a"), items: [] },
    };
    const problems = kitCopyProblems(bad);
    expect(problems).toEqual(
      expect.arrayContaining([
        "copy.hero.badges has 4 badges (at most 3)",
        "copy.hero.badges[0].ar has 4 words (at most 3)",
        "copy.hero.badges[0].en has 4 words (at most 3)",
        "copy.faq.items[0].answer is empty",
        "copy.features.items has 0 points (exactly 4)",
        "copy.slides has 0 slides (exactly 2)",
        "copy.newsletter.interests has 1 interests (exactly 4)",
      ]),
    );
  });

  it("kitCoverage names what a pack still has to write, after the derivations", () => {
    const missing = kitCoverage(TSHIRTS);
    // Derived: never missing.
    for (const slot of ["labels.shopAll", "labels.best", "storeShort", "photos.slides.0", "photos.features.3", "photos.lookbook.4", "photos.about", "footer.line", "nav.0"]) {
      expect(missing, slot).not.toContain(slot);
    }
    // New kit copy: missing until a pack writes it.
    for (const slot of ["hero.badges.0", "slides.0.title", "features.items.3.alt", "faq.items.4.answer", "contact.phone", "promises.title"]) {
      expect(missing, slot).toContain(slot);
    }
    // Places past the pack's categories are not counted.
    expect(missing.some((slot) => /^photos\.tiles\.|^nav\./.test(slot))).toBe(false);
  });
});

describe("every pack fills the kit (F-139e8-e10)", () => {
  // One pack per niche fills the whole kit once, so it works on every theme of its
  // industry and on every new theme; a new pack must too.
  it.each(EDITIONS.map((pack) => [pack.niche, pack] as const))("%s holds every kit slot", (_niche, pack) => {
    expect(kitCoverage(pack)).toEqual([]);
  });

  it.each(EDITIONS.map((pack) => [pack.niche, pack] as const))("%s kit copy follows the rules", (_niche, pack) => {
    expect(kitCopyProblems(pack.copy)).toEqual([]);
  });
});
