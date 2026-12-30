/**
 * Razaz's mood picker on its own: the size and CSS limits, four mood tiles
 * each linked to the Nth category of the list, the tints as inline custom
 * properties only, a mood's name falling back to its category's, every part
 * hiding on its own, both languages, no script and no empty heading, logical
 * CSS only, the renderer's 40 settings, and settings that cover what the
 * theme binds.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../../../code/render-code.server";
import { MAX_SECTION_SETTINGS } from "../../../../code/section-schema";
import { collectCatalogQueries } from "../../../../core/registry";
import { storeSectionRegistry } from "../../../../render";
import { resolveDemoCatalog } from "../../../demo-catalog";
import { composeSection, kitSections, type KitSection } from "../../../kit/index";
import { DEMO } from "../demo";
import { BIND, MOOD_COLOURS } from "../home";
import { MOOD_COUNT, MOOD_DEFAULTS, moodPicker } from "./mood-picker";

const place = kitSections("t");
const COUNT = (html: string, needle: string) => html.split(needle).length - 1;
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing|(?<![\w-])width:|(?<![\w-])height:/;
const EMPTY = { ar: "", en: "" };

function draw(make: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}) {
  const instance = place("x", make, settings);
  const ctx = storeContext(locale, "full");
  ctx.catalog = resolveDemoCatalog(collectCatalogQueries([instance], storeSectionRegistry, { codeSections: true }), DEMO, locale);
  return renderCodeHtml(instance.componentTree![0]!.children[0]!, ctx);
}
const composedSchema = () => {
  const file = composeSection(moodPicker());
  const start = file.indexOf("{% schema %}") + "{% schema %}".length;
  return JSON.parse(file.slice(start, file.indexOf("{% endschema %}"))) as { settings: { id?: string }[] };
};
const COLOURS = Object.fromEntries(MOOD_COLOURS.map((c, i) => [`mood_${i + 1}_color`, c]));
const NOTES = Object.fromEntries([["Lemon, mint"], ["Vanilla"], ["Rose"], ["White musk"]].map(([note], i) => [`mood_${i + 1}_note`, note]));
const FULL = { ...COLOURS, ...NOTES, button: "All products", link: "/products" };

describe("razaz mood picker", () => {
  it("composes well under the limits, with CSS the scoper accepts and logical properties only", () => {
    const file = composeSection(moodPicker());
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(drawCode(place("x", moodPicker(), FULL).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    expect(LOGICAL.test(moodPicker().css)).toBe(false);
    expect(moodPicker().css).not.toContain(":has(");
    expect(moodPicker().markup).not.toMatch(/<script|\son[a-z]+=|javascript:/i);
  });

  it.each(["ar", "en"] as const)("draws four mood tiles, each linked to its category in order, in %s", (locale) => {
    const html = draw(moodPicker(), locale, FULL);
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).not.toMatch(/<script/i);
    expect(COUNT(html, "<h2")).toBe(1);
    expect(COUNT(html, 'class="mp__item"')).toBe(MOOD_COUNT);
    const hrefs = [...html.matchAll(/<a class="mp__tile" href="([^"]+)"/g)].map((m) => m[1]);
    expect(hrefs).toHaveLength(MOOD_COUNT);
    const chips = [...html.matchAll(/<span class="mp__chip">([\s\S]*?)<\/span>/g)].map((m) => m[1]!.trim());
    expect(chips).toEqual(DEMO.categories.slice(0, MOOD_COUNT).map((c) => c.name[locale].replace(/&/g, "&amp;")));
    for (const [i, [ar, en]] of MOOD_DEFAULTS.entries()) {
      expect(html).toContain(locale === "ar" ? ar : en);
      expect(html).toMatch(new RegExp(`--m: ?${MOOD_COLOURS[i]}`));
    }
    expect(COUNT(html, 'class="mp__note"')).toBe(MOOD_COUNT);
    expect(COUNT(html, 'class="mp__pic"')).toBe(MOOD_COUNT);
    expect(html).toContain("mp__all");
  });

  it("names a mood after its category when it has no name, and draws words only without a category", () => {
    const noName = draw(moodPicker(), "en", { ...FULL, mood_1_name: EMPTY });
    expect(noName).toContain(`<span class="mp__name">${DEMO.categories[0]!.name.en}</span>`);
    const noCategories = draw(moodPicker(), "en", { ...FULL, moods: [] });
    expect(noCategories).not.toContain("mp__chip");
    expect(noCategories).not.toContain('<a class="mp__tile"');
    expect(COUNT(noCategories, 'class="mp__item"')).toBe(MOOD_COUNT);
    const fewer = draw(moodPicker(), "en", { ...FULL, moods: [], mood_4_name: EMPTY, mood_4_note: EMPTY });
    expect(COUNT(fewer, 'class="mp__item"')).toBe(MOOD_COUNT - 1);
  });

  it("draws nothing with neither a heading nor a mood, and the moods alone without a heading", () => {
    const blank = Object.fromEntries(Array.from({ length: MOOD_COUNT }, (_, i) => [[`mood_${i + 1}_name`, EMPTY], [`mood_${i + 1}_note`, EMPTY]]).flat());
    for (const locale of ["ar", "en"] as const) expect(draw(moodPicker(), locale, { ...blank, heading: EMPTY, moods: [] }).trim()).toBe("");
    const noHeading = draw(moodPicker(), "en", { ...FULL, heading: EMPTY });
    expect(noHeading).not.toContain("<h2");
    expect(COUNT(noHeading, 'class="mp__item"')).toBe(MOOD_COUNT);
    expect(draw(moodPicker(), "en", { ...FULL, link: "" })).not.toContain("mp__all");
  });

  it("refuses a colour that is not a colour", () => {
    const html = draw(moodPicker(), "en", { ...FULL, mood_1_color: "red;background:url(x)" });
    expect(html).not.toContain("url(x)");
  });

  it("stays within the renderer's 40 settings", () => {
    expect(composedSchema().settings.length).toBeLessThanOrEqual(MAX_SECTION_SETTINGS);
  });

  it("has every label and text default in both languages, and settings for everything the theme binds", () => {
    const ids = new Set((moodPicker().schema.settings as { id: string }[]).map((def) => def.id));
    for (const def of moodPicker().schema.settings as { id: string; label: { ar: string; en: string }; default?: unknown }[]) {
      expect(def.label.ar && def.label.en, def.id).toBeTruthy();
      if (typeof def.default === "object" && def.default !== null && "ar" in def.default) {
        const { ar, en } = def.default as { ar: string; en: string };
        expect(!ar === !en, def.id).toBe(true);
      }
    }
    for (const key of Object.keys(BIND).filter((k) => k.startsWith("collections."))) expect(ids.has(key.slice("collections.".length)), key).toBe(true);
    expect(ids.has("moods")).toBe(true);
  });

  it("offers entrance motion only, with words on the heading: nothing drifts or pins", () => {
    const motionIds = composedSchema().settings.map((def) => def.id ?? "").filter((id) => id.startsWith("motion_"));
    expect(motionIds).toEqual(["motion_entrance"]);
    expect(composeSection(moodPicker())).not.toContain("data-sf-steps");
  });
});
