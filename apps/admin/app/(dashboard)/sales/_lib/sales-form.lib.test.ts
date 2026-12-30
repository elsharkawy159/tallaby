import { describe, expect, it } from "vitest";
import { KPI_KEYS, PART_TIME_RULES, calculateMonth, payRulesSchema, type PayRules } from "@workspace/lib/sales";
import { ERRORS, FIELD_LABELS } from "./sales.copy";
import {
  calculatorLines,
  changedFields,
  chooseTemplate,
  checkForm,
  daysProblem,
  emptyForm,
  fillFrom,
  firstError,
  losesEdits,
  monthChoices,
  monthName,
  refusalOf,
  ruleErrors,
  rulesOf,
  sameFields,
  toCount,
  toPiastres,
  weightTotal,
  type FillState,
  type FormErrors,
  type SalesForm,
} from "./sales-form.lib";

const template = { role: "specialist" as const, employmentType: "part_time" as const, hoursPerDay: 4, rules: PART_TIME_RULES };
const form = (over: Partial<SalesForm> = {}): SalesForm => ({ ...fillFrom({ ...emptyForm("2027-01-10"), name: "Mona Ali", email: "mona@example.test" }, template, "new"), ...over });
const errorsOf = (over: Partial<SalesForm>, options: Partial<Parameters<typeof checkForm>[1]> = {}): FormErrors => {
  const checked = checkForm(form(over), { withPerson: true, withPlan: true, ...options });
  return checked.ok ? {} : checked.errors;
};

describe("amounts and counts as typed", () => {
  it.each([["1500", 150_000], ["1,500.5", 150_050], ["٣٥٠٠", 350_000], [" 0.29 ", 29], ["0", 0], ["98765.43", 9_876_543]])("reads %s", (text, piastres) => expect(toPiastres(text)).toBe(piastres));
  it("takes an empty field for missing, not 0", () => {
    expect(toPiastres("")).toBeUndefined();
    expect(toPiastres("  ")).toBeUndefined();
    expect(errorsOf({ maxBonus: "" })).toEqual({ maxBonus: "Enter the maximum bonus in EGP." });
    expect(errorsOf({ registeredTarget: "" })).toEqual({ registeredTarget: "Enter the target." });
  });
  it("takes text for no number, and never rounds", () => {
    expect(toPiastres("abc")).toBeNaN();
    expect(Number.isInteger(toPiastres("1.005"))).toBe(false);
  });
  it.each(["7.000", "1.500", "7٫000", "12.340"])("refuses %s, and shows how to write thousands", (typed) => {
    expect(errorsOf({ maxBonus: typed })).toEqual({ maxBonus: "Use at most 2 decimals. Write seven thousand as 7,000 or 7000." });
    expect(errorsOf({ pay: { salary: typed, notes: "", reason: "" } })).toEqual({ salary: "Use at most 2 decimals. Write seven thousand as 7,000 or 7000." });
  });
  it("doesn't take 7.000 merchants for 7 either", () => {
    expect(toCount("7.000")).toBeNaN();
    expect(errorsOf({ registeredTarget: "7.000" })).toHaveProperty("registeredTarget");
    expect(toCount("4.50")).toBe(4.5);
  });
});

describe("the plan in the form", () => {
  it("comes back as the same rules", () => {
    expect(rulesOf(form())).toEqual(PART_TIME_RULES);
    const plain: PayRules = { maxBonus: 12_345, kpis: [{ key: "paying", target: 7, weight: 100 }], extra: null, prorate: false };
    expect(rulesOf(fillFrom(form(), { ...template, rules: plain }, "edit"))).toEqual(plain);
    const capped: PayRules = { ...PART_TIME_RULES, extra: { ...PART_TIME_RULES.extra!, cap: 90_000 } };
    expect(rulesOf(fillFrom(form(), { ...template, rules: capped }, "edit"))).toEqual(capped);
  });

  it("weights of 30 and 60 don't save", () => {
    expect(weightTotal(form({ payingWeight: "60" }))).toBe(90);
    expect(errorsOf({ payingWeight: "60" })).toEqual({ weights: "Weights must add up to 100 %. Now they add up to 90 %." });
  });
  it("counts only the targets that are on, and has no total while one is empty", () => {
    expect(weightTotal(form({ registeredOn: false }))).toBe(70);
    expect(weightTotal(form({ payingWeight: "" }))).toBeNull();
  });
});

