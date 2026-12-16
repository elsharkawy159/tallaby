/**
 * Tiraz's "fabric and fit" section on its own: the size and CSS limits, the
 * numbered dots on the platform's hotspot marks, the legend, the drawn cuts,
 * every part hiding on its own, both languages, no script and no empty
 * heading, logical CSS only, and settings that cover what the theme writes.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../../code/render-code.server";
import { collectCatalogQueries } from "../../../core/registry";
import { storeSectionRegistry } from "../../../render";
import { resolveDemoCatalog } from "../../demo-catalog";
import { composeSection, kitSections, type KitSection } from "../../kit/index";
import { NOURA } from "../../noura";
import { BIND, DOTS } from "../home";
import { CUTS, FABRIC_CUTS, FABRIC_NOTES, fabricFit } from "./fabric-fit";

const place = kitSections("t");
const COUNT = (html: string, needle: string) => html.split(needle).length - 1;
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing|(?<![\w-])width:|(?<![\w-])height:/;

function draw(make: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}, catalog: "bare" | "full" = "bare") {
  const instance = place("x", make, settings);
  const ctx = storeContext(locale, catalog === "bare" ? "bare" : "full");
  ctx.catalog = resolveDemoCatalog(collectCatalogQueries([instance], storeSectionRegistry, { codeSections: true }), NOURA.demo, locale);
  return renderCodeHtml(instance.componentTree![0]!.children[0]!, ctx);
}
/** The composed file's schema: the section's own settings, Section style and Motion (headers have no id). */
const composedSchema = () => {
  const file = composeSection(fabricFit());
  const start = file.indexOf("{% schema %}") + "{% schema %}".length;
  return JSON.parse(file.slice(start, file.indexOf("{% endschema %}"))) as { settings: { id?: string }[] };
};
const schemaIds = (make: KitSection) => new Set((make.schema.settings as { id: string }[]).map((def) => def.id));

const notes = Object.fromEntries(
  [["Collar", "Button-down or open."], ["Buttons", "One row down the front."], ["Cuff", "Buttons at the cuff."], ["Cloth", "Cotton or linen."]].flatMap(([title, text], i) => [
    [`note_${i + 1}_title`, title],
    [`note_${i + 1}_text`, text],
  ]),
);
const cuts = Object.fromEntries([["Slim", "Closer."], ["Regular", "Balanced."], ["Relaxed", "Wider."]].flatMap(([title, line], i) => [[`fit_${i + 1}_title`, title], [`fit_${i + 1}_line`, line]]));
const FULL = {
  eyebrow: "Up close", heading: "Cloth and cut", line: "A closer look.", image: "https://cdn.example.com/shirt.jpg", image_alt: "A shirt laid flat",
  ...notes, fit_heading: "Choose your cut", ...cuts, fit_note: "Then pick your size.",
};
const EMPTY = {
  eyebrow: "", heading: "", line: "", image: "", image_alt: "", fit_heading: "", fit_note: "",
  ...Object.fromEntries(Array.from({ length: FABRIC_NOTES }, (_, i) => [[`note_${i + 1}_title`, ""], [`note_${i + 1}_text`, ""]]).flat()),
  ...Object.fromEntries(Array.from({ length: FABRIC_CUTS }, (_, i) => [[`fit_${i + 1}_title`, ""], [`fit_${i + 1}_line`, ""]]).flat()),
};

