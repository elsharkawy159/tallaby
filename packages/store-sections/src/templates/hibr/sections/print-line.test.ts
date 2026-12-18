/**
 * Hibr's drop line on its own: the size and CSS limits, the head with its
 * stamp, the marked photo, the pieces hanging on the cord with no cart button
 * and no number, every part hiding on its own, both languages, no script,
 * logical CSS only, the motion it offers, and settings that cover what the
 * theme binds.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../../code/render-code.server";
import { collectCatalogQueries } from "../../../core/registry";
import { storeSectionRegistry } from "../../../render";
import { resolveDemoCatalog } from "../../demo-catalog";
import { composeSection, kitSections } from "../../kit/index";
import { DEMO, DROP_SLUGS } from "../demo";
import { BIND } from "../home";
import { LINE_MAX, printLine } from "./print-line";

const place = kitSections("t");
const COUNT = (html: string, needle: string) => html.split(needle).length - 1;
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing|(?<![\w-])width:|(?<![\w-])height:|translate:\s*-?\d/;

function draw(locale: "ar" | "en", settings: Record<string, unknown> = {}, demo: typeof DEMO | null = DEMO) {
  const instance = place("x", printLine(), settings);
  const ctx = storeContext(locale, "full");
  ctx.catalog = resolveDemoCatalog(collectCatalogQueries([instance], storeSectionRegistry, { codeSections: true }), demo, locale);
  return renderCodeHtml(instance.componentTree![0]!.children[0]!, ctx);
}
const composedSchema = () => {
  const file = composeSection(printLine());
  const start = file.indexOf("{% schema %}") + "{% schema %}".length;
  return JSON.parse(file.slice(start, file.indexOf("{% endschema %}"))) as { settings: { id?: string; options?: { value: string }[] }[] };
};

const FULL = {
  eyebrow: "This drop", heading: "Shapes and lines", date: "Winter drop", line: "Circles and lines.", button: "All designs", link: "/products?sort=newest",
  image: "https://cdn.example.com/line.jpg", image_alt: "Tees on a line", tone: "ink",
};
const NONE = { eyebrow: "", heading: "", date: "", line: "", button: "", image: "", image_alt: "" };

describe("hibr drop line", () => {
  it("composes well under the limits, with CSS the scoper accepts and logical properties only", () => {
    const file = composeSection(printLine());
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(drawCode(place("x", printLine(), FULL).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    expect(LOGICAL.test(printLine().css)).toBe(false);
    expect(printLine().css).not.toContain(":has(");
    expect(printLine().markup).not.toMatch(/<script|\son[a-z]+=|javascript:/i);
  });

  it.each(["ar", "en"] as const)("draws the head, the stamp, the marked photo and the featured pieces on the cord in %s", (locale) => {
    const html = draw(locale, FULL);
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).not.toMatch(/<script/i);
    expect(COUNT(html, "<h2")).toBe(1);
    expect(html).toContain("Shapes and lines");
    expect(html).toContain('class="pl__stamp" data-setting="date"');
    expect(html).toContain('src="https://cdn.example.com/line.jpg"');
    expect(COUNT(html, 'class="pl__reg ')).toBe(4);
    expect(html).toContain("pl__rail pl__rail--under");
    expect(COUNT(html, 'class="pl__item"')).toBe(4);
    expect(COUNT(html, 'class="pl__peg"')).toBe(4);
    for (const slug of DROP_SLUGS) expect(html).toContain(`/products/${slug}"`);
  });

  it("carries no cart button, no number and no countdown: the main grid sells, and a drop is not a sequence", () => {
    const html = draw("en", FULL);
    expect(html).not.toContain("data-tl-action");
    expect(html).not.toMatch(/counter|countdown|pl__num/);
    expect(printLine().css).not.toContain("counter(");
  });

  it("follows the list the seller points it at (a category)", () => {
    const html = draw("en", { ...FULL, items: { source: "category", category_index: 5, limit: 3 } });
    expect(COUNT(html, 'class="pl__item"')).toBe(3);
    for (const product of DEMO.products.filter((p) => p.categoryId === DEMO.categories[4]!.id)) expect(html).toContain(`/products/${product.slug}"`);
  });

  it("hides every part on its own, and draws nothing with no heading, no photo and no piece", () => {
    for (const locale of ["ar", "en"] as const) expect(draw(locale, NONE, null).trim()).toBe("");
    const noPieces = draw("en", FULL, null);
    expect(noPieces).toContain("pl__head");
    expect(noPieces).not.toContain("pl__rail");
    const noPhoto = draw("en", { ...FULL, image: "" });
    expect(noPhoto).not.toContain("pl__media");
    expect(noPhoto).toContain('class="pl__rail"');
    const bare = draw("en", { ...NONE, tone: "page" });
    expect(bare).not.toContain("pl__head");
    expect(COUNT(bare, 'class="pl__item"')).toBe(4);
    expect(draw("en", { ...FULL, link: "" })).not.toContain("pl__btn");
    expect(draw("en", { ...FULL, date: "" })).not.toContain("pl__stamp");
  });

  it("holds up to eight pieces and offers the three tones", () => {
    const items = composedSchema().settings.find((def) => def.id === "items") as unknown as { limit: number };
    expect(items.limit).toBe(LINE_MAX);
    expect(composedSchema().settings.find((def) => def.id === "tone")!.options!.map((o) => o.value)).toEqual(["ink", "page", "shelf"]);
  });

  it("has every label and text default in both languages, and settings for everything the theme binds", () => {
    const ids = new Set((printLine().schema.settings as { id: string }[]).map((def) => def.id));
    for (const def of printLine().schema.settings as { id: string; label: { ar: string; en: string }; default?: unknown }[]) {
      expect(def.label.ar && def.label.en, def.id).toBeTruthy();
      if (typeof def.default === "object" && def.default !== null && "ar" in def.default) {
        const { ar, en } = def.default as { ar: string; en: string };
        expect(!ar === !en, def.id).toBe(true);
      }
    }
    for (const key of Object.keys(BIND).filter((k) => k.startsWith("drop."))) expect(ids.has(key.slice("drop.".length)), key).toBe(true);
  });

  it("offers entrance motion and the photo's drift, nothing that pins", () => {
    const motion = composedSchema().settings.filter((def) => (def.id ?? "").startsWith("motion_"));
    expect(motion.map((def) => def.id)).toEqual(["motion_entrance", "motion_scroll"]);
    expect(motion[1]!.options!.map((o) => o.value)).toEqual(["none", "parallax"]);
    expect(composeSection(printLine())).not.toContain("data-sf-steps");
  });
});
