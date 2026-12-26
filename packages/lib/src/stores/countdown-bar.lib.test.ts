import { describe, expect, it } from "vitest";
import {
  COUNTDOWN_BAR_DEFAULTS,
  cleanCountdownLink,
  countdownBarInk,
  countdownBarRuns,
  countdownBarText,
  normalizeCountdownBarInput,
  parseStoreCountdownBar,
} from "./countdown-bar.lib";

const END = "2027-01-10T20:00:00.000Z";
const bar = { ar: "ينتهي العرض خلال", en: "Sale ends in", endsAt: END, link: "/products", color: "#FF8800" };

describe("countdown bar", () => {
  it("is empty when nothing or nonsense is saved", () => {
    for (const settings of [null, {}, { countdownBar: [] }, { countdownBar: "x" }]) expect(parseStoreCountdownBar(settings)).toEqual(COUNTDOWN_BAR_DEFAULTS);
    expect(parseStoreCountdownBar({ countdownBar: { endsAt: "soon", color: "red;}</style>", link: "https://evil.com" } })).toEqual(COUNTDOWN_BAR_DEFAULTS);
  });

  it("cleans a save", () => {
    expect(normalizeCountdownBarInput({ ...bar, extra: 1 })).toEqual({ success: true, settings: { ...bar, color: "#ff8800" } });
    expect(normalizeCountdownBarInput({ ...bar, endsAt: "2027-01-10T22:00:00+02:00" })).toMatchObject({ settings: { endsAt: END } });
  });

  it("refuses a bar with no message, no date or a link outside the store", () => {
    expect(normalizeCountdownBarInput({ ...bar, ar: " ", en: "" })).toEqual({ success: false, error: "needsText" });
    expect(normalizeCountdownBarInput({ ...bar, endsAt: "" })).toEqual({ success: false, error: "needsDate" });
    expect(normalizeCountdownBarInput({ ...bar, link: "//evil.com" })).toEqual({ success: false, error: "invalidLink" });
  });

  it("links only inside the store", () => {
    expect(cleanCountdownLink(" /products?sort=new ")).toBe("/products?sort=new");
    expect(cleanCountdownLink("")).toBe("");
    for (const link of ["products", "https://x.com", "//x.com", "/\\x.com", "javascript:alert(1)", '/a"b', "/a b", `/${"a".repeat(300)}`]) {
      expect(cleanCountdownLink(link), link).toBeNull();
    }
  });

  it("runs only before its date", () => {
    expect(countdownBarRuns(bar, Date.parse(END) - 1)).toBe(true);
    expect(countdownBarRuns(bar, Date.parse(END))).toBe(false);
    expect(countdownBarRuns({ ...bar, endsAt: null }, 0)).toBe(false);
    expect(countdownBarRuns({ ...bar, ar: "", en: "" }, 0)).toBe(false);
  });

  it("falls back to the other language, and picks readable text for a colour", () => {
    expect(countdownBarText(bar, "ar")).toBe(bar.ar);
    expect(countdownBarText({ ar: bar.ar, en: "" }, "de")).toBe(bar.ar);
    expect(countdownBarInk("#ffee00")).toBe("#000000");
    expect(countdownBarInk("#145163")).toBe("#ffffff");
  });
});