describe("tiraz fabric and fit", () => {
  it("composes well under the limits, with CSS the scoper accepts and logical properties only", () => {
    const file = composeSection(fabricFit());
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(drawCode(place("x", fabricFit(), FULL).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    expect(LOGICAL.test(fabricFit().css)).toBe(false);
    expect(fabricFit().css).not.toContain(":has(");
    expect(fabricFit().markup).not.toMatch(/<script|\son[a-z]+=|javascript:/i);
  });

  it.each(["ar", "en"] as const)("draws the photo with four numbered dots, the legend and three cuts in %s", (locale) => {
    const html = draw(fabricFit(), locale, FULL);
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).not.toMatch(/<script/i);
    expect(COUNT(html, 'data-sf-hotspot="text"')).toBe(4);
    expect(COUNT(html, "data-sf-hotspot-dot")).toBe(4);
    expect(COUNT(html, "data-sf-hotspot-pop")).toBe(4);
    expect(COUNT(html, 'class="ff__note"')).toBe(4);
    expect(COUNT(html, 'class="ff__cut"')).toBe(3);
    expect(COUNT(html, 'class="ff__shape"')).toBe(3);
    expect(html).toContain('<h2 class="ff__heading" data-setting="heading">Cloth and cut</h2>');
    expect(html).toContain("Choose your cut");
    expect(html).toContain('src="https://cdn.example.com/shirt.jpg"');
    expect(html).toContain('alt="A shirt laid flat"');
    // The photo never mirrors: its box is left to right on every page, each note in the page's direction.
    expect(html).toContain('class="ff__frame" dir="ltr"');
    expect(html).toMatch(/aria-label="Collar"/);
  });

  it("hides every part on its own, and draws nothing with neither a photo nor a heading", () => {
    for (const locale of ["ar", "en"] as const) {
      expect(draw(fabricFit(), locale, EMPTY, "bare").trim()).toBe("");
      expect(draw(fabricFit(), locale, EMPTY, "full").trim()).toBe("");
    }
    const noCuts = draw(fabricFit(), "en", { ...FULL, ...Object.fromEntries(Object.keys(cuts).map((k) => [k, ""])) });
    expect(noCuts).not.toContain("ff__fit");
    const twoNotes = draw(fabricFit(), "en", { ...FULL, note_2_title: "", note_2_text: "", note_4_title: "", note_4_text: "" });
    expect(COUNT(twoNotes, 'class="ff__note"')).toBe(2);
    expect(COUNT(twoNotes, "data-sf-hotspot-dot")).toBe(2);
    const wordsOnly = draw(fabricFit(), "en", { ...FULL, image: "" });
    expect(wordsOnly).not.toContain("<img");
    expect(wordsOnly).not.toContain("data-sf-hotspot");
    expect(wordsOnly).toContain("ff--noimg");
    expect(wordsOnly).toContain("Cloth and cut");
    const noHeading = draw(fabricFit(), "en", { ...FULL, heading: "" });
    expect(noHeading).not.toMatch(/<h2[^>]*>\s*<\/h2>/);
  });

  it("draws a different outline for each cut", () => {
    const shapes = CUTS.map((cut) => draw(fabricFit(), "en", { ...FULL, fit_1_cut: cut }).match(/<svg class="ff__shape"[^>]*><path d="([^"]+)"/)![1]);
    expect(new Set(shapes).size).toBe(CUTS.length);
  });

  it("stays within the renderer's 40 settings", () => {
    const schema = composedSchema();
    expect(schema.settings.length).toBeLessThanOrEqual(40);
  });

  it("has every label and text default in both languages, and settings for everything the theme writes and binds", () => {
    const ids = schemaIds(fabricFit());
    for (const def of fabricFit().schema.settings as { id: string; label: { ar: string; en: string }; default?: unknown }[]) {
      expect(def.label.ar && def.label.en, def.id).toBeTruthy();
      if (typeof def.default === "object" && def.default !== null && "ar" in def.default) {
        const { ar, en } = def.default as { ar: string; en: string };
        expect(!ar === !en, def.id).toBe(true);
      }
    }
    for (const [i] of DOTS.entries()) expect(ids.has(`note_${i + 1}_x`) && ids.has(`note_${i + 1}_y`)).toBe(true);
    for (const key of Object.keys(BIND).filter((k) => k.startsWith("fabric."))) expect(ids.has(key.slice("fabric.".length)), key).toBe(true);
    expect(ids.has("media_side")).toBe(true);
  });

  it("offers entrance motion only: the photo never drifts, so the dots stay on the collar and cuff", () => {
    const schema = composedSchema();
    const motionIds = schema.settings.map((def) => def.id ?? "").filter((id) => id.startsWith("motion_"));
    expect(motionIds).toEqual(["motion_entrance"]);
  });
});
