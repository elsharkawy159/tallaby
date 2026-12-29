import { describe, expect, it } from "vitest";
import { CHECKOUT_FORM_DEFAULTS, THANK_YOU_DEFAULTS } from "@workspace/lib/stores/checkout-form";
import { CHECKOUT_PAGE_DEFAULTS } from "@workspace/lib/stores/checkout-page";
import { FULFILLMENT_DEFAULTS } from "@workspace/lib/stores/fulfillment-options";
import { parseStoreCheckoutSettingsInput } from "./checkout-settings.dto";

const color = { key: "custom_a1", mode: "required", type: "select", label: "Colour", options: ["Red", "Blue"] };
const valid = (): any => ({
  checkoutForm: { version: 2, items: [...CHECKOUT_FORM_DEFAULTS.items, color] },
  checkoutPage: { ...CHECKOUT_PAGE_DEFAULTS, buttonText: "  Buy  ", layout: "oneColumn" },
  fulfillment: { ...FULFILLMENT_DEFAULTS, pickup: { enabled: true, places: [{ id: "a", name: "Shop", address: "1 Main St", note: "" }] } },
  thankYou: { ...THANK_YOU_DEFAULTS, message: "  Thanks!  ", whatsappButton: true },
});
const invalid = { ok: false, error: "invalid" };

describe("parseStoreCheckoutSettingsInput", () => {
  it("accepts and cleans a valid save", () => {
    const result = parseStoreCheckoutSettingsInput(valid());
    expect(result).toMatchObject({
      ok: true,
      value: {
        autoOpenCart: true,
        checkoutPage: { layout: "oneColumn", buttonText: "Buy" },
        fulfillment: { delivery: true, pickup: { enabled: true } },
        thankYou: { message: "Thanks!", whatsappButton: true, suggestedProducts: false },
      },
    });
    expect(result.ok && result.value.checkoutForm.items.at(-1)).toEqual(color);
  });

  it("keeps auto-open disabled and rejects non-boolean values", () => {
    expect(parseStoreCheckoutSettingsInput({ ...valid(), autoOpenCart: false })).toMatchObject({ ok: true, value: { autoOpenCart: false } });
    expect(parseStoreCheckoutSettingsInput({ ...valid(), autoOpenCart: "false" })).toEqual(invalid);
  });

  it("refuses unknown layouts, keys and oversized text", () => {
    expect(parseStoreCheckoutSettingsInput({ ...valid(), checkoutPage: { ...CHECKOUT_PAGE_DEFAULTS, layout: "wide" } })).toEqual(invalid);
    expect(parseStoreCheckoutSettingsInput({ ...valid(), extra: 1 })).toEqual(invalid);
    expect(parseStoreCheckoutSettingsInput({ ...valid(), thankYou: { ...THANK_YOU_DEFAULTS, message: "x".repeat(501) } })).toEqual(invalid);
    expect(parseStoreCheckoutSettingsInput(null)).toEqual(invalid);
  });

  it("refuses a field or a pickup place that would be lost, instead of dropping it", () => {
    const noLabel = valid();
    noLabel.checkoutForm.items.push({ ...color, key: "custom_b2", label: "  " });
    expect(parseStoreCheckoutSettingsInput(noLabel)).toEqual(invalid);
    const noAddress = valid();
    noAddress.fulfillment.pickup.places.push({ id: "b", name: "Two", address: "", note: "" });
    expect(parseStoreCheckoutSettingsInput(noAddress)).toEqual(invalid);
  });

  it("never hides the name, phone or address, whatever is sent", () => {
    const input = valid();
    input.checkoutForm.items = input.checkoutForm.items.map((item: any) => ({ ...item, mode: "hidden" }));
    const result = parseStoreCheckoutSettingsInput(input);
    const modes = Object.fromEntries((result.ok ? result.value.checkoutForm.items : []).map((item) => [item.key, item.mode]));
    expect(modes).toMatchObject({ fullName: "required", phone: "required", address: "required", email: "hidden", governorate: "hidden" });
  });
});
