/**
 * Ghasool's ingredient press on its own: the size and CSS limits, logical CSS
 * only, no script, the tiles linking to the category the seller picked with
 * that category's own name, a tile without a store category left unlinked,
 * the numbered steps, every part hiding on its own, both languages, and
 * settings that cover what the theme writes and binds.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../../code/render-code.server";
import { collectCatalogQueries } from "../../../core/registry";
import { storeSectionRegistry } from "../../../render";
import { resolveDemoCatalog } from "../../demo-catalog";
import { composeSection, kitSections } from "../../kit/compose";
import { DEMO } from "../demo";
import { BIND, PRESS_LIST } from "../home";
import { ingredientPress, PRESS_STEPS, PRESS_TILES } from "./press";

const place = kitSections("t");
const COUNT = (html: string, needle: string) => html.split(needle).length - 1;
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing|(?<![\w-])width:|(?<![\w-])height:/;

function draw(locale: "ar" | "en", settings: Record<string, unknown> = {}, catalog: "demo" | "none" = "demo") {
  const instance = place("x", ingredientPress(), settings);
  const ctx = storeContext(locale, "bare");
  ctx.catalog = resolveDemoCatalog(collectCatalogQueries([instance], storeSectionRegistry, { codeSections: true }), catalog === "demo" ? DEMO : null, locale);
  return renderCodeHtml(instance.componentTree![0]!.children[0]!, ctx);
}

const tiles = Object.fromEntries(
  [["Olive oil", "Pressed from olives."], ["Shea butter", "From shea nuts."], ["Black seed", "Small black seeds."], ["Rose", "Dried petals."], ["Clay", "A fine powder."]].flatMap(([title, line], i) => [
    [`ing_${i + 1}_title`, title],
    [`ing_${i + 1}_line`, line],
    [`ing_${i + 1}_image`, `https://cdn.example.com/ingredient-${i + 1}.jpg`],
  ]),
);
const steps = Object.fromEntries([["Cut", "Into bars."], ["Cure", "On racks."], ["Wrap", "Ready to order."]].flatMap(([title, line], i) => [[`step_${i + 1}_title`, title], [`step_${i + 1}_line`, line]]));
const FULL = { categories: PRESS_LIST, heading: "Shop by ingredient", line: "Pick one.", find_label: "Find it in", ...tiles, steps_heading: "How a soap bar is made", ...steps };
const EMPTY = {
  heading: "", line: "", steps_heading: "",
  ...Object.fromEntries(Array.from({ length: PRESS_TILES }, (_, i) => [[`ing_${i + 1}_title`, ""], [`ing_${i + 1}_line`, ""]]).flat()),
  ...Object.fromEntries(Array.from({ length: PRESS_STEPS }, (_, i) => [[`step_${i + 1}_title`, ""], [`step_${i + 1}_line`, ""]]).flat()),
};
const composedSchema = () => {
  const file = composeSection(ingredientPress());
  const start = file.indexOf("{% schema %}") + "{% schema %}".length;
  return JSON.parse(file.slice(start, file.indexOf("{% endschema %}"))) as { settings: { id?: string }[] };
};

describe("ghasool ingredient press", () => {
  it("composes well under the limits, with CSS the scoper accepts and logical properties only", () => {
    const file = composeSection(ingredientPress());
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(drawCode(place("x", ingredientPress(), FULL).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    expect(LOGICAL.test(ingredientPress().css)).toBe(false);
    expect(ingredientPress().css).not.toContain(":has(");
    expect(ingredientPress().markup).not.toMatch(/<script|\son[a-z]+=|javascript:/i);
  });

  it.each(["ar", "en"] as const)("draws five stamped tiles, the first four opening the store's categories in order by their own names, and three steps in %s", (locale) => {
    const html = draw(locale, FULL);
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(COUNT(html, 'class="ip__item"')).toBe(5);
    expect(COUNT(html, 'class="ip__img"')).toBe(5);
    // The demo store has four categories: the fifth tile shows, unlinked and with no pill.
    expect(COUNT(html, '<a class="ip__bar"')).toBe(4);
    expect(COUNT(html, '<div class="ip__bar"')).toBe(1);
    expect(COUNT(html, 'class="ip__find"')).toBe(4);
    expect(COUNT(html, 'class="ip__step"')).toBe(3);
    expect(html).toContain("--ip-n: 5");
    // Tile N, the Nth category: its own link and name, in the list's order.
    const finds = [...html.matchAll(/<a class="ip__bar" href="([^"]+)">[\s\S]*?<b>([^<]+)<\/b>/g)].map((m) => m[2]);
    expect(finds).toEqual(DEMO.categories.map((c) => c.name[locale].replace(/&/g, "&amp;")));
    expect(html).toContain("Shop by ingredient");
    expect(html).toContain("How a soap bar is made");
    expect(html).not.toMatch(/<h2[^>]*>\s*<\/h2>/);
    for (const [img] of html.matchAll(/<img\b[^>]*>/g)) {
      expect(img).toContain('alt=""');
      expect(img).toMatch(/ sizes="/);
    }
  });

  it("leaves the tiles past the list unlinked, with no pill", () => {
    const html = draw("en", { ...FULL, categories: { source: "all", limit: 2 } });
    expect(COUNT(html, '<a class="ip__bar"')).toBe(2);
    expect(COUNT(html, '<div class="ip__bar"')).toBe(3);
    expect(COUNT(html, 'class="ip__find"')).toBe(2);
    const noStore = draw("en", FULL, "none");
    expect(COUNT(noStore, '<a class="ip__bar"')).toBe(0);
    expect(COUNT(noStore, 'class="ip__item"')).toBe(5);
  });

  it("hides every part on its own, and draws nothing with neither a tile nor a step", () => {
    for (const locale of ["ar", "en"] as const) expect(draw(locale, EMPTY).trim()).toBe("");
    const twoTiles = draw("en", { ...FULL, ing_2_title: "", ing_5_title: "" });
    expect(COUNT(twoTiles, 'class="ip__item"')).toBe(3);
    expect(twoTiles).toContain("--ip-n: 3");
    const noSteps = draw("en", { ...FULL, ...Object.fromEntries(Object.keys(steps).map((k) => [k, ""])) });
    expect(noSteps).not.toContain("ip__make");
    const stepsOnly = draw("en", { ...EMPTY, ...steps });
    expect(stepsOnly).not.toContain("ip__press");
    expect(COUNT(stepsOnly, 'class="ip__step"')).toBe(3);
    const noImage = draw("en", { ...FULL, ing_1_image: "" });
    expect(COUNT(noImage, 'class="ip__img"')).toBe(4);
    expect(noImage).not.toMatch(/src=""/);
  });

  it("stays within the renderer's 40 settings, entrance motion only (the stamps never drift)", () => {
    const schema = composedSchema();
    expect(schema.settings.length).toBeLessThanOrEqual(40);
    expect(schema.settings.map((def) => def.id ?? "").filter((id) => id.startsWith("motion_"))).toEqual(["motion_entrance"]);
  });

  it("has every label and text default in both languages, and settings for everything the theme writes and binds", () => {
    const defs = ingredientPress().schema.settings as { id: string; label: { ar: string; en: string }; default?: unknown }[];
    const ids = new Set(defs.map((def) => def.id));
    for (const def of defs) {
      expect(def.label.ar && def.label.en, def.id).toBeTruthy();
      if (typeof def.default === "object" && def.default !== null && "ar" in def.default) {
        const { ar, en } = def.default as { ar: string; en: string };
        expect(!ar === !en, def.id).toBe(true);
      }
    }
    for (const key of Object.keys(BIND).filter((k) => k.startsWith("press."))) expect(ids.has(key.slice("press.".length)), key).toBe(true);
    expect(ids.has("categories")).toBe(true);
  });
});
