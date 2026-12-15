/**
 * The accessories industry (`jewelry`) as Liquid themes (ROADMAP F-146h): its
 * seven templates are kit themes, and no two of them are "the same theme in
 * other colours" (spec anti-goal, `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`
 * §2): each has its own hero look, its own header and footer pair and its own
 * home order. Each theme's own test holds the rest.
 */
import { describe, expect, it } from "vitest";
import { isLiquidTemplate } from "./catalog";
import { codeSettings, homeOf, localOf } from "./kit/home.test-lib";
import { themeKitParts } from "./kit/theme";
import { FADDA } from "./fadda";
import { JEWELRY_LUXE } from "./jewelry-luxe";
import { JEWELRY_WARM } from "./jewelry-warm";
import { KARAT } from "./karat";
import { KHOLKHAL } from "./kholkhal";
import { SAAT } from "./saat";
import { ZAHRA } from "./zahra";

const THEMES = [JEWELRY_LUXE, KARAT, SAAT, ZAHRA, KHOLKHAL, JEWELRY_WARM, FADDA];

/** The hero's kit file and the settings that change its composition. */
const heroLook = (key: string, template = THEMES.find((t) => t.key === key)!) => {
  const s = codeSettings(homeOf(template)[0]!);
  return [themeKitParts(key)!.hero, s.layout, s.tone, s.frame, s.image_shape, s.height].map((v) => String(v ?? "")).join(":");
};

describe("the accessories industry's templates", () => {
  it("are all Liquid themes in the jewelry industry", () => {
    for (const template of THEMES) {
      expect(isLiquidTemplate(template.key), template.key).toBe(true);
      expect(template.category, template.key).toBe("jewelry");
    }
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
