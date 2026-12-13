/**
 * When a Liquid theme is installed, its demo shop name becomes the store's only
 * in the settings the theme binds to a slot that names the shop
 * (`SHOP_NAME_SLOTS`, `shopNameTargets`); anywhere else the name is an ordinary
 * word and stays ("فستان سهرة دانتيلا", lace: safe). So the guard is about
 * brands: a pack naming its demo shop as a brand outside those slots would leave
 * that brand in a Liquid install. Each such use is reported with the pack, the
 * slot and the word (kit/README.md "AI builder and Liquid themes").
 */
import { describe, expect, it } from "vitest";
import type { Localized } from "../../core/types";
import { namesWord } from "../prepare";
import { EDITIONS, SHOP_NAME_SLOTS } from "./index";
import type { Edition } from "./types";

/**
 * Informational: packs that already use their demo shop name outside
 * `SHOP_NAME_SLOTS` (found 2026-12-13, plan task 7 review), as
 * "<niche> <slot> <locale>". Most are ordinary words (safe, never swapped); a
 * brand use would stay in a Liquid install. Left for the pack authors to
 * review, never added to. A pack whose
 * copy is reworded must drop its line here (the "known list" test fails until
 * it does). The shop name each one uses is in the comment.
 */
const KNOWN: readonly string[] = [
  "bakery about.alt ar", // فرن
  "bakery about.line ar", // فرن
  "bakery newsletter.eyebrow ar", // فرن
  "bakery newsletter.eyebrow en", // Forn
  "bakery slides.0.alt ar", // فرن
  "bakery story.alt ar", // فرن
  "bedding-textiles newsletter.eyebrow ar", // نسمة
  "bedding-textiles newsletter.eyebrow en", // Nisma
  "belts-wallets about.title ar", // سَيْر
  "coffee-gear features.title ar", // فنجان
  "coffee-gear hero.alt ar", // فنجان
  "coffee-gear newsletter.eyebrow ar", // فنجان
  "coffee-gear newsletter.eyebrow en", // Fingan
  "cookware newsletter.eyebrow ar", // حِلّة
  "cookware newsletter.eyebrow en", // Hella
  "decor newsletter.eyebrow ar", // زاوية
  "decor newsletter.eyebrow en", // Zawya
  "fresh-produce newsletter.eyebrow ar", // غيط
  "fresh-produce newsletter.eyebrow en", // Ghait
  "furniture about.eyebrow ar", // عتيق
  "furniture about.eyebrow en", // Ateek
  "furniture newsletter.eyebrow ar", // عتيق
  "furniture newsletter.eyebrow en", // Ateek
  "home-organisation about.cta ar", // رتّب
  "home-organisation hero.cta ar", // رتّب
  "home-organisation newsletter.eyebrow ar", // رتّب
  "home-organisation newsletter.eyebrow en", // Rattib
  "home-organisation story.cta ar", // رتّب
  "lighting-smart-home about.eyebrow ar", // نوّارة
  "lighting-smart-home about.eyebrow en", // Nawwara
  "meat-poultry newsletter.eyebrow ar", // القصّاب
  "meat-poultry newsletter.eyebrow en", // El Kassab
  "mens-grooming newsletter.eyebrow ar", // أسطى
  "mens-grooming newsletter.eyebrow en", // Usta
  "mens-shoes about.title ar", // قالب
  "pants-jeans hero.badges.2 ar", // قَصّة
  "pants-jeans promises.title ar", // قَصّة
  "pants-jeans promises.title en", // Qassa
  "skincare about.eyebrow ar", // لمسة
  "skincare about.eyebrow en", // Lamsa
  "skincare newsletter.eyebrow ar", // لمسة
  "skincare newsletter.eyebrow en", // Lamsa
  "skincare story.cta ar", // لمسة
  "skincare story.cta en", // Lamsa
  "spices-herbs newsletter.eyebrow ar", // حوّاج
  "spices-herbs newsletter.eyebrow en", // Hawag
  "sportswear about.alt ar", // تمرين
  "sportswear about.line ar", // تمرين
  "sportswear announcement.0 ar", // تمرين
  "sportswear custom.craft-statement ar", // تمرين
  "sportswear custom.newsletter-alt ar", // تمرين
  "sportswear hero.alt ar", // تمرين
  "sportswear hero.eyebrow ar", // تمرين
  "sportswear hero.title ar", // تمرين
  "sportswear slides.0.alt ar", // تمرين
  "sportswear slides.0.title ar", // تمرين
  "sportswear story.alt ar", // تمرين
  "tableware newsletter.eyebrow ar", // لمّة
  "tableware newsletter.eyebrow en", // Lamma
];

