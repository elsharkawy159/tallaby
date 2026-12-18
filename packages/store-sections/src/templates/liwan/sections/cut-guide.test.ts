/**
 * Liwan's cut and cloth guide on its own: the size and CSS limits, the cuts
 * drawn by their shape setting and linked to the Nth category of the list,
 * the cloths drawn as weaves, every part hiding on its own, both languages,
 * no numbers, no script, logical CSS only, and settings that cover what the
 * theme binds.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../../code/render-code.server";
import { collectCatalogQueries } from "../../../core/registry";
import { storeSectionRegistry } from "../../../render";
import { resolveDemoCatalog } from "../../demo-catalog";
import { composeSection, kitSections, type KitSection } from "../../kit/index";
import { DEMO } from "../demo";
import { BIND } from "../home";
import { cutGuide, GUIDE_CUTS, GUIDE_FABRICS } from "./cut-guide";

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
  const file = composeSection(cutGuide());
  const start = file.indexOf("{% schema %}") + "{% schema %}".length;
  return JSON.parse(file.slice(start, file.indexOf("{% endschema %}"))) as { settings: { id?: string }[] };
};

const FULL = {
  heading: "Cut and cloth", line: "Pick the cut first.", cta: "Shop",
  cut_1_name: "Egyptian cut", cut_1_note: "Wide sleeves.", cut_2_name: "Gulf cut", cut_2_note: "Standing collar.", cut_3_name: "Kaftan", cut_3_note: "Open front.",
  fabrics_title: "Cloths",
  fabric_1_name: "Cotton", fabric_1_note: "Every day", fabric_2_name: "Linen", fabric_2_note: "Summer", fabric_3_name: "Wool", fabric_3_note: "Winter",
};
const EMPTY = {
  heading: "", line: "", cta: "", fabrics_title: "",
  ...Object.fromEntries(Array.from({ length: GUIDE_CUTS }, (_, i) => [[`cut_${i + 1}_name`, ""], [`cut_${i + 1}_note`, ""]]).flat()),
  ...Object.fromEntries(Array.from({ length: GUIDE_FABRICS }, (_, i) => [[`fabric_${i + 1}_name`, ""], [`fabric_${i + 1}_note`, ""]]).flat()),
};

describe("liwan cut and cloth guide", () => {
  it("composes well under the limits, with CSS the scoper accepts and logical properties only", () => {
    const file = composeSection(cutGuide());
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(drawCode(place("x", cutGuide(), FULL).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    expect(LOGICAL.test(cutGuide().css)).toBe(false);
    expect(cutGuide().css).not.toContain(":has(");
    expect(cutGuide().markup).not.toMatch(/<script|\son[a-z]+=|javascript:/i);
  });

  it.each(["ar", "en"] as const)("draws three cuts as outlines linked to their categories in order, and three weaves, in %s", (locale) => {
    const html = draw(cutGuide(), locale, FULL);
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).not.toMatch(/<script/i);
    expect(COUNT(html, 'class="cg2__cut"')).toBe(3);
    expect(COUNT(html, 'class="cg2__svg"')).toBe(3);
    expect(COUNT(html, "<circle")).toBe(3);
    expect(COUNT(html, 'class="cg2__fabric"')).toBe(3);
    for (const weave of ["plain", "slub", "twill"]) expect(html).toContain(`cg2__swatch--${weave}`);
    expect(COUNT(html, "<h2")).toBe(1);
    const names = DEMO.categories.slice(0, 3).map((c) => c.name[locale].replace(/&/g, "&amp;"));
    const links = [...html.matchAll(/<a class="cg2__link" href="[^"]+">([\s\S]*?)<\/a>/g)].map((m) => m[1]!.replace(/<[^>]+>/g, ""));
    expect(links).toHaveLength(3);
    links.forEach((text, i) => expect(text, `cut ${i + 1}`).toContain(names[i]!));
  });

  it("draws the outline the seller picks, or none", () => {
    const html = draw(cutGuide(), "en", { ...FULL, cut_1_shape: "kaftan", cut_2_shape: "none" });
    expect(COUNT(html, 'class="cg2__svg"')).toBe(2);
    expect(COUNT(html, 'class="cg2__cut"')).toBe(3);
  });

  it("numbers nothing", () => {
    expect(draw(cutGuide(), "ar", FULL)).not.toMatch(/counter|__num/);
    expect(cutGuide().css).not.toContain("counter(");
  });

  it("hides every part on its own, and draws nothing with nothing in it", () => {
    for (const locale of ["ar", "en"] as const) expect(draw(cutGuide(), locale, EMPTY).trim()).toBe("");
    const noCloths = draw(cutGuide(), "en", { ...FULL, fabric_1_name: "", fabric_1_note: "", fabric_2_name: "", fabric_2_note: "", fabric_3_name: "", fabric_3_note: "" });
    expect(noCloths).not.toContain("cg2__fabrics");
    expect(COUNT(noCloths, 'class="cg2__cut"')).toBe(3);
    const oneCut = draw(cutGuide(), "en", { ...FULL, cut_2_name: "", cut_2_note: "", cut_3_name: "", cut_3_note: "" });
    expect(COUNT(oneCut, 'class="cg2__cut"')).toBe(1);
    const noLinks = draw(cutGuide(), "en", { ...FULL, categories: [] });
    expect(noLinks).not.toContain("cg2__link");
  });

  it("stays within the renderer's 40 settings", () => {
    expect(composedSchema().settings.length).toBeLessThanOrEqual(40);
  });

  it("has every label and text default in both languages, and settings for everything the theme binds", () => {
    const ids = new Set((cutGuide().schema.settings as { id: string }[]).map((def) => def.id));
    for (const def of cutGuide().schema.settings as { id: string; label: { ar: string; en: string }; default?: unknown }[]) {
      expect(def.label.ar && def.label.en, def.id).toBeTruthy();
      if (typeof def.default === "object" && def.default !== null && "ar" in def.default) {
        const { ar, en } = def.default as { ar: string; en: string };
        expect(!ar === !en, def.id).toBe(true);
      }
    }
    for (const key of Object.keys(BIND).filter((k) => k.startsWith("cut-guide."))) expect(ids.has(key.slice("cut-guide.".length)), key).toBe(true);
  });

  it("offers entrance motion only: nothing drifts or pins", () => {
    const motionIds = composedSchema().settings.map((def) => def.id ?? "").filter((id) => id.startsWith("motion_"));
    expect(motionIds).toEqual(["motion_entrance"]);
    expect(composeSection(cutGuide())).not.toContain("data-sf-steps");
  });
});
