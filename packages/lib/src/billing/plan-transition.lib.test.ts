import { describe, expect, it } from "vitest";
import { PLAN_GRACE_DAYS } from "./billing.lib";
import { decideRenewal, decideRenewalFailure, decideSchedule, decideStart, type PlanSnapshot } from "./plan-transition.lib";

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
const paid = (plan: "growth" | "pro", extra: Partial<PlanSnapshot> = {}): PlanSnapshot => ({
  ...free,
  plan,
  planExpiresAt: iso(NOW.getTime() + 10 * DAY),
  ...extra,
});

describe("decideStart", () => {
  it("charges Growth monthly 1000 cents and starts a month now", () => {
    expect(decideStart(free, "growth", "monthly", NOW)).toEqual({
      ok: true,
      kind: "charge",
      plan: "growth",
      interval: "monthly",
      chargeCents: 1000,
      periodStart: NOW,
      expiresAt: new Date("2027-01-19T10:00:00.000Z"),
    });
  });

  it("charges yearly Pro 29000 cents and ends one year later", () => {
    const d = decideStart(free, "pro", "yearly", NOW);
    expect(d).toMatchObject({ ok: true, chargeCents: 29000, expiresAt: new Date("2027-12-19T10:00:00.000Z") });
  });

  it("upgrades Growth to Pro with the full 2900 and a new period from now, no credit", () => {
    const d = decideStart(paid("growth"), "pro", "monthly", NOW);
    expect(d).toMatchObject({ ok: true, plan: "pro", chargeCents: 2900, periodStart: NOW, expiresAt: new Date("2027-01-19T10:00:00.000Z") });
  });

  it("upgrades monthly to yearly on the same plan", () => {
    expect(decideStart(paid("pro"), "pro", "yearly", NOW)).toMatchObject({ ok: true, chargeCents: 29000 });
  });

  it("refuses the same plan and interval while it is active", () => {
    expect(decideStart(paid("growth"), "growth", "monthly", NOW)).toEqual({ ok: false, error: "already_on_plan" });
    expect(decideStart(paid("pro", { planInterval: "yearly" }), "pro", "yearly", NOW)).toEqual({ ok: false, error: "already_on_plan" });
    // In grace still counts as on the plan.
    const grace = paid("pro", { planExpiresAt: iso(NOW.getTime() - DAY), planGraceUntil: iso(NOW.getTime() + DAY) });
    expect(decideStart(grace, "pro", "monthly", NOW)).toEqual({ ok: false, error: "already_on_plan" });
  });

  it("refuses a downgrade, which only happens at period end", () => {
    expect(decideStart(paid("pro"), "growth", "monthly", NOW)).toEqual({ ok: false, error: "not_upgrade" });
    expect(decideStart(paid("pro", { planInterval: "yearly" }), "pro", "monthly", NOW)).toEqual({ ok: false, error: "not_upgrade" });
    expect(decideStart(paid("pro"), "growth", "yearly", NOW)).toEqual({ ok: false, error: "not_upgrade" });
    // A higher plan on a shorter interval would throw away a prepaid year.
    expect(decideStart(paid("growth", { planInterval: "yearly" }), "pro", "monthly", NOW)).toEqual({ ok: false, error: "not_upgrade" });
    expect(decideStart(paid("growth", { planInterval: "yearly" }), "pro", "yearly", NOW)).toMatchObject({ ok: true, chargeCents: 29000 });
  });

  it("keeping the current plan after a scheduled change clears the schedule, with no charge", () => {
    expect(decideStart(paid("pro", { planNext: "growth", planNextInterval: "monthly" }), "pro", "monthly", NOW)).toEqual({
      ok: true,
      kind: "clear_schedule",
      chargeCents: 0,
    });
    expect(decideStart(paid("pro", { planNext: "free", planCancelAtPeriodEnd: true }), "pro", "monthly", NOW)).toMatchObject({
      kind: "clear_schedule",
      chargeCents: 0,
    });
  });

  it("starts any plan for a lapsed seller", () => {
    const lapsed = paid("pro", { planExpiresAt: iso(NOW.getTime() - DAY) });
    expect(decideStart(lapsed, "growth", "monthly", NOW)).toMatchObject({ ok: true, chargeCents: 1000 });
  });

  it("lets an admin-granted seller upgrade by paying", () => {
    const granted = paid("growth", { planAdminGranted: true, planExpiresAt: null });
    expect(decideStart(granted, "pro", "monthly", NOW)).toMatchObject({ ok: true, chargeCents: 2900 });
  });
});

