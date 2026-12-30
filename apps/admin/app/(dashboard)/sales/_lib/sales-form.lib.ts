/**
 * The form of a plan and a person in Admin › Sales team (ROADMAP.md F-202d): what is
 * typed, as text, and back. Browser and server both use it. An empty number is a missing
 * value, never 0, and money goes from text to piastres without fractions in between.
 */
import {
  KPI_KEYS,
  MAX_SALES_AMOUNT_PIASTRES,
  nextMonth,
  payRulesSchema,
  type KpiKey,
  type MonthResult,
  type PayRules,
  type SalesRole,
} from "@workspace/lib/sales";
import { joinSchema } from "@workspace/lib/partners";
import { COPY, ERRORS, MISSING, PROBLEMS, type SalesAnswerCode } from "./sales.copy";

export type EmploymentType = "full_time" | "part_time" | "custom";

/** Only in the form when the server sent it: an admin without pay access has none. */
export type PayForm = { salary: string; notes: string; reason: string };

export type SalesForm = {
  name: string;
  email: string;
  phone: string;
  avatarUrl: string;
  employeeNumber: string;
  locale: "ar" | "en";
  role: SalesRole;
  managerId: string;
  employmentType: EmploymentType;
  hoursPerDay: string;
  joinedOn: string;
  maxBonus: string;
  registeredOn: boolean;
  registeredTarget: string;
  registeredWeight: string;
  registeredUnlockOn: boolean;
  registeredUnlockMin: string;
  payingOn: boolean;
  payingTarget: string;
  payingWeight: string;
  payingUnlockOn: boolean;
  payingUnlockMin: string;
  extraOn: boolean;
  extraKey: KpiKey;
  extraGroupSize: string;
  extraAmount: string;
  extraCap: string;
  prorate: boolean;
  pay?: PayForm;
};

export type FormField = Exclude<keyof SalesForm, "pay"> | keyof PayForm | "weights";
export type FormErrors = Partial<Record<FormField, string>>;

/** In the order of the page: the first one with a mistake gets the focus. */
export const FIELD_ORDER: readonly FormField[] = [
  "name", "email", "phone", "employeeNumber", "avatarUrl", "locale",
  "role", "managerId",
  "employmentType", "hoursPerDay", "joinedOn",
  "registeredOn", "registeredTarget", "payingOn", "payingTarget",
  "maxBonus", "weights", "registeredWeight", "registeredUnlockOn", "registeredUnlockMin", "payingWeight", "payingUnlockOn", "payingUnlockMin",
  "extraOn", "extraKey", "extraGroupSize", "extraAmount", "extraCap", "prorate",
  "salary", "reason", "notes",
];
export const firstError = (errors: FormErrors): FormField | null => FIELD_ORDER.find((field) => errors[field]) ?? null;

export const emptyForm = (joinedOn: string): SalesForm => ({
  name: "", email: "", phone: "", avatarUrl: "", employeeNumber: "", locale: "ar",
  role: "specialist", managerId: "", employmentType: "part_time", hoursPerDay: "", joinedOn,
  maxBonus: "",
  registeredOn: true, registeredTarget: "", registeredWeight: "", registeredUnlockOn: false, registeredUnlockMin: "",
  payingOn: true, payingTarget: "", payingWeight: "", payingUnlockOn: false, payingUnlockMin: "",
  extraOn: false, extraKey: "paying", extraGroupSize: "", extraAmount: "", extraCap: "", prorate: true,
});

// ---------------------------------------------------------------------------
// Numbers
// ---------------------------------------------------------------------------

/** Undefined for an empty field, NaN for text that is no number. A comma only between thousands. */
function readNumber(text: string): string | undefined | null {
  const plain = text
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x660))
    .replace(/٫/g, ".")
    .replace(/٬/g, ",")
    .replace(/\s/g, "");
  if (plain === "") return undefined;
  if (!/^-?(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$/.test(plain)) return null;
  return plain.replace(/,/g, "");
}

export function toCount(text: string): number | undefined {
  const number = readNumber(text);
  if (number === undefined) return undefined;
  // "7.000" is somebody's seven thousand, never 7.
  return number === null || (number.split(".")[1] ?? "").length > 2 ? Number.NaN : Number(number);
}

