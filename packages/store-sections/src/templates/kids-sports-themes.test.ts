/**
 * The kids and sports industries as Liquid themes (ROADMAP F-146h): their ten
 * templates are kit themes, and within each industry no two of them are "the
 * same theme in other colours" (spec anti-goal,
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md` §2):
 * each has its own hero look, its own header and footer pair and its own home
 * order. Each theme's own test holds the rest.
 */
import { describe, expect, it } from "vitest";
import { BAMBINO } from "./bambino";
import { BASECAMP } from "./basecamp";
import { isLiquidTemplate } from "./catalog";
import { CORE } from "./core";
import { DARRAGA } from "./darraga";
import { FARHA } from "./farha";
import { HADAYA } from "./hadaya";
import { KIDS_BOLD } from "./kids-bold";
import { codeSettings, homeOf, localOf } from "./kit/home.test-lib";
import { themeKitParts } from "./kit/theme";
import { KOORA } from "./koora";
import { STRIDE } from "./stride";
import type { TemplateDefinition } from "./types";
import { YOGA } from "./yoga";

const INDUSTRIES: Record<string, readonly TemplateDefinition[]> = {
  kids: [FARHA, BAMBINO, HADAYA, KIDS_BOLD],
  sports: [CORE, KOORA, STRIDE, DARRAGA, BASECAMP, YOGA],
};

/** The hero's kit file and the settings that change its composition. */
const heroLook = (template: TemplateDefinition) => {
  const s = codeSettings(homeOf(template)[0]!);
  return [themeKitParts(template.key)!.hero, s.layout, s.style, s.media, s.tone, s.frame, s.image_shape, s.height, s.media_side].map((v) => String(v ?? "")).join(":");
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

  it("never share a hero file and main card style", () => {
    const cards = themes.map((t) => `${themeKitParts(t.key)!.hero}:${String(codeSettings(homeOf(t).find((s) => localOf(t.key)(s) === "products")!).card_style)}`);
    expect(new Set(cards).size, cards.join(", ")).toBe(themes.length);
  });
});
