import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import { ownMonth, PART_TIME_RULES, type MonthRecord, type PayRules } from "@workspace/lib/sales";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import { bonusLines, bonusOf, hasTarget, nextStep, type Say } from "./performance.lib";

/** Months as the server makes them, so each sentence is held against a plan Admin can save. */
const say = (locale: "ar" | "en") => createTranslator({ locale, messages: (locale === "ar" ? ar : en) as never, namespace: "team.performance" as never }) as unknown as Say;
const c = (registered: number, paying: number) => ({ registered, paying });
const month = (all: ReturnType<typeof c>, rules: PayRules | null = PART_TIME_RULES, values: Partial<MonthRecord> = {}) =>
  ownMonth({ month: "2026-12", periods: [{ joinedOn: "2026-01-01", endedOn: null }], rules, all, approved: all, paidSince: 0, ...values });
const step = (...of: Parameters<typeof month>) => nextStep(month(...of), say("en"), "en");
const [registered, paying] = PART_TIME_RULES.kpis as [PayRules["kpis"][number], PayRules["kpis"][number]];
const plain: PayRules = { ...PART_TIME_RULES, extra: null, kpis: [{ ...registered, unlock: undefined }, paying] };

describe("the next step", () => {
  it("is what opens a bonus first", () => {
    expect(step(c(12, 7))).toBe("3 more paying merchants to open the registration bonus.");
    expect(step(c(12, 9))).toBe("1 more paying merchant to open the registration bonus.");
    expect(nextStep(month(c(12, 7)), say("ar"), "ar")).toBe("يتبقى 3 تجار يدفعون لتُفتح مكافأة التسجيلات.");
  });

  it("names the payment bonus when registrations open it", () => {
    const rules: PayRules = { ...PART_TIME_RULES, kpis: [{ ...registered, unlock: undefined }, { ...paying, unlock: { key: "registered", min: 30 } }] };
    expect(step(c(28, 20), rules)).toBe("2 more registrations to open the paying merchants bonus.");
  });

  it("with two closed bonuses names the nearer one, and then the other", () => {
    const rules: PayRules = { ...PART_TIME_RULES, kpis: [registered, { ...paying, unlock: { key: "registered", min: 30 } }] };
    expect(step(c(28, 1), rules)).toBe("2 more registrations to open the paying merchants bonus.");
    expect(step(c(30, 1), rules)).toBe("9 more paying merchants to open the registration bonus.");
  });

  it("a bonus opened by its own count", () => {
    const rules: PayRules = { ...PART_TIME_RULES, kpis: [{ ...registered, unlock: { key: "registered", min: 5 } }, paying] };
    expect(step(c(4, 0), rules)).toBe("1 more registration to open the registration bonus.");
  });

  it("is the next extra once everything is open, on the count that brings it", () => {
    expect(step(c(50, 23))).toBe("2 more paying merchants for an extra EGP 300.");
    expect(step(c(50, 12))).toBe("13 more paying merchants for an extra EGP 300.");
    expect(step(c(52, 12), { ...PART_TIME_RULES, extra: { ...PART_TIME_RULES.extra!, key: "registered" } })).toBe("3 more registrations for an extra EGP 300.");
    expect(nextStep(month(c(50, 23)), say("ar"), "ar")).toBe("يتبقى تاجران يدفعان لتحصل على مبلغ إضافي قدره 300 جنيه.");
  });

  it("tells what the cap leaves, and nothing of an extra once it is reached", () => {
    const rules: PayRules = { ...PART_TIME_RULES, extra: { ...PART_TIME_RULES.extra!, cap: 50_000 } };
    expect(step(c(50, 25), rules)).toBe("5 more paying merchants for an extra EGP 200.");
    expect(step(c(50, 30), rules)).toBe("You reached your target for this month.");
    expect(step(c(49, 30), rules)).toBe("1 more registration to reach your target.");
  });

  it("without an extra is what is left to the targets", () => {
    expect(step(c(49, 17), plain)).toBe("1 more registration and 3 more paying merchants to reach your targets.");
    expect(step(c(50, 17), plain)).toBe("3 more paying merchants to reach your target.");
    expect(step(c(50, 20), plain)).toBe("You reached your target for this month.");
  });

  it("says nothing of a count without a target, and nothing at all without any", () => {
    expect(step(c(3, 17), { ...plain, kpis: [{ ...paying, weight: 100 }] })).toBe("3 more paying merchants to reach your target.");
    expect(step(c(3, 17), null)).toBeNull();
    const none: PayRules = { ...PART_TIME_RULES, kpis: PART_TIME_RULES.kpis.map((kpi) => ({ ...kpi, target: 0 })) };
    expect(step(c(3, 17), none)).toBeNull();
    expect([hasTarget(month(c(0, 0), none)), hasTarget(month(c(0, 0), null)), hasTarget(month(c(0, 0), { ...plain, kpis: [{ ...paying, weight: 100 }] }))]).toEqual([false, false, true]);
  });
});