/** EGP as typed, in piastres. More than 2 decimals, zeros too, give a fraction, which every schema refuses. */
export function toPiastres(text: string): number | undefined {
  const number = readNumber(text);
  if (number === undefined) return undefined;
  if (number === null) return Number.NaN;
  const [whole = "0", decimals = ""] = number.replace("-", "").split(".");
  const piastres = Number(whole) * 100 + Number(decimals.slice(0, 2).padEnd(2, "0")) + (decimals.length > 2 ? 0.5 : 0);
  return number.startsWith("-") ? -piastres : piastres;
}

export const egpText = (piastres: number): string =>
  (piastres / 100).toLocaleString("en-US", { minimumFractionDigits: piastres % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 });
export const egp = (piastres: number): string => `${egpText(piastres)} EGP`;

// ---------------------------------------------------------------------------
// Rules
// ---------------------------------------------------------------------------

const other = (key: KpiKey): KpiKey => (key === "paying" ? "registered" : "paying");
const isOn = (form: SalesForm, key: KpiKey) => form[`${key}On`];

/** The rules as typed. A missing value stays missing, for `payRulesSchema` to refuse. */
export function rulesOf(form: SalesForm): PayRules {
  const rules = {
    maxBonus: toPiastres(form.maxBonus),
    kpis: KPI_KEYS.filter((key) => isOn(form, key)).map((key) => ({
      key,
      target: toCount(form[`${key}Target`]),
      weight: toCount(form[`${key}Weight`]),
      ...(form[`${key}UnlockOn`] && { unlock: { key: other(key), min: toCount(form[`${key}UnlockMin`]) } }),
    })),
    extra: form.extraOn
      ? { key: form.extraKey, groupSize: toCount(form.extraGroupSize), amount: toPiastres(form.extraAmount), cap: toPiastres(form.extraCap) ?? null }
      : null,
    prorate: form.prorate,
  };
  return rules as PayRules;
}

function rulesToForm(rules: PayRules) {
  const kpi = (key: KpiKey) => {
    const found = rules.kpis.find((one) => one.key === key);
    return { on: Boolean(found), target: count(found?.target), weight: count(found?.weight), unlockOn: Boolean(found?.unlock), min: count(found?.unlock?.min) };
  };
  const [registered, paying] = [kpi("registered"), kpi("paying")];
  return {
    maxBonus: egpText(rules.maxBonus),
    registeredOn: registered.on, registeredTarget: registered.target, registeredWeight: registered.weight,
    registeredUnlockOn: registered.unlockOn, registeredUnlockMin: registered.min,
    payingOn: paying.on, payingTarget: paying.target, payingWeight: paying.weight,
    payingUnlockOn: paying.unlockOn, payingUnlockMin: paying.min,
    extraOn: rules.extra !== null,
    extraKey: rules.extra?.key ?? "paying",
    extraGroupSize: count(rules.extra?.groupSize),
    extraAmount: rules.extra ? egpText(rules.extra.amount) : "",
    extraCap: rules.extra?.cap == null ? "" : egpText(rules.extra.cap),
    prorate: rules.prorate,
  } satisfies Partial<SalesForm>;
}
const count = (value: number | undefined) => (value === undefined ? "" : value.toLocaleString("en-US"));

/** The live total; null while a weight is empty or no number. */
export function weightTotal(form: SalesForm): number | null {
  const weights = KPI_KEYS.filter((key) => isOn(form, key)).map((key) => toCount(form[`${key}Weight`]));
  return weights.every((weight) => weight !== undefined && Number.isFinite(weight)) ? weights.reduce<number>((sum, weight) => sum + weight!, 0) : null;
}

type Issue = { code?: string; expected?: unknown; minimum?: unknown; maximum?: unknown; path: PropertyKey[]; message: string };

