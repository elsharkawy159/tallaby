import { describe, expect, it } from "vitest";
import { PLAN_GRACE_DAYS } from "./billing.lib";
import { decideRenewal, decideRenewalFailure, decideRenewNow, decideSchedule, decideStart, type PlanSnapshot } from "./plan-transition.lib";

const NOW = new Date("2026-12-19T10:00:00.000Z");
const DAY = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString();

const free: PlanSnapshot = {
  plan: "free",
  planInterval: "monthly",
  planExpiresAt: null,
  planGraceUntil: null,
  planCancelAtPeriodEnd: false,
  planAdminGranted: false,
  planNext: null,
  planNextInterval: null,
};
const paid = (plan: "basic" | "pro", extra: Partial<PlanSnapshot> = {}): PlanSnapshot => ({
  ...free,
  plan,
  planExpiresAt: iso(NOW.getTime() + 10 * DAY),
  ...extra,
});

describe("decideStart", () => {
  it("charges Basic monthly EGP 499 and starts a month now", () => {
    expect(decideStart(free, "basic", "monthly", NOW)).toEqual({
      ok: true,
      kind: "charge",
      plan: "basic",
      interval: "monthly",
      chargePiastres: 49_900,
      periodStart: NOW,
      expiresAt: new Date("2027-01-19T10:00:00.000Z"),
      extends: false,
    });
  });

  it.each([
    ["quarterly", 149_700, "2027-03-19T10:00:00.000Z"],
    ["half_yearly", 249_500, "2027-06-19T10:00:00.000Z"],
  ] as const)("charges Basic %s and ends that many months later", (interval, chargePiastres, end) => {
    expect(decideStart(free, "basic", interval, NOW)).toMatchObject({ ok: true, chargePiastres, expiresAt: new Date(end) });
  });

  it("charges yearly Pro EGP 11,990 (10 months) and ends one year later", () => {
    const d = decideStart(free, "pro", "yearly", NOW);
    expect(d).toMatchObject({ ok: true, chargePiastres: 1_199_000, expiresAt: new Date("2027-12-19T10:00:00.000Z") });
  });

  it("upgrades Basic to Pro with the full EGP 1,199 and a new period from now, no credit", () => {
    const d = decideStart(paid("basic"), "pro", "monthly", NOW);
    expect(d).toMatchObject({ ok: true, plan: "pro", chargePiastres: 119_900, periodStart: NOW, expiresAt: new Date("2027-01-19T10:00:00.000Z") });
  });

  it("the same plan for longer is paid now and follows the days already paid", () => {
    expect(decideStart(paid("pro"), "pro", "yearly", NOW)).toMatchObject({
      ok: true,
      chargePiastres: 1_199_000,
      periodStart: new Date("2026-12-29T10:00:00.000Z"),
      expiresAt: new Date("2027-12-29T10:00:00.000Z"),
      extends: true,
    });
    expect(decideStart(paid("basic", { planInterval: "quarterly" }), "basic", "half_yearly", NOW)).toMatchObject({ ok: true, extends: true });
    expect(decideStart(paid("basic", { planInterval: "half_yearly" }), "basic", "quarterly", NOW)).toEqual({ ok: false, error: "not_upgrade" });
  });

  it("a grant paid for a longer period starts now", () => {
    expect(decideStart(paid("pro", { planAdminGranted: true, planExpiresAt: null }), "pro", "yearly", NOW)).toMatchObject({ periodStart: NOW, extends: false });
  });

  it("a higher plan needs the same period or a longer one", () => {
    const basic = paid("basic", { planInterval: "half_yearly" });
    expect(decideStart(basic, "pro", "quarterly", NOW)).toEqual({ ok: false, error: "not_upgrade" });
    expect(decideStart(basic, "pro", "half_yearly", NOW)).toMatchObject({ ok: true, periodStart: NOW, extends: false });
  });

  it("refuses the same plan and interval while it is active", () => {
    expect(decideStart(paid("basic"), "basic", "monthly", NOW)).toEqual({ ok: false, error: "already_on_plan" });
    expect(decideStart(paid("pro", { planInterval: "yearly" }), "pro", "yearly", NOW)).toEqual({ ok: false, error: "already_on_plan" });
    // In grace still counts as on the plan.
    const grace = paid("pro", { planExpiresAt: iso(NOW.getTime() - DAY), planGraceUntil: iso(NOW.getTime() + DAY) });
    expect(decideStart(grace, "pro", "monthly", NOW)).toEqual({ ok: false, error: "already_on_plan" });
  });

  it("refuses a downgrade, which only happens at period end", () => {
    expect(decideStart(paid("pro"), "basic", "monthly", NOW)).toEqual({ ok: false, error: "not_upgrade" });
    expect(decideStart(paid("pro", { planInterval: "yearly" }), "pro", "monthly", NOW)).toEqual({ ok: false, error: "not_upgrade" });
    expect(decideStart(paid("pro"), "basic", "yearly", NOW)).toEqual({ ok: false, error: "not_upgrade" });
    // A higher plan on a shorter interval would throw away a prepaid year.
    expect(decideStart(paid("basic", { planInterval: "yearly" }), "pro", "monthly", NOW)).toEqual({ ok: false, error: "not_upgrade" });
    expect(decideStart(paid("basic", { planInterval: "yearly" }), "pro", "yearly", NOW)).toMatchObject({ ok: true, chargePiastres: 1_199_000 });
  });

  it("keeping the current plan after a scheduled change clears the schedule, with no charge", () => {
    expect(decideStart(paid("pro", { planNext: "basic", planNextInterval: "monthly" }), "pro", "monthly", NOW)).toEqual({
      ok: true,
      kind: "clear_schedule",
      chargePiastres: 0,
    });
    expect(decideStart(paid("pro", { planNext: "free", planCancelAtPeriodEnd: true }), "pro", "monthly", NOW)).toMatchObject({
      kind: "clear_schedule",
      chargePiastres: 0,
    });
  });

  it("starts any plan for a lapsed seller", () => {
    const lapsed = paid("pro", { planExpiresAt: iso(NOW.getTime() - DAY) });
    expect(decideStart(lapsed, "basic", "monthly", NOW)).toMatchObject({ ok: true, chargePiastres: 49_900 });
  });

  it("lets an admin-granted seller upgrade by paying", () => {
    const granted = paid("basic", { planAdminGranted: true, planExpiresAt: null });
    expect(decideStart(granted, "pro", "monthly", NOW)).toMatchObject({ ok: true, chargePiastres: 119_900 });
  });
});

