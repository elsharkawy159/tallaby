import { whatsAppDigits } from "../address/phone.lib";
import { normalizeLeadPhone } from "../checkout-leads/checkout-leads.lib";

/**
 * Checkout form & thank-you page settings (ROADMAP.md F-25, F-194). Pure, safe
 * on the client.
 *
 * Stored in `stores.settings.checkoutForm` and `stores.settings.thankYou`
 * (other keys kept); no migration. Only store websites read them; the
 * marketplace checkout never does. With nothing saved the checkout is exactly
 * as it was before these settings existed.
 *
 * The form is one ordered list of fields. Name, phone and address can't be
 * hidden: every order needs them. The email goes to
 * `orders.metadata.notificationEmail`, the customer's note to `orders.notes`,
 * and the other answers to `orders.metadata.checkoutAnswers`
 * (orders/checkout-answers.lib.ts).
 */

export function parseAutoOpenCart(settings: unknown): boolean {
  return (settings as { autoOpenCart?: unknown } | null)?.autoOpenCart !== false;
}

export const CHECKOUT_FIELD_MODES = ["hidden", "optional", "required"] as const;
export type CheckoutFieldMode = (typeof CHECKOUT_FIELD_MODES)[number];

/** The ready-made fields, in the default order. "Governorate" and "area" are region and city abroad. */
export const CHECKOUT_FIELDS = [
  "fullName",
  "phone",
  "email",
  "country",
  "governorate",
  "area",
  "address",
  "secondPhone",
  "notes",
] as const;
export type CheckoutFieldKey = (typeof CHECKOUT_FIELDS)[number];

/** What each ready-made field may be. One mode: the seller can't change it. */
export const CHECKOUT_FIELD_CHOICES: Readonly<Record<CheckoutFieldKey, readonly CheckoutFieldMode[]>> = {
  fullName: ["required"],
  phone: ["required"],
  email: CHECKOUT_FIELD_MODES,
  country: ["hidden", "required"],
  governorate: ["hidden", "required"],
  area: CHECKOUT_FIELD_MODES,
  address: ["required"],
  secondPhone: CHECKOUT_FIELD_MODES,
  notes: CHECKOUT_FIELD_MODES,
};

const DEFAULT_MODES: Readonly<Record<CheckoutFieldKey, CheckoutFieldMode>> = {
  fullName: "required",
  phone: "required",
  email: "optional",
  country: "required",
  governorate: "required",
  area: "optional",
  address: "required",
  secondPhone: "hidden",
  notes: "optional",
};

export const CUSTOM_FIELD_TYPES = ["text", "textarea", "number", "select", "checkbox", "date"] as const;
export type CustomFieldType = (typeof CUSTOM_FIELD_TYPES)[number];

export const CUSTOM_FIELDS_MAX = 10;
export const CUSTOM_OPTIONS_MAX = 20;
export const CUSTOM_OPTION_MAX = 60;
/** A custom field's label and the customer's answer, in characters. */
export const CHECKOUT_QUESTION_MAX = 80;
/** The seller's own line under a field (a hint for the customer), in characters. */
export const CHECKOUT_FIELD_DESCRIPTION_MAX = 120;
export const CHECKOUT_ANSWER_MAX = 300;
export const CHECKOUT_EMAIL_MAX = 254;
/** The customer's own order note when the store saved a checkout form, in characters. */
export const CHECKOUT_NOTES_MAX = 1000;
/** Thank-you page message, in characters (plain text, no HTML). */
export const THANK_YOU_MESSAGE_MAX = 500;

export type CustomFieldKey = `custom_${string}`;
export type BuiltInItem = { key: CheckoutFieldKey; mode: CheckoutFieldMode; description?: string };
export type CustomItem = {
  key: CustomFieldKey;
  mode: CheckoutFieldMode;
  type: CustomFieldType;
  label: string;
  /** Only for "select". */
  options: string[];
  description?: string;
};
export type CheckoutFormItem = BuiltInItem | CustomItem;