/** Where a mistake in the rules shows. `keys`: the targets in the order they were sent. */
function fieldAt(path: readonly PropertyKey[], keys: readonly (KpiKey | undefined)[]): FormField | null {
  const [top, second, third] = path;
  if (top === "maxBonus" || top === "prorate") return top;
  if (top === "extra") {
    return second === "groupSize" ? "extraGroupSize" : second === "amount" ? "extraAmount" : second === "cap" ? "extraCap" : "extraKey";
  }
  if (top !== "kpis") return null;
  const key = keys[Number(second)];
  if (second === undefined || !key) return "weights";
  return third === "target" ? `${key}Target` : third === "weight" ? `${key}Weight` : third === "unlock" ? `${key}UnlockMin` : "weights";
}

const MONEY_FIELDS: readonly FormField[] = ["maxBonus", "extraAmount", "extraCap"];

function limitText(field: FormField, limit: number): string {
  if (MONEY_FIELDS.includes(field)) return `${egpText(limit)} EGP`;
  return field.endsWith("Weight") ? `${limit} %` : limit.toLocaleString("en-US");
}

function problemText(issue: Issue, field: FormField, rules: PayRules): string {
  const value = issue.path.reduce<unknown>((at, key) => (at as Record<PropertyKey, unknown> | undefined)?.[key], rules);
  if (issue.code === "custom") {
    if (issue.message === "repeated_kpi") return PROBLEMS.repeatedTarget;
    if (issue.message === "unknown_kpi") return field === "extraKey" ? PROBLEMS.extraOff : PROBLEMS.unlockOff;
    const total = rules.kpis.reduce((sum, kpi) => sum + kpi.weight, 0);
    return Number.isFinite(total) ? PROBLEMS.weights(total) : PROBLEMS.weightsUnknown;
  }
  if (field === "weights") return issue.code === "too_small" ? PROBLEMS.noTargets : PROBLEMS.repeatedTarget;
  if (field === "prorate") return PROBLEMS.prorate;
  if (field === "extraKey" || issue.path.at(-1) === "key") return PROBLEMS.chooseTarget;
  if (issue.code === "too_small" && typeof issue.minimum === "number") return PROBLEMS.min(limitText(field, issue.minimum));
  if (issue.code === "too_big" && typeof issue.maximum === "number") return PROBLEMS.max(limitText(field, issue.maximum));
  if (issue.expected === "int") return MONEY_FIELDS.includes(field) ? PROBLEMS.decimals : PROBLEMS.whole;
  if (value === undefined || field === "extraCap") return MISSING[field] ?? PROBLEMS.notAccepted;
  return PROBLEMS.notANumber;
}

/** A text for each mistake, from its path and code. The schema's own words are never shown. */
export function ruleErrors(issues: readonly unknown[], rules: PayRules): FormErrors {
  const errors: FormErrors = {};
  for (const issue of issues as Issue[]) {
    const field = fieldAt(issue.path, rules.kpis.map((kpi) => kpi.key));
    if (field && !errors[field]) errors[field] = problemText(issue, field, rules);
  }
  return errors;
}

// ---------------------------------------------------------------------------
// The whole form
// ---------------------------------------------------------------------------

export type PersonValues = {
  name: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  employeeNumber: string | null;
  locale: "ar" | "en";
  role: SalesRole;
  managerId: string | null;
  employmentType: EmploymentType;
  hoursPerDay: number;
  joinedOn: string;
};
export type PayValues = { salary: number | null; notes: string | null; reason: string | null };

export type CheckedForm = { ok: true; person?: PersonValues; rules?: PayRules; pay?: PayValues } | { ok: false; errors: FormErrors };

export function hoursError(text: string): string | null {
  const hours = toCount(text);
  if (hours === undefined) return PROBLEMS.hoursPerDay;
  if (Number.isNaN(hours)) return PROBLEMS.notANumber;
  if (hours <= 0 || hours > 24) return PROBLEMS.hoursRange;
  return Number.isInteger(hours * 2) ? null : PROBLEMS.hoursStep;
}

