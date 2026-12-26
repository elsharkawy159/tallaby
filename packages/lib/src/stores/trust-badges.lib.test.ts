import { describe, expect, it } from "vitest";
import { TRUST_BADGES_MAX, TRUST_BADGE_TEXT_MAX, normalizeTrustBadgesInput, parseStoreTrustBadges, trustBadgeText } from "./trust-badges.lib";

const badge = { icon: "cash", ar: "الدفع عند الاستلام", en: "Pay on delivery" };

describe("trust badges", () => {
  it("shows nothing until the seller adds a line", () => {
    for (const settings of [null, undefined, {}, { trustBadges: null }, { trustBadges: [] }, { trustBadges: { items: "x" } }]) {
      expect(parseStoreTrustBadges(settings)).toEqual({ items: [] });
    }
  });

  it("drops unknown icons, empty lines and extra keys, and keeps four at most", () => {
    const items = [badge, { ...badge, icon: "bomb" }, { icon: "truck", ar: " ", en: "" }, null, { ...badge, html: "<b>" }, badge, badge, badge];
    const parsed = normalizeTrustBadgesInput({ items });
    expect(parsed.items).toEqual(Array.from({ length: TRUST_BADGES_MAX }, () => badge));
  });

  it("makes each text one clean line", () => {
    const { items } = normalizeTrustBadgesInput({ items: [{ icon: "gift", ar: "a\n\u0007b   c", en: "x".repeat(90) }] });
    expect(items[0]).toEqual({ icon: "gift", ar: "a b c", en: "x".repeat(TRUST_BADGE_TEXT_MAX) });
  });

  it("falls back to the other language", () => {
    expect(trustBadgeText(badge, "ar")).toBe(badge.ar);
    expect(trustBadgeText(badge, "fr")).toBe(badge.en);
    expect(trustBadgeText({ ar: "هدية", en: "" }, "en")).toBe("هدية");
    expect(trustBadgeText({ ar: "", en: "Gift" }, "ar")).toBe("Gift");
  });
});
