/**
 * The food and sweets industries as Liquid themes (ROADMAP F-146h): their
 * ten templates are kit themes, and within each industry no two of them are
 * "the same theme in other colours" (spec anti-goal,
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md` §2):
 * each has its own hero look, its own header and footer pair, its own home
 * order and its own main card. Each theme's own test holds the rest.
 */
import { describe, expect, it } from "vitest";
import { isLiquidTemplate } from "./catalog";
import { codeSettings, homeOf, localOf } from "./kit/home.test-lib";
import { themeKitParts } from "./kit/theme";
import { ATARA } from "./atara";
import { BUNN } from "./bunn";
import { GROCERY_LUXE } from "./grocery-luxe";
import { HALAWA } from "./halawa";
import { KHODAR } from "./khodar";
import { LAHMA } from "./lahma";
import { LOAF } from "./loaf";
import { ROAST } from "./roast";
import { SIZZLE } from "./sizzle";
import { SOUQ } from "./souq";
import { TABKHA } from "./tabkha";
import type { TemplateDefinition } from "./types";

const INDUSTRIES: Record<string, readonly TemplateDefinition[]> = {
  food: [LOAF, SOUQ, KHODAR, LAHMA, ATARA, SIZZLE, TABKHA],
  sweets: [HALAWA, ROAST, BUNN, GROCERY_LUXE],
};

/** The hero's kit file and the settings that change its composition. */
const heroLook = (template: TemplateDefinition) => {
  const s = codeSettings(homeOf(template)[0]!);
  return [themeKitParts(template.key)!.hero, s.layout, s.style, s.media, s.tone, s.frame, s.image_shape, s.height, s.search].map((v) => String(v ?? "")).join(":");
};

/** The main grid's card and its band. */
const mainCard = (template: TemplateDefinition) => {
  const s = codeSettings(homeOf(template).find((section) => localOf(template.key)(section) === "products")!);
  return [s.card_style, s.tone, s.photo_ratio].map((v) => String(v ?? "")).join(":");
};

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

  it("never share a home order", () => {
    const orders = themes.map((t) => homeOf(t).map(localOf(t.key)).join(" "));
    expect(new Set(orders).size, orders.join("\n")).toBe(themes.length);
  });

  it("never share a main card", () => {
    const cards = themes.map(mainCard);
    expect(new Set(cards).size, cards.join(", ")).toBe(themes.length);
  });
});