function personErrors(form: SalesForm): FormErrors {
  const errors: FormErrors = {};
  if (!joinSchema.shape.name.safeParse(form.name).success) errors.name = PROBLEMS.name;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = PROBLEMS.email;
  if (form.phone.trim() && !joinSchema.shape.phone.safeParse(form.phone).success) errors.phone = PROBLEMS.phone;
  if (form.avatarUrl.trim() && !/^https:\/\/\S+$/.test(form.avatarUrl.trim())) errors.avatarUrl = PROBLEMS.avatarUrl;
  if (form.employeeNumber.trim().length > 32) errors.employeeNumber = PROBLEMS.employeeNumber;
  const hours = hoursError(form.hoursPerDay);
  if (hours) errors.hoursPerDay = hours;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.joinedOn)) errors.joinedOn = PROBLEMS.joinedOn;
  return errors;
}

/** `null`: fine. An empty salary is "not set", unless one was saved: that is never emptied by accident. */
export function salaryError(text: string, savedSalary: number | null): string | null {
  const salary = toPiastres(text);
  if (salary === undefined) return savedSalary === null ? null : MISSING.salary!;
  if (Number.isNaN(salary)) return PROBLEMS.notANumber;
  if (!Number.isInteger(salary)) return PROBLEMS.decimals;
  if (salary < 0) return PROBLEMS.min("0 EGP");
  return salary > MAX_SALES_AMOUNT_PIASTRES ? PROBLEMS.max(`${egpText(MAX_SALES_AMOUNT_PIASTRES)} EGP`) : null;
}

export function checkForm(
  form: SalesForm,
  { withPerson, withPlan, savedSalary = null, reasonNeeded = false }: { withPerson: boolean; withPlan: boolean; savedSalary?: number | null; reasonNeeded?: boolean },
): CheckedForm {
  const errors: FormErrors = withPerson ? personErrors(form) : {};
  const rules = withPlan ? rulesOf(form) : undefined;
  if (rules) {
    const parsed = payRulesSchema.safeParse(rules);
    if (!parsed.success) Object.assign(errors, ruleErrors(parsed.error.issues, rules));
  }
  const pay = withPlan ? form.pay : undefined;
  if (pay) {
    const salary = salaryError(pay.salary, savedSalary);
    if (salary) errors.salary = salary;
    if (pay.notes.trim().length > 2000) errors.notes = PROBLEMS.notes;
    if (pay.reason.trim().length > 500) errors.reason = PROBLEMS.reason;
    else if (reasonNeeded && !pay.reason.trim()) errors.reason = ERRORS.reason_missing;
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    ...(withPerson && { person: personValues(form) }),
    ...(rules && { rules }),
    ...(pay && { pay: { salary: toPiastres(pay.salary) ?? null, notes: pay.notes.trim() || null, reason: pay.reason.trim() || null } }),
  };
}

function personValues(form: SalesForm): PersonValues {
  return {
    name: joinSchema.shape.name.parse(form.name),
    email: form.email.trim().toLowerCase(),
    phone: form.phone.trim() ? joinSchema.shape.phone.parse(form.phone) : null,
    avatarUrl: form.avatarUrl.trim() || null,
    employeeNumber: form.employeeNumber.trim() || null,
    locale: form.locale,
    role: form.role,
    managerId: form.managerId || null,
    employmentType: form.employmentType,
    hoursPerDay: toCount(form.hoursPerDay)!,
    joinedOn: form.joinedOn,
  };
}

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

/** What a template, or a saved plan, puts in the form. `salary` only when the server sent one. */
export type TemplateValues = { role: SalesRole; employmentType: EmploymentType; hoursPerDay: number; rules: PayRules; salary?: number | null };

/** A template sets the role, type and hours of a new person only: later it is their plan that changes. */
export type FillMode = "new" | "edit";

const WORK_FIELDS = ["role", "employmentType", "hoursPerDay"] as const;
const MONEY_TEXT: readonly FormField[] = [...MONEY_FIELDS, "salary"];

export function fillFrom(form: SalesForm, template: TemplateValues, mode: FillMode): SalesForm {
  return {
    ...form,
    ...(mode === "new" && { role: template.role, employmentType: template.employmentType, hoursPerDay: String(template.hoursPerDay) }),
    ...rulesToForm(template.rules),
    ...(form.pay && template.salary != null && { pay: { ...form.pay, salary: egpText(template.salary) } }),
  };
}

