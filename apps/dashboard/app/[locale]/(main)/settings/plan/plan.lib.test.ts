import { describe, expect, it } from "vitest";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import {
  PLAN_ACTION_ERRORS,
  PLAN_MESSAGE_KEYS,
  buildPlanPage,
  planErrorView,
  spendableCents,
  type PlanCardModel,
  type PlanSellerState,
} from "./plan.lib";

const NOW = new Date("2027-01-10T10:00:00.000Z");
const END = "2027-02-01T10:00:00.000Z";

const FREE: PlanSellerState = {
  plan: "free",
  planInterval: "monthly",
  planExpiresAt: null,
  planGraceUntil: null,
  planCancelAtPeriodEnd: false,
  planAdminGranted: false,
  planNext: null,
  planNextInterval: null,
};
const paid = (plan: "growth" | "pro", interval: "monthly" | "yearly", extra: Partial<PlanSellerState> = {}): PlanSellerState => ({
  ...FREE,
  plan,
  planInterval: interval,
  planExpiresAt: END,
  ...extra,
});

const page = (state: PlanSellerState, opts: Partial<Parameters<typeof buildPlanPage>[1]> = {}) =>
  buildPlanPage(state, { interval: "monthly", currency: "USD", locale: "en", walletCents: 1_000_000, now: NOW, ...opts });
const card = (state: PlanSellerState, id: PlanCardModel["id"], opts: Partial<Parameters<typeof buildPlanPage>[1]> = {}) =>
  page(state, opts).cards.find((c) => c.id === id)!;

describe("plan card prices", () => {
  it("yearly Growth in EGP shows 4,990 and the $100 wallet debit", () => {
    const growth = card(FREE, "growth", { interval: "yearly", currency: "EGP" });
    expect(growth.priceText).toBe("4,990 EGP");
    expect(growth.debitText).toBe("$100");
    expect(growth.debitKey).toBe("debitYearly");
    expect(growth.perMonthText).toBe("416 EGP");
  });

  it("monthly Pro in USD shows $29 and the $29 debit, no per-month line", () => {
    const pro = card(FREE, "pro");
    expect(pro.priceText).toBe("$29");
    expect(pro.debitText).toBe("$29");
    expect(pro.debitKey).toBe("debitMonthly");
    expect(pro.perMonthText).toBeNull();
  });

  it("formats all five currencies, in Arabic too", () => {
    const expected = { EGP: "499 EGP", USD: "$10", SAR: "35 SAR", EUR: "€9", AED: "37 AED" } as const;
    for (const [currency, text] of Object.entries(expected)) {
      expect(card(FREE, "growth", { currency: currency as keyof typeof expected }).priceText).toBe(text);
    }
    expect(card(FREE, "pro", { currency: "SAR", locale: "ar", interval: "yearly" }).priceText).toBe("⁦1,090⁩ ريال");
    expect(card(FREE, "pro", { currency: "SAR", locale: "ar", interval: "yearly" }).debitText).toBe("⁦290$⁩");
  });

  it("takes the card limits from PLANS", () => {
    expect(card(FREE, "free").limits).toMatchObject({ stores: 1, credits: 120, emails: 500, languages: 2, staff: 2, orderFeeCents: 3 });
    expect(card(FREE, "growth").limits).toMatchObject({ stores: 5, credits: 600, emails: 3000, languages: 3, staff: 5, orderFeeCents: 0 });
    expect(card(FREE, "pro").limits).toMatchObject({ stores: 10, credits: 2000, emails: 10000, languages: null, staff: 10, orderFeeCents: 0 });
  });
});

