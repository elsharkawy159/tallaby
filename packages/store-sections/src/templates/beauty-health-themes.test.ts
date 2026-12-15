/**
 * The beauty and health industries as Liquid themes (ROADMAP F-146h): their
 * eight templates (Pure, the pilot, and the seven of this batch) are kit
 * themes, and no two of them are "the same theme in other colours" (spec
 * anti-goal, `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`
 * §2): each has its own hero look, its own header and footer pair and its own
 * home order. Each theme's own test holds the rest.
 */
import { describe, expect, it } from "vitest";
import { BARBER } from "./barber";
import { BEAUTY_BOLD } from "./beauty-bold";
import { BEAUTY_LUXE } from "./beauty-luxe";
import { BOTANICA } from "./botanica";
import { isLiquidTemplate } from "./catalog";
import { codeSettings, homeOf, localOf } from "./kit/home.test-lib";
import { themeKitParts } from "./kit/theme";
import { NADA } from "./nada";
import { PERFUMES_BOLD } from "./perfumes-bold";
import { PURE } from "./pure";
import { WARD } from "./ward";

const BEAUTY = [PURE, BOTANICA, BARBER, BEAUTY_BOLD, PERFUMES_BOLD];
const HEALTH = [NADA, WARD, BEAUTY_LUXE];
const THEMES = [...BEAUTY, ...HEALTH];

/** The hero's kit file and the settings that change its composition. */
const heroLook = (key: string, template = THEMES.find((t) => t.key === key)!) => {
  const s = codeSettings(homeOf(template)[0]!);
  return [themeKitParts(key)!.hero, s.layout, s.tone, s.frame, s.image_shape, s.height, s.media_side].map((v) => String(v ?? "")).join(":");
};

describe("the beauty and health industries' templates", () => {
  it("are all Liquid themes in their industry", () => {
    for (const template of BEAUTY) expect([template.key, isLiquidTemplate(template.key), template.category]).toEqual([template.key, true, "beauty"]);
    for (const template of HEALTH) expect([template.key, isLiquidTemplate(template.key), template.category]).toEqual([template.key, true, "health"]);
  });

  it("never share a hero look", () => {
    const looks = THEMES.map((t) => heroLook(t.key));
    expect(new Set(looks).size, looks.join("\n")).toBe(THEMES.length);
  });

  it("never share a header and footer pair", () => {
    const pairs = THEMES.map((t) => `${themeKitParts(t.key)!.header}+${themeKitParts(t.key)!.footer}`);
    expect(new Set(pairs).size, pairs.join(", ")).toBe(THEMES.length);
  });

  it("never share a home order", () => {
    const orders = THEMES.map((t) => homeOf(t).map(localOf(t.key)).join(" "));
    expect(new Set(orders).size, orders.join("\n")).toBe(THEMES.length);
  });
});
