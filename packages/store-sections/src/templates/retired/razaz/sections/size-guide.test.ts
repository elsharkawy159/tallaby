/**
 * Razaz's size guide on its own: the size and CSS limits, three sizes each on
 * a riser that steps up, a size's link only when set, every part hiding on its
 * own, both languages, no script and no empty heading, logical CSS only, the
 * renderer's 40 settings, and settings that cover what the theme binds.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../../../code/render-code.server";
import { MAX_SECTION_SETTINGS } from "../../../../code/section-schema";
import { composeSection, kitSections, type KitSection } from "../../../kit/index";
import { BIND } from "../home";
import { SIZE_COUNT, SIZE_DEFAULTS, sizeGuide } from "./size-guide";

const place = kitSections("t");
const COUNT = (html: string, needle: string) => html.split(needle).length - 1;
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing|(?<![\w-])width:|(?<![\w-])height:/;
const EMPTY = { ar: "", en: "" };

const draw = (make: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}) =>
  renderCodeHtml(place("x", make, settings).componentTree![0]!.children[0]!, storeContext(locale, "full"));
const composedSchema = () => {
  const file = composeSection(sizeGuide());
  const start = file.indexOf("{% schema %}") + "{% schema %}".length;
  return JSON.parse(file.slice(start, file.indexOf("{% endschema %}"))) as { settings: { id?: string }[] };
};
const FULL = {
  line: "Pick a size.",
  ...Object.fromEntries(Array.from({ length: SIZE_COUNT }, (_, i) => [[`size_${i + 1}_line`, `Line ${i + 1}`], [`size_${i + 1}_image`, `https://cdn.example.com/size-${i + 1}.jpg`]]).flat()),
  button: "All products",
  link: "/products",
};

describe("razaz size guide", () => {
  it("composes well under the limits, with CSS the scoper accepts and logical properties only", () => {
    const file = composeSection(sizeGuide());
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(drawCode(place("x", sizeGuide(), FULL).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    expect(LOGICAL.test(sizeGuide().css)).toBe(false);
    expect(sizeGuide().css).not.toContain(":has(");
    expect(sizeGuide().markup).not.toMatch(/<script|\son[a-z]+=|javascript:/i);
  });

  it.each(["ar", "en"] as const)("draws three sizes on risers, each with its photo, name and line, in %s", (locale) => {
    const html = draw(sizeGuide(), locale, FULL);
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).not.toMatch(/<script/i);
    expect(COUNT(html, "<h2")).toBe(1);
    for (let n = 1; n <= SIZE_COUNT; n++) {
      expect(html).toContain(`sg__item sg__item--${n}`);
      expect(html).toContain(`src="https://cdn.example.com/size-${n}.jpg"`);
    }
    expect(COUNT(html, 'class="sg__riser" aria-hidden="true"')).toBe(SIZE_COUNT);
    for (const [ar, en] of SIZE_DEFAULTS) expect(html).toContain(locale === "ar" ? ar : en);
    expect(html).not.toContain('<a class="sg__size"');
    expect(html).toContain("sg__btn");
  });

  it("links a size only when it has a link, and skips a size with nothing", () => {
    const linked = draw(sizeGuide(), "en", { ...FULL, size_2_link: "/products?sort=newest" });
    expect(COUNT(linked, '<a class="sg__size"')).toBe(1);
    const fewer = draw(sizeGuide(), "en", { ...FULL, size_3_title: EMPTY, size_3_line: EMPTY, size_3_image: "" });
    expect(COUNT(fewer, "sg__item sg__item--")).toBe(SIZE_COUNT - 1);
  });

  it("draws nothing with neither a heading nor a size, and the sizes alone without a heading", () => {
    const blank = Object.fromEntries(Array.from({ length: SIZE_COUNT }, (_, i) => [[`size_${i + 1}_title`, EMPTY], [`size_${i + 1}_line`, EMPTY]]).flat());
    for (const locale of ["ar", "en"] as const) expect(draw(sizeGuide(), locale, { ...blank, heading: EMPTY }).trim()).toBe("");
    const noHeading = draw(sizeGuide(), "en", { ...FULL, heading: EMPTY });
    expect(noHeading).not.toContain("<h2");
    expect(COUNT(noHeading, "sg__item sg__item--")).toBe(SIZE_COUNT);
  });

  it("stays within the renderer's 40 settings", () => {
    expect(composedSchema().settings.length).toBeLessThanOrEqual(MAX_SECTION_SETTINGS);
  });

  it("has every label and text default in both languages, and settings for everything the theme binds", () => {
    const ids = new Set((sizeGuide().schema.settings as { id: string }[]).map((def) => def.id));
    for (const def of sizeGuide().schema.settings as { id: string; label: { ar: string; en: string }; default?: unknown }[]) {
      expect(def.label.ar && def.label.en, def.id).toBeTruthy();
      if (typeof def.default === "object" && def.default !== null && "ar" in def.default) {
        const { ar, en } = def.default as { ar: string; en: string };
        expect(!ar === !en, def.id).toBe(true);
      }
    }
    for (const key of Object.keys(BIND).filter((k) => k.startsWith("sizes."))) expect(ids.has(key.slice("sizes.".length)), key).toBe(true);
  });

  it("offers entrance motion only: nothing drifts or pins", () => {
    const motionIds = composedSchema().settings.map((def) => def.id ?? "").filter((id) => id.startsWith("motion_"));
    expect(motionIds).toEqual(["motion_entrance"]);
  });
});
