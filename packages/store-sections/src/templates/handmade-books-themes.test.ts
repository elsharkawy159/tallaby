/**
 * The handmade and books & stationery industries as Liquid themes (ROADMAP
 * F-146h): their seven templates are kit themes, and within each industry no
 * two of them are "the same theme in other colours" (spec anti-goal,
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md` §2):
 * each has its own hero look, its own header and footer pair, its own home
 * order and its own hero and main card. Yasmin (`yasmin`, flowers) is the
 * handmade industry's hand-written Liquid template, not a kit theme, so it is
 * not in this list. Each theme's own test holds the rest.
 */
import { describe, expect, it } from "vitest";
import { isLiquidTemplate } from "./catalog";
import { ALWAN } from "./alwan";
import { DOODLE } from "./doodle";
import { FOKHAR } from "./fokhar";
import { GIFTS_LUXE } from "./gifts-luxe";
import { GIFTS_WARM } from "./gifts-warm";
import { HEKAYA } from "./hekaya";
import { KIDS_LUXE } from "./kids-luxe";
import { KHAYT } from "./khayt";
import { codeSettings, homeOf, localOf } from "./kit/home.test-lib";
import { themeKitParts } from "./kit/theme";
import { TAWLA } from "./tawla";
import type { TemplateDefinition } from "./types";

const INDUSTRIES: Record<string, readonly TemplateDefinition[]> = {
  handmade: [GIFTS_WARM, FOKHAR, GIFTS_LUXE, TAWLA, KHAYT],
  books: [HEKAYA, DOODLE, KIDS_LUXE, ALWAN],
};

/** The hero's kit file and the settings that change its composition. */
const heroLook = (template: TemplateDefinition) => {
  const s = codeSettings(homeOf(template)[0]!);
  return [themeKitParts(template.key)!.hero, s.layout, s.style, s.media, s.tone, s.frame, s.image_shape, s.height, s.media_side].map((v) => String(v ?? "")).join(":");
};

/** The home's sections by what they are (their kit file or library design), not by the id a theme gave them. */
const homeShape = (template: TemplateDefinition) =>
  homeOf(template)
    .map((section) => {
      const settings = section.componentTree?.[0]?.children[0]?.props.settings as Record<string, unknown> | undefined;
      return settings ? `${localOf(template.key)(section) === "products" ? "products" : "kit"}:${String(settings.layout ?? "")}` : localOf(template.key)(section);
    })
    .join(" ");

describe.each(Object.entries(INDUSTRIES))("the %s industry's templates", (industry, themes) => {
  it("are all Liquid themes of the industry", () => {
    for (const template of themes) {
      expect(isLiquidTemplate(template.key), template.key).toBe(true);
      expect(template.category, template.key).toBe(industry);
    }
  });

  it("never share a hero look", () => {
    const looks = themes.map(heroLook);
    expect(new Set(looks).size, looks.join("\n")).toBe(themes.length);
  });

  it("never share a header and footer pair", () => {
    const pairs = themes.map((t) => `${themeKitParts(t.key)!.header}+${themeKitParts(t.key)!.footer}`);
    expect(new Set(pairs).size, pairs.join(", ")).toBe(themes.length);
  });

  it("never share a home order, by section ids or by what the sections are", () => {
    const orders = themes.map((t) => homeOf(t).map(localOf(t.key)).join(" "));
    expect(new Set(orders).size, orders.join("\n")).toBe(themes.length);
    const shapes = themes.map(homeShape);
    expect(new Set(shapes).size, shapes.join("\n")).toBe(themes.length);
  });

  it("never share a hero file and main card style", () => {
    const cards = themes.map((t) => `${themeKitParts(t.key)!.hero}:${String(codeSettings(homeOf(t).find((s) => localOf(t.key)(s) === "products")!).card_style)}`);
    expect(new Set(cards).size, cards.join(", ")).toBe(themes.length);
  });
});
