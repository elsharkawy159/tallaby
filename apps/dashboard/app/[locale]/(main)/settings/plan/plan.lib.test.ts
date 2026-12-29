import { describe, expect, it } from "vitest";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import type { PlanInterval } from "@workspace/lib/billing/plan-prices";
import {
  PLAN_ACTION_ERRORS,
  PLAN_MESSAGE_KEYS,
  buildPlanPage,
  buildRenewModel,
  nextRenewal,
  planCardItems,
  planErrorView,
  spendablePiastres,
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
const paid = (plan: "basic" | "pro", interval: PlanInterval, extra: Partial<PlanSellerState> = {}): PlanSellerState => ({
  ...FREE,
  plan,
  planInterval: interval,
  planExpiresAt: END,
  ...extra,
});

const page = (state: PlanSellerState, opts: Partial<Parameters<typeof buildPlanPage>[1]> = {}) =>
  buildPlanPage(state, { interval: "monthly", locale: "en", walletPiastres: 100_000_000, now: NOW, ...opts });
const card = (state: PlanSellerState, id: PlanCardModel["id"], opts: Partial<Parameters<typeof buildPlanPage>[1]> = {}) =>
  page(state, opts).cards.find((c) => c.id === id)!;

describe("plan card prices", () => {
  it("yearly Basic shows 4,990 EGP and about 416 EGP a month", () => {
    const basic = card(FREE, "basic", { interval: "yearly" });
    expect(basic.priceText).toBe("4,990 EGP");
    expect(basic.perMonthText).toBe("416 EGP");
  });

  it("monthly Basic and Pro show EGP 499 and 1,199, no per-month line", () => {
    expect(card(FREE, "basic").priceText).toBe("499 EGP");
    const pro = card(FREE, "pro");
    expect(pro.priceText).toBe("1,199 EGP");
    expect(pro.perMonthText).toBeNull();
  });

  it("yearly Pro shows 11,990 EGP, and Free shows 0", () => {
    expect(card(FREE, "pro", { interval: "yearly" }).priceText).toBe("11,990 EGP");
    expect(card(FREE, "free").priceText).toBe("0 EGP");
  });

  it("writes the price in Arabic with جنيه", () => {
    expect(card(FREE, "pro", { locale: "ar", interval: "yearly" }).priceText).toBe("11,990 جنيه");
  });

  it("takes the card limits from PLANS", () => {
    expect(card(FREE, "free").limits).toMatchObject({ stores: 1, credits: 120, emails: 500, languages: 2, staff: 3, orderFeePiastres: 200 });
    expect(card(FREE, "basic").limits).toMatchObject({ stores: 5, credits: 600, emails: 3000, languages: 3, staff: 5, orderFeePiastres: 0 });
    expect(card(FREE, "pro").limits).toMatchObject({ stores: 10, credits: 2000, emails: 10000, languages: null, staff: 15, orderFeePiastres: 0 });
  });
});

describe("plan card actions", () => {
  it("Free to Basic is start, charging the EGP price", () => {
    const action = card(FREE, "basic").action;
    expect(action).toMatchObject({ kind: "start", plan: "basic", interval: "monthly", chargePiastres: 49_900, chargeText: "499 EGP", topUp: null });
  });

  it("marks Free current for a Free seller, with no action", () => {
    const free = card(FREE, "free");
    expect(free.current).toBe(true);
    expect(free.action.kind).toBe("none");
  });

  it("Basic monthly to Basic yearly is a renewal after the days already paid", () => {
    const action = card(paid("basic", "monthly"), "basic", { interval: "yearly" }).action;
    expect(action).toMatchObject({ kind: "renew", chargePiastres: 499_000 });
    if (action.kind !== "renew") throw new Error("expected renew");
    expect(action.confirm.values).toMatchObject({ date: "Feb 1, 2027", newEnd: "Feb 1, 2028" });
  });

  it("a bigger plan for a shorter period than the seller's says which period it needs", () => {
    const pro = card(paid("basic", "half_yearly"), "pro", { interval: "quarterly" });
    expect(pro.action.kind).toBe("none");
    expect(pro.needsInterval).toBe("half_yearly");
    expect(card(paid("basic", "half_yearly"), "pro", { interval: "half_yearly" })).toMatchObject({ needsInterval: null, action: { kind: "upgrade" } });
  });

  it("an upgrade says when the paid time it ends would have ended", () => {
    const action = card(paid("basic", "monthly"), "pro").action;
    if (action.kind !== "upgrade") throw new Error("expected upgrade");
    expect(action.confirm).toMatchObject({ bodyKey: "confirmUpgradeBodyDate", values: { date: "Feb 1, 2027", newEnd: "Feb 10, 2027" } });
  });

  it("Basic yearly to Basic monthly is schedule, from the period end", () => {
    const action = card(paid("basic", "yearly"), "basic", { interval: "monthly" }).action;
    expect(action).toMatchObject({ kind: "schedule", plan: "basic", interval: "monthly", dateText: "Feb 1, 2027" });
  });

  it("Basic to Pro is upgrade", () => {
    expect(card(paid("basic", "monthly"), "pro").action).toMatchObject({ kind: "upgrade", plan: "pro", chargePiastres: 119_900 });
  });

  it("Basic yearly to Pro monthly offers nothing (a prepaid year is never thrown away; Pro yearly is the upgrade)", () => {
    expect(card(paid("basic", "yearly"), "pro", { interval: "monthly" }).action.kind).toBe("none");
  });

  it("Pro to Basic is schedule, with the period end date in the confirm text", () => {
    const action = card(paid("pro", "monthly"), "basic").action;
    expect(action).toMatchObject({ kind: "schedule", plan: "basic", interval: "monthly", dateText: "Feb 1, 2027" });
    if (action.kind !== "schedule") throw new Error("expected schedule");
    expect(action.confirm).toEqual({
      titleKey: "confirmScheduleTitle",
      bodyKey: "confirmScheduleBody",
      values: { plan: "Basic", interval: "monthly", date: "Feb 1, 2027", amount: "499 EGP" },
    });
  });

  it("a paid seller's Free card is cancel at period end", () => {
    expect(card(paid("pro", "monthly"), "free").action).toMatchObject({ kind: "cancel", dateText: "Feb 1, 2027" });
  });

  it("the current plan with nothing scheduled is none", () => {
    const basic = card(paid("basic", "monthly"), "basic");
    expect(basic.current).toBe(true);
    expect(basic.action.kind).toBe("none");
    expect(card(paid("basic", "monthly"), "free").current).toBe(false);
  });

  it("the current plan with a scheduled change is undo, and the target is marked", () => {
    const state = paid("pro", "monthly", { planNext: "basic", planNextInterval: "monthly" });
    const model = page(state);
    expect(model.cards.find((c) => c.id === "pro")!.action.kind).toBe("undo");
    const basic = model.cards.find((c) => c.id === "basic")!;
    expect(basic.scheduledHere).toBe(true);
    expect(basic.action.kind).toBe("none");
    expect(model.scheduled).toEqual({ plan: "basic", interval: "monthly", dateText: "Feb 1, 2027" });
  });

  it("a scheduled cancel marks the Free card and shows in the page model", () => {
    const model = page(paid("basic", "monthly", { planNext: "free", planCancelAtPeriodEnd: true }));
    expect(model.scheduled).toEqual({ plan: "free", interval: null, dateText: "Feb 1, 2027" });
    expect(model.cards.find((c) => c.id === "free")!).toMatchObject({ scheduledHere: true, action: { kind: "none" } });
    expect(model.cards.find((c) => c.id === "basic")!.action.kind).toBe("undo");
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

describe("renew now", () => {
  const options = { locale: "en", walletPiastres: 200_000, now: NOW };

  it("offers every period, each added after the current end", () => {
    const model = buildRenewModel(paid("basic", "monthly"), options)!;
    expect(model).toMatchObject({ plan: "basic", periodEnd: END, current: "monthly", dropsSchedule: false });
    expect(model.options.map((o) => [o.interval, o.priceText, o.newEndText, o.freeMonths, o.topUp?.missingText ?? null])).toEqual([
      ["monthly", "499 EGP", "Mar 1, 2027", 0, null],
      ["quarterly", "1,497 EGP", "May 1, 2027", 0, null],
      ["half_yearly", "2,495 EGP", "Aug 1, 2027", 1, "495 EGP"],
      ["yearly", "4,990 EGP", "Feb 1, 2028", 2, "2,990 EGP"],
    ]);
  });

  it("has nothing for Free, a grant, or a plan paid more than a year ahead", () => {
    expect(buildRenewModel(FREE, options)).toBeNull();
    expect(buildRenewModel(paid("pro", "monthly", { planAdminGranted: true }), options)).toBeNull();
    expect(buildRenewModel(paid("pro", "yearly", { planExpiresAt: "2028-06-01T10:00:00.000Z" }), options)).toBeNull();
  });

  it("the next automatic renewal is the scheduled plan, and nothing after a cancel", () => {
    expect(nextRenewal(paid("pro", "quarterly"), options)).toMatchObject({ plan: "pro", amountText: "3,597 EGP", topUp: { missingText: "1,597 EGP" } });
    expect(nextRenewal(paid("pro", "monthly", { planNext: "basic", planNextInterval: "quarterly" }), options)).toMatchObject({
      plan: "basic", interval: "quarterly", amountText: "1,497 EGP", dateText: "Feb 1, 2027", topUp: null,
    });
    expect(nextRenewal(paid("pro", "monthly", { planCancelAtPeriodEnd: true }), options)).toBeNull();
    expect(nextRenewal(FREE, options)).toBeNull();
  });
});

describe("wallet shortfall", () => {
  it("a start the wallet can't pay shows the top-up prompt with the missing EGP", () => {
    const action = card(FREE, "pro", { walletPiastres: 100_000 }).action;
    expect(action).toMatchObject({ kind: "start", topUp: { missingPiastres: 19_900, missingText: "199 EGP" } });
  });

  it("insufficient_balance from the server maps to the top-up prompt", () => {
    const action = card(FREE, "basic", { walletPiastres: 40_000 }).action;
    expect(planErrorView("insufficient_balance", action, 40_000, "en")).toEqual({
      messageKey: "errors.insufficient_balance",
      topUp: { missingPiastres: 9_900, missingText: "99 EGP" },
    });
  });

  it("insufficient_balance with nothing missing on our side still says top up, without an amount", () => {
    const action = card(FREE, "basic", { walletPiastres: 500_000 }).action;
    expect(planErrorView("insufficient_balance", action, 500_000, "en")).toEqual({ messageKey: "errors.insufficient_balance", topUp: null });
  });

  it("a negative wallet adds to what is missing", () => {
    expect(card(FREE, "basic", { walletPiastres: -5_000 }).action).toMatchObject({ topUp: { missingPiastres: 54_900, missingText: "549 EGP" } });
  });

  it("an empty wallet misses the whole price", () => {
    expect(card(FREE, "basic", { walletPiastres: 0 }).action).toMatchObject({ topUp: { missingPiastres: 49_900, missingText: "499 EGP" } });
  });

  it("a wallet with enough has no top-up prompt", () => {
    expect(card(FREE, "basic", { walletPiastres: 49_900 }).action).toMatchObject({ kind: "start", topUp: null });
  });

  it("yearly Pro with EGP 10,000 misses EGP 1,990", () => {
    expect(card(FREE, "pro", { interval: "yearly", walletPiastres: 1_000_000 }).action).toMatchObject({ topUp: { missingPiastres: 199_000, missingText: "1,990 EGP" } });
  });

  it("an Admin-set overdraft counts, as the server's negative limit does", () => {
    expect(card(FREE, "basic", { walletPiastres: -5_000, overdraftPiastres: 60_000 }).action).toMatchObject({ kind: "start", topUp: null });
    expect(card(FREE, "pro", { walletPiastres: 0, overdraftPiastres: 100_000 }).action).toMatchObject({ topUp: { missingPiastres: 19_900 } });
    expect(spendablePiastres(-5_000, 20_000)).toBe(15_000);
    expect(spendablePiastres(10_000)).toBe(10_000);
  });

  it("the server's insufficient_balance uses the same spendable amount, negative included", () => {
    const action = card(FREE, "basic", { walletPiastres: -5_000 }).action;
    expect(planErrorView("insufficient_balance", action, spendablePiastres(-5_000), "en").topUp).toEqual({ missingPiastres: 54_900, missingText: "549 EGP" });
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
    const model = page(paid("basic", "monthly", { planExpiresAt: PAST_END, planGraceUntil: GRACE }));
    expect(model.current).toBe("basic");
    expect(model.periodLine).toEqual({ key: "graceKeep", date: "Jan 12, 2027" });
  });

  it("keeps the renewal date outside grace", () => {
    expect(page(paid("pro", "monthly")).periodLine).toEqual({ key: "renewsOn", date: "Feb 1, 2027" });
    expect(page(paid("pro", "monthly", { planCancelAtPeriodEnd: true })).periodLine).toEqual({ key: "endsOn", date: "Feb 1, 2027" });
    expect(page(paid("pro", "monthly", { planNext: "basic" })).periodLine).toEqual({ key: "changesOn", date: "Feb 1, 2027" });
  });

  it("shows a grant's end, and nothing on Free", () => {
    expect(page(paid("pro", "monthly", { planAdminGranted: true })).periodLine).toEqual({ key: "grantedUntil", date: "Feb 1, 2027" });
    expect(page(paid("pro", "monthly", { planAdminGranted: true, planExpiresAt: null })).periodLine).toEqual({ key: "granted", date: "" });
    expect(page(FREE).periodLine).toBeNull();
  });

  it("keeps the cards' actions as they were", () => {
    const inGrace = page(paid("basic", "monthly", { planExpiresAt: PAST_END, planGraceUntil: GRACE }));
    expect(inGrace.cards.find((c) => c.id === "pro")!.action.kind).toBe("upgrade");
  });
});

describe("card items (same lines as tallaby.com)", () => {
  const items = (id: "free" | "basic" | "pro") => {
    const limits = card(FREE, id).limits;
    return planCardItems(id, limits, card(FREE, "free").limits.credits);
  };
  const keys = (id: "free" | "basic" | "pro") => items(id).map((i) => i.key);

  it("Free: unlimited line, no store line, plain AI credits, WhatsApp, support", () => {
    expect(keys("free")).toEqual(["unlimited", "languagesCount", "staffCount", "creditsBase", "emailsCount", "whatsapp", "support"]);
  });

  it("Basic: no commission first, stores, a 5x credits multiple, then everything in Starter and the free setup", () => {
    expect(keys("basic")).toEqual([
      "ordersNoFee", "storesCount", "languagesCount", "staffCount", "creditsMultiple", "emailsCount", "everythingStarter", "setup", "support",
    ]);
    expect(items("basic").find((i) => i.key === "creditsMultiple")!.values).toEqual({ x: 5 });
  });

  it("Pro: unlimited languages, credits multiple rounded up to 20x, everything in Basic, no setup line", () => {
    expect(keys("pro")).toEqual(["ordersNoFee", "storesCount", "languagesUnlimited", "staffCount", "creditsMultiple", "emailsCount", "everythingBasic", "support"]);
    expect(items("pro").find((i) => i.key === "creditsMultiple")!.values).toEqual({ x: 20 });
  });

  it("passes the plan's real limits as values", () => {
    expect(items("basic").find((i) => i.key === "storesCount")!.values).toEqual({ n: 5 });
    expect(items("pro").find((i) => i.key === "emailsCount")!.values).toEqual({ count: 10000 });
  });
});
