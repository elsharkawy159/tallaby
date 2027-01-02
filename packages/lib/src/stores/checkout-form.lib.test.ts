import { describe, expect, it } from "vitest";
import {
  CHECKOUT_FIELDS,
  CHECKOUT_FORM_DEFAULTS,
  CUSTOM_FIELDS_MAX,
  THANK_YOU_DEFAULTS,
  THANK_YOU_MESSAGE_MAX,
  checkoutFieldGroups,
  effectiveCheckoutForm,
  fieldMode,
  isDefaultCheckoutForm,
  isDefaultThankYou,
  normalizeCheckoutFormInput,
  normalizeThankYouInput,
  parseAutoOpenCart,
  parseStoreCheckoutForm,
  parseStoreThankYou,
  thankYouWhatsAppUrl,
  visibleCheckoutFields,
} from "./checkout-form.lib";

const keys = (items: { key: string }[]) => items.map((item) => item.key);
const v2 = (items: unknown[], extra: object = {}) => normalizeCheckoutFormInput({ version: 2, items, ...extra });

it("only disables automatic cart opening for an explicit false", () => {
  expect(parseAutoOpenCart(null)).toBe(true);
  expect(parseAutoOpenCart({ autoOpenCart: "false" })).toBe(true);
  expect(parseAutoOpenCart({ autoOpenCart: false })).toBe(false);
});

describe("parseStoreCheckoutForm", () => {
  it("defaults when nothing is saved or the value is junk", () => {
    for (const settings of [null, undefined, {}, { checkoutForm: null }, { checkoutForm: [] }, { checkoutForm: "x" }, { checkoutForm: { version: 2 } }]) {
      expect(parseStoreCheckoutForm(settings)).toEqual(CHECKOUT_FORM_DEFAULTS);
    }
    expect(isDefaultCheckoutForm(parseStoreCheckoutForm(null))).toBe(true);
    // A caller may change its own copy, never the shared defaults.
    parseStoreCheckoutForm(null).items[0]!.mode = "hidden";
    expect(CHECKOUT_FORM_DEFAULTS.items[0]!.mode).toBe("required");
  });

  it("never lets name, phone or address be hidden, and drops unknown keys and modes", () => {
    const form = v2([{ key: "phone", mode: "hidden" }, { key: "fullName", mode: "optional" }, { key: "address", mode: "hidden" }, { key: "evil", mode: "required" }, { key: "email", mode: "x" }]);
    for (const key of ["phone", "fullName", "address"] as const) expect(fieldMode(form, key)).toBe("required");
    expect(fieldMode(form, "email")).toBe("optional");
    expect(keys(form.items).sort()).toEqual([...CHECKOUT_FIELDS].sort());
  });

  it("keeps the seller's order, once each", () => {
    const order = ["notes", "phone", "fullName", "address", "governorate", "area", "country", "secondPhone", "email"];
    expect(keys(v2([...order, "phone"].map((key) => ({ key }))).items)).toEqual(order);
  });

  it("cleans the seller's own fields", () => {
    const form = v2([
      { key: "custom_a", type: "select", label: " Size\n", options: ["S", " S ", "", 4, "XL"], mode: "required" },
      { key: "custom_b", type: "select", label: "No choices", options: [] },
      { key: "custom_c", type: "text", label: "  " },
      { key: "custom_<x>", type: "text", label: "Bad key" },
      { key: "custom_d", type: "html", label: "Bad type" },
    ]);
    expect(form.items.filter((item) => item.key.startsWith("custom_"))).toEqual([
      { key: "custom_a", type: "select", label: "Size", options: ["S", "XL"], mode: "required" },
    ]);
    const many = v2(Array.from({ length: 30 }, (_, i) => ({ key: `custom_${i}`, type: "text", label: `Q${i}` })));
    expect(many.items).toHaveLength(CHECKOUT_FIELDS.length + CUSTOM_FIELDS_MAX);
  });
});

