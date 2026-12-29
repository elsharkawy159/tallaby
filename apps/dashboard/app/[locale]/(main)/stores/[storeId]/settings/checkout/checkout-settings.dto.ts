import { z } from "zod";
import {
  CHECKOUT_FIELDS,
  CUSTOM_FIELDS_MAX,
  THANK_YOU_MESSAGE_MAX,
  normalizeCheckoutFormInput,
  normalizeThankYouInput,
  type StoreCheckoutForm,
  type StoreThankYou,
} from "@workspace/lib/stores/checkout-form";
import { CHECKOUT_BUTTON_MAX, CHECKOUT_LAYOUTS, CHECKOUT_NOTE_MAX, normalizeCheckoutPageInput, type StoreCheckoutPage } from "@workspace/lib/stores/checkout-page";
import { PICKUP_PLACES_MAX, normalizeFulfillmentInput, type StoreFulfillment } from "@workspace/lib/stores/fulfillment-options";

/**
 * Store settings › Checkout (ROADMAP.md F-25, F-194): the save input. Zod checks
 * the shape; the shared normalizers then clean every value again, so what is
 * stored is exactly what the storefront would parse. A field or a pickup place
 * they would drop refuses the save instead of disappearing.
 */

export const storeCheckoutSettingsSchema = z
  .object({
    autoOpenCart: z.boolean().default(true),
    checkoutForm: z.object({
      version: z.literal(2),
      items: z.array(z.object({ key: z.string().max(40) }).loose()).max(CHECKOUT_FIELDS.length + CUSTOM_FIELDS_MAX),
      detailsAfterPayment: z.literal(true).optional(),
    }),
    checkoutPage: z.object({
      layout: z.enum(CHECKOUT_LAYOUTS),
      buttonText: z.string().max(CHECKOUT_BUTTON_MAX),
      note: z.string().max(CHECKOUT_NOTE_MAX),
      allPhoneCodes: z.boolean(),
      buyNow: z.boolean(),
    }),
    fulfillment: z.object({
      delivery: z.boolean(),
      digital: z.boolean(),
      pickup: z.object({ enabled: z.boolean(), places: z.array(z.unknown()).max(PICKUP_PLACES_MAX) }),
    }),
    thankYou: z.object({
      message: z.string().max(THANK_YOU_MESSAGE_MAX),
      whatsappButton: z.boolean(),
      suggestedProducts: z.boolean(),
    }),
  })
  .strict();

export type StoreCheckoutSettings = {
  autoOpenCart: boolean;
  checkoutForm: StoreCheckoutForm;
  checkoutPage: StoreCheckoutPage;
  fulfillment: StoreFulfillment;
  thankYou: StoreThankYou;
};

export function parseStoreCheckoutSettingsInput(input: unknown): { ok: true; value: StoreCheckoutSettings } | { ok: false; error: "invalid" } {
  const parsed = storeCheckoutSettingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const { autoOpenCart, checkoutForm, checkoutPage, fulfillment, thankYou } = parsed.data;
  const value: StoreCheckoutSettings = {
    autoOpenCart,
    checkoutForm: normalizeCheckoutFormInput(checkoutForm),
    checkoutPage: normalizeCheckoutPageInput(checkoutPage),
    fulfillment: normalizeFulfillmentInput(fulfillment),
    thankYou: normalizeThankYouInput(thankYou),
  };
  const kept = new Set<string>(value.checkoutForm.items.map((item) => item.key));
  if (checkoutForm.items.some((item) => !kept.has(item.key)) || value.fulfillment.pickup.places.length !== fulfillment.pickup.places.length) {
    return { ok: false, error: "invalid" };
  }
  return { ok: true, value };
}
