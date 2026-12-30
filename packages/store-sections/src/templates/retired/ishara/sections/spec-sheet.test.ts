/**
 * Ishara's spec sheet on its own: the size and CSS limits, the store's
 * products as columns (2 to 4, nothing with fewer than two), each row's values
 * following the product whose name holds a block's match (and a dash where a
 * product has none), rows with no name or no value hidden, no add-to-cart
 * action, every part hiding on its own, both languages, no script and no empty
 * heading, logical CSS only, and settings that cover what the theme binds.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../../../code/render-code.server";
import { collectCatalogQueries } from "../../../../core/registry";
import { storeSectionRegistry } from "../../../../render";
import { resolveDemoCatalog } from "../../../demo-catalog";
import { composeSection, kitSections, type KitSection } from "../../../kit/index";
import { COMPARED, DEMO, SPEC_ROW_NAMES } from "../demo";
import { BIND, SHEET_OFFSET, SHEET_PHONES } from "../home";
import { SPEC_COLUMNS, SPEC_PHONES, SPEC_ROWS, specSheet } from "./spec-sheet";

const place = kitSections("t");
const COUNT = (html: string, needle: string) => html.split(needle).length - 1;
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing|(?<![\w-])width:|(?<![\w-])height:|border-(top|bottom)-(left|right)-radius/;

type Block = { type: string; settings: Record<string, unknown> };
function draw(make: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}, catalog: "bare" | "full" = "full", blocks: Block[] = []) {
  const instance = place("x", make, settings);
  const code = instance.componentTree![0]!.children[0]!;
  (code.props as { blocks: (Block & { id: string })[] }).blocks = blocks.map((block, i) => ({ id: `phone-${i}`, ...block }));
  const ctx = storeContext(locale, catalog === "bare" ? "bare" : "full");
  ctx.catalog = resolveDemoCatalog(collectCatalogQueries([instance], storeSectionRegistry, { codeSections: true }), catalog === "bare" ? null : DEMO, locale);
  return renderCodeHtml(code, ctx);
}
const composedSchema = () => {
  const file = composeSection(specSheet());
  const start = file.indexOf("{% schema %}") + "{% schema %}".length;
  return JSON.parse(file.slice(start, file.indexOf("{% endschema %}"))) as { settings: { id?: string }[] };
};

const ITEMS = { source: "category", category_index: 1, sort: "newest", offset: SHEET_OFFSET, limit: SHEET_PHONES };
const ROWS = Object.fromEntries(SPEC_ROW_NAMES.map((name, i) => [`row_${i + 1}`, name.en]));
const FULL = { heading: "Compare phones", line: "Screen, storage and battery.", button: "All phones", link: "/products", items: ITEMS, ...ROWS };
const phone = (locale: "ar" | "en", i: number): Block => ({
  type: "phone",
  settings: { match: COMPARED[i]!.match[locale], ...Object.fromEntries(COMPARED[i]!.values.map((value, k) => [`v${k + 1}`, value[locale]])) },
});
const PHONES = (locale: "ar" | "en") => COMPARED.map((_, i) => phone(locale, i));
const titleOf = (slug: string, locale: "ar" | "en") => DEMO.products.find((p) => p.slug === slug)!.title[locale];

describe("ishara spec sheet", () => {
  it("composes well under the limits, with CSS the scoper accepts and logical properties only", () => {
    const file = composeSection(specSheet());
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(48);
    expect(drawCode(place("x", specSheet(), FULL).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    expect(LOGICAL.test(specSheet().css)).toBe(false);
    expect(specSheet().css).not.toContain(":has(");
    expect(specSheet().markup).not.toMatch(/<script|\son[a-z]+=|javascript:/i);
    // The scroller holds its own overflow, the screen-reader text included, so the page never scrolls sideways.
    expect(specSheet().css).toMatch(/\.ss__scroll \{ position: relative; overflow-x: auto;/);
  });

  it.each(["ar", "en"] as const)("draws the first category's phones as columns of a real table in %s", (locale) => {
    const html = draw(specSheet(), locale, FULL, "full", PHONES(locale));
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).not.toMatch(/<script/i);
    expect(COUNT(html, 'class="ss__col"')).toBe(SHEET_PHONES);
    for (const { slug } of COMPARED) expect(html, slug).toContain(titleOf(slug, locale));
    expect(html).toContain('<h2 class="ss__title" data-setting="heading">Compare phones</h2>');
    expect(html).toContain('role="region" aria-label="Compare phones"');
    expect(html).toMatch(/<a class="ss__all" href="(\/en)?\/products"/);
    // It links each phone to its page and never adds to the cart.
    expect(COUNT(html, 'class="ss__more"')).toBe(SHEET_PHONES);
    expect(html).not.toContain("data-tl-action");
  });

  it("shows each phone's own values in its column, row by row, with the row names as row headers", () => {
    const html = draw(specSheet(), "en", FULL, "full", PHONES("en"));
    expect(COUNT(html, 'class="ss__key"')).toBe(SPEC_ROW_NAMES.length);
    const storage = html.slice(html.indexOf('data-setting="row_2"'));
    const row = storage.slice(0, storage.indexOf("</tr>"));
    expect([...row.matchAll(/data-setting="phone-\d\.v2">([^<]+)</g)].map((m) => m[1])).toEqual(COMPARED.map((p) => p.values[1]!.en));
  });

  it("matches by name, not by place: reordered blocks keep each phone's values", () => {
    const html = draw(specSheet(), "en", FULL, "full", [...PHONES("en")].reverse());
    const cells = (n: number) => {
      const rest = html.slice(html.indexOf(`data-setting="row_${n}"`));
      return [...rest.slice(0, rest.indexOf("</tr>")).matchAll(/\.v\d">([^<]+)</g)].map((m) => m[1]);
    };
    expect(cells(1)).toEqual(COMPARED.map((p) => p.values[0]!.en));
  });

  it("shows a dash where a phone has no value, and hides a row with no value for any phone or no name", () => {
    const one = draw(specSheet(), "en", FULL, "full", [phone("en", 0)]);
    expect(COUNT(one, 'class="ss__none"')).toBe(SPEC_ROW_NAMES.length * (SHEET_PHONES - 1));
    const none = draw(specSheet(), "en", FULL, "full", []);
    expect(none).not.toContain("ss__row");
    expect(COUNT(none, 'class="ss__col"')).toBe(SHEET_PHONES);
    const unnamed = draw(specSheet(), "en", { ...FULL, row_3: "" }, "full", PHONES("en"));
    expect(COUNT(unnamed, 'class="ss__key"')).toBe(SPEC_ROW_NAMES.length - 1);
    // A store whose products the demo blocks don't name shows no demo value.
    const other = draw(specSheet(), "en", { ...FULL, items: { source: "newest", limit: 3 } }, "full", PHONES("en"));
    expect(other).not.toContain("ss__row");
  });

  it("splits nothing on a comma and keeps Arabic values whole", () => {
    const html = draw(specSheet(), "ar", { ...FULL, row_1: "الشاشة" }, "full", PHONES("ar"));
    expect(html).toContain(COMPARED[0]!.values[0]!.ar);
    expect(html).toContain("الشاشة");
  });

  it("draws nothing with fewer than two products, and hides every other part on its own", () => {
    for (const locale of ["ar", "en"] as const) expect(draw(specSheet(), locale, FULL, "bare").trim()).toBe("");
    expect(draw(specSheet(), "en", { ...FULL, items: { ...ITEMS, limit: 1 } }).trim()).toBe("");
    const bare = draw(specSheet(), "en", { ...FULL, heading: "", line: "", button: "", more: "", hint: "" }, "full", PHONES("en"));
    expect(bare).not.toContain("ss__head");
    expect(bare).not.toContain("ss__all");
    expect(bare).not.toContain("ss__more");
    expect(bare).not.toContain("ss__hint");
    expect(bare).not.toMatch(/<h2[^>]*>\s*<\/h2>/);
    expect(bare).toContain('aria-label="Product comparison"');
  });

  it("caps the columns at four", () => {
    const html = draw(specSheet(), "en", { ...FULL, items: { source: "newest", limit: 8 } });
    expect(COUNT(html, 'class="ss__col"')).toBeLessThanOrEqual(SPEC_COLUMNS);
  });

  it("stays within the renderer's 40 settings and holds every row and phone the theme binds", () => {
    expect(composedSchema().settings.length).toBeLessThanOrEqual(40);
    const schema = specSheet().schema as unknown as { settings: { id: string }[]; blocks: { type: string; settings: { id: string }[] }[]; max_blocks: number };
    const ids = new Set(schema.settings.map((def) => def.id));
    for (const key of Object.keys(BIND).filter((k) => k.startsWith("compare."))) {
      const parts = key.split(".");
      if (parts.length === 2) expect(ids.has(parts[1]!), key).toBe(true);
      else expect(schema.blocks.find((block) => block.type === parts[1])!.settings.some((def) => def.id === parts[3]), key).toBe(true);
    }
    expect(schema.max_blocks).toBe(SPEC_PHONES);
    expect(SPEC_ROW_NAMES.length).toBeLessThanOrEqual(SPEC_ROWS);
  });

  it("has every label and text default in both languages", () => {
    const schema = specSheet().schema as unknown as { settings: { id: string; label: { ar: string; en: string }; default?: unknown }[]; blocks: { settings: { id: string; label: { ar: string; en: string }; default?: unknown }[] }[] };
    for (const def of [...schema.settings, ...schema.blocks.flatMap((block) => block.settings)]) {
      expect(def.label.ar && def.label.en, def.id).toBeTruthy();
      if (typeof def.default === "object" && def.default !== null && "ar" in def.default) {
        const { ar, en } = def.default as { ar: string; en: string };
        expect(!ar === !en, def.id).toBe(true);
      }
    }
  });

  it("offers entrance motion only", () => {
    const motionIds = composedSchema().settings.map((def) => def.id ?? "").filter((id) => id.startsWith("motion_"));
    expect(motionIds).toEqual(["motion_entrance"]);
  });
});
