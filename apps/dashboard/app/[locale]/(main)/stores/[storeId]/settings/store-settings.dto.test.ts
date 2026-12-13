import { describe, expect, it } from "vitest";
import { formLanguages, toGeneralPatch, type StoreGeneralFormValues } from "./store-settings.dto";

const values: StoreGeneralFormValues = {
  name: " Faster ",
  description: "",
  storeCategory: "",
  storeCategoryAr: "",
  niche: "",
  logoUrl: "stores/logo.png",
  bannerUrl: "stores/banner.png",
  phone: "",
  whatsapp: "",
  email: "",
  defaultLocale: "ar",
  supportedLocales: ["ar", "en"],
  currency: "EGP",
  currencyLabel: "EGP",
};

describe("toGeneralPatch", () => {
  it("sends the logo and banner only when Settings owns them (Website › Design does for builder sellers)", () => {
    const builder = toGeneralPatch(values, { brand: false });
    expect(builder).not.toHaveProperty("logoUrl");
    expect(builder).not.toHaveProperty("bannerUrl");

    const classic = toGeneralPatch(values, { brand: true });
    expect(classic.logoUrl).toBe("stores/logo.png");
    expect(classic).toHaveProperty("bannerUrl", "stores/banner.png");
  });

  it("sends the niche, and null when none is picked", () => {
    expect(toGeneralPatch({ ...values, niche: "tshirts" }, { brand: false }).niche).toBe("tshirts");
    expect(toGeneralPatch(values, { brand: false }).niche).toBeNull();
  });

  it("clears a removed logo", () => {
    expect(toGeneralPatch({ ...values, logoUrl: "" }, { brand: true }).logoUrl).toBeNull();
  });
});

describe("store languages (F-144a)", () => {
  it("keeps every registry language of the store, in order, without duplicates or unknown values", () => {
    expect(formLanguages(["ar", "fr", "ar", "xx", "en"])).toEqual(["ar", "fr", "en"]);
    expect(formLanguages([])).toEqual(["ar", "en"]);
    expect(formLanguages(null)).toEqual(["ar", "en"]);
  });

  it("sends extra languages back untouched", () => {
    expect(toGeneralPatch({ ...values, supportedLocales: ["ar", "en", "fr"] }, { brand: false }).supportedLocales).toEqual(["ar", "en", "fr"]);
  });
});