describe("plan card actions", () => {
  it("Free to Growth is start, charging the USD price", () => {
    const action = card(FREE, "growth").action;
    expect(action).toMatchObject({ kind: "start", plan: "growth", interval: "monthly", chargeCents: 1000, chargeText: "$10", topUp: null });
  });

  it("marks Free current for a Free seller, with no action", () => {
    const free = card(FREE, "free");
    expect(free.current).toBe(true);
    expect(free.action.kind).toBe("none");
  });

  it("Growth monthly to Growth yearly is upgrade", () => {
    expect(card(paid("growth", "monthly"), "growth", { interval: "yearly" }).action).toMatchObject({
      kind: "upgrade",
      chargeCents: 10000,
    });
  });

  it("Growth yearly to Growth monthly is schedule, from the period end", () => {
    const action = card(paid("growth", "yearly"), "growth", { interval: "monthly" }).action;
    expect(action).toMatchObject({ kind: "schedule", plan: "growth", interval: "monthly", dateText: "Feb 1, 2027" });
  });

  it("Growth to Pro is upgrade", () => {
    expect(card(paid("growth", "monthly"), "pro").action).toMatchObject({ kind: "upgrade", plan: "pro", chargeCents: 2900 });
  });

  it("Growth yearly to Pro monthly offers nothing (a prepaid year is never thrown away; Pro yearly is the upgrade)", () => {
    expect(card(paid("growth", "yearly"), "pro", { interval: "monthly" }).action.kind).toBe("none");
  });

  it("Pro to Growth is schedule, with the period end date in the confirm text", () => {
    const action = card(paid("pro", "monthly"), "growth").action;
    expect(action).toMatchObject({ kind: "schedule", plan: "growth", interval: "monthly", dateText: "Feb 1, 2027" });
    if (action.kind !== "schedule") throw new Error("expected schedule");
    expect(action.confirm).toEqual({
      titleKey: "confirmScheduleTitle",
      bodyKey: "confirmScheduleBody",
      values: { plan: "Growth", interval: "monthly", date: "Feb 1, 2027", amount: "$10" },
    });
  });

  it("a paid seller's Free card is cancel at period end", () => {
    expect(card(paid("pro", "monthly"), "free").action).toMatchObject({ kind: "cancel", dateText: "Feb 1, 2027" });
  });

  it("the current plan with nothing scheduled is none", () => {
    const growth = card(paid("growth", "monthly"), "growth");
    expect(growth.current).toBe(true);
    expect(growth.action.kind).toBe("none");
    expect(card(paid("growth", "monthly"), "free").current).toBe(false);
  });

  it("the current plan with a scheduled change is undo, and the target is marked", () => {
    const state = paid("pro", "monthly", { planNext: "growth", planNextInterval: "monthly" });
    const model = page(state);
    expect(model.cards.find((c) => c.id === "pro")!.action.kind).toBe("undo");
    const growth = model.cards.find((c) => c.id === "growth")!;
    expect(growth.scheduledHere).toBe(true);
    expect(growth.action.kind).toBe("none");
    expect(model.scheduled).toEqual({ plan: "growth", interval: "monthly", dateText: "Feb 1, 2027" });
  });

  it("a scheduled cancel marks the Free card and shows in the page model", () => {
    const model = page(paid("growth", "monthly", { planNext: "free", planCancelAtPeriodEnd: true }));
    expect(model.scheduled).toEqual({ plan: "free", interval: null, dateText: "Feb 1, 2027" });
    expect(model.cards.find((c) => c.id === "free")!).toMatchObject({ scheduledHere: true, action: { kind: "none" } });
    expect(model.cards.find((c) => c.id === "growth")!.action.kind).toBe("undo");
  });

  it("an Admin-granted Pro shows as granted and offers no paid action", () => {
    const model = page(paid("pro", "monthly", { planAdminGranted: true }));
    expect(model.current).toBe("pro");
    expect(model.adminGranted).toBe(true);
    expect(model.cards.every((c) => c.action.kind === "none")).toBe(true);
  });

  it("a lapsed paid plan counts as Free", () => {
    const model = page(paid("pro", "monthly", { planExpiresAt: "2027-01-01T00:00:00.000Z" }));
    expect(model.current).toBe("free");
    expect(model.cards.find((c) => c.id === "pro")!.action.kind).toBe("start");
  });
});