describe("decideSchedule", () => {
  it("schedules Pro to Growth at period end, keeping the interval", () => {
    expect(decideSchedule(paid("pro"), { plan: "growth" }, NOW)).toEqual({
      ok: true,
      planNext: "growth",
      planNextInterval: "monthly",
      planCancelAtPeriodEnd: false,
    });
  });

  it("schedules a cancel to Free with the cancel flag", () => {
    expect(decideSchedule(paid("growth"), { plan: "free" }, NOW)).toEqual({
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
    expect(decideSchedule(paid("pro", { planNext: "growth", planNextInterval: "monthly" }), null, NOW)).toEqual({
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
    expect(decideSchedule(paid("growth"), { plan: "pro" }, NOW)).toEqual({ ok: false, error: "not_downgrade" });
  });

  it("refuses Free, lapsed and admin-granted sellers", () => {
    expect(decideSchedule(free, { plan: "free" }, NOW)).toEqual({ ok: false, error: "not_paid" });
    expect(decideSchedule(paid("pro", { planExpiresAt: iso(NOW.getTime() - DAY) }), null, NOW)).toEqual({ ok: false, error: "not_paid" });
    expect(decideSchedule(paid("pro", { planAdminGranted: true }), { plan: "free" }, NOW)).toEqual({ ok: false, error: "not_paid" });
  });
});

describe("decideRenewal", () => {
  const due = (plan: "growth" | "pro", extra: Partial<PlanSnapshot> = {}) =>
    paid(plan, { planExpiresAt: "2026-12-19T09:00:00.000Z", ...extra });

  it("renews the same plan and interval from the old period end", () => {
    expect(decideRenewal(due("pro"), NOW)).toEqual({
      kind: "charge",
      plan: "pro",
      interval: "monthly",
      chargeCents: 2900,
      periodStart: new Date("2026-12-19T09:00:00.000Z"),
      expiresAt: new Date("2027-01-19T09:00:00.000Z"),
    });
  });

  it("renews a yearly Pro for 29000 and one more year", () => {
    expect(decideRenewal(due("pro", { planInterval: "yearly" }), NOW)).toMatchObject({
      kind: "charge",
      chargeCents: 29000,
      expiresAt: new Date("2027-12-19T09:00:00.000Z"),
    });
  });

  it("applies a scheduled Pro to Growth at 1000", () => {
    expect(decideRenewal(due("pro", { planNext: "growth", planNextInterval: "monthly" }), NOW)).toMatchObject({
      kind: "charge",
      plan: "growth",
      interval: "monthly",
      chargeCents: 1000,
    });
  });

  it("uses the current interval when the next one is missing", () => {
    expect(decideRenewal(due("pro", { planInterval: "yearly", planNext: "growth" }), NOW)).toMatchObject({
      plan: "growth",
      interval: "yearly",
      chargeCents: 10000,
    });
  });

  it("ends the plan for planNext = free, a cancel, or an admin grant", () => {
    expect(decideRenewal(due("growth", { planNext: "free" }), NOW)).toEqual({ kind: "end" });
    expect(decideRenewal(due("growth", { planCancelAtPeriodEnd: true }), NOW)).toEqual({ kind: "end" });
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
