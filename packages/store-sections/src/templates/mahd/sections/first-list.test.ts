/**
 * Mahd's first list on its own: the size and CSS limits, logical CSS only, no
 * script and no form control, the rows opening the store's categories in
 * order, a row's own name with its category named after the word, a row with
 * no name taking its category's, a row with no category left unlinked, every
 * part hiding on its own, both languages, the motion it offers, and settings
 * that cover what the theme binds.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../../code/render-code.server";
import { collectCatalogQueries } from "../../../core/registry";
import { storeSectionRegistry } from "../../../render";
import { resolveDemoCatalog } from "../../demo-catalog";
import { composeSection, kitSections } from "../../kit/compose";
import { DEMO } from "../demo";
import { BIND } from "../home";
import { firstList, LIST_ROWS } from "./first-list";

const place = kitSections("t");
const COUNT = (html: string, needle: string) => html.split(needle).length - 1;
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing|(?<![\w-])width:|(?<![\w-])height:|translate:\s*-?\d/;

function draw(locale: "ar" | "en", settings: Record<string, unknown> = {}, catalog: "demo" | "none" = "demo") {
  const instance = place("x", firstList(), settings);
  const ctx = storeContext(locale, "bare");
  ctx.catalog = resolveDemoCatalog(collectCatalogQueries([instance], storeSectionRegistry, { codeSections: true }), catalog === "demo" ? DEMO : null, locale);
  return renderCodeHtml(instance.componentTree![0]!.children[0]!, ctx);
}

const rows = Object.fromEntries(
  [["Snap bodysuits", "Short and long sleeves"], ["Footed sleepsuits", ""], ["A knitted set", "Buttons"], ["A swaddle", ""], ["Soft first shoes", ""], ["A gift set", ""]].flatMap(([title, note], i) => [
    [`item_${i + 1}_title`, title],
    [`item_${i + 1}_note`, note],
  ]),
);
const NO_ROWS = Object.fromEntries(Array.from({ length: LIST_ROWS }, (_, i) => [[`item_${i + 1}_title`, ""], [`item_${i + 1}_note`, ""]]).flat());
const FULL = {
  eyebrow: "For a newborn", heading: "The first pieces", line: "Each row opens its kind.", cta: "Shop", button: "All pieces", link: "/products",
  image: "https://cdn.example.com/basket.jpg", image_alt: "Muslins in a basket", tone: "shelf", media_side: "start", ...rows,
};
const NONE = { eyebrow: "", heading: "", line: "", button: "", image: "", image_alt: "", ...NO_ROWS };
const composedSchema = () => {
  const file = composeSection(firstList());
  const start = file.indexOf("{% schema %}") + "{% schema %}".length;
  return JSON.parse(file.slice(start, file.indexOf("{% endschema %}"))) as { settings: { id?: string; options?: { value: string }[] }[] };
};

describe("mahd first list", () => {
  it("composes well under the limits, with CSS the scoper accepts and logical properties only", () => {
    const file = composeSection(firstList());
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(drawCode(place("x", firstList(), FULL).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    expect(LOGICAL.test(firstList().css)).toBe(false);
    expect(firstList().css).not.toContain(":has(");
    expect(firstList().markup).not.toMatch(/<script|\son[a-z]+=|javascript:|<input|<form/i);
  });

  it.each(["ar", "en"] as const)("draws the clipped card over the photo, six ticked rows opening the store's six categories in order, in %s", (locale) => {
    const html = draw(locale, FULL);
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).toContain('class="ck ck--shelf ck--media-start"');
    expect(COUNT(html, "<h2")).toBe(1);
    expect(html).toContain("The first pieces");
    expect(html).toContain('class="ck__peg" aria-hidden="true"');
    expect(html).toContain('src="https://cdn.example.com/basket.jpg"');
    expect(COUNT(html, 'class="ck__item"')).toBe(LIST_ROWS);
    expect(COUNT(html, 'class="ck__tick"')).toBe(LIST_ROWS);
    expect(COUNT(html, '<a class="ck__row"')).toBe(DEMO.categories.length);
    // Row N opens the Nth category and names it after the word.
    const cats = [...html.matchAll(/<span class="ck__cat"><span data-setting="cta">Shop<\/span> ([^<]+)<\/span>/g)].map((m) => m[1]);
    expect(cats).toEqual(DEMO.categories.map((c) => c.name[locale].replace(/&/g, "&amp;")));
    expect(html).toContain("Short and long sleeves");
    expect(html).toMatch(/class="button ck__btn" href="[^"]*\/products"/);
    for (const [img] of html.matchAll(/<img\b[^>]*>/g)) expect(img).toMatch(/ sizes="/);
  });

  it("gives a row with no name its category's name (once), and leaves a row with no category unlinked", () => {
    const html = draw("en", { ...FULL, ...NO_ROWS, item_2_title: "Footed sleepsuits", categories: { source: "all", limit: 3 } });
    expect(COUNT(html, 'class="ck__item"')).toBe(3);
    expect(html).toContain(`>${DEMO.categories[0]!.name.en}</span>`);
    expect(COUNT(html, 'class="ck__cat"')).toBe(1);
    const noCats = draw("en", { ...FULL, categories: { source: "all", limit: 2 } });
    expect(COUNT(noCats, '<a class="ck__row"')).toBe(2);
    expect(COUNT(noCats, '<div class="ck__row"')).toBe(LIST_ROWS - 2);
    // A row named as its category names it once.
    const same = draw("en", { ...FULL, item_1_title: DEMO.categories[0]!.name.en });
    expect(COUNT(same, 'class="ck__cat"')).toBe(LIST_ROWS - 1);
  });

  it("hides every part on its own, and draws nothing with no heading and no row", () => {
    for (const locale of ["ar", "en"] as const) expect(draw(locale, NONE, "none").trim()).toBe("");
    const noPhoto = draw("en", { ...FULL, image: "" });
    expect(noPhoto).not.toContain("ck__media");
    expect(noPhoto).toContain("ck__card ck__card--alone");
    const noHead = draw("en", { ...FULL, eyebrow: "", heading: "", line: "" });
    expect(noHead).not.toContain("ck__head");
    expect(COUNT(noHead, 'class="ck__item"')).toBe(LIST_ROWS);
    expect(draw("en", { ...FULL, link: "" })).not.toContain("ck__btn");
    const noRows = draw("en", { ...FULL, ...NO_ROWS }, "none");
    expect(noRows).toContain("ck__head");
    expect(noRows).not.toContain("ck__list");
  });

  it("holds six rows and offers the three tones and both photo sides", () => {
    const categories = composedSchema().settings.find((def) => def.id === "categories") as unknown as { limit: number; default: { source: string; limit: number } };
    expect(categories.limit).toBe(LIST_ROWS);
    expect(categories.default).toEqual({ source: "all", limit: LIST_ROWS });
    expect(composedSchema().settings.find((def) => def.id === "tone")!.options!.map((o) => o.value)).toEqual(["shelf", "page", "tint"]);
    expect(composedSchema().settings.find((def) => def.id === "media_side")!.options!.map((o) => o.value)).toEqual(["start", "end"]);
  });

  it("has every label and text default in both languages, and settings for everything the theme binds", () => {
    const ids = new Set((firstList().schema.settings as { id: string }[]).map((def) => def.id));
    for (const def of firstList().schema.settings as { id: string; label: { ar: string; en: string }; default?: unknown }[]) {
      expect(def.label.ar && def.label.en, def.id).toBeTruthy();
      if (typeof def.default === "object" && def.default !== null && "ar" in def.default) {
        const { ar, en } = def.default as { ar: string; en: string };
        expect(!ar === !en, def.id).toBe(true);
      }
    }
    for (const key of Object.keys(BIND).filter((k) => k.startsWith("list."))) expect(ids.has(key.slice("list.".length)), key).toBe(true);
  });

  it("offers entrance motion and the photo's drift, nothing that pins", () => {
    const motion = composedSchema().settings.filter((def) => (def.id ?? "").startsWith("motion_"));
    expect(motion.map((def) => def.id)).toEqual(["motion_entrance", "motion_scroll"]);
    expect(motion[1]!.options!.map((o) => o.value)).toEqual(["none", "parallax"]);
    expect(composeSection(firstList())).not.toContain("data-sf-steps");
  });
});
