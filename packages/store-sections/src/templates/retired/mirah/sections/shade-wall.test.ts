/**
 * Mirah's shade wall on its own: the size and CSS limits, four families of
 * chips each headed by the Nth category of the list, the colours as inline
 * custom properties only, every part hiding on its own, both languages, no
 * script and no empty heading, logical CSS only, the renderer's 40 settings,
 * and settings that cover what the theme binds.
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
import { BIND } from "../home";
import { SHADE_COLOURS, SHADE_DEFAULTS, SHADE_FAMILIES, SHADES_PER_FAMILY, shadeWall } from "./shade-wall";

const place = kitSections("t");
const COUNT = (html: string, needle: string) => html.split(needle).length - 1;
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing|(?<![\w-])width:|(?<![\w-])height:/;
const SHADES = SHADE_FAMILIES * SHADES_PER_FAMILY;

function draw(make: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}) {
  const instance = place("x", make, settings);
  const ctx = storeContext(locale, "full");
  ctx.catalog = resolveDemoCatalog(collectCatalogQueries([instance], storeSectionRegistry, { codeSections: true }), DEMO, locale);
  return renderCodeHtml(instance.componentTree![0]!.children[0]!, ctx);
}
const composedSchema = () => {
  const file = composeSection(shadeWall());
  const start = file.indexOf("{% schema %}") + "{% schema %}".length;
  return JSON.parse(file.slice(start, file.indexOf("{% endschema %}"))) as { settings: { id?: string }[] };
};
const each = (fn: (f: number, n: number) => [string, unknown]) =>
  Object.fromEntries(Array.from({ length: SHADE_FAMILIES }, (_, f) => Array.from({ length: SHADES_PER_FAMILY }, (_, n) => fn(f + 1, n + 1))).flat());
const FULL = { ...SHADE_COLOURS };

describe("mirah shade wall", () => {
  it("composes well under the limits, with CSS the scoper accepts and logical properties only", () => {
    const file = composeSection(shadeWall());
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(drawCode(place("x", shadeWall(), FULL).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    expect(LOGICAL.test(shadeWall().css)).toBe(false);
    expect(shadeWall().css).not.toContain(":has(");
    expect(shadeWall().markup).not.toMatch(/<script|\son[a-z]+=|javascript:/i);
  });

  it.each(["ar", "en"] as const)("draws four families of four chips, each headed by its category in order, in %s", (locale) => {
    const html = draw(shadeWall(), locale, FULL);
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).not.toMatch(/<script/i);
    expect(COUNT(html, "<h2")).toBe(1);
    expect(COUNT(html, 'class="sw__family"')).toBe(SHADE_FAMILIES);
    expect(COUNT(html, 'class="sw__chip"')).toBe(SHADES);
    const names = DEMO.categories.slice(0, SHADE_FAMILIES).map((c) => c.name[locale].replace(/&/g, "&amp;"));
    const links = [...html.matchAll(/<a class="sw__link" href="[^"]+">([\s\S]*?)<\/a>/g)].map((m) => m[1]!.trim());
    expect(links).toEqual(names);
    // Every chip is decoration with its colour as a custom property; its name is text beside it, never on it.
    for (const family of SHADE_DEFAULTS) {
      for (const [ar, en, color] of family) {
        expect(html).toMatch(new RegExp(`--c: ?${color}`));
        expect(html).toContain(locale === "ar" ? ar : en);
      }
    }
    expect(COUNT(html, 'aria-hidden="true"')).toBeGreaterThanOrEqual(SHADES);
  });

  it("skips a shade with no colour and a family with none, and draws no category link without a category", () => {
    const fewer = draw(shadeWall(), "en", { ...each((f, n) => [`shade_${f}_${n}_color`, f === 4 ? "" : SHADE_DEFAULTS[f - 1]![n - 1]![2]]), shade_1_2_color: "" });
    // A cleared colour stays cleared: the setting has no default to come back.
    expect(COUNT(fewer, 'class="sw__family"')).toBe(3);
    expect(COUNT(fewer, 'class="sw__chip"')).toBe(11);
    const noName = draw(shadeWall(), "en", { ...FULL, shade_1_1_name: { ar: "", en: "" } });
    expect(COUNT(noName, 'class="sw__label"')).toBe(SHADES - 1);
    const noCategories = draw(shadeWall(), "en", { ...FULL, families: [] });
    expect(noCategories).not.toContain("sw__link");
    expect(COUNT(noCategories, 'class="sw__chip"')).toBe(SHADES);
  });

  it("draws nothing with neither a heading nor a colour, and the chips alone without a heading", () => {
    for (const locale of ["ar", "en"] as const) expect(draw(shadeWall(), locale, { heading: { ar: "", en: "" } }).trim()).toBe("");
    const noHeading = draw(shadeWall(), "en", { ...FULL, heading: { ar: "", en: "" } });
    expect(noHeading).not.toContain("<h2");
    expect(COUNT(noHeading, 'class="sw__chip"')).toBe(SHADES);
    const headingOnly = draw(shadeWall(), "en");
    expect(headingOnly).toContain("<h2");
    expect(headingOnly).not.toContain("sw__families");
  });

  it("refuses a colour that is not a colour", () => {
    const html = draw(shadeWall(), "en", { ...FULL, shade_1_1_color: "red;background:url(x)" });
    expect(html).not.toContain("url(x)");
  });

  it("stays within the renderer's 40 settings", () => {
    expect(composedSchema().settings.length).toBeLessThanOrEqual(MAX_SECTION_SETTINGS);
  });

  it("has every label and text default in both languages, and settings for everything the theme binds", () => {
    const ids = new Set((shadeWall().schema.settings as { id: string }[]).map((def) => def.id));
    for (const def of shadeWall().schema.settings as { id: string; label: { ar: string; en: string }; default?: unknown }[]) {
      expect(def.label.ar && def.label.en, def.id).toBeTruthy();
      if (typeof def.default === "object" && def.default !== null && "ar" in def.default) {
        const { ar, en } = def.default as { ar: string; en: string };
        expect(!ar === !en, def.id).toBe(true);
      }
    }
    for (const key of Object.keys(BIND).filter((k) => k.startsWith("shades."))) expect(ids.has(key.slice("shades.".length)), key).toBe(true);
  });

  it("offers entrance motion only, with words on the heading: nothing drifts or pins", () => {
    const motionIds = composedSchema().settings.map((def) => def.id ?? "").filter((id) => id.startsWith("motion_"));
    expect(motionIds).toEqual(["motion_entrance"]);
    expect(composeSection(shadeWall())).not.toContain("data-sf-steps");
  });
});