export type StoreCheckoutForm = {
  version: 2;
  /** Every ready-made field once, and the seller's own fields, in the order the checkout shows them. */
  items: CheckoutFormItem[];
  /**
   * A form saved before F-194: what comes after the address stays in its own
   * card below the payment, where the seller put it. Gone once they edit the form.
   */
  detailsAfterPayment?: true;
};

const CUSTOM_KEY_RE = /^custom_[a-z0-9]{1,24}$/;
/** The key an old "custom question" gets. */
const LEGACY_QUESTION_KEY = "custom_question" satisfies CustomFieldKey;

const isBuiltInKey = (key: unknown): key is CheckoutFieldKey => (CHECKOUT_FIELDS as readonly unknown[]).includes(key);
export const isCustomItem = (item: CheckoutFormItem): item is CustomItem => !isBuiltInKey(item.key);

const defaultItem = (key: CheckoutFieldKey): BuiltInItem => ({ key, mode: DEFAULT_MODES[key] });

export const CHECKOUT_FORM_DEFAULTS: StoreCheckoutForm = { version: 2, items: CHECKOUT_FIELDS.map(defaultItem) };

export type StoreThankYou = {
  /** Shown under "Order placed"; empty shows nothing. */
  message: string;
  /** "Confirm on WhatsApp" with the order number, to the store's WhatsApp. */
  whatsappButton: boolean;
  /** A few of the store's own products. */
  suggestedProducts: boolean;
};

export const THANK_YOU_DEFAULTS: StoreThankYou = { message: "", whatsappButton: false, suggestedProducts: false };

const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/** Plain text: no control characters (newlines kept when asked), trimmed, capped. */
export function cleanPlainText(value: unknown, max: number, { multiline = false } = {}): string {
  if (typeof value !== "string") return "";
  let text = value.replace(/\r\n?/g, "\n").replace(CONTROL_CHARS, "");
  text = multiline ? text.replace(/\n{3,}/g, "\n\n") : text.replace(/\s*\n\s*/g, " ");
  return text.trim().slice(0, max).trim();
}

function isMode(value: unknown): value is CheckoutFieldMode {
  return typeof value === "string" && (CHECKOUT_FIELD_MODES as readonly string[]).includes(value);
}

/** The seller's line under a field, or nothing when it is empty. */
function descriptionOf(raw: Record<string, unknown>): { description?: string } {
  const description = cleanPlainText(raw.description, CHECKOUT_FIELD_DESCRIPTION_MAX);
  return description ? { description } : {};
}

function parseCustomItem(raw: Record<string, unknown>): CustomItem | null {
  if (typeof raw.key !== "string" || !CUSTOM_KEY_RE.test(raw.key)) return null;
  if (!(CUSTOM_FIELD_TYPES as readonly unknown[]).includes(raw.type)) return null;
  const type = raw.type as CustomFieldType;
  const label = cleanPlainText(raw.label, CHECKOUT_QUESTION_MAX);
  // A field with no label can't be asked, and a list with no choices can't be answered.
  if (!label) return null;
  const options =
    type === "select" && Array.isArray(raw.options)
      ? [...new Set(raw.options.map((option) => cleanPlainText(option, CUSTOM_OPTION_MAX)).filter(Boolean))].slice(0, CUSTOM_OPTIONS_MAX)
      : [];
  if (type === "select" && options.length === 0) return null;
  return { key: raw.key as CustomFieldKey, mode: isMode(raw.mode) ? raw.mode : "optional", type, label, options, ...descriptionOf(raw) };
}

