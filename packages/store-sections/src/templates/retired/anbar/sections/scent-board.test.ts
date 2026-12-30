/**
 * Anbar's scent board on its own: the size and CSS limits, the store's
 * categories as arched niches, each family's notes under the category whose
 * name holds it (and none under one no family matches), every part hiding on
 * its own, both languages, no script and no empty heading, logical CSS only,
 * and settings that cover what the theme writes and binds.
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
import { SCENT_FAMILIES, scentBoard } from "./scent-board";

const place = kitSections("t");
const COUNT = (html: string, needle: string) => html.split(needle).length - 1;
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing|(?<![\w-])width:|(?<![\w-])height:|border-(top|bottom)-(left|right)-radius/;

type Block = { type: string; settings: Record<string, unknown> };
function draw(make: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}, catalog: "bare" | "full" = "full", blocks: Block[] = []) {
  const instance = place("x", make, settings);
  const code = instance.componentTree![0]!.children[0]!;
  (code.props as { blocks: (Block & { id: string })[] }).blocks = blocks.map((block, i) => ({ id: `family-${i}`, ...block }));
  const ctx = storeContext(locale, catalog === "bare" ? "bare" : "full");
  ctx.catalog = resolveDemoCatalog(collectCatalogQueries([instance], storeSectionRegistry, { codeSections: true }), catalog === "bare" ? null : DEMO, locale);
  return renderCodeHtml(code, ctx);
}
const composedSchema = () => {
  const file = composeSection(scentBoard());
  const start = file.indexOf("{% schema %}") + "{% schema %}".length;
  return JSON.parse(file.slice(start, file.indexOf("{% endschema %}"))) as { settings: { id?: string }[] };
};

const FULL = { eyebrow: "", heading: "Scent families", line: "Pick a family, then the scent.", button: "View all", link: "/products", notes_label: "Key notes", columns: 5 };
const family = (name: string, notes: string): Block => ({ type: "family", settings: { name, notes } });
const EN_FAMILIES = [family("Oud", "Oud, saffron, rose"), family("Musk", "White musk, powder, cotton"), family("Floral", "Jasmine, rose, orange blossom")];

describe("anbar scent board", () => {
  it("composes well under the limits, with CSS the scoper accepts and logical properties only", () => {
    const file = composeSection(scentBoard());
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(drawCode(place("x", scentBoard(), FULL).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    expect(LOGICAL.test(scentBoard().css)).toBe(false);
    expect(scentBoard().css).not.toContain(":has(");
    expect(scentBoard().markup).not.toMatch(/<script|\son[a-z]+=|javascript:/i);
  });

  it.each(["ar", "en"] as const)("draws every category as an arched niche with a link and its photo in %s", (locale) => {
    const html = draw(scentBoard(), locale, FULL);
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).not.toMatch(/<script/i);
    expect(COUNT(html, 'class="sb__item"')).toBe(DEMO.categories.length);
    expect(COUNT(html, 'class="sb__arch"')).toBe(DEMO.categories.length);
    for (const category of DEMO.categories) expect(html).toContain(category.name[locale]);
    expect(html).toContain('<h2 class="sb__title" data-setting="heading">Scent families</h2>');
    // The storefront prefixes the English pages with /en.
    expect(html).toMatch(/<a class="sb__all" href="(\/en)?\/products"/);
    expect(html).toContain("sb--cols-5");
  });

  it("lists a family's notes, one per line, under the category whose name holds the family's name, and none elsewhere", () => {
    const html = draw(scentBoard(), "en", FULL, "full", EN_FAMILIES);
    // Oud and bakhoor, Musk and Floral scents match; Fresh and Warm scents match no family.
    expect(COUNT(html, 'class="sb__notes"')).toBe(3);
    expect(COUNT(html, 'class="sb__note"')).toBe(9);
    expect(html).toContain('<span class="sb__note">saffron</span>');
    expect(html).toContain('<span class="sb__note">orange blossom</span>');
    const fresh = html.slice(html.indexOf("Fresh scents"));
    expect(fresh.slice(0, fresh.indexOf("</li>"))).not.toContain("sb__notes");
  });

  it("splits Arabic notes on the Arabic comma", () => {
    const html = draw(scentBoard(), "ar", { ...FULL, notes_label: "أبرز النفحات" }, "full", [family("عود", "عود، زعفران، ورد")]);
    expect(COUNT(html, 'class="sb__note"')).toBe(3);
    expect(html).toContain('<span class="sb__note">زعفران</span>');
    expect(html).toContain("أبرز النفحات");
  });

  it("hides every part on its own, and draws nothing with no categories", () => {
    for (const locale of ["ar", "en"] as const) expect(draw(scentBoard(), locale, FULL, "bare").trim()).toBe("");
    const bare = draw(scentBoard(), "en", { ...FULL, heading: "", line: "", button: "", notes_label: "" }, "full", EN_FAMILIES);
    expect(bare).not.toContain("sb__head");
    expect(bare).not.toContain("sb__all");
    expect(bare).not.toContain("sb__label");
    expect(bare).not.toMatch(/<h2[^>]*>\s*<\/h2>/);
    expect(COUNT(bare, 'class="sb__note"')).toBe(9);
    // A family with no notes, or no name, lists nothing.
    const empty = draw(scentBoard(), "en", FULL, "full", [family("Oud", ""), family("", "Rose")]);
    expect(empty).not.toContain("sb__notes");
  });

  it("stays within the renderer's 40 settings and holds every family the theme binds", () => {
    expect(composedSchema().settings.length).toBeLessThanOrEqual(40);
    const schema = scentBoard().schema as unknown as { settings: { id: string }[]; blocks: { type: string; settings: { id: string }[] }[]; max_blocks: number };
    const ids = new Set(schema.settings.map((def) => def.id));
    for (const key of Object.keys(BIND).filter((k) => k.startsWith("collections."))) {
      const parts = key.split(".");
      if (parts.length === 2) expect(ids.has(parts[1]!), key).toBe(true);
      else expect(schema.blocks.find((block) => block.type === parts[1])!.settings.some((def) => def.id === parts[3]), key).toBe(true);
    }
    expect(schema.max_blocks).toBe(SCENT_FAMILIES);
  });

  it("has every label and text default in both languages", () => {
    const schema = scentBoard().schema as unknown as { settings: { id: string; label: { ar: string; en: string }; default?: unknown }[]; blocks: { settings: { id: string; label: { ar: string; en: string }; default?: unknown }[] }[] };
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
