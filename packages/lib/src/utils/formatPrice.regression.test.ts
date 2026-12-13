/** Freezes today's Arabic/English price text (ROADMAP.md F-144a T0). */
import { describe, expect, it } from "vitest";
import { SAUDI_RIYAL_LABEL, formatPricePlain } from "./formatPrice";

describe("formatPricePlain regression (F-144a T0)", () => {
  it("keeps Arabic and English price text", () => {
    expect({
      ar: formatPricePlain(2500, "ar"),
      en: formatPricePlain(2500, "en"),
      arDecimals: formatPricePlain(1234.5, "ar"),
      enDecimals: formatPricePlain(1234.567, "en"),
      arEG: formatPricePlain(99, "ar-EG"),
      arUsd: formatPricePlain(10, "ar", "USD"),
      enSar: formatPricePlain(10, "en", SAUDI_RIYAL_LABEL),
      arSar: formatPricePlain(10, "ar", SAUDI_RIYAL_LABEL),
      other: formatPricePlain(2500, "fr"),
    }).toMatchInlineSnapshot(`
      {
        "ar": "2,500 EGP",
        "arDecimals": "1,234.5 EGP",
        "arEG": "99 EGP",
        "arSar": "10 ر.س",
        "arUsd": "10 USD",
        "en": "2,500 EGP",
        "enDecimals": "1,234.57 EGP",
        "enSar": "10 SAR",
        "other": "2,500 EGP",
      }
    `);
  });
});