/**
 * A form while templates are chosen. `filled`: the form without what the admin typed since,
 * so what differs is their own work. `salaryFilled`: a template wrote the salary, nobody edited it.
 */
export type FillState = { form: SalesForm; filled: SalesForm; salaryFilled: boolean };

/**
 * Puts a template in the form. `own`: the salary from before any template, saved for the
 * chosen month or empty. A template without a salary puts it back over one that another
 * template filled in, and leaves a typed one, which still counts as typed.
 */
export function chooseTemplate({ form, filled, salaryFilled }: FillState, template: TemplateValues, mode: FillMode, own: string): FillState {
  const next = fillFrom(form, template, mode);
  if (!next.pay) return { form: next, filled: next, salaryFilled: false };
  const fillsSalary = template.salary != null;
  if (!fillsSalary && salaryFilled) next.pay = { ...next.pay, salary: own };
  // A template has no notes: typed ones stay the admin's own work.
  const pay = { ...next.pay, notes: filled.pay?.notes ?? "", salary: fillsSalary ? next.pay.salary : own };
  return { form: next, filled: { ...next, pay }, salaryFilled: fillsSalary };
}

/** Whether something typed would be replaced: by the template `next`, or by the plan of another month (null). */
export function losesEdits({ form, filled }: FillState, next: TemplateValues | null, mode: FillMode): boolean {
  const pay: FormField[] = !form.pay ? [] : next === null ? ["salary", "notes"] : next.salary != null ? ["salary"] : [];
  return !sameFields(form, filled, [...PLAN_FIELDS, ...pay, ...(mode === "new" ? WORK_FIELDS : [])]);
}

const valueOf = (form: SalesForm, field: FormField): unknown =>
  field === "weights" ? undefined : field === "salary" || field === "notes" || field === "reason" ? form.pay?.[field] : form[field];

/** Fields that have no meaning while their switch is off. */
export function isHidden(form: SalesForm, field: FormField): boolean {
  for (const key of KPI_KEYS) {
    if (!field.startsWith(key) || field === `${key}On`) continue;
    return !isOn(form, key) || (field === `${key}UnlockMin` && !form[`${key}UnlockOn`]);
  }
  return field.startsWith("extra") && field !== "extraOn" && !form.extraOn;
}

const TEMPLATE_FIELDS = Object.keys(rulesToForm({ maxBonus: 0, kpis: [], extra: null, prorate: true })) as FormField[];

/** The fields that differ from the template, in page order. "1,500.00" and "1500" are the same. */
export function changedFields(form: SalesForm, template: TemplateValues, mode: FillMode): FormField[] {
  const original = fillFrom(form, template, mode);
  const compared: FormField[] = [...(mode === "new" ? WORK_FIELDS : []), ...TEMPLATE_FIELDS, ...(form.pay && template.salary != null ? (["salary"] as const) : [])];
  const read = (from: SalesForm, field: FormField) => {
    const value = valueOf(from, field);
    if (typeof value !== "string" || field === "role" || field === "employmentType" || field === "extraKey") return value;
    return MONEY_TEXT.includes(field) ? toPiastres(value) : toCount(value);
  };
  return FIELD_ORDER.filter((field) => compared.includes(field) && !(isHidden(form, field) && isHidden(original, field)) && !Object.is(read(form, field), read(original, field)));
}

/** What makes up a plan, without its pay. */
export const PLAN_FIELDS: readonly FormField[] = TEMPLATE_FIELDS;

/** Whether two forms say the same in these fields. Spaces and the way a number is written don't count. */
export function sameFields(a: SalesForm, b: SalesForm, fields: readonly FormField[]): boolean {
  return fields.every((field) => {
    if (isHidden(a, field) && isHidden(b, field)) return true;
    const [one, two] = [valueOf(a, field), valueOf(b, field)];
    if (Object.is(one, two)) return true;
    if (typeof one !== "string" || typeof two !== "string") return false;
    const read = MONEY_TEXT.includes(field) ? toPiastres : NUMBER_FIELD.test(field) ? toCount : (value: string) => value.trim();
    const [first, second] = [read(one), read(two)];
    return Object.is(first, second) && !Number.isNaN(first as number);
  });
}
const NUMBER_FIELD = /(Target|Weight|UnlockMin|GroupSize|hoursPerDay)$/;

