/** Which mistakes of a form are still open while somebody corrects them. */
import { PLAN_FIELDS, isHidden, type FormErrors, type FormField, type SalesForm } from "./sales-form.lib";

const without = (errors: FormErrors, gone: (field: string) => boolean): FormErrors => Object.fromEntries(Object.entries(errors).filter(([field]) => !gone(field)));

/** After an edit of these fields. Turning a target on or off also settles what depends on it. */
export function clearErrors(errors: FormErrors, edited: readonly string[]): FormErrors {
  const gone = new Set(edited);
  if (edited.some((field) => field.endsWith("Weight") || field.endsWith("On"))) gone.add("weights");
  if (gone.has("registeredOn") || gone.has("payingOn")) gone.add("extraKey");
  if (gone.has("registeredOn")) gone.add("payingUnlockMin");
  if (gone.has("payingOn")) gone.add("registeredUnlockMin");
  return without(errors, (field) => gone.has(field));
}

/** Where the focus goes for a mistake: the first of these that is on the page. */
export const focusFields = (field: FormField): FormField[] => (field === "weights" ? ["registeredWeight", "payingWeight", "registeredOn"] : [field]);

const PAY_FIELDS: readonly string[] = ["salary", "notes", "reason"];

/** Only of fields the page shows: nobody can correct another one. */
export const openErrors = (errors: FormErrors, form: SalesForm, shows: { plan: boolean; reason: boolean }): FormErrors =>
  without(errors, (field) => {
    if (field === "reason" && !shows.reason) return true;
    if (!shows.plan && (field === "weights" || PAY_FIELDS.includes(field) || PLAN_FIELDS.includes(field as FormField))) return true;
    return isHidden(form, field as FormField);
  });

/** A refusal about a day shows at the day, unless the dialog asks for none: then it is its general message. */
export const atDay = (error: string, asksDay: boolean): boolean => asksDay && ["future_date", "before_joining", "before_last_day"].includes(error);
