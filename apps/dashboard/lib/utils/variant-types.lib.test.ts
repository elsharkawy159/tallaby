import { describe, expect, it } from "vitest";
import { buildVariantLocalizedFromCombo, type VariantTypeFormValue } from "./variant-types.lib";

const sizeType = (en: { name: string; values: string[] }, ar: { name: string; values: string[] }): VariantTypeFormValue => ({
  id: "t1",
  kind: "size",
  localized: { en, ar },
});

describe("buildVariantLocalizedFromCombo", () => {
  it("names a preset option left unnamed in one language with its preset name (complaint 2026-12-02)", () => {
    const localized = buildVariantLocalizedFromCombo([sizeType({ name: "", values: ["100 ml"] }, { name: "المقاس", values: ["100 ml"] })], [0]);
    expect(localized.en).toMatchObject({ title: "100 ml", option1: "Size: 100 ml" });
    expect(localized.ar).toMatchObject({ title: "100 ml", option1: "المقاس: 100 ml" });
  });

  it("keeps the seller's own name when it is written", () => {
    const localized = buildVariantLocalizedFromCombo([sizeType({ name: "Bottle", values: ["100 ml"] }, { name: "المقاس", values: ["100 ml"] })], [0]);
    expect(localized.en?.option1).toBe("Bottle: 100 ml");
  });

  it("still leaves the option empty when the value is not written in that language", () => {
    const localized = buildVariantLocalizedFromCombo([sizeType({ name: "", values: [""] }, { name: "المقاس", values: ["كبير"] })], [0]);
    expect(localized.en?.option1).toBeUndefined();
    // The title still names the variant in the language it has.
    expect(localized.en?.title).toBe("كبير");
  });

  it("does not invent a name for a custom option", () => {
    const custom: VariantTypeFormValue = { id: "t2", kind: "custom", localized: { en: { name: "", values: ["Glass"] }, ar: { name: "النوع", values: ["زجاج"] } } };
    expect(buildVariantLocalizedFromCombo([custom], [0]).en?.option1).toBeUndefined();
  });
});
