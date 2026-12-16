/**
 * The home and kitchen industries as Liquid themes (ROADMAP F-146h): their
 * nine templates are kit themes, and no two of one industry are "the same
 * theme in other colours" (spec anti-goal,
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md` §2):
 * each has its own hero look, its own header and footer pair, its own home
 * order and its own main product card. Each theme's own test holds the rest.
 */
import { describe, expect, it } from "vitest";
import { isLiquidTemplate } from "./catalog";
import { codeSettings, homeOf, localOf } from "./kit/home.test-lib";
import { themeKitParts } from "./kit/theme";
import type { TemplateDefinition } from "./types";
import { BEITY } from "./beity";
import { FURNITURE_LUXE } from "./furniture-luxe";
import { IDDA } from "./idda";
import { NAZAFA } from "./nazafa";
import { SAFI } from "./safi";
import { SAKINA } from "./sakina";
import { MAFRASH } from "./mafrash";
import { MATBAKH } from "./matbakh";
import { QAHWA } from "./qahwa";
import { ROKN } from "./rokn";
import { SUFRA } from "./sufra";
import { TANZIM } from "./tanzim";
import { ZAREA } from "./zarea";

const INDUSTRIES: [string, TemplateDefinition[]][] = [
  ["home", [FURNITURE_LUXE, MAFRASH, ROKN, ZAREA, TANZIM, SAKINA, IDDA, NAZAFA]],
  ["kitchen", [MATBAKH, SUFRA, QAHWA, BEITY, SAFI]],
];

/** The hero's kit file and the settings that change its composition. */
const heroLook = (template: TemplateDefinition) => {
  const s = codeSettings(homeOf(template)[0]!);
  return [themeKitParts(template.key)!.hero, s.layout, s.style, s.tone, s.frame, s.image_shape, s.height].map((v) => String(v ?? "")).join(":");
};

/** The main grid's card: its style, tone, photo shape and quick links. */
const cardLook = (template: TemplateDefinition) => {
  const products = homeOf(template).find((section) => localOf(template.key)(section) === "products")!;
  const s = codeSettings(products);
  return ["card_style", "tone", "photo_ratio", "links"].map((key) => String(s[key] ?? "")).join("/");
};

describe.each(INDUSTRIES)("the %s industry's templates", (industry, themes) => {
  it("are all Liquid themes in their industry", () => {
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

  it("never share a main product card", () => {
    const cards = themes.map(cardLook);
    expect(new Set(cards).size, cards.join("\n")).toBe(themes.length);
  });
});