/** Rules with one mistake each: all the schema can find, and the field that shows it. */
const good = structuredClone(PART_TIME_RULES);
const kpis = (first: object, second: object = {}) => ({ ...good, kpis: [{ ...good.kpis[0], ...first }, { ...good.kpis[1], ...second }] });
const extra = (over: object) => ({ ...good, extra: { ...good.extra, ...over } });
const MISTAKES: [string, unknown, string, RegExp][] = [
  ["no maximum", { ...good, maxBonus: undefined }, "maxBonus", /^Enter the maximum bonus in EGP\.$/],
  ["a maximum in fractions of a piastre", { ...good, maxBonus: 1.5 }, "maxBonus", /at most 2 decimals/],
  ["a maximum below 0", { ...good, maxBonus: -1 }, "maxBonus", /can't be below 0 EGP/],
  ["a maximum too high", { ...good, maxBonus: 100_000_001 }, "maxBonus", /can't be above 1,000,000 EGP/],
  ["no target", kpis({ target: undefined }), "registeredTarget", /^Enter the target\.$/],
  ["half a target", kpis({}, { target: 2.5 }), "payingTarget", /whole number/],
  ["a target below 0", kpis({ target: -1 }), "registeredTarget", /can't be below 0/],
  ["a target too high", kpis({ target: 100_001 }), "registeredTarget", /can't be above 100,000/],
  ["no weight", kpis({ weight: undefined }), "registeredWeight", /^Enter the weight\.$/],
  ["half a weight", kpis({ weight: 29.5 }, { weight: 70.5 }), "registeredWeight", /whole number/],
  ["a weight below 0", kpis({ weight: -10 }, { weight: 100 }), "registeredWeight", /can't be below 0 %/],
  ["a weight above 100", kpis({ weight: 0 }, { weight: 101 }), "payingWeight", /can't be above 100 %/],
  ["weights of 90", kpis({}, { weight: 60 }), "weights", /must add up to 100 %/],
  ["no unlock number", kpis({ unlock: { key: "paying", min: undefined } }), "registeredUnlockMin", /^Enter how many are needed first\.$/],
  ["half an unlock", kpis({ unlock: { key: "paying", min: 1.5 } }), "registeredUnlockMin", /whole number/],
  ["an unlock below 0", kpis({ unlock: { key: "paying", min: -1 } }), "registeredUnlockMin", /can't be below 0/],
  ["an unlock too high", kpis({ unlock: { key: "paying", min: 100_001 } }), "registeredUnlockMin", /can't be above 100,000/],
  ["an unlock by a target that is off", { ...good, kpis: [{ ...good.kpis[0], weight: 100 }], extra: null }, "registeredUnlockMin", /is off/],
  ["an unlock by something unknown", kpis({ unlock: { key: "visits", min: 1 } }), "registeredUnlockMin", /Choose/],
  ["no targets", { ...good, kpis: [], extra: null }, "weights", /at least one target/],
  ["three targets", { ...good, kpis: [good.kpis[0], good.kpis[1], good.kpis[1]] }, "weights", /only once/],
  ["the same target twice", { ...good, kpis: [good.kpis[1], { ...good.kpis[1], weight: 30 }] }, "weights", /only once/],
  ["no group size", extra({ groupSize: undefined }), "extraGroupSize", /^Enter the group size\.$/],
  ["half a group", extra({ groupSize: 2.5 }), "extraGroupSize", /whole number/],
  ["a group of 0", extra({ groupSize: 0 }), "extraGroupSize", /can't be below 1/],
  ["a group too big", extra({ groupSize: 100_001 }), "extraGroupSize", /can't be above 100,000/],
  ["no extra amount", extra({ amount: undefined }), "extraAmount", /^Enter the extra bonus in EGP\.$/],
  ["an extra in fractions of a piastre", extra({ amount: 1.5 }), "extraAmount", /at most 2 decimals/],
  ["an extra of 0", extra({ amount: 0 }), "extraAmount", /can't be below 0\.01 EGP/],
  ["an extra too high", extra({ amount: 100_000_001 }), "extraAmount", /can't be above 1,000,000 EGP/],
  ["a limit in fractions of a piastre", extra({ cap: 0.5 }), "extraCap", /at most 2 decimals/],
  ["a limit that is no number", extra({ cap: undefined }), "extraCap", /^Enter the limit in EGP, or leave it empty\.$/],
  ["a limit below 0", extra({ cap: -1 }), "extraCap", /can't be below 0 EGP/],
  ["a limit too high", extra({ cap: 100_000_001 }), "extraCap", /can't be above 1,000,000 EGP/],
  ["an extra for a target that is off", { ...good, kpis: [{ key: "registered", target: 1, weight: 100 }] }, "extraKey", /is off/],
  ["an extra for something unknown", extra({ key: "visits" }), "extraKey", /Choose/],
  ["no answer about part months", { ...good, prorate: undefined }, "prorate", /Choose/],
];

describe("every mistake the rules can have", () => {
  it.each(MISTAKES)("%s has its own words, at its field", (_, rules, field, words) => {
    const parsed = payRulesSchema.safeParse(rules);
    expect(parsed.success).toBe(false);
    const errors = ruleErrors(parsed.error!.issues, rules as PayRules);
    expect(errors[field as keyof FormErrors]).toMatch(words);
    // Not the schema's own English, and nothing in piastres.
    for (const issue of parsed.error!.issues) expect(Object.values(errors)).not.toContain(issue.message);
    expect(Object.values(errors).join(" ")).not.toMatch(/invalid|piastre|100,?000,?000|expected|Too (big|small)|_/i);
  });
});

describe("the person", () => {
  it("names what is missing or wrong, first field first", () => {
    const errors = errorsOf({ name: " ", email: "mona@", phone: "123", hoursPerDay: "", joinedOn: "", avatarUrl: "http://x.test/a.png" });
    expect(Object.keys(errors).sort()).toEqual(["avatarUrl", "email", "hoursPerDay", "joinedOn", "name", "phone"]);
    expect(firstError(errors)).toBe("name");
    expect(errorsOf({ hoursPerDay: "4.25" })).toEqual({ hoursPerDay: "Use whole or half hours, like 4 or 4.5." });
    expect(errorsOf({ hoursPerDay: "25" })).toHaveProperty("hoursPerDay");
  });
  it("sends clean values, and nothing for an empty optional field", () => {
    const checked = checkForm(form({ email: " Mona@Example.test ", phone: "+20 101 234 5678" }), { withPerson: true, withPlan: true });
    expect(checked).toMatchObject({ ok: true, person: { email: "mona@example.test", phone: "01012345678", hoursPerDay: 4, employeeNumber: null, managerId: null, avatarUrl: null } });
  });
});

describe("the salary", () => {
  it("is in the answer only when the form has one", () => {
    const without = checkForm(form(), { withPerson: true, withPlan: true });
    expect(JSON.stringify(without)).not.toMatch(/salary|notes|reason/i);
    expect(checkForm(form({ pay: { salary: "3,500", notes: " Evenings ", reason: "" } }), { withPerson: true, withPlan: true })).toMatchObject({ ok: true, pay: { salary: 350_000, notes: "Evenings", reason: null } });
  });
  it("empty means not set, but a set one is never emptied by accident", () => {
    const pay = { salary: "", notes: "", reason: "" };
    expect(checkForm(form({ pay }), { withPerson: true, withPlan: true })).toMatchObject({ ok: true, pay: { salary: null } });
    expect(errorsOf({ pay }, { savedSalary: 350_000 })).toEqual({ salary: "Enter the salary in EGP." });
    expect(errorsOf({ pay: { ...pay, salary: "1.234" } })).toEqual({ salary: expect.stringMatching(/at most 2 decimals/) });
    expect(errorsOf({ pay: { ...pay, salary: "-1" } })).toHaveProperty("salary");
    expect(errorsOf({ pay: { ...pay, salary: "1000001" } })).toHaveProperty("salary");
  });
  it("needs a reason in the running month", () => {
    const pay = { salary: "1", notes: "", reason: "" };
    expect(errorsOf({ pay }, { reasonNeeded: true })).toEqual({ reason: ERRORS.reason_missing });
    expect(errorsOf({ pay: { ...pay, reason: "Raise" } }, { reasonNeeded: true })).toEqual({});
  });
});

describe("templates", () => {
  it("mark the fields that differ, by value and not by how they are written", () => {
    expect(changedFields(form(), template, "new")).toEqual([]);
    expect(changedFields(form({ maxBonus: "1,500.00" }), template, "new")).toEqual([]);
    expect(changedFields(form({ maxBonus: "1600", payingTarget: "", hoursPerDay: "6" }), template, "new")).toEqual(["hoursPerDay", "payingTarget", "maxBonus"]);
  });
  it("change the person's role, hours and type only for a new person", () => {
    const manager = { ...template, role: "manager" as const, hoursPerDay: 8 };
    expect(fillFrom(form(), manager, "new")).toMatchObject({ role: "manager", hoursPerDay: "8" });
    expect(fillFrom(form(), manager, "edit")).toMatchObject({ role: "specialist", hoursPerDay: "4" });
    expect(changedFields(form(), manager, "edit")).toEqual([]);
  });
  it("bring their salary only when the server sent it", () => {
    const pay = { salary: "9", notes: "Keep", reason: "" };
    expect(fillFrom(form({ pay }), { ...template, salary: 350_000 }, "new").pay).toEqual({ salary: "3,500", notes: "Keep", reason: "" });
    expect(fillFrom(form({ pay }), { ...template, salary: null }, "new").pay).toEqual(pay);
    expect(fillFrom(form(), template, "new")).not.toHaveProperty("pay");
    expect(changedFields(form({ pay }), { ...template, salary: 350_000 }, "new")).toEqual(["salary"]);
  });
  describe("choosing templates one after another", () => {
    const [paid, less, unpaid] = [{ ...template, salary: 700_000 }, { ...template, salary: 550_000 }, { ...template, salary: null }];
    const start = (salary: string): FillState => {
      const opened = form({ pay: { salary, notes: "Keep", reason: "" } });
      return { form: opened, filled: opened, salaryFilled: false };
    };
    const type = (state: FillState, salary: string): FillState => ({ ...state, form: { ...state.form, pay: { ...state.form.pay!, salary } }, salaryFilled: false });
    const choose = (state: FillState, mode: "new" | "edit", own: string, ...templates: (typeof template & { salary: number | null })[]) =>
      templates.reduce((now, next) => chooseTemplate(now, next, mode, own), state);

    it.each([["new", ""], ["edit", "5,000"]] as const)("%s: one without a salary puts back what was there before any template", (mode, own) => {
      expect(choose(start(own), mode, own, paid).form.pay!.salary).toBe("7,000");
      expect(choose(start(own), mode, own, paid, unpaid).form.pay).toEqual({ salary: own, notes: "Keep", reason: "" });
      expect(choose(start(own), mode, own, paid, less, unpaid).form.pay!.salary).toBe(own);
      expect(choose(start(own), mode, own, unpaid, unpaid).form.pay!.salary).toBe(own);
    });
    it("puts back the saved salary of the month that is chosen by then", () => {
      expect(chooseTemplate(choose(start("5,000"), "edit", "5,000", paid), unpaid, "edit", "6,000").form.pay!.salary).toBe("6,000");
    });
    it.each([["new", ""], ["edit", "5,000"]] as const)("%s: a typed salary stays, even one like the template's", (mode, own) => {
      for (const typed of ["8000", "7000"]) {
        expect(choose(type(start(own), typed), mode, own, unpaid).form.pay!.salary).toBe(typed);
        expect(choose(type(choose(start(own), mode, own, paid), typed), mode, own, unpaid).form.pay!.salary).toBe(typed);
      }
    });
    it.each([["new", ""], ["edit", "5,000"]] as const)("%s: asks before a typed salary is replaced, also after it survived a template", (mode, own) => {
      const typed = type(start(own), "8000");
      expect(losesEdits(typed, paid, mode)).toBe(true);
      expect(losesEdits(choose(typed, mode, own, unpaid), paid, mode)).toBe(true);
      expect(losesEdits(choose(typed, mode, own, unpaid, unpaid), paid, mode)).toBe(true);
      // Another month replaces it too. A template without a salary doesn't.
      expect(losesEdits(choose(typed, mode, own, unpaid), null, mode)).toBe(true);
      expect(losesEdits(typed, unpaid, mode)).toBe(false);
      expect(losesEdits(choose(start(own), mode, own, paid), less, mode)).toBe(false);
    });
    it("asks about typed notes only before another month, which replaces them", () => {
      const state = start("");
      const typed = { ...state, form: { ...state.form, pay: { ...state.form.pay!, notes: "New" } } };
      expect(losesEdits(typed, paid, "new")).toBe(false);
      expect(losesEdits(choose(typed, "new", "", paid), null, "new")).toBe(true);
    });
    it("has no salary at all without pay access", () => {
      const plain: FillState = { form: form(), filled: form(), salaryFilled: false };
      const after = chooseTemplate(chooseTemplate(plain, template, "edit", ""), template, "edit", "");
      expect(after.salaryFilled).toBe(false);
      expect(JSON.stringify(after)).not.toMatch(/"(?:pay|salary)"/);
      expect(losesEdits({ ...after, form: { ...after.form, maxBonus: "9" } }, template, "edit")).toBe(true);
    });
  });
});

describe("what counts as a change", () => {
  it("is another value, not another way to write it", () => {
    expect(sameFields(form(), form({ maxBonus: "1500.0", name: " Mona Ali " }), ["maxBonus", "name"])).toBe(true);
    expect(sameFields(form(), form({ maxBonus: "" }), ["maxBonus"])).toBe(false);
    expect(sameFields(form(), form({ maxBonus: "abc" }), ["maxBonus"])).toBe(false);
    expect(sameFields(form({ extraOn: false }), form({ extraOn: false, extraAmount: "9" }), ["extraAmount"])).toBe(true);
    expect(sameFields(form({ pay: { salary: "3,500", notes: "", reason: "" } }), form({ pay: { salary: "3500", notes: "", reason: "" } }), ["salary"])).toBe(true);
  });
});

describe("the calculator", () => {
  it("shows 450, 1,050 and 600 for 60 and 30 in the part-time template", () => {
    const lines = calculatorLines(calculateMonth(PART_TIME_RULES, { registered: 60, paying: 30 }));
    expect(lines.map((line) => line.amount)).toEqual([45_000, 105_000, 60_000]);
  });
  it("says what is still missing to unlock, and to the next extra", () => {
    const lines = calculatorLines(calculateMonth(PART_TIME_RULES, { registered: 60, paying: 8 }));
    expect(lines[0]!.note).toBe("Locked: 2 more paying merchants needed first.");
    expect(calculatorLines(calculateMonth(PART_TIME_RULES, { registered: 60, paying: 22 }))[2]!.note).toBe("3 more for the next extra bonus.");
  });
});

describe("the days of the calculator", () => {
  it.each([["", "30"], ["15", ""], ["abc", "30"], ["1.5", "30"], ["-1", "30"]])("%j of %j is no number of days", (days, of) => expect(daysProblem(days, of)).toBe("Enter both days as whole numbers."));
  it.each([["1", "0"], ["1", "32"]])("%s of %s is no month", (days, of) => expect(daysProblem(days, of)).toBe("A month has 1 to 31 days."));
  it("says when more was worked than there is", () => {
    expect(daysProblem("31", "30")).toBe("The days worked can't be more than the days in the month.");
    expect(daysProblem("0", "30")).toBeNull();
    expect(daysProblem("30", "30")).toBeNull();
  });
});

describe("months and refusals", () => {
  it("offers the running month only when it can be chosen", () => {
    expect(monthChoices("2026-12", { withRunning: false })[0]).toEqual({ value: "2027-01", label: "January 2027" });
    expect(monthChoices("2026-12", { withRunning: true })[0]!.value).toBe("2026-12");
    expect(monthName("2027-02")).toBe("February 2027");
  });
  it("reaches as far as the first plan of a later starter", () => {
    const months = monthChoices("2026-12", { withRunning: false, until: "2027-09" }).map((choice) => choice.value);
    expect([months.at(0), months.at(-1), months.length]).toEqual(["2027-01", "2027-09", 9]);
    expect(monthChoices("2026-12", { withRunning: false, until: "2027-01" })).toHaveLength(6);
  });
  it("puts a refusal at its field, in its own words", () => {
    expect(refusalOf({ error: "email_taken" })).toEqual({ error: ERRORS.email_taken, fields: { email: ERRORS.email_taken } });
    expect(refusalOf({ error: "changed" })).toEqual({ error: ERRORS.changed });
    expect(refusalOf({ error: "invalid", fields: ["plan.rules.kpis.1.target", "phone", "salary"] }).fields).toEqual({
      payingTarget: expect.any(String),
      phone: expect.any(String),
      salary: expect.any(String),
    });
  });
  it("has different words for every code, short and without a code in them", () => {
    const texts = Object.values(ERRORS);
    expect(new Set(texts).size).toBe(texts.length);
    for (const text of texts) expect(text).toMatch(/^[A-Z][^_]+\.$/);
  });
  it("has a label for every target", () => {
    for (const key of KPI_KEYS) expect(FIELD_LABELS[`${key}Target`]).toEqual(expect.any(String));
  });
});