/** One field as the template has it. */
export function resetField(form: SalesForm, template: TemplateValues, field: FormField, mode: FillMode): SalesForm {
  const original = fillFrom(form, template, mode);
  if (field === "salary") return { ...form, pay: original.pay };
  return { ...form, [field]: valueOf(original, field) };
}

/** What is wrong with the calculator's days, or null. */
export function daysProblem(days: string, of: string): string | null {
  const [worked, month] = [toCount(days), toCount(of)];
  const isCount = (value: number | undefined): value is number => value !== undefined && Number.isInteger(value) && value >= 0;
  if (!isCount(worked) || !isCount(month)) return COPY.calculator.wholeDays;
  if (month < 1 || month > 31) return COPY.calculator.monthDays;
  return worked > month ? COPY.calculator.fixDays : null;
}

// ---------------------------------------------------------------------------
// Derived values
// ---------------------------------------------------------------------------

export type CalculatorLine = { key: KpiKey | "extra"; label: string; amount: number; progress: string | null; note: string | null };

/** The result line by line, from `calculateMonth`. */
export function calculatorLines(result: MonthResult): CalculatorLine[] {
  const text = COPY.calculator;
  const lines: CalculatorLine[] = result.kpis.map((kpi) => ({
    key: kpi.key,
    label: text.bonus[kpi.key],
    amount: kpi.earned,
    progress: text.done(kpi.done, kpi.target),
    note: kpi.locked ? text.locked(kpi.unlockLeft, other(kpi.key)) : kpi.target === 0 ? text.noTarget : null,
  }));
  const { earned, toNext } = result.extra;
  if (earned > 0 || toNext !== null) lines.push({ key: "extra", label: text.extra, amount: earned, progress: null, note: toNext === null ? text.capped : text.toNext(toNext) });
  return lines;
}

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const monthName = (month: string): string => `${MONTH_NAMES[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
export const monthList = (months: readonly string[]): string => months.map(monthName).join(", ");

/** The months a change can start in: the next six, and more when `until` is later. */
export function monthChoices(running: string, { withRunning, months = 6, until = "" }: { withRunning: boolean; months?: number; until?: string }): { value: string; label: string }[] {
  const choices = withRunning ? [running] : [];
  let month = running;
  for (let i = 0; i < months || month < until; i++) choices.push((month = nextMonth(month)));
  return choices.map((value) => ({ value, label: monthName(value) }));
}

// ---------------------------------------------------------------------------
// Refusals
// ---------------------------------------------------------------------------

const REFUSED_FIELD: Partial<Record<SalesAnswerCode, FormField>> = {
  email_taken: "email",
  employee_number_taken: "employeeNumber",
  manager_invalid: "managerId",
  before_last_day: "joinedOn",
  reason_missing: "reason",
};
const FORM_FIELDS = new Set<string>(FIELD_ORDER);

/** The server's answer in words, at its field where it has one. */
export function refusalOf(answer: { error: SalesAnswerCode; fields?: string[] }, form?: SalesForm): { error: string; fields?: FormErrors } {
  const text = ERRORS[answer.error] ?? ERRORS.failed;
  const field = REFUSED_FIELD[answer.error];
  if (field) return { error: text, fields: { [field]: text } };
  if (answer.error !== "invalid") return { error: text };
  const keys = form ? KPI_KEYS.filter((key) => isOn(form, key)) : KPI_KEYS;
  const fields: FormErrors = {};
  for (const path of answer.fields ?? []) {
    const parts = path.split(".");
    const at = parts.indexOf("rules");
    const last = parts.at(-1)!;
    const found = at >= 0 ? fieldAt(parts.slice(at + 1), keys) : FORM_FIELDS.has(last) ? (last as FormField) : null;
    if (found) fields[found] = PROBLEMS.notAccepted;
  }
  return { error: text, fields };
}
