import { describe, expect, it } from "vitest";
import { CHECKOUT_BUTTON_MAX, CHECKOUT_PAGE_DEFAULTS, normalizeCheckoutPageInput, parseStoreCheckoutPage } from "./checkout-page.lib";

describe("parseStoreCheckoutPage", () => {
  it("is today's checkout when nothing is saved", () => {
    for (const settings of [null, {}, { checkoutPage: [] }, { checkoutPage: "x" }]) expect(parseStoreCheckoutPage(settings)).toEqual(CHECKOUT_PAGE_DEFAULTS);
  });
  it("keeps valid choices and cleans the texts", () => {
    const page = normalizeCheckoutPageInput({ layout: "oneColumn", buttonText: ` Buy\n${"x".repeat(99)}`, note: "a\n\n\n\nb", allPhoneCodes: true, buyNow: false });
    expect(page).toMatchObject({ layout: "oneColumn", note: "a\n\nb", allPhoneCodes: true, buyNow: false });
    expect(page.buttonText).toHaveLength(CHECKOUT_BUTTON_MAX);
    expect(normalizeCheckoutPageInput({ layout: "diagonal", allPhoneCodes: "yes" })).toMatchObject({ layout: "formFirst", allPhoneCodes: false });
  });
});