function parseItems(raw: unknown[]): CheckoutFormItem[] {
  const items: CheckoutFormItem[] = [];
  const seen = new Set<string>();
  let customCount = 0;
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const value = entry as Record<string, unknown>;
    if (typeof value.key !== "string" || seen.has(value.key)) continue;
    if (isBuiltInKey(value.key)) {
      const allowed = CHECKOUT_FIELD_CHOICES[value.key];
      items.push({ key: value.key, mode: isMode(value.mode) && allowed.includes(value.mode) ? value.mode : DEFAULT_MODES[value.key], ...descriptionOf(value) });
    } else {
      const custom = customCount < CUSTOM_FIELDS_MAX ? parseCustomItem(value) : null;
      if (!custom) continue;
      customCount += 1;
      items.push(custom);
    }
    seen.add(value.key);
  }
  // A ready-made field the list lacks goes where it sits by default: after the one before it.
  CHECKOUT_FIELDS.forEach((key, index) => {
    if (seen.has(key)) return;
    const before = index === 0 ? -1 : items.findIndex((item) => item.key === CHECKOUT_FIELDS[index - 1]);
    items.splice(before + 1, 0, defaultItem(key));
    seen.add(key);
  });
  return items;
}

const LEGACY_FIELDS = ["email", "secondPhone", "customQuestion", "notes"] as const;
type LegacyField = (typeof LEGACY_FIELDS)[number];

/** The F-25 shape, `{ fields, order, question }`, as the list it stands for. */
function readLegacyForm(raw: { fields?: unknown; order?: unknown; question?: unknown }): StoreCheckoutForm {
  const rawFields = (raw.fields && typeof raw.fields === "object" ? raw.fields : {}) as Record<string, unknown>;
  const modes: Record<LegacyField, CheckoutFieldMode> = { email: "hidden", secondPhone: "hidden", customQuestion: "hidden", notes: "optional" };
  for (const key of LEGACY_FIELDS) if (isMode(rawFields[key])) modes[key] = rawFields[key];
  const question = cleanPlainText(raw.question, CHECKOUT_QUESTION_MAX);
  if (!question) modes.customQuestion = "hidden";
  // Only the notes box, as always: the same as nothing saved.
  if (modes.email === "hidden" && modes.secondPhone === "hidden" && modes.customQuestion === "hidden" && modes.notes === "optional") {
    return copyForm(CHECKOUT_FORM_DEFAULTS);
  }

  const given = Array.isArray(raw.order) ? raw.order : [];
  const order = [...new Set([...given.filter((key): key is LegacyField => LEGACY_FIELDS.includes(key as LegacyField)), ...LEGACY_FIELDS])];
  const extras = order.flatMap((key): CheckoutFormItem[] => {
    // A hidden email was still offered, optional, beside the phone.
    if (key === "email") return modes.email === "hidden" ? [] : [{ key, mode: modes.email }];
    if (key !== "customQuestion") return [{ key, mode: modes[key] }];
    return question ? [{ key: LEGACY_QUESTION_KEY, mode: modes.customQuestion, type: "text", label: question, options: [] }] : [];
  });
  const place = CHECKOUT_FIELDS.slice(0, CHECKOUT_FIELDS.indexOf("address") + 1)
    .filter((key) => key !== "email" || modes.email === "hidden")
    .map(defaultItem);
  return { version: 2, items: [...place, ...extras], detailsAfterPayment: true };
}

const copyForm = (form: StoreCheckoutForm): StoreCheckoutForm => ({ ...form, items: form.items.map((item) => ({ ...item })) });

/** The store's checkout form from `stores.settings`, every field re-validated. */
export function parseStoreCheckoutForm(settings: unknown): StoreCheckoutForm {
  const raw = (settings as { checkoutForm?: unknown } | null | undefined)?.checkoutForm;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return copyForm(CHECKOUT_FORM_DEFAULTS);
  const value = raw as { version?: unknown; items?: unknown; detailsAfterPayment?: unknown };
  if (value.version !== 2) return readLegacyForm(raw);
  return {
    version: 2,
    items: parseItems(Array.isArray(value.items) ? value.items : []),
    ...(value.detailsAfterPayment === true && { detailsAfterPayment: true as const }),
  };
}

/** A save from the dashboard, cleaned the same way (never trusted as sent). */
export function normalizeCheckoutFormInput(input: unknown): StoreCheckoutForm {
  return parseStoreCheckoutForm({ checkoutForm: input });
}