describe("wallet shortfall", () => {
  it("a start the wallet can't pay shows the top-up prompt with the missing USD", () => {
    const action = card(FREE, "pro", { walletCents: 1250 }).action;
    expect(action).toMatchObject({ kind: "start", topUp: { missingCents: 1650, missingText: "$16.50" } });
  });

  it("insufficient_balance from the server maps to the top-up prompt", () => {
    const action = card(FREE, "growth", { walletCents: 400 }).action;
    expect(planErrorView("insufficient_balance", action, 400, "en")).toEqual({
      messageKey: "errors.insufficient_balance",
      topUp: { missingCents: 600, missingText: "$6" },
    });
  });

  it("insufficient_balance with nothing missing on our side still says top up, without an amount", () => {
    const action = card(FREE, "growth", { walletCents: 5000 }).action;
    expect(planErrorView("insufficient_balance", action, 5000, "en")).toEqual({ messageKey: "errors.insufficient_balance", topUp: null });
  });

  it("a negative wallet adds to what is missing", () => {
    expect(card(FREE, "growth", { walletCents: -500 }).action).toMatchObject({ topUp: { missingCents: 1500, missingText: "$15" } });
  });

  it("an empty wallet misses the whole price", () => {
    expect(card(FREE, "growth", { walletCents: 0 }).action).toMatchObject({ topUp: { missingCents: 1000, missingText: "$10" } });
  });

  it("a wallet with enough has no top-up prompt", () => {
    expect(card(FREE, "growth", { walletCents: 2000 }).action).toMatchObject({ kind: "start", topUp: null });
  });

  it("Pro monthly with $15 misses $14", () => {
    expect(card(FREE, "pro", { walletCents: 1500 }).action).toMatchObject({ topUp: { missingCents: 1400, missingText: "$14" } });
  });

  it("an Admin-set overdraft counts, as the server's negative limit does", () => {
    expect(card(FREE, "growth", { walletCents: -500, overdraftCents: 2000 }).action).toMatchObject({ kind: "start", topUp: null });
    expect(card(FREE, "pro", { walletCents: 0, overdraftCents: 2000 }).action).toMatchObject({ topUp: { missingCents: 900 } });
    expect(spendableCents(-500, 2000)).toBe(1500);
    expect(spendableCents(1000)).toBe(1000);
  });

  it("the server's insufficient_balance uses the same spendable amount, negative included", () => {
    const action = card(FREE, "growth", { walletCents: -500 }).action;
    expect(planErrorView("insufficient_balance", action, spendableCents(-500), "en").topUp).toEqual({ missingCents: 1500, missingText: "$15" });
  });
});

describe("error messages", () => {
  it("maps every code, and an unknown one to generic", () => {
    for (const code of PLAN_ACTION_ERRORS) {
      expect(planErrorView(code, { kind: "none" }, 0, "en").messageKey).toBe(`errors.${code}`);
    }
    expect(planErrorView("something_else", { kind: "none" }, 0, "en").messageKey).toBe("errors.generic");
  });

  it("has an ar and en string for every key the page uses", () => {
    const get = (messages: Record<string, unknown>, key: string) =>
      key.split(".").reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], messages.planLive);
    for (const key of [...PLAN_MESSAGE_KEYS, ...PLAN_ACTION_ERRORS.map((code) => `errors.${code}`)]) {
      expect(typeof get(en, key), `en planLive.${key}`).toBe("string");
      expect(typeof get(ar, key), `ar planLive.${key}`).toBe("string");
    }
  });
});

describe("plan line while the renewal is in grace", () => {
  const PAST_END = "2027-01-09T10:00:00.000Z";
  const GRACE = "2027-01-12T10:00:00.000Z";

  it("shows the grace end date, not the period end that has passed", () => {
    const model = page(paid("growth", "monthly", { planExpiresAt: PAST_END, planGraceUntil: GRACE }));
    expect(model.current).toBe("growth");
    expect(model.periodLine).toEqual({ key: "graceKeep", date: "Jan 12, 2027" });
  });

  it("keeps the renewal date outside grace", () => {
    expect(page(paid("pro", "monthly")).periodLine).toEqual({ key: "renewsOn", date: "Feb 1, 2027" });
    expect(page(paid("pro", "monthly", { planCancelAtPeriodEnd: true })).periodLine).toEqual({ key: "endsOn", date: "Feb 1, 2027" });
    expect(page(paid("pro", "monthly", { planNext: "growth" })).periodLine).toEqual({ key: "changesOn", date: "Feb 1, 2027" });
  });

  it("shows a grant's end, and nothing on Free", () => {
    expect(page(paid("pro", "monthly", { planAdminGranted: true })).periodLine).toEqual({ key: "grantedUntil", date: "Feb 1, 2027" });
    expect(page(paid("pro", "monthly", { planAdminGranted: true, planExpiresAt: null })).periodLine).toEqual({ key: "granted", date: "" });
    expect(page(FREE).periodLine).toBeNull();
  });

  it("keeps the cards' actions as they were", () => {
    const inGrace = page(paid("growth", "monthly", { planExpiresAt: PAST_END, planGraceUntil: GRACE }));
    expect(inGrace.cards.find((c) => c.id === "pro")!.action.kind).toBe("upgrade");
  });
});