describe("decideRenewNow", () => {
  it("adds the period after the current end", () => {
    expect(decideRenewNow(paid("basic"), "quarterly", NOW)).toEqual({
      ok: true,
      kind: "charge",
      plan: "basic",
      interval: "quarterly",
      chargePiastres: 149_700,
      periodStart: new Date("2026-12-29T10:00:00.000Z"),
      expiresAt: new Date("2027-03-29T10:00:00.000Z"),
      extends: true,
    });
  });

  it("in grace, starts at the old end, as the renewal job does", () => {
    const grace = paid("pro", { planExpiresAt: iso(NOW.getTime() - DAY), planGraceUntil: iso(NOW.getTime() + DAY) });
    expect(decideRenewNow(grace, "monthly", NOW)).toMatchObject({ ok: true, periodStart: new Date("2026-12-18T10:00:00.000Z") });
  });

  it("stops once more than a year ahead is paid", () => {
    expect(decideRenewNow(paid("pro", { planExpiresAt: "2027-12-19T10:00:00.000Z" }), "yearly", NOW)).toMatchObject({ ok: true });
    const ahead = paid("pro", { planExpiresAt: "2027-12-20T10:00:00.000Z" });
    expect(decideRenewNow(ahead, "monthly", NOW)).toEqual({ ok: false, error: "renewed_ahead" });
    expect(decideStart(ahead, "pro", "yearly", NOW)).toEqual({ ok: false, error: "renewed_ahead" });
  });

  it("refuses Free, lapsed and granted plans", () => {
    for (const seller of [free, paid("pro", { planExpiresAt: iso(NOW.getTime() - DAY) }), paid("pro", { planAdminGranted: true })]) {
      expect(decideRenewNow(seller, "monthly", NOW)).toEqual({ ok: false, error: "not_paid" });
    }
  });
});

describe("decideSchedule", () => {
  it("schedules Pro to Basic at period end, keeping the interval", () => {
    expect(decideSchedule(paid("pro"), { plan: "basic" }, NOW)).toEqual({
      ok: true,
      planNext: "basic",
      planNextInterval: "monthly",
      planCancelAtPeriodEnd: false,
    });
  });

  it("schedules a cancel to Free with the cancel flag", () => {
    expect(decideSchedule(paid("basic"), { plan: "free" }, NOW)).toEqual({
      ok: true,
      planNext: "free",
      planNextInterval: null,
      planCancelAtPeriodEnd: true,
    });
  });

  it("schedules yearly to monthly", () => {
    expect(decideSchedule(paid("pro", { planInterval: "yearly" }), { plan: "pro", interval: "monthly" }, NOW)).toMatchObject({
      ok: true,
      planNext: "pro",
      planNextInterval: "monthly",
    });
  });

  it("clears with null", () => {
    expect(decideSchedule(paid("pro", { planNext: "basic", planNextInterval: "monthly" }), null, NOW)).toEqual({
      ok: true,
      planNext: null,
      planNextInterval: null,
      planCancelAtPeriodEnd: false,
    });
  });

  it("refuses the current plan and interval", () => {
    expect(decideSchedule(paid("pro"), { plan: "pro", interval: "monthly" }, NOW)).toEqual({ ok: false, error: "already_on_plan" });
    expect(decideSchedule(paid("pro"), { plan: "pro" }, NOW)).toEqual({ ok: false, error: "already_on_plan" });
  });

  it("refuses a higher plan, which is bought now with decideStart", () => {
    expect(decideSchedule(paid("basic"), { plan: "pro" }, NOW)).toEqual({ ok: false, error: "not_downgrade" });
  });

  it("refuses Free, lapsed and admin-granted sellers", () => {
    expect(decideSchedule(free, { plan: "free" }, NOW)).toEqual({ ok: false, error: "not_paid" });
    expect(decideSchedule(paid("pro", { planExpiresAt: iso(NOW.getTime() - DAY) }), null, NOW)).toEqual({ ok: false, error: "not_paid" });
    expect(decideSchedule(paid("pro", { planAdminGranted: true }), { plan: "free" }, NOW)).toEqual({ ok: false, error: "not_paid" });
  });
});