/** The store's thank-you page settings from `stores.settings`, re-validated. */
export function parseStoreThankYou(settings: unknown): StoreThankYou {
  const raw = (settings as { thankYou?: unknown } | null | undefined)?.thankYou;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ...THANK_YOU_DEFAULTS };
  const value = raw as { message?: unknown; whatsappButton?: unknown; suggestedProducts?: unknown };
  return {
    message: cleanPlainText(value.message, THANK_YOU_MESSAGE_MAX, { multiline: true }),
    whatsappButton: value.whatsappButton === true,
    suggestedProducts: value.suggestedProducts === true,
  };
}

export function normalizeThankYouInput(input: unknown): StoreThankYou {
  return parseStoreThankYou({ thankYou: input });
}

/** Nothing on the thank-you page changes. */
export function isDefaultThankYou(value: StoreThankYou): boolean {
  return !value.message && !value.whatsappButton && !value.suggestedProducts;
}

/** The checkout looks exactly as it does without settings. */
export function isDefaultCheckoutForm(form: StoreCheckoutForm): boolean {
  return (
    form.items.length === CHECKOUT_FORM_DEFAULTS.items.length &&
    form.items.every((item, index) => {
      const base = CHECKOUT_FORM_DEFAULTS.items[index]!;
      return item.key === base.key && item.mode === base.mode && !item.description;
    })
  );
}

export function fieldMode(form: StoreCheckoutForm, key: CheckoutFieldKey): CheckoutFieldMode {
  return form.items.find((item) => item.key === key)?.mode ?? DEFAULT_MODES[key];
}

/**
 * The form a checkout really uses. The governorate comes back whenever the
 * delivery price, the courier or the deposit needs it (`canHideGovernorate`),
 * whatever was saved before that changed. An area can't be asked without it.
 */
export function effectiveCheckoutForm(form: StoreCheckoutForm, options: { canHideGovernorate: boolean }): StoreCheckoutForm {
  const governorateShown = !options.canHideGovernorate || fieldMode(form, "governorate") !== "hidden";
  return {
    ...form,
    items: form.items.map((item) => {
      if (item.key === "governorate") return { ...item, mode: governorateShown ? "required" : "hidden" };
      if (item.key === "area" && !governorateShown) return { ...item, mode: "hidden" };
      return item;
    }),
  };
}

/** The fields the checkout shows, in the seller's order. */
export function visibleCheckoutFields(form: StoreCheckoutForm): CheckoutFormItem[] {
  return form.items.filter((item) => item.mode !== "hidden");
}

/** The shown fields in their two groups: with the address, and below the payment (old forms only). */
export function checkoutFieldGroups(form: StoreCheckoutForm): { main: CheckoutFormItem[]; afterPayment: CheckoutFormItem[] } {
  const shown = visibleCheckoutFields(form);
  if (!form.detailsAfterPayment) return { main: shown, afterPayment: [] };
  const split = shown.findIndex((item) => item.key === "address") + 1;
  return { main: shown.slice(0, split), afterPayment: shown.slice(split) };
}

/** Customer → store WhatsApp message on the thank-you page. */
export const THANK_YOU_WHATSAPP_DEFAULTS = {
  ar: "أهلًا {store}، عملت طلب رقم #{number} وعايز أأكده.",
  en: "Hi {store}, I placed order #{number} and would like to confirm it.",
} as const;

/** wa.me link with the order number, or null when the store has no mobile for WhatsApp. */
export function thankYouWhatsAppUrl(input: {
  storePhone: string | null | undefined;
  storeName: string;
  orderNumber: string;
  locale: string;
}): string | null {
  const phone = normalizeLeadPhone(input.storePhone);
  if (!phone) return null;
  const template = THANK_YOU_WHATSAPP_DEFAULTS[input.locale === "en" ? "en" : "ar"];
  // A function replacer: names may contain "$".
  const message = template.replace(/\{(store|number)\}/g, (_match, key: string) =>
    key === "store" ? input.storeName : input.orderNumber,
  );
  return `https://wa.me/${whatsAppDigits(phone)}?text=${encodeURIComponent(message)}`;
}
