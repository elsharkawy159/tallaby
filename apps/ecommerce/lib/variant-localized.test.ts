import { describe, expect, it } from "vitest";
import { getVariantDisplayFields } from "./variant-localized";

/** The stored shape of the complaint (2026-12-02): the size option written only in Arabic. */
const arabicOnlySize = {
  title: "100 ml",
  option1: null,
  localized: {
    ar: { title: "100 ml", option1: "المقاس: 100 ml" },
    en: { title: "100 ml" },
    optionMeta: [{ kind: "size" }],
  },
};

describe("getVariantDisplayFields", () => {
  it("fills an option missing in English from Arabic, with the kind's English name", () => {
    expect(getVariantDisplayFields(arabicOnlySize, "en")).toEqual({ title: "100 ml", option1: "Size: 100 ml" });
  });

  it("keeps the Arabic page as it was", () => {
    expect(getVariantDisplayFields(arabicOnlySize, "ar")).toEqual({ title: "100 ml", option1: "المقاس: 100 ml" });
  });

  it("never changes an option the page's language already has", () => {
    const both = {
      title: "White",
      option1: "Color: White",
      localized: { ar: { title: "أبيض", option1: "اللون: أبيض" }, en: { title: "White", option1: "Color: White" }, optionMeta: [{ kind: "color" }] },
    };
    expect(getVariantDisplayFields(both, "en")).toEqual({ title: "White", option1: "Color: White" });
    expect(getVariantDisplayFields(both, "ar")).toEqual({ title: "أبيض", option1: "اللون: أبيض" });
  });

  it("keeps the slot's position and uses the other language's name for a custom kind", () => {
    const custom = {
      title: "Big",
      localized: {
        ar: { title: "كبير", option1: "الحجم: كبير", option2: "النوع: زجاج" },
        en: { title: "Big", option1: "Volume: Big" },
        optionMeta: [{ kind: "custom" }, { kind: "custom" }],
      },
    };
    expect(getVariantDisplayFields(custom, "en")).toEqual({ title: "Big", option1: "Volume: Big", option2: "النوع: زجاج" });
  });

  it("fills the Arabic page from the row's English columns when Arabic has none", () => {
    const englishColumns = { title: "M", option1: "Size: M", localized: { ar: { title: "M" }, optionMeta: [{ kind: "size" }] } };
    expect(getVariantDisplayFields(englishColumns, "ar")).toEqual({ title: "M", option1: "المقاس: M" });
  });

  it("returns the row's columns when there is no localized copy", () => {
    expect(getVariantDisplayFields({ title: "Red", option1: "Color: Red", localized: null }, "en")).toEqual({ title: "Red", option1: "Color: Red", option2: undefined, option3: undefined });
  });
});
