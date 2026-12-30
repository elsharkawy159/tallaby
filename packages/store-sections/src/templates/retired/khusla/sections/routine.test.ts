/**
 * Khusla's routine section on its own: the size and CSS limits, the numbered
 * steps linked to the Nth category of the list, a step's photo falling back to
 * its category's, the optional chips, every part hiding on its own, both
 * languages, no script and no empty heading, logical CSS only, and settings
 * that cover what the theme binds.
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
import { ROUTINE_STEPS, routine } from "./routine";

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
  const file = composeSection(routine());
  const start = file.indexOf("{% schema %}") + "{% schema %}".length;
  return JSON.parse(file.slice(start, file.indexOf("{% endschema %}"))) as { settings: { id?: string }[] };
};

const steps = Object.fromEntries(
  [["Wash", "A daily shampoo."], ["Condition", "A rinse-out conditioner."], ["Mask", "A cream mask."], ["Style", "A curl cream."]].flatMap(([title, line], i) => [
    [`step_${i + 1}_title`, title],
    [`step_${i + 1}_line`, line],
    [`step_${i + 1}_image`, `https://cdn.example.com/step-${i + 1}.jpg`],
  ]),
);
const FULL = { eyebrow: "The routine", heading: "Four steps", line: "Pick each step.", cta: "Shop", ...steps, types_heading: "By hair type" };
const EMPTY = {
  eyebrow: "", heading: "", line: "", cta: "", types_heading: "",
  ...Object.fromEntries(Array.from({ length: ROUTINE_STEPS }, (_, i) => [[`step_${i + 1}_title`, ""], [`step_${i + 1}_line`, ""]]).flat()),
};

describe("khusla routine", () => {
  it("composes well under the limits, with CSS the scoper accepts and logical properties only", () => {
    const file = composeSection(routine());
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(drawCode(place("x", routine(), FULL).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    expect(LOGICAL.test(routine().css)).toBe(false);
    expect(routine().css).not.toContain(":has(");
    expect(routine().markup).not.toMatch(/<script|\son[a-z]+=|javascript:/i);
  });

  it.each(["ar", "en"] as const)("draws four numbered steps, each linked to its category in order, in %s", (locale) => {
    const html = draw(routine(), locale, FULL);
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).not.toMatch(/<script/i);
    expect(COUNT(html, 'class="rt__step"')).toBe(4);
    expect(COUNT(html, 'class="rt__num"')).toBe(4);
    expect(COUNT(html, "<h2")).toBe(1);
    expect(html).toContain("Four steps");
    const names = DEMO.categories.slice(0, 4).map((c) => c.name[locale].replace(/&/g, "&amp;"));
    const links = [...html.matchAll(/<a class="rt__link" href="[^"]+">([\s\S]*?)<\/a>/g)].map((m) => m[1]!.replace(/<[^>]+>/g, ""));
    expect(links).toHaveLength(4);
    links.forEach((text, i) => expect(text, `step ${i + 1}`).toContain(names[i]!));
    for (let n = 1; n <= 4; n++) expect(html).toContain(`src="https://cdn.example.com/step-${n}.jpg"`);
  });

  it("shows a step's category photo when it has none of its own, and words only with neither", () => {
    const html = draw(routine(), "en", { ...FULL, step_1_image: "" });
    expect(html).toContain(String(DEMO.categories[0]!.image).split("/").pop()!.replace(".webp", ""));
    const noCategories = draw(routine(), "en", { ...FULL, step_1_image: "", categories: [] });
    expect(COUNT(noCategories, 'class="rt__pic"')).toBe(3);
    expect(noCategories).not.toContain("rt__link");
  });

  it("draws the chips only for the categories the seller picks", () => {
    expect(draw(routine(), "en", FULL)).not.toContain("rt__chip");
    const chips = draw(routine(), "en", { ...FULL, types: { source: "all", limit: 3 } });
    expect(COUNT(chips, 'class="rt__chip"')).toBe(3);
    expect(chips).toContain("By hair type");
  });

  it("hides every part on its own, and draws nothing with neither a heading nor a step", () => {
    for (const locale of ["ar", "en"] as const) expect(draw(routine(), locale, EMPTY).trim()).toBe("");
    const twoSteps = draw(routine(), "en", { ...FULL, step_2_title: "", step_2_line: "", step_4_title: "", step_4_line: "" });
    expect(COUNT(twoSteps, 'class="rt__step"')).toBe(2);
    const noHeading = draw(routine(), "en", { ...FULL, heading: "", eyebrow: "", line: "" });
    expect(noHeading).not.toContain("rt__head");
    expect(COUNT(noHeading, 'class="rt__step"')).toBe(4);
  });

  it("stays within the renderer's 40 settings", () => {
    expect(composedSchema().settings.length).toBeLessThanOrEqual(40);
  });

  it("has every label and text default in both languages, and settings for everything the theme binds", () => {
    const ids = new Set((routine().schema.settings as { id: string }[]).map((def) => def.id));
    for (const def of routine().schema.settings as { id: string; label: { ar: string; en: string }; default?: unknown }[]) {
      expect(def.label.ar && def.label.en, def.id).toBeTruthy();
      if (typeof def.default === "object" && def.default !== null && "ar" in def.default) {
        const { ar, en } = def.default as { ar: string; en: string };
        expect(!ar === !en, def.id).toBe(true);
      }
    }
    for (const key of Object.keys(BIND).filter((k) => k.startsWith("routine."))) expect(ids.has(key.slice("routine.".length)), key).toBe(true);
  });

  it("offers entrance motion only, with words on the heading: nothing drifts or pins", () => {
    const motionIds = composedSchema().settings.map((def) => def.id ?? "").filter((id) => id.startsWith("motion_"));
    expect(motionIds).toEqual(["motion_entrance"]);
    expect(composeSection(routine())).not.toContain("data-sf-steps");
  });
});
