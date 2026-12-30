/**
 * Which plan the form of one person shows and saves (ROADMAP.md F-202d): the month it
 * starts in, whether the plan counts as changed, and what a save sends and says.
 */
import { nextMonth } from "@workspace/lib/sales";
import type { PersonPage } from "./sales-pages.server";
import { PLAN_FIELDS, egpText, emptyForm, fillFrom, monthList, monthName, sameFields, type FormField, type PersonValues, type SalesForm, type TemplateValues } from "./sales-form.lib";
import { COPY } from "./sales.copy";

export type ShownPlan = TemplateValues & { templateId: string | null; notes: string };
type Plan = PersonPage["plans"][number];

function shown(page: PersonPage, plan: Plan | undefined): ShownPlan | null {
  if (!plan) return null;
  const pay = page.pay?.months.find((row) => row.month === plan.month);
  const { role, employmentType, hoursPerDay } = page.person;
  return { role, employmentType, hoursPerDay, rules: plan.rules, templateId: plan.templateId, notes: pay?.notes ?? "", ...(page.pay && { salary: pay?.salary ?? null }) };
}

/** The plan in force in a month. Null before the first one. */
export const planAt = (page: PersonPage, month: string): ShownPlan | null => shown(page, page.plans.findLast((plan) => plan.month <= month));

/** What the form shows for a month: the plan in force, or before the first plan that first one. */
export const planShown = (page: PersonPage, month: string): ShownPlan | null => planAt(page, month) ?? shown(page, page.plans[0]);

/** The person's own fields: they count from no month. */
export const PERSON_KEYS = ["name", "email", "phone", "avatarUrl", "employeeNumber", "locale", "role", "managerId", "employmentType", "hoursPerDay", "joinedOn"] as const satisfies readonly (keyof PersonValues)[];

export function personForm(page: PersonPage, month: string): SalesForm {
  const { person } = page;
  const plan = planShown(page, month);
  const form: SalesForm = {
    ...emptyForm(person.joinedOn),
    name: person.name,
    email: person.email,
    phone: person.phone ?? "",
    avatarUrl: person.avatarUrl ?? "",
    employeeNumber: person.employeeNumber ?? "",
    locale: person.locale,
    role: person.role,
    managerId: person.managerId ?? "",
    employmentType: person.employmentType,
    hoursPerDay: String(person.hoursPerDay),
    ...(page.pay && { pay: { salary: plan?.salary == null ? "" : egpText(plan.salary), notes: plan?.notes ?? "", reason: "" } }),
  };
  return plan ? fillFrom(form, plan, "edit") : form;
}

export const planFieldsOf = (form: SalesForm): readonly FormField[] => (form.pay ? [...PLAN_FIELDS, "salary", "notes"] : PLAN_FIELDS);

/**
 * The month the form opens in. Somebody without a plan can start now; a running plan
 * changes from next month, and one that starts later from its own first month.
 */
export function firstMonth(page: PersonPage): string {
  const first = page.plans[0];
  if (!first) return page.running;
  const next = nextMonth(page.running);
  return first.month > next ? first.month : next;
}

/**
 * Whether a save writes a plan for the month. `wantsPlan`: the switch of somebody without
 * a plan. `startsEarlier`: the first plan as it is, but from this earlier month.
 */
export function planTouched(page: PersonPage, month: string, form: SalesForm, { wantsPlan, startsEarlier }: { wantsPlan: boolean; startsEarlier: boolean }): boolean {
  if (page.plans.length === 0) return wantsPlan;
  if (startsEarlier && !planAt(page, month)) return true;
  return !sameFields(form, personForm(page, month), planFieldsOf(form)) || Boolean(form.pay?.reason.trim());
}

/** The template a plan came from when it can't be chosen any more: the plan keeps it until another is chosen. */
export function putAwayTemplate(page: Pick<PersonPage, "templates" | "plans">, templateId: string | null): { id: string; name: string } | null {
  if (templateId === null || page.templates.some((one) => one.id === templateId)) return null;
  const name = page.plans.find((plan) => plan.templateId === templateId)?.templateName;
  return name ? { id: templateId, name } : null;
}

/** Only what changed, so an old value never comes back over somebody else's. */
export function personPatch(page: PersonPage, person: PersonValues): Partial<PersonValues> | undefined {
  const changed = PERSON_KEYS.filter((key) => person[key] !== page.person[key]);
  return changed.length ? Object.fromEntries(changed.map((key) => [key, person[key]])) : undefined;
}

/** Where the plan of a new person starts: the month they join, or the running one. */
export const newPlanMonth = (joinedOn: string, running: string): string => (/^\d{4}-\d{2}/.test(joinedOn) && joinedOn.slice(0, 7) > running ? joinedOn.slice(0, 7) : running);

export const keepsRules = (months: readonly string[]): string => (months.length === 1 ? COPY.person.keepsRules(monthList(months)) : COPY.person.keepsRulesMany(monthList(months)));

/** What a save did: the month it counts from, the salary months, and what stays. */
export function savedLines({ plan, salaryMonths }: { plan: { month: string; laterMonths: string[] } | null; salaryMonths?: string[] }): string[] {
  const text = COPY.person;
  return [
    text.saved,
    ...(plan ? [text.savedPlan(monthName(plan.month))] : []),
    ...(salaryMonths ? [salaryMonths.length ? text.savedSalary(monthList(salaryMonths)) : text.salaryKept] : []),
    ...(plan?.laterMonths.length ? [keepsRules(plan.laterMonths)] : []),
    ...(plan?.laterMonths.some((month) => salaryMonths && salaryMonths.length > 0 && !salaryMonths.includes(month)) ? [text.keepsSalary] : []),
  ];
}
