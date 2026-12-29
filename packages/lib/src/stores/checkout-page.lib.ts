import type { CheckoutAddressRules } from "../shipping/checkout-address.lib";
import { cleanPlainText, fieldMode, type StoreCheckoutForm } from "./checkout-form.lib";

/**
 * How the checkout page looks and what it accepts (ROADMAP.md F-194). Pure,
 * safe on the client. Stored in `stores.settings.checkoutPage`; the defaults
 * are the page as it was before these settings.
 */

/** On a computer. A phone always shows one column. */
export const CHECKOUT_LAYOUTS = ["formFirst", "summaryFirst", "oneColumn"] as const;
export type CheckoutLayout = (typeof CHECKOUT_LAYOUTS)[number];

export const CHECKOUT_BUTTON_MAX = 40;
export const CHECKOUT_NOTE_MAX = 300;

export type StoreCheckoutPage = {
  layout: CheckoutLayout;
  /** The order button; empty uses "Place order". */
  buttonText: string;
  /** Shown to the customer above the order button; empty shows nothing. */
  note: string;
  /** Customers can pick any country code for their phone. Off: only the store's own country. */
  allPhoneCodes: boolean;
  /** The "Buy now" button on product pages, which skips the cart. */
  buyNow: boolean;
};

export const CHECKOUT_PAGE_DEFAULTS: StoreCheckoutPage = {
  layout: "formFirst",
  buttonText: "",
  note: "",
  allPhoneCodes: false,
  buyNow: true,
};

export function parseStoreCheckoutPage(settings: unknown): StoreCheckoutPage {
  const raw = (settings as { checkoutPage?: unknown } | null | undefined)?.checkoutPage;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ...CHECKOUT_PAGE_DEFAULTS };
  const value = raw as Record<string, unknown>;
  return {
    layout: (CHECKOUT_LAYOUTS as readonly unknown[]).includes(value.layout) ? (value.layout as CheckoutLayout) : "formFirst",
    buttonText: cleanPlainText(value.buttonText, CHECKOUT_BUTTON_MAX),
    note: cleanPlainText(value.note, CHECKOUT_NOTE_MAX, { multiline: true }),
    allPhoneCodes: value.allPhoneCodes === true,
    buyNow: value.buyNow !== false,
  };
}

/** A save from the dashboard, cleaned the same way (never trusted as sent). */
export function normalizeCheckoutPageInput(input: unknown): StoreCheckoutPage {
  return parseStoreCheckoutPage({ checkoutPage: input });
}

/** What an address must have at this store's checkout; the form is the effective one. */
export function checkoutAddressRules(form: StoreCheckoutForm, page: StoreCheckoutPage): Required<CheckoutAddressRules> {
  return {
    governorateHidden: fieldMode(form, "governorate") === "hidden",
    areaRequired: fieldMode(form, "area") === "required",
    anyPhone: page.allPhoneCodes,
  };
}
