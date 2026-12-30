/**
 * Buqja's occasion board on its own: the size and CSS limits, the tiles linked
 * to the Nth category of the list with the category's own name, a tile's photo
 * falling back to its category's, every part hiding on its own, both
 * languages, no script and no empty heading, logical CSS only (the tag's notch
 * mirrored for right-to-left), and settings that cover what the theme binds.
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
import { OCCASION_TILES, occasions } from "./occasions";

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
  const file = composeSection(occasions());
  const start = file.indexOf("{% schema %}") + "{% schema %}".length;
  return JSON.parse(file.slice(start, file.indexOf("{% endschema %}"))) as { settings: { id?: string }[] };
};

const tiles = Object.fromEntries(
  ["Birthday", "Wedding", "New baby", "Eid", "Thank you"].flatMap((title, i) => [
    [`occasion_${i + 1}_title`, title],
    [`occasion_${i + 1}_image`, `https://cdn.example.com/occasion-${i + 1}.jpg`],
  ]),
);
const FULL = { eyebrow: "Occasions", heading: "Choose a gift by occasion", line: "From birthdays to Eid.", cta: "Shop", ...tiles };
const EMPTY = { eyebrow: "", heading: "", line: "", cta: "", ...Object.fromEntries(Array.from({ length: OCCASION_TILES }, (_, i) => [`occasion_${i + 1}_title`, ""])) };

describe("buqja occasion board", () => {
  it("composes well under the limits, with CSS the scoper accepts and logical properties only", () => {
    const file = composeSection(occasions());
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(drawCode(place("x", occasions(), FULL).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    expect(LOGICAL.test(occasions().css)).toBe(false);
    expect(occasions().css).not.toContain(":has(");
    expect(occasions().css).toContain('.oc[dir="rtl"] .oc__tag');
    expect(occasions().markup).not.toMatch(/<script|\son[a-z]+=|javascript:/i);
  });

  it.each(["ar", "en"] as const)("draws five tagged tiles, each linked to its category in order, in %s", (locale) => {
    const html = draw(occasions(), locale, FULL);
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).not.toMatch(/<script/i);
    expect(COUNT(html, 'class="oc__tile"')).toBe(5);
    expect(COUNT(html, 'class="oc__tag"')).toBe(5);
    expect(COUNT(html, "<h2")).toBe(1);
    expect(html).toContain("Choose a gift by occasion");
    const names = DEMO.categories.slice(0, 5).map((c) => c.name[locale].replace(/&/g, "&amp;"));
    const links = [...html.matchAll(/<a class="oc__card" href="([^"]+)">[\s\S]*?<span class="oc__go">([\s\S]*?)<\/span><\/a>/g)];
    expect(links).toHaveLength(5);
    links.forEach((m, i) => {
      expect(m[2]!.replace(/<[^>]+>/g, ""), `tile ${i + 1}`).toContain(names[i]!);
      expect(m[1], `tile ${i + 1}`).toContain(String(DEMO.categories[i]!.id));
    });
    for (let n = 1; n <= 5; n++) expect(html).toContain(`src="https://cdn.example.com/occasion-${n}.jpg"`);
  });

  it("shows a tile's category photo when it has none of its own, and the tag alone with neither", () => {
    const html = draw(occasions(), "en", { ...FULL, occasion_1_image: "" });
    expect(html).toContain(String(DEMO.categories[0]!.image).split("/").pop()!.replace(".webp", ""));
    const noCategories = draw(occasions(), "en", { ...FULL, occasion_1_image: "", categories: [] });
    expect(COUNT(noCategories, 'class="oc__img"')).toBe(4);
    expect(COUNT(noCategories, "oc__pic--none")).toBe(1);
    expect(noCategories).not.toContain("oc__go");
    expect(noCategories).not.toContain("<a ");
  });

  it("hides every part on its own, and draws nothing with neither a heading nor a tile", () => {
    for (const locale of ["ar", "en"] as const) expect(draw(occasions(), locale, EMPTY).trim()).toBe("");
    const three = draw(occasions(), "en", { ...FULL, occasion_2_title: "", occasion_4_title: "" });
    expect(COUNT(three, 'class="oc__tile"')).toBe(3);
    const noHeading = draw(occasions(), "en", { ...FULL, heading: "", eyebrow: "", line: "" });
    expect(noHeading).not.toContain("oc__head");
    expect(COUNT(noHeading, 'class="oc__tile"')).toBe(5);
  });

  it("stays within the renderer's 40 settings", () => {
    expect(composedSchema().settings.length).toBeLessThanOrEqual(40);
  });

  it("has every label and text default in both languages, and settings for everything the theme binds", () => {
    const ids = new Set((occasions().schema.settings as { id: string }[]).map((def) => def.id));
    for (const def of occasions().schema.settings as { id: string; label: { ar: string; en: string }; default?: unknown }[]) {
      expect(def.label.ar && def.label.en, def.id).toBeTruthy();
      if (typeof def.default === "object" && def.default !== null && "ar" in def.default) {
        const { ar, en } = def.default as { ar: string; en: string };
        expect(!ar === !en, def.id).toBe(true);
      }
    }
    for (const key of Object.keys(BIND).filter((k) => k.startsWith("occasions."))) expect(ids.has(key.slice("occasions.".length)), key).toBe(true);
  });

  it("offers entrance motion only, with words on the heading: nothing drifts or pins", () => {
    const motionIds = composedSchema().settings.map((def) => def.id ?? "").filter((id) => id.startsWith("motion_"));
    expect(motionIds).toEqual(["motion_entrance"]);
    expect(composeSection(occasions())).not.toContain("data-sf-steps");
  });
});
