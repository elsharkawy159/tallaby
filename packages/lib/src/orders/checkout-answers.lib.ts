import { normalizeLeadPhone } from "../checkout-leads/checkout-leads.lib";
import {
  CHECKOUT_ANSWER_MAX,
  CHECKOUT_NOTES_MAX,
  CHECKOUT_QUESTION_MAX,
  CUSTOM_FIELD_TYPES,
  cleanPlainText,
  isCustomItem,
  isDefaultCheckoutForm,
  visibleCheckoutFields,
  type CustomFieldType,
  type CustomItem,
  type StoreCheckoutForm,
} from "../stores/checkout-form.lib";

/**
 * What the customer answered on the store's checkout form (ROADMAP.md F-194).
 * Pure, safe on the client. The answers are kept on the order as data,
 * `orders.metadata.checkoutAnswers`, each with the label the customer saw, so
 * changing the form later never changes an old order. Orders from before F-194
 * have their answers inside `orders.notes`.
 */

export type CheckoutAnswerType = CustomFieldType | "phone";
export type CheckoutAnswer = {
  key: string;
  type: CheckoutAnswerType;
  label: string;
  /** A checkbox holds "yes" or "no", a date `YYYY-MM-DD`, everything else what was typed. */
  value: string;
};

/** What the customer typed, by field key (any may be missing). The email is checked apart. */
export type CheckoutAnswersInput = { values?: unknown; notes?: unknown };

export type CheckoutAnswerError = "required" | "phoneInvalid" | "numberInvalid" | "dateInvalid" | "choiceInvalid";

export type CheckoutAnswersResult =
  | { ok: true; notes: string | undefined; answers: CheckoutAnswer[] }
  | { ok: false; key: string; error: CheckoutAnswerError };

/** Both languages: the seller may read either. */
const SECOND_PHONE_LABEL = "رقم تليفون آخر / Second phone";

const NUMBER_RE = /^-?\d{1,15}(?:\.\d{1,6})?$/;
const latinNumber = (text: string) =>
  text.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/٫/g, ".").replace(/[٬,\s]/g, "");

function isRealDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

/** The answer to one of the seller's fields as it is stored, null when it was left empty, or what is wrong with it. */
function readCustomAnswer(item: CustomItem, raw: unknown): { value: string | null } | { error: CheckoutAnswerError } {
  if (item.type === "checkbox") {
    const ticked = raw === true || raw === "yes";
    return ticked || item.mode !== "required" ? { value: ticked ? "yes" : "no" } : { value: null };
  }
  const text = cleanPlainText(raw, CHECKOUT_ANSWER_MAX, { multiline: item.type === "textarea" });
  if (!text) return { value: null };
  if (item.type === "number") {
    const number = latinNumber(text);
    return NUMBER_RE.test(number) ? { value: number } : { error: "numberInvalid" };
  }
  if (item.type === "date") return isRealDate(text) ? { value: text } : { error: "dateInvalid" };
  if (item.type === "select") return item.options.includes(text) ? { value: text } : { error: "choiceInvalid" };
  return { value: text };
}

/**
 * Checks the answers against the store's form (on the server when the order is
 * placed, and in the browser for instant errors). Hidden fields are ignored
 * whatever was sent. With nothing changed on the form the notes pass through
 * exactly as sent.
 */
export function checkCheckoutAnswers(form: StoreCheckoutForm, input: CheckoutAnswersInput): CheckoutAnswersResult {
  if (isDefaultCheckoutForm(form)) {
    return { ok: true, notes: typeof input.notes === "string" ? input.notes : undefined, answers: [] };
  }
  const values = (input.values && typeof input.values === "object" ? input.values : {}) as Record<string, unknown>;
  const answers: CheckoutAnswer[] = [];
  let notes: string | undefined;

  for (const item of visibleCheckoutFields(form)) {
    const required = item.mode === "required";
    if (isCustomItem(item)) {
      const answer = readCustomAnswer(item, values[item.key]);
      if ("error" in answer) return { ok: false, key: item.key, error: answer.error };
      if (answer.value !== null) answers.push({ key: item.key, type: item.type, label: item.label, value: answer.value });
      else if (required) return { ok: false, key: item.key, error: "required" };
    } else if (item.key === "secondPhone") {
      const typed = cleanPlainText(values.secondPhone, 40);
      if (!typed) {
        if (required) return { ok: false, key: item.key, error: "required" };
        continue;
      }
      const phone = normalizeLeadPhone(typed);
      if (!phone) return { ok: false, key: item.key, error: "phoneInvalid" };
      answers.push({ key: item.key, type: "phone", label: SECOND_PHONE_LABEL, value: phone });
    } else if (item.key === "notes") {
      notes = cleanPlainText(input.notes, CHECKOUT_NOTES_MAX, { multiline: true }) || undefined;
      if (!notes && required) return { ok: false, key: item.key, error: "required" };
    }
  }
  return { ok: true, notes, answers };
}

const ANSWER_TYPES: readonly unknown[] = [...CUSTOM_FIELD_TYPES, "phone"];

/** The answers on an order, re-validated; empty for an order without any. */
export function readCheckoutAnswers(metadata: unknown): CheckoutAnswer[] {
  const raw = (metadata as { checkoutAnswers?: unknown } | null | undefined)?.checkoutAnswers;
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry): CheckoutAnswer[] => {
    if (!entry || typeof entry !== "object") return [];
    const { key, type, label, value } = entry as Record<string, unknown>;
    const cleanLabel = cleanPlainText(label, CHECKOUT_QUESTION_MAX);
    const cleanValue = cleanPlainText(value, CHECKOUT_ANSWER_MAX, { multiline: true });
    if (typeof key !== "string" || !ANSWER_TYPES.includes(type) || !cleanLabel || !cleanValue) return [];
    return [{ key, type: type as CheckoutAnswerType, label: cleanLabel, value: cleanValue }];
  });
}

const YES_NO = { ar: { yes: "نعم", no: "لا" }, en: { yes: "Yes", no: "No" } } as const;

/** An answer as people read it: a tick becomes "Yes" or "No". */
export function answerText(answer: CheckoutAnswer, locale: string): string {
  if (answer.type !== "checkbox") return answer.value;
  return YES_NO[locale === "en" ? "en" : "ar"][answer.value === "yes" ? "yes" : "no"];
}

/**
 * The order's note with the answers above it, one line each, for places that
 * have one text box: the courier's note, the delivery app and the API.
 */
export function orderNoteWithAnswers(order: { notes: string | null | undefined; metadata: unknown }, locale = "ar"): string | null {
  const lines = readCheckoutAnswers(order.metadata).map((answer) => `${answer.label}: ${answerText(answer, locale)}`);
  return [lines.join("\n"), order.notes?.trim()].filter(Boolean).join("\n\n") || null;
}