const isLocalized = (value: unknown): value is Localized =>
  !!value && typeof value === "object" && typeof (value as Localized).ar === "string" && typeof (value as Localized).en === "string";

/** Every text of a copy object, by slot path (`hero.title`, `trust.2.line`). */
function texts(value: unknown, path: string[] = []): [string, Localized][] {
  if (isLocalized(value)) return [[path.join("."), value]];
  if (!value || typeof value !== "object") return [];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) => texts(child, [...path, key]));
}

/** `trust.2.line` → `trust.N.line`, so one allowed slot covers every place of a list. */
const slotOf = (path: string) => path.replace(/\.\d+(?=\.|$)/g, ".N");

type Problem = { key: string; message: string };

/** Where a pack's copy names its demo shop (or a look's own demo shop) outside the slots that name the shop. */
function shopNameOutsideSlots(pack: Edition): Problem[] {
  const names: Localized[] = [pack.demo.store.name, ...Object.values(pack.perLook ?? {}).flatMap((look) => (look.store?.name ? [look.store.name] : []))];
  const copies: [string, unknown][] = [["", pack.copy], ...Object.entries(pack.perLook ?? {}).map(([look, override]): [string, unknown] => [`perLook.${look}.copy.`, override.copy])];
  const problems = new Map<string, Problem>();
  for (const [prefix, copy] of copies) {
    for (const [path, text] of texts(copy)) {
      if ((SHOP_NAME_SLOTS as readonly string[]).includes(slotOf(path))) continue;
      for (const name of names) {
        for (const locale of ["ar", "en"] as const) {
          const key = `${pack.niche} ${prefix}${path} ${locale}`;
          if (!problems.has(key) && namesWord(text[locale], name[locale])) {
            problems.set(key, {
              key,
              message: `pack "${pack.niche}", slot "${prefix}${path}" (${locale}) uses the demo shop name "${name[locale]}" outside the slots that name the shop: as a word it stays (safe), as the shop's brand it would stay in a Liquid install (reword it)`,
            });
          }
        }
      }
    }
  }
  return [...problems.values()];
}

describe("a pack's demo shop name stands only where the copy names the shop", () => {
  it("lists the slots that name the shop", () => {
    expect([...SHOP_NAME_SLOTS].sort()).toEqual(["about.text", "custom.store-short", "footer.line", "labels.about", "lookbook.handle", "storeShort"]);
  });

  it.each(EDITIONS.map((pack) => [pack.niche, pack] as const))("%s", (_niche, pack) => {
    const messages = shopNameOutsideSlots(pack)
      .filter((problem) => !KNOWN.includes(problem.key))
      .map((problem) => problem.message);
    expect(messages, messages.join("\n")).toEqual([]);
  });

  it("keeps the known list to what the packs still do", () => {
    const found = new Set(EDITIONS.flatMap((pack) => shopNameOutsideSlots(pack).map((problem) => problem.key)));
    expect(KNOWN.filter((key) => !found.has(key))).toEqual([]);
  });

  it("catches the name used as a word in any other slot", () => {
    const pack = EDITIONS.find((edition) => edition.niche === "dresses")!;
    const lace: Edition = { ...pack, copy: { ...pack.copy, hero: { ...pack.copy.hero, title: { ar: "فستان سهرة دانتيلا", en: "An evening dress" } } } };
    expect(shopNameOutsideSlots(lace).map((problem) => problem.message)).toEqual([
      `pack "dresses", slot "hero.title" (ar) uses the demo shop name "دانتيلا" outside the slots that name the shop: as a word it stays (safe), as the shop's brand it would stay in a Liquid install (reword it)`,
    ]);
  });
});