describe("decideRenewal", () => {
  const due = (plan: "basic" | "pro", extra: Partial<PlanSnapshot> = {}) =>
    paid(plan, { planExpiresAt: "2026-12-19T09:00:00.000Z", ...extra });

  it("renews the same plan and interval from the old period end", () => {
    expect(decideRenewal(due("pro"), NOW)).toEqual({
      kind: "charge",
      plan: "pro",
      interval: "monthly",
      chargePiastres: 119_900,
      periodStart: new Date("2026-12-19T09:00:00.000Z"),
      expiresAt: new Date("2027-01-19T09:00:00.000Z"),
    });
  });

  it("renews a yearly Pro for EGP 11,990 and one more year", () => {
    expect(decideRenewal(due("pro", { planInterval: "yearly" }), NOW)).toMatchObject({
      kind: "charge",
      chargePiastres: 1_199_000,
      expiresAt: new Date("2027-12-19T09:00:00.000Z"),
    });
  });

  it("applies a scheduled Pro to Basic at EGP 499", () => {
    expect(decideRenewal(due("pro", { planNext: "basic", planNextInterval: "monthly" }), NOW)).toMatchObject({
      kind: "charge",
      plan: "basic",
      interval: "monthly",
      chargePiastres: 49_900,
    });
  });

  it("uses the current interval when the next one is missing", () => {
    expect(decideRenewal(due("pro", { planInterval: "yearly", planNext: "basic" }), NOW)).toMatchObject({
      plan: "basic",
      interval: "yearly",
      chargePiastres: 499_000,
    });
  });

  it("ends the plan for planNext = free, a cancel, or an admin grant", () => {
    expect(decideRenewal(due("basic", { planNext: "free" }), NOW)).toEqual({ kind: "end" });
    expect(decideRenewal(due("basic", { planCancelAtPeriodEnd: true }), NOW)).toEqual({ kind: "end" });
    expect(decideRenewal(due("pro", { planAdminGranted: true }), NOW)).toEqual({ kind: "end" });
  });

  it("does nothing when the expiry already moved forward (a replay)", () => {
    const first = decideRenewal(due("pro"), NOW);
    if (first.kind !== "charge") throw new Error("expected a charge");
    const after = due("pro", { planExpiresAt: first.expiresAt.toISOString() });
    expect(decideRenewal(after, NOW)).toEqual({ kind: "skip" });
  });

  it("skips Free and open-ended plans", () => {
    expect(decideRenewal(free, NOW)).toEqual({ kind: "skip" });
    expect(decideRenewal(paid("pro", { planExpiresAt: null, planAdminGranted: true }), NOW)).toEqual({ kind: "skip" });
  });
});

describe("decideRenewalFailure", () => {
  const due = { ...free, plan: "pro", planExpiresAt: "2026-12-19T09:00:00.000Z" };

  it("starts PLAN_GRACE_DAYS of grace, then ends on Free", () => {
    const first = decideRenewalFailure(due, NOW);
    expect(first).toEqual({ kind: "start_grace", graceUntil: new Date(NOW.getTime() + PLAN_GRACE_DAYS * DAY) });
    if (first.kind !== "start_grace") return;
    const inGrace = { ...due, planGraceUntil: first.graceUntil.toISOString() };
    expect(decideRenewalFailure(inGrace, new Date(NOW.getTime() + DAY))).toEqual({ kind: "in_grace" });
    expect(decideRenewalFailure(inGrace, first.graceUntil)).toEqual({ kind: "end" });
  });

  it("gives a yearly plan the same grace, no more", () => {
    const yearly = decideRenewalFailure({ ...due, planInterval: "yearly" }, NOW);
    expect(yearly).toEqual({ kind: "start_grace", graceUntil: new Date(NOW.getTime() + PLAN_GRACE_DAYS * DAY) });
  });
});
