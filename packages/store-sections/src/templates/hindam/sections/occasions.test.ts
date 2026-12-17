/**
 * Hindam's occasion board on its own: the size and CSS limits, the looks
 * linked to the Nth category of the list, the pieces split into a list, a
 * look's photo falling back to its category's, every part hiding on its own,
 * both languages, no numbers, no script and no empty heading, logical CSS
 * only, and settings that cover what the theme binds.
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
import { OCCASION_LOOKS, occasions } from "./occasions";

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

const looks = Object.fromEntries(
  [
    ["Wedding", "Black suit, white shirt, tie, black shoes."],
    ["Eid", "Navy blazer، light blue shirt، beige trousers"],
    ["Office", "White shirt, grey trousers"],
    ["Weekend", "Light trousers, check blazer"],
  ].flatMap(([title, pieces], i) => [
    [`look_${i + 1}_title`, title],
    [`look_${i + 1}_pieces`, pieces],
    [`look_${i + 1}_image`, `https://cdn.example.com/look-${i + 1}.jpg`],
    [`look_${i + 1}_alt`, `Look ${i + 1}`],
  ]),
);
const FULL = { eyebrow: "By occasion", heading: "A look for every occasion", line: "Pick the occasion.", cta: "Shop", ...looks };
const EMPTY = {
  eyebrow: "", heading: "", line: "", cta: "",
  ...Object.fromEntries(Array.from({ length: OCCASION_LOOKS }, (_, i) => [[`look_${i + 1}_title`, ""], [`look_${i + 1}_pieces`, ""]]).flat()),
};

describe("hindam occasion board", () => {
  it("composes well under the limits, with CSS the scoper accepts and logical properties only", () => {
    const file = composeSection(occasions());
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(drawCode(place("x", occasions(), FULL).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    expect(LOGICAL.test(occasions().css)).toBe(false);
    expect(occasions().css).not.toContain(":has(");
    expect(occasions().markup).not.toMatch(/<script|\son[a-z]+=|javascript:/i);
  });

  it.each(["ar", "en"] as const)("draws four looks, each a tagged photo linked to its category in order, in %s", (locale) => {
    const html = draw(occasions(), locale, FULL);
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).not.toMatch(/<script/i);
    expect(COUNT(html, 'class="oc__look"')).toBe(4);
    expect(COUNT(html, 'class="oc__tag"')).toBe(4);
    expect(COUNT(html, "<h2")).toBe(1);
    expect(html).toContain("A look for every occasion");
    const names = DEMO.categories.slice(0, 4).map((c) => c.name[locale].replace(/&/g, "&amp;"));
    const links = [...html.matchAll(/<a class="oc__link" href="[^"]+">([\s\S]*?)<\/a>/g)].map((m) => m[1]!.replace(/<[^>]+>/g, ""));
    expect(links).toHaveLength(4);
    links.forEach((text, i) => expect(text, `look ${i + 1}`).toContain(names[i]!));
    for (let n = 1; n <= 4; n++) expect(html).toContain(`src="https://cdn.example.com/look-${n}.jpg"`);
  });

  it("lists the pieces split on Arabic and Latin commas, without the full stop", () => {
    const html = draw(occasions(), "en", FULL);
    const first = html.slice(html.indexOf('class="oc__pieces"'), html.indexOf("</ul>", html.indexOf('class="oc__pieces"')));
    expect([...first.matchAll(/<li class="oc__piece">([^<]*)<\/li>/g)].map((m) => m[1])).toEqual(["Black suit", "white shirt", "tie", "black shoes"]);
    expect(COUNT(html, 'class="oc__piece"')).toBe(4 + 3 + 2 + 2);
  });

  it("numbers nothing: the occasions are not a sequence", () => {
    const html = draw(occasions(), "ar", FULL);
    expect(html).not.toMatch(/counter|oc__num/);
    expect(occasions().css).not.toContain("counter(");
  });

  it("shows a look's category photo when it has none of its own, and its tag and pieces only with neither", () => {
    const html = draw(occasions(), "en", { ...FULL, look_1_image: "" });
    expect(html).toContain(String(DEMO.categories[0]!.image).split("/").pop()!.replace(".webp", ""));
    const noCategories = draw(occasions(), "en", { ...FULL, look_1_image: "", categories: [] });
    expect(COUNT(noCategories, 'class="oc__pic"')).toBe(3);
    expect(noCategories).toContain("oc__media--bare");
    expect(noCategories).not.toContain("oc__link");
  });

  it("hides every part on its own, and draws nothing with neither a heading nor a look", () => {
    for (const locale of ["ar", "en"] as const) expect(draw(occasions(), locale, EMPTY).trim()).toBe("");
    const twoLooks = draw(occasions(), "en", { ...FULL, look_2_title: "", look_2_pieces: "", look_4_title: "", look_4_pieces: "" });
    expect(COUNT(twoLooks, 'class="oc__look"')).toBe(2);
    const noHeading = draw(occasions(), "en", { ...FULL, heading: "", eyebrow: "", line: "" });
    expect(noHeading).not.toContain("oc__head");
    expect(COUNT(noHeading, 'class="oc__look"')).toBe(4);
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
