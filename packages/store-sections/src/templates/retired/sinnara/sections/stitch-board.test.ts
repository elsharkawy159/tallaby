/**
 * Sinnara's stitch board on its own: the size and CSS limits, the shade card's
 * skeins with their colours as inline custom properties only, the links to
 * the first three categories of the list, every part hiding on its own, both
 * languages, no script and no empty heading, logical CSS only, the renderer's
 * 40 settings, and settings that cover what the theme binds.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../../../code/render-code.server";
import { MAX_SECTION_SETTINGS } from "../../../../code/section-schema";
import { collectCatalogQueries } from "../../../../core/registry";
import { storeSectionRegistry } from "../../../../render";
import { resolveDemoCatalog } from "../../../demo-catalog";
import { composeSection, kitSections, type KitSection } from "../../../kit/index";
import { DEMO } from "../demo";
import { BIND } from "../home";
import { PIECES, stitchBoard, YARN_COLOURS, YARN_DEFAULTS, YARNS } from "./stitch-board";

const place = kitSections("t");
const COUNT = (html: string, needle: string) => html.split(needle).length - 1;
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing|(?<![\w-])width:|(?<![\w-])height:/;
const PHOTO = "https://example.com/basket.webp";
const FULL = { ...YARN_COLOURS, image: PHOTO, link: "/contact" };
const EMPTY = { ar: "", en: "" };

function draw(make: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}) {
  const instance = place("x", make, settings);
  const ctx = storeContext(locale, "full");
  ctx.catalog = resolveDemoCatalog(collectCatalogQueries([instance], storeSectionRegistry, { codeSections: true }), DEMO, locale);
  return renderCodeHtml(instance.componentTree![0]!.children[0]!, ctx);
}
const composedSchema = () => {
  const file = composeSection(stitchBoard());
  const start = file.indexOf("{% schema %}") + "{% schema %}".length;
  return JSON.parse(file.slice(start, file.indexOf("{% endschema %}"))) as { settings: { id?: string }[] };
};

describe("sinnara stitch board", () => {
  it("composes well under the limits, with CSS the scoper accepts and logical properties only", () => {
    const file = composeSection(stitchBoard());
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(drawCode(place("x", stitchBoard(), FULL).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    expect(LOGICAL.test(stitchBoard().css)).toBe(false);
    expect(stitchBoard().css).not.toContain(":has(");
    expect(stitchBoard().markup).not.toMatch(/<script|\son[a-z]+=|javascript:/i);
  });

  it.each(["ar", "en"] as const)("draws the photo, the eight skeins with their names, the first three categories and the button, in %s", (locale) => {
    const html = draw(stitchBoard(), locale, FULL);
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).not.toMatch(/<script/i);
    expect(COUNT(html, "<h2")).toBe(1);
    expect(COUNT(html, 'class="sb__skein"')).toBe(YARNS);
    expect(html).toMatch(/<img class="sb__img"[^>]* loading="lazy"[^>]* sizes="/);
    const names = DEMO.categories.slice(0, PIECES).map((c) => c.name[locale].replace(/&/g, "&amp;"));
    const links = [...html.matchAll(/<a class="sb__link" href="[^"]+">([\s\S]*?)<\/a>/g)].map((m) => m[1]!.trim());
    expect(links).toEqual(names);
    // Every skein is decoration with its colour as a custom property; its name is text beside it, never on it.
    for (const [ar, en, color] of YARN_DEFAULTS) {
      expect(html).toMatch(new RegExp(`--c: ?${color}`));
      expect(html).toContain(locale === "ar" ? ar : en);
    }
    expect(COUNT(html, 'aria-hidden="true"')).toBeGreaterThanOrEqual(YARNS);
    expect(html).toMatch(/href="(\/en)?\/contact"/);
  });

  it("skips a skein with no colour, the card with none, the links with no category and the button with no link", () => {
    const fewer = draw(stitchBoard(), "en", { ...FULL, yarn_2_color: "", yarn_8_color: "" });
    // A cleared colour stays cleared: the setting has no default to come back.
    expect(COUNT(fewer, 'class="sb__skein"')).toBe(YARNS - 2);
    const noName = draw(stitchBoard(), "en", { ...FULL, yarn_1_name: EMPTY });
    expect(COUNT(noName, 'class="sb__name"')).toBe(YARNS - 1);
    const noColours = draw(stitchBoard(), "en", { image: PHOTO });
    expect(noColours).not.toContain("sb__card");
    const noCategories = draw(stitchBoard(), "en", { ...FULL, pieces: [] });
    expect(noCategories).not.toContain("sb__link");
    expect(COUNT(noCategories, 'class="sb__skein"')).toBe(YARNS);
    const noLink = draw(stitchBoard(), "en", { ...YARN_COLOURS, image: PHOTO });
    expect(noLink).not.toContain("sb__btn");
    const noPhoto = draw(stitchBoard(), "en", { ...YARN_COLOURS });
    expect(noPhoto).not.toContain("<img");
    expect(noPhoto).toContain("sb--noimg");
  });

  it("draws nothing with no heading, note, colour or photo, and no empty heading", () => {
    for (const locale of ["ar", "en"] as const) expect(draw(stitchBoard(), locale, { heading: EMPTY, note: EMPTY }).trim()).toBe("");
    const noHeading = draw(stitchBoard(), "en", { ...FULL, heading: EMPTY });
    expect(noHeading).not.toContain("<h2");
    expect(COUNT(noHeading, 'class="sb__skein"')).toBe(YARNS);
  });

  it("refuses a colour that is not a colour", () => {
    const html = draw(stitchBoard(), "en", { ...FULL, yarn_1_color: "red;background:url(x)" });
    expect(html).not.toContain("url(x)");
  });

  it("stays within the renderer's 40 settings", () => {
    expect(composedSchema().settings.length).toBeLessThanOrEqual(MAX_SECTION_SETTINGS);
  });

  it("has every label and text default in both languages, and settings for everything the theme binds", () => {
    const ids = new Set((stitchBoard().schema.settings as { id: string }[]).map((def) => def.id));
    for (const def of stitchBoard().schema.settings as { id: string; label: { ar: string; en: string }; default?: unknown }[]) {
      expect(def.label.ar && def.label.en, def.id).toBeTruthy();
      if (typeof def.default === "object" && def.default !== null && "ar" in def.default) {
        const { ar, en } = def.default as { ar: string; en: string };
        expect(!ar === !en, def.id).toBe(true);
      }
    }
    for (const key of Object.keys(BIND).filter((k) => k.startsWith("board."))) expect(ids.has(key.slice("board.".length)), key).toBe(true);
  });

  it("offers the entrance and a parallax drift of its photo, with words on the heading: nothing pins", () => {
    const motionIds = composedSchema().settings.map((def) => def.id ?? "").filter((id) => id.startsWith("motion_"));
    expect(motionIds).toEqual(["motion_entrance", "motion_scroll"]);
    expect(composeSection(stitchBoard())).not.toContain("data-sf-steps");
  });
});
