import { describe, expect, it } from "vitest";
import { formLanguages, toAddressFormValues, toGeneralPatch, type StoreGeneralFormValues } from "./store-settings.dto";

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
  address: toAddressFormValues(null),
  defaultLocale: "ar",
  supportedLocales: ["ar", "en"],
  currency: "EGP",
  currencyLabel: "EGP",
};

const NONE = { logo: false, banner: false };

describe("toGeneralPatch", () => {
  it("sends the logo only when it changed here, and the banner only when Settings owns it", () => {
    const untouched = toGeneralPatch(values, { logo: false, banner: false });
    expect(untouched).not.toHaveProperty("logoUrl");
    expect(untouched).not.toHaveProperty("bannerUrl");

    expect(toGeneralPatch(values, { logo: true, banner: false }).logoUrl).toBe("stores/logo.png");
    expect(toGeneralPatch(values, { logo: false, banner: true })).toHaveProperty("bannerUrl", "stores/banner.png");
  });

  it("sends the filled parts of the address, and null when all are empty", () => {
    expect(toGeneralPatch(values, NONE).contact.address).toBeNull();
    const address = { ...values.address, line: " 12 Tahrir St ", city: " ", country: "EG" };
    expect(toGeneralPatch({ ...values, address }, NONE).contact.address).toEqual({ line: "12 Tahrir St", country: "EG" });
  });

  it("sends the niche, and null when none is picked", () => {
    expect(toGeneralPatch({ ...values, niche: "tshirts" }, NONE).niche).toBe("tshirts");
    expect(toGeneralPatch(values, NONE).niche).toBeNull();
  });

  it("clears a removed logo", () => {
    expect(toGeneralPatch({ ...values, logoUrl: "" }, { logo: true, banner: false }).logoUrl).toBeNull();
  });
});

describe("store languages (F-144a)", () => {
  it("keeps every registry language of the store, in order, without duplicates or unknown values", () => {
    expect(formLanguages(["ar", "fr", "ar", "xx", "en"])).toEqual(["ar", "fr", "en"]);
    expect(formLanguages([])).toEqual(["ar", "en"]);
    expect(formLanguages(null)).toEqual(["ar", "en"]);
  });

  it("sends extra languages back untouched", () => {
    expect(toGeneralPatch({ ...values, supportedLocales: ["ar", "en", "fr"] }, NONE).supportedLocales).toEqual(["ar", "en", "fr"]);
  });
});