describe("how a month's bonus came about", () => {
  const lines = (...of: Parameters<typeof month>) => bonusLines(month(...of), say("en"), "en");

  it("below the targets, with a closed bonus", () => {
    expect(lines(c(40, 9))).toEqual([
      "Registrations: 40 of 50. This bonus opens at 10 paying merchants. The month has 9, so it stays at EGP 0.",
      "Paying merchants: 9 of 20. That brings EGP 472.50 of the EGP 1,050 for the whole target.",
    ]);
  });

  it("the owner's example, with payments that wait", () => {
    expect(lines(c(60, 30), PART_TIME_RULES, { approved: c(60, 18) })).toEqual([
      "Registrations: 60 of 50. The target is reached, so the bonus is the full EGP 450.",
      "Paying merchants: 30 of 20. The target is reached, so the bonus is the full EGP 1,050.",
      "Extra for going above the target: EGP 600.",
      "Of all this, EGP 705 is waiting to be approved and EGP 1,395 is approved.",
    ]);
  });

  it("a count without a target, and a target without a bonus", () => {
    expect(lines(c(3, 20), { ...plain, kpis: [{ ...paying, weight: 100 }] })[0]).toBe("Registrations: 3. There is no target, so there is no bonus for it.");
    expect(lines(c(3, 20), { ...plain, kpis: [{ ...registered, weight: 0, unlock: undefined }, { ...paying, weight: 100 }] })[0]).toBe("Registrations: 3 of 50. No bonus is tied to this target.");
  });

  it("a month that started late says why its targets are lower, and only when they are", () => {
    const late = { periods: [{ joinedOn: "2026-12-20", endedOn: null }] };
    const why = /^The month covers only your days on the team: 12 of 31\./;
    expect(lines(c(1, 1), PART_TIME_RULES, late)[0]).toMatch(why);
    expect(lines(c(1, 1), { ...PART_TIME_RULES, prorate: false }, late).join("\n")).not.toMatch(/days on the team/);
  });

  const joined = (day: string) => ({ periods: [{ joinedOn: `2026-12-${day}`, endedOn: null }] });
  const targets = (first: number, second: number): PayRules => ({ ...PART_TIME_RULES, extra: null, kpis: [{ ...registered, target: first, unlock: undefined }, { ...paying, target: second }] });

  it("joined on the 20th, both targets reached: the bonus is lower too, and that comes first", () => {
    expect(lines(c(20, 8), PART_TIME_RULES, joined("20"))).toEqual([
      "The month covers only your days on the team: 12 of 31. Lower than in a full month: the registrations target, the paying merchants target, the bonus for the targets and the number that opens a bonus.",
      "Registrations: 20 of 20. The target is reached, so the bonus is the full EGP 174.19.",
      "Paying merchants: 8 of 8. The target is reached, so the bonus is the full EGP 406.45.",
    ]);
  });

  it("joined on the 2nd with targets that stay whole: only the bonus is lower", () => {
    const [why, first] = lines(c(10, 5), targets(10, 5), joined("02"));
    expect(why).toBe("The month covers only your days on the team: 30 of 31. Lower than in a full month: the bonus for the targets.");
    expect(first).toBe("Registrations: 10 of 10. The target is reached, so the bonus is the full EGP 435.48.");
    expect(bonusLines(month(c(10, 5), targets(10, 5), joined("02")), say("ar"), "ar")[0]).toBe("يغطي الشهر أيام عملك مع الفريق فقط: 30 من 31 يومًا. ما يقل عن الشهر الكامل: مكافأة الأهداف.");
  });

  it("names only the target that is lower", () => {
    expect(lines(c(1, 1), targets(50, 5), joined("02"))[0]).toBe("The month covers only your days on the team: 30 of 31. Lower than in a full month: the registrations target and the bonus for the targets.");
  });

  it("has none without a plan", () => {
    expect(lines(c(1, 1), null)).toEqual([]);
  });

  it("reads in Arabic", () => {
    expect(bonusLines(month(c(40, 9)), say("ar"), "ar")).toEqual([
      "التسجيلات: 40 من 50. تُفتح هذه المكافأة عند الوصول إلى 10 تجار يدفعون، والعدد 9، لذلك تبقى 0 جنيه.",
      "التجار الذين دفعوا: 9 من 20. يقابل ذلك 472.50 جنيه من أصل 1,050 جنيه لكامل الهدف.",
    ]);
  });
});

it("a count has a bonus to show only with a target and an amount tied to it", () => {
  expect(bonusOf(month(c(50, 20)), "registered")).toBe(45_000);
  expect(bonusOf(month(c(1, 0)), "paying")).toBe(0);
  const untargeted: PayRules = { ...plain, kpis: [{ ...registered, target: 0, unlock: undefined }, paying] };
  expect(month(c(9, 9), untargeted).money!.maxBonus.registered).toBeGreaterThan(0);
  expect(bonusOf(month(c(9, 9), untargeted), "registered")).toBeNull();
  expect(bonusOf(month(c(9, 9), { ...plain, kpis: [{ ...registered, weight: 0, unlock: undefined }, { ...paying, weight: 100 }] }), "registered")).toBeNull();
  expect(bonusOf(month(c(9, 9), null), "paying")).toBeNull();
});

it("never names pay other than the bonus, in either language", () => {
  for (const words of [en, ar]) {
    const { performance, paused, ended, nav } = words.team;
    expect(JSON.stringify({ performance, paused, ended, nav })).not.toMatch(/salar|wage|payroll|income|راتب|رواتب|مرتب|أجر(?!ة)|الأجور|دخلك/i);
  }
});
