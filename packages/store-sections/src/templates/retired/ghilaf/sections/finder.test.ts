/**
 * Ghilaf's "Pick your phone" section on its own: the size and CSS limits, the
 * tiles linked to the Nth category of the list (a tile with no category is
 * not drawn), the phone shapes, the label falling back to the category's name,
 * the optional chips and photo, every part hiding on its own, both languages,
 * no script and no empty heading, logical CSS only, and settings that cover
 * what the theme binds.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../../../code/render-code.server";
import { collectCatalogQueries } from "../../../../core/registry";
import { storeSectionRegistry } from "../../../../render";
import { resolveDemoCatalog } from "../../../demo-catalog";
import { composeSection, kitSections, type KitSection } from "../../../kit/index";
import { DEMO } from "../demo";
import { BIND } from "../home";
import { FINDER_SHAPES, FINDER_TILES, finder } from "./finder";

const place = kitSections("t");
const COUNT = (html: string, needle: string) => html.split(needle).length - 1;
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing|(?<![\w-])width:|(?<![\w-])height:/;

function draw(make: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}) {
  const instance = place("x", make, settings);
  const ctx = storeContext(locale, "full");
  ctx.catalog = resolveDemoCatalog(collectCatalogQueries([instance], storeSectionRegistry, { codeSections: true }), DEMO, locale);
  return renderCodeHtml(instance.componentTree![0]!.children[0]!, ctx);
}
const composedSchema = () => {
  const file = composeSection(finder());
  const start = file.indexOf("{% schema %}") + "{% schema %}".length;
  return JSON.parse(file.slice(start, file.indexOf("{% endschema %}"))) as { settings: { id?: string }[] };
};

const tiles = Object.fromEntries(
  ["Large", "Compact", "Foldable", "Flip"].flatMap((label, i) => [
    [`tile_${i + 1}_label`, label],
    [`tile_${i + 1}_shape`, FINDER_SHAPES[i]],
  ]),
);
const FULL = { eyebrow: "Cases", heading: "Pick your phone", line: "Start with its shape.", cta: "Shop", ...tiles, models_heading: "All models", image: "https://cdn.example.com/finder.jpg", image_alt: "Cases in a row" };
const EMPTY = {
  eyebrow: "", heading: "", line: "", cta: "", models_heading: "", image_alt: "",
  ...Object.fromEntries(Array.from({ length: FINDER_TILES }, (_, i) => [`tile_${i + 1}_label`, ""])),
};
const links = (html: string) => [...html.matchAll(/<a class="fd__tile" href="([^"]+)">([\s\S]*?)<\/a>/g)].map((m) => ({ href: m[1]!, text: m[2]!.replace(/<[^>]+>/g, "") }));

describe("ghilaf finder", () => {
  it("composes well under the limits, with CSS the scoper accepts and logical properties only", () => {
    const file = composeSection(finder());
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(drawCode(place("x", finder(), FULL).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    expect(LOGICAL.test(finder().css)).toBe(false);
    expect(finder().css).not.toContain(":has(");
    expect(finder().markup).not.toMatch(/<script|\son[a-z]+=|javascript:/i);
  });

  it.each(["ar", "en"] as const)("draws three tiles by default, each linked to its category in order, in %s", (locale) => {
    const html = draw(finder(), locale, FULL);
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).not.toMatch(/<script/i);
    expect(COUNT(html, "<h2")).toBe(1);
    expect(html).toContain("Pick your phone");
    expect(html).toContain("fd__tiles--3");
    const names = DEMO.categories.slice(0, 3).map((c) => c.name[locale].replace(/&/g, "&amp;"));
    const found = links(html);
    expect(found).toHaveLength(3);
    found.forEach((link, i) => {
      expect(link.text, `tile ${i + 1}`).toContain(["Large", "Compact", "Foldable"][i]!);
      expect(link.text, `tile ${i + 1}`).toContain(names[i]!);
    });
    for (const shape of ["tall", "compact", "fold"]) expect(html).toContain(`fd__phone--${shape}`);
    expect(html).not.toContain("fd__phone--flip");
    expect(html).toContain('src="https://cdn.example.com/finder.jpg"');
    expect(html).toContain("fd--photo");
  });

  it("draws a tile for each listed category up to four, with the category's name when the tile has no label", () => {
    const four = draw(finder(), "en", { ...FULL, categories: { source: "all", limit: 4 } });
    expect(links(four)).toHaveLength(4);
    expect(four).toContain("fd__tiles--4");
    expect(four).toContain("fd__phone--flip");
    const unlabelled = draw(finder(), "en", { ...FULL, tile_1_label: "" });
    expect(links(unlabelled)[0]!.text.trim()).toBe(DEMO.categories[0]!.name.en.replace(/&/g, "&amp;"));
    expect(draw(finder(), "en", { ...FULL, categories: [] })).not.toContain("fd__tile");
  });

  it("draws the chips only for the categories the seller picks, and no photo without one", () => {
    expect(draw(finder(), "en", FULL)).not.toContain("fd__chip");
    const chips = draw(finder(), "en", { ...FULL, models: { source: "all", limit: 5 } });
    expect(COUNT(chips, 'class="fd__chip"')).toBe(5);
    expect(chips).toContain("All models");
    const plain = draw(finder(), "en", { ...FULL, image: "" });
    expect(plain).not.toContain("fd__media");
    expect(plain).not.toContain("fd--photo");
  });

  it("hides every part on its own, and draws nothing with neither a heading nor a tile", () => {
    for (const locale of ["ar", "en"] as const) expect(draw(finder(), locale, { ...EMPTY, categories: [] }).trim()).toBe("");
    const noHeading = draw(finder(), "en", { ...FULL, heading: "", eyebrow: "", line: "" });
    expect(noHeading).not.toContain("fd__head");
    expect(links(noHeading)).toHaveLength(3);
  });

  it("stays within the renderer's 40 settings", () => {
    expect(composedSchema().settings.length).toBeLessThanOrEqual(40);
  });

  it("has every label and text default in both languages, and settings for everything the theme binds", () => {
    const ids = new Set((finder().schema.settings as { id: string }[]).map((def) => def.id));
    for (const def of finder().schema.settings as { id: string; label: { ar: string; en: string }; default?: unknown }[]) {
      expect(def.label.ar && def.label.en, def.id).toBeTruthy();
      if (typeof def.default === "object" && def.default !== null && "ar" in def.default) {
        const { ar, en } = def.default as { ar: string; en: string };
        expect(!ar === !en, def.id).toBe(true);
      }
    }
    for (const key of Object.keys(BIND).filter((k) => k.startsWith("finder."))) expect(ids.has(key.slice("finder.".length)), key).toBe(true);
  });

  it("names no brand or phone model in its defaults", () => {
    expect(JSON.stringify(finder().schema)).not.toMatch(/iphone|galaxy|samsung|apple|xiaomi|pixel|آيفون|سامسونج/i);
  });

  it("offers entrance motion only, with words on the heading: nothing drifts or pins", () => {
    const motionIds = composedSchema().settings.map((def) => def.id ?? "").filter((id) => id.startsWith("motion_"));
    expect(motionIds).toEqual(["motion_entrance"]);
    expect(composeSection(finder())).not.toContain("data-sf-steps");
  });
});
