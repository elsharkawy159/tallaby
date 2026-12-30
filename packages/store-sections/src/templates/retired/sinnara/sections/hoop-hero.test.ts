/**
 * Sinnara's hoop hero on its own: the size and CSS limits, logical CSS only,
 * one `h1`, the photo eager with `sizes` inside the hoop with its clasp, the
 * stitch ring and side as settings, every part hiding on its own, both
 * languages, and the kit hero's settings so "Switch look" keeps them.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../../../code/render-code.server";
import { MAX_SECTION_SETTINGS } from "../../../../code/section-schema";
import { composeSection, kitSections } from "../../../kit/index";
import { heroSplit } from "../../../kit/sections/hero-split";
import { BIND } from "../home";
import { hoopHero } from "./hoop-hero";

const place = kitSections("t");
const COUNT = (html: string, needle: string) => html.split(needle).length - 1;
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing|(?<![\w-])width:|(?<![\w-])height:/;
const PHOTO = "https://example.com/hoop.webp";
const EMPTY = { ar: "", en: "" };
const FULL = { image: PHOTO, link: "/products", image_alt: { ar: "خيوط", en: "Yarn" } };

const draw = (locale: "ar" | "en", settings: Record<string, unknown> = {}) =>
  renderCodeHtml(place("x", hoopHero(), settings).componentTree![0]!.children[0]!, storeContext(locale, "full"));
const ids = (settings: readonly unknown[]) => new Set((settings as { id?: string }[]).map((def) => def.id).filter(Boolean));

describe("sinnara hoop hero", () => {
  it("composes well under the limits, with CSS the scoper accepts and logical properties only", () => {
    const file = composeSection(hoopHero());
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(drawCode(place("x", hoopHero(), FULL).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    expect(LOGICAL.test(hoopHero().css)).toBe(false);
    expect(hoopHero().css).not.toContain(":has(");
    expect(hoopHero().markup).not.toMatch(/<script|\son[a-z]+=|javascript:/i);
  });

  it.each(["ar", "en"] as const)("draws one h1, the button and the eager photo inside the hoop with its clasp, in %s", (locale) => {
    const html = draw(locale, FULL);
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(COUNT(html, "<h1")).toBe(1);
    expect(html).toContain("hr hr--hoop");
    expect(html).toContain('class="hp__clasp" aria-hidden="true"');
    expect(html).toMatch(/<img class="hr__img"[^>]* loading="eager"[^>]* sizes="/);
    expect(html).toMatch(/href="(\/en)?\/products"/);
    // The hoop comes before the words in the page, so a phone shows it first.
    expect(html.indexOf("hp__hoop")).toBeLessThan(html.indexOf("<h1"));
  });

  it("takes its side, tone and stitch ring as settings", () => {
    expect(draw("en", FULL)).toMatch(/hr--side-end hr--tone-page(?! hr--nostitch)/);
    const other = draw("en", { ...FULL, media_side: "start", tone: "brand", stitch: false });
    expect(other).toContain("hr--side-start hr--tone-brand hr--nostitch");
  });

  it("hides each part on its own: no hoop without a photo, no button without a link, nothing with neither words nor a photo", () => {
    const noPhoto = draw("en", { link: "/products" });
    expect(noPhoto).not.toContain("hp__hoop");
    expect(noPhoto).toContain("hr--noimg");
    expect(draw("en", { image: PHOTO })).not.toContain("hr__btn");
    for (const locale of ["ar", "en"] as const) expect(draw(locale, { heading: EMPTY, line: EMPTY, button: EMPTY }).trim()).toBe("");
  });

  it("keeps every setting a kit hero has, within the renderer's 40, and covers what the theme binds", () => {
    const mine = ids(hoopHero().schema.settings as readonly unknown[]);
    for (const id of ["heading", "line", "button", "link", "image", "image_alt", "eyebrow", "button2", "link2", "media_side", "tone"]) expect(mine.has(id), id).toBe(true);
    // The split hero's shared ids carry over on "Switch look".
    for (const id of ids(heroSplit().schema.settings as readonly unknown[])) if (["heading", "line", "button", "link", "image", "image_alt"].includes(id!)) expect(mine.has(id), id).toBe(true);
    const file = composeSection(hoopHero());
    const schema = JSON.parse(file.slice(file.indexOf("{% schema %}") + "{% schema %}".length, file.indexOf("{% endschema %}"))) as { settings: unknown[] };
    expect(schema.settings.length).toBeLessThanOrEqual(MAX_SECTION_SETTINGS);
    for (const key of Object.keys(BIND).filter((k) => k.startsWith("hero."))) expect(mine.has(key.slice("hero.".length)), key).toBe(true);
    for (const def of hoopHero().schema.settings as { id: string; label: { ar: string; en: string } }[]) expect(def.label.ar && def.label.en, def.id).toBeTruthy();
  });

  it("offers an entrance only: the hoop never drifts or pins", () => {
    const file = composeSection(hoopHero());
    expect(file).toContain('"motion_entrance"');
    expect(file).not.toContain('"motion_scroll"');
    expect(file).not.toContain("data-sf-steps");
  });
});
