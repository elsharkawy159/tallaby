import { describe, expect, it } from "vitest";
import type { ChatPlanId } from "../accounts/chat-plans.lib";
import { cairoDay, startOfDay } from "../accounts/paid-month.lib";
import { quotePlan, settlePlan, unusedPiastres, type PaidState } from "./plan-payment.lib";

const at = (day: string) => new Date(`${day}T12:00:00Z`);
const none: PaidState = { plan: null, paidFrom: null, paidUntil: null, credit: 0 };
const on = (plan: ChatPlanId, paidFrom: string, until: string, credit = 0): PaidState => ({ plan, paidFrom, paidUntil: startOfDay(until), credit });

/** Works a payment out on one day and settles it on another. */
function pay(state: PaidState, plan: ChatPlanId, day: string, paidOn = day, later = state) {
  const quote = quotePlan(state, plan, at(day));
  if (!quote.ok) throw new Error(quote.error);
  const settled = settlePlan(later, { plan, price: quote.price, unused: quote.unused, fromPlan: state.plan, fromUntil: state.paidUntil }, quote.amount, at(paidOn));
  return { quote, ...settled, until: settled.state.paidUntil && cairoDay(settled.state.paidUntil) };
}

describe("plan payments", () => {
  it("starts a month on the payment day", () => {
    const paid = pay(none, "start", "2027-01-31");
    expect(paid).toMatchObject({ started: true, until: "2027-02-28", quote: { kind: "start", amount: 299_00 }, state: { plan: "start", paidFrom: "2027-01-31", credit: 0 } });
    // Early: a month more at the end, counted from the first day again.
    expect(pay(paid.state, "start", "2027-02-20")).toMatchObject({ until: "2027-03-31", quote: { kind: "renew", amount: 299_00 }, state: { paidFrom: "2027-01-31" } });
  });

  it("starts again on the payment day when paid late", () => {
    expect(pay(on("start", "2027-01-10", "2027-02-10"), "start", "2027-02-12")).toMatchObject({ quote: { kind: "start", amount: 299_00 }, until: "2027-03-12" });
  });

  it("takes the unused days off an upgrade, also of months paid ahead", () => {
    // 15 of April's 30 days are left, today included.
    expect(unusedPiastres(on("start", "2027-04-01", "2027-05-01"), at("2027-04-16"))).toBe(149_50);
    const two = on("start", "2027-04-01", "2027-06-01");
    expect(unusedPiastres(two, at("2027-04-16"))).toBe(149_50 + 299_00);
    expect(pay(two, "grow", "2027-04-16")).toMatchObject({ started: true, until: "2027-05-16", quote: { kind: "upgrade", amount: 699_00 - 448_50 }, state: { plan: "grow", credit: 0 } });
  });

  it("keeps the agreed price when it is paid the day after", () => {
    expect(pay(on("start", "2027-04-01", "2027-05-01"), "grow", "2027-04-16", "2027-04-17")).toMatchObject({ started: true, until: "2027-05-17", state: { credit: 0 } });
    // The old plan ended in between.
    expect(pay(on("start", "2027-04-01", "2027-05-01"), "grow", "2027-04-30", "2027-05-01")).toMatchObject({ started: true, state: { plan: "grow" } });
  });

  it("starts a smaller plan only after the paid one ends", () => {
    const grow = on("grow", "2027-04-01", "2027-05-01");
    expect(quotePlan(grow, "start", at("2027-04-20"))).toEqual({ ok: false, error: "smaller_plan" });
    expect(quotePlan(grow, "start", at("2027-05-02"))).toMatchObject({ ok: true, amount: 299_00 });
  });

  it("counts two payments of one plan, and two different plans, whichever comes first", () => {
    const first = pay(none, "start", "2027-04-01").state;
    expect(pay(none, "start", "2027-04-01", "2027-04-01", first)).toMatchObject({ started: true, until: "2027-06-01" });
    // The larger plan after the smaller: the unused month stays as credit.
    expect(pay(none, "grow", "2027-04-01", "2027-04-01", first)).toMatchObject({ started: true, state: { plan: "grow", credit: 299_00 } });
    // The smaller after the larger: all of it stays as credit, and comes off the next payment.
    const both = pay(none, "start", "2027-04-01", "2027-04-01", pay(none, "grow", "2027-04-01").state);
    expect(both).toMatchObject({ started: false, state: { plan: "grow", credit: 299_00 } });
    expect(quotePlan(both.state, "grow", at("2027-04-20"))).toMatchObject({ amount: 400_00 });
  });

  it("uses an old plan's days once, when two upgrades are paid", () => {
    const start = on("start", "2027-04-01", "2027-05-01");
    const first = pay(start, "scale", "2027-04-16").state;
    expect(pay(start, "scale", "2027-04-16", "2027-04-16", first)).toMatchObject({ started: false, until: "2027-05-16", state: { credit: 1_499_00 - 149_50 } });
  });

  it("never asks for less than the payment page takes, and for nothing when credit is enough", () => {
    expect(pay({ ...none, credit: 295_00 }, "start", "2027-04-01")).toMatchObject({ quote: { amount: 10_00 }, started: true, state: { credit: 6_00 } });
    expect(pay({ ...none, credit: 300_00 }, "start", "2027-04-01")).toMatchObject({ quote: { amount: 0 }, started: true, state: { credit: 1_00 } });
  });
});
