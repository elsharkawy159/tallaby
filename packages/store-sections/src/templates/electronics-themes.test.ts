/**
 * The electronics and mobile accessories industries as Liquid themes (ROADMAP
 * F-146h): their nine templates are kit themes, and within each industry no
 * two of them are "the same theme in other colours" (spec anti-goal,
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md` §2):
 * each has its own hero look, its own header and footer pair and its own home
 * order. Each theme's own test holds the rest.
 */
import { describe, expect, it } from "vitest";
import { isLiquidTemplate } from "./catalog";
import { codeSettings, homeOf, localOf } from "./kit/home.test-lib";
import { themeKitParts } from "./kit/theme";
import { ARENA } from "./arena";
import { ELECTRONICS_LUXE } from "./electronics-luxe";
import { KABL } from "./kabl";
import { SAA } from "./saa";
import { SHASHA } from "./shasha";
import { TECHHUB } from "./techhub";
import { VOLT } from "./volt";
import { WASLA } from "./wasla";
import { ZAKI } from "./zaki";
import type { TemplateDefinition } from "./types";

const INDUSTRIES: Record<string, readonly TemplateDefinition[]> = {
  electronics: [TECHHUB, ARENA, ZAKI, ELECTRONICS_LUXE, SAA, SHASHA],
  "mobile-accessories": [VOLT, KABL, WASLA],
};

/** The hero's kit file and the settings that change its composition. */
const heroLook = (template: TemplateDefinition) => {
  const s = codeSettings(homeOf(template)[0]!);
  return [themeKitParts(template.key)!.hero, s.layout, s.style, s.media, s.tone, s.frame, s.image_shape, s.height].map((v) => String(v ?? "")).join(":");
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
});
