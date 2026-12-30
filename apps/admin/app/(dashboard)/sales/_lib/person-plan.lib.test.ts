import { describe, expect, it } from "vitest";
import { FULL_TIME_RULES, PART_TIME_RULES } from "@workspace/lib/sales";
import type { PersonPage } from "./sales-pages.server";
import { firstMonth, personForm, planTouched, putAwayTemplate } from "./person-plan.lib";

const TEMPLATE = "11111111-1111-4111-8111-111111111111";
type Months = { month: string; rules?: typeof PART_TIME_RULES; salary?: number | null }[];
/** Opened in December 2026. */
const page = (plans: Months, { withPay = true } = {}): PersonPage =>
  ({
    person: { id: "p", name: "Mona Ali", email: "mona@example.test", phone: null, avatarUrl: null, employeeNumber: null, locale: "ar", role: "specialist", status: "invited", managerId: null, employmentType: "part_time", hoursPerDay: 4, joinedOn: "2027-03-01", endedOn: null, referralCode: "E1" },
    running: "2026-12", templates: [], managers: [], periods: [], revision: "r",
    plans: plans.map(({ month, rules = PART_TIME_RULES }) => ({ month, rules, templateId: TEMPLATE, templateName: "Part-time", savedAt: "", savedBy: null })),
    ...(withPay && { pay: { months: plans.map(({ month, salary = 350_000 }) => ({ month, salary, notes: null, reason: null })), last: null, revision: "s" } }),
  }) as unknown as PersonPage;
const asIs = { wantsPlan: true, startsEarlier: false };

describe("somebody who joins on 1 March, opened in December", () => {
  const march = page([{ month: "2027-03" }]);

  it("opens at March, with the plan they have and nothing to save", () => {
    expect(firstMonth(march)).toBe("2027-03");
    const form = personForm(march, firstMonth(march));
    expect(form).toMatchObject({ maxBonus: "1,500", pay: { salary: "3,500" } });
    expect(planTouched(march, firstMonth(march), form, asIs)).toBe(false);
  });

  it("can get another phone number without a plan being saved", () => {
    const form = { ...personForm(march, firstMonth(march)), phone: "01012345678" };
    expect(planTouched(march, firstMonth(march), form, asIs)).toBe(false);
  });

  it("shows the March values in an earlier month, and saves them there only after an edit", () => {
    const form = personForm(march, "2027-01");
    expect(form).toMatchObject({ maxBonus: "1,500", pay: { salary: "3,500" } });
    expect(planTouched(march, "2027-01", form, asIs)).toBe(false);
    expect(planTouched(march, "2027-01", { ...form, maxBonus: "1600" }, asIs)).toBe(true);
    expect(planTouched(march, "2027-01", { ...form, pay: { ...form.pay!, salary: "4000" } }, asIs)).toBe(true);
    // Or when the admin asks for the same values from that month.
    expect(planTouched(march, "2027-01", form, { ...asIs, startsEarlier: true })).toBe(true);
    expect(planTouched(march, "2027-03", form, { ...asIs, startsEarlier: true })).toBe(false);
  });

  it("is the same without pay access", () => {
    const plain = page([{ month: "2027-03" }], { withPay: false });
    expect(planTouched(plain, firstMonth(plain), personForm(plain, firstMonth(plain)), asIs)).toBe(false);
    expect(personForm(plain, "2027-01")).not.toHaveProperty("pay");
  });
});

describe("the month the form starts in", () => {
  it.each([
    ["a plan already running", [{ month: "2026-11" }], "2027-01"],
    ["a first plan this month", [{ month: "2026-12" }], "2027-01"],
    ["a first plan next month", [{ month: "2027-01" }], "2027-01"],
    ["a running plan and a later one", [{ month: "2026-11" }, { month: "2027-04", rules: FULL_TIME_RULES }], "2027-01"],
    ["no plan", [], "2026-12"],
  ])("with %s", (_, plans, month) => expect(firstMonth(page(plans))).toBe(month));
});

describe("what counts as a changed plan", () => {
  it("for somebody without one: turning it on", () => {
    const none = page([]);
    const form = personForm(none, "2026-12");
    expect(planTouched(none, "2026-12", form, { ...asIs, wantsPlan: false })).toBe(false);
    expect(planTouched(none, "2026-12", form, asIs)).toBe(true);
  });
  it("for a plan in force: another value, or a reason", () => {
    const now = page([{ month: "2026-11" }]);
    const form = personForm(now, "2027-01");
    expect(planTouched(now, "2027-01", { ...form, maxBonus: "1500.0" }, asIs)).toBe(false);
    expect(planTouched(now, "2027-01", { ...form, payingTarget: "21" }, asIs)).toBe(true);
    expect(planTouched(now, "2026-12", { ...form, pay: { ...form.pay!, reason: "Raise" } }, asIs)).toBe(true);
  });
});

describe("the template a plan came from", () => {
  const now = page([{ month: "2026-11" }]);
  const withTemplates = (...ids: string[]) => ({ ...now, templates: ids.map((id) => ({ id })) }) as unknown as PersonPage;
  it("still has its name after it was put away, so the form can show and keep it", () => {
    expect(putAwayTemplate(withTemplates("other"), TEMPLATE)).toEqual({ id: TEMPLATE, name: "Part-time" });
    expect(putAwayTemplate(withTemplates("other"), "other")).toBeNull();
    expect(putAwayTemplate(withTemplates(TEMPLATE), TEMPLATE)).toBeNull();
    expect(putAwayTemplate(withTemplates(), null)).toBeNull();
  });
});