describe("forms saved before F-194", () => {
  it("is the default when only the notes box was shown", () => {
    const form = normalizeCheckoutFormInput({ fields: { email: "hidden", secondPhone: "hidden", customQuestion: "hidden", notes: "optional" }, order: ["notes"], question: "Old?" });
    expect(isDefaultCheckoutForm(form)).toBe(true);
    expect(form.detailsAfterPayment).toBeUndefined();
  });

  it("keeps the extra fields below the payment, in their order", () => {
    const form = normalizeCheckoutFormInput({
      fields: { email: "required", secondPhone: "hidden", customQuestion: "required", notes: "optional" },
      order: ["customQuestion", "notes", "email", "secondPhone"],
      question: "Size?",
    });
    const { main, afterPayment } = checkoutFieldGroups(form);
    expect(keys(main)).toEqual(["fullName", "phone", "country", "governorate", "area", "address"]);
    expect(afterPayment).toEqual([
      { key: "custom_question", mode: "required", type: "text", label: "Size?", options: [] },
      { key: "notes", mode: "optional" },
      { key: "email", mode: "required" },
    ]);
  });

  it("still offers the optional email beside the phone when it was hidden", () => {
    const { main, afterPayment } = checkoutFieldGroups(normalizeCheckoutFormInput({ fields: { secondPhone: "optional" } }));
    expect(keys(main)).toContain("email");
    expect(keys(afterPayment)).toEqual(["secondPhone", "notes"]);
  });

  it("reads the same after it is saved in the new shape", () => {
    const form = normalizeCheckoutFormInput({ fields: { notes: "hidden" } });
    expect(normalizeCheckoutFormInput(JSON.parse(JSON.stringify(form)))).toEqual(form);
  });
});

describe("effectiveCheckoutForm", () => {
  const hidden = v2([{ key: "governorate", mode: "hidden" }, { key: "area", mode: "required" }]);
  it("brings the governorate back when something needs it", () => {
    const form = effectiveCheckoutForm(hidden, { canHideGovernorate: false });
    expect(fieldMode(form, "governorate")).toBe("required");
    expect(fieldMode(form, "area")).toBe("required");
  });
  it("hides the area with it", () => {
    const form = effectiveCheckoutForm(hidden, { canHideGovernorate: true });
    expect(keys(visibleCheckoutFields(form))).not.toContain("governorate");
    expect(keys(visibleCheckoutFields(form))).not.toContain("area");
  });
});

describe("thank-you settings", () => {
  it("defaults and cleans the message", () => {
    expect(parseStoreThankYou(null)).toEqual(THANK_YOU_DEFAULTS);
    expect(isDefaultThankYou(parseStoreThankYou({ thankYou: {} }))).toBe(true);
    const parsed = normalizeThankYouInput({ message: `Thanks!\r\n\n\n\nSee you\u0007 ${"y".repeat(900)}`, whatsappButton: "true", suggestedProducts: true });
    expect(parsed.message.startsWith("Thanks!\n\nSee you ")).toBe(true);
    expect(parsed.message.length).toBeLessThanOrEqual(THANK_YOU_MESSAGE_MAX);
    expect(parsed.whatsappButton).toBe(false);
    expect(parsed.suggestedProducts).toBe(true);
  });

  it("builds the WhatsApp link with the order number", () => {
    const url = thankYouWhatsAppUrl({ storePhone: "010 1234 5678", storeName: "Nour $1", orderNumber: "TB-123", locale: "en" });
    expect(url).toBe(`https://wa.me/201012345678?text=${encodeURIComponent("Hi Nour $1, I placed order #TB-123 and would like to confirm it.")}`);
    expect(thankYouWhatsAppUrl({ storePhone: "+966 51 234 5678", storeName: "x", orderNumber: "1", locale: "en" })).toContain("https://wa.me/966512345678?text=");
    expect(thankYouWhatsAppUrl({ storePhone: "+44 20", storeName: "x", orderNumber: "1", locale: "ar" })).toBeNull();
    expect(thankYouWhatsAppUrl({ storePhone: null, storeName: "x", orderNumber: "1", locale: "ar" })).toBeNull();
  });
});

describe("field descriptions", () => {
  it("keeps the seller's line under a ready-made or own field, cleaned and capped", () => {
    const form = v2([
      { key: "phone", mode: "required", description: "  We call\nbefore we ship  " },
      { key: "notes", description: "x".repeat(500) },
      { key: "custom_a", type: "text", label: "Size", description: "  " },
      { key: "custom_b", type: "text", label: "Gift", description: "Wrapped free" },
    ]);
    const get = (key: string) => form.items.find((item) => item.key === key)!;
    expect(get("phone").description).toBe("We call before we ship");
    expect(get("notes").description).toHaveLength(120);
    expect(get("custom_a")).not.toHaveProperty("description");
    expect(get("custom_b").description).toBe("Wrapped free");
    expect(get("email")).not.toHaveProperty("description");
  });

  it("makes the form a custom one, so the storefront shows the line", () => {
    expect(isDefaultCheckoutForm(v2([{ key: "phone", description: "Hint" }]))).toBe(false);
    expect(isDefaultCheckoutForm(v2([{ key: "phone", description: "  " }]))).toBe(true);
  });
});
