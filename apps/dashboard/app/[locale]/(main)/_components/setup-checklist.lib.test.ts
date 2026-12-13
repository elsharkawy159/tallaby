import { describe, expect, it } from "vitest";
import {
  ANDROID_APP_URL,
  buildHomeSteps,
  buildSetupTasks,
  countedHomeSteps,
  isAndroidUserAgent,
  isSetupDone,
  shouldShowAppStep,
  nextHomeStep,
  showFirstOrderHome,
  showSetupOnlyHome,
  walletStepDaysLeft,
  type SetupFlags,
} from "./setup-checklist.lib";
import { pickSetupNextStep } from "./setup-next-step.lib";
import type { OrderLock } from "@workspace/lib/billing/order-grace";

const STORE = "33333333-3333-4333-8333-333333333333";
const none: SetupFlags = { template: false, brand: false, product: false, publish: false, shipping: false, payments: false, domain: false, seo: false, wallet: false };
const all: SetupFlags = { template: true, brand: true, product: true, publish: true, shipping: true, payments: true, domain: true, seo: true, wallet: true };
/** Every required step done, the optional ones not. */
const required: SetupFlags = { ...none, template: true, brand: true, product: true, shipping: true, wallet: true };

describe("buildHomeSteps", () => {
  it("orders the steps product, delivery, theme, identity, wallet, then domain and seo (F-145a)", () => {
    expect(buildHomeSteps(none, STORE).map((s) => s.key)).toEqual(["product", "delivery", "theme", "identity", "wallet", "domain", "seo"]);
  });

  it("marks only domain and SEO optional", () => {
    expect(buildHomeSteps(none, STORE).filter((s) => s.optional).map((s) => s.key)).toEqual(["domain", "seo"]);
  });

  it("links store steps to the selected store and the wallet to the seller's wallet", () => {
    const hrefs = Object.fromEntries(buildHomeSteps(none, STORE).map((s) => [s.key, s.href]));
    expect(hrefs).toEqual({
      product: `/stores/${STORE}/products/add?method=ai`,
      delivery: `/stores/${STORE}/shipping`,
      theme: `/stores/${STORE}/website/templates`,
      identity: `/stores/${STORE}/website/design`,
      domain: `/stores/${STORE}/settings/domain`,
      seo: `/stores/${STORE}/settings/seo`,
      wallet: "/wallet",
    });
  });

  it("opens the plain form once there is a product", () => {
    expect(buildHomeSteps({ ...none, product: true }, STORE)[0]!.href).toBe(`/stores/${STORE}/products/add`);
  });

  it("marks each step done from its own flag", () => {
    const done = (f: SetupFlags) => Object.fromEntries(buildHomeSteps(f, STORE).map((s) => [s.key, s.done]));
    expect(done({ ...none, template: true })).toMatchObject({ theme: true, identity: false });
    expect(done({ ...none, shipping: true })).toMatchObject({ delivery: true, theme: false });
    expect(done({ ...none, brand: true })).toMatchObject({ theme: false, identity: true });
    expect(done({ ...none, domain: true, seo: true, wallet: true })).toMatchObject({ domain: true, seo: true, wallet: true });
  });

  it("keeps only the product and the wallet when the seller has no store", () => {
    expect(buildHomeSteps(none, null).map((s) => s.key)).toEqual(["product", "wallet"]);
  });
});

describe("nextHomeStep (the next-step badge)", () => {
  it("is the first open required step, in order", () => {
    expect(nextHomeStep(buildHomeSteps(none, STORE))?.key).toBe("product");
    expect(nextHomeStep(buildHomeSteps({ ...none, product: true }, STORE))?.key).toBe("delivery");
    expect(nextHomeStep(buildHomeSteps({ ...none, product: true, shipping: true }, STORE))?.key).toBe("theme");
    expect(nextHomeStep(buildHomeSteps({ ...none, product: true, shipping: true, template: true }, STORE))?.key).toBe("identity");
  });

  it("skips the optional steps and lands on the wallet", () => {
    expect(nextHomeStep(buildHomeSteps({ ...none, product: true, shipping: true, template: true, brand: true }, STORE))?.key).toBe("wallet");
  });

  it("goes back to an earlier open step a seller skipped", () => {
    expect(nextHomeStep(buildHomeSteps({ ...required, product: false }, STORE))?.key).toBe("product");
  });

  it("is undefined once every required step is done, even with domain and SEO open", () => {
    expect(nextHomeStep(buildHomeSteps(required, STORE))).toBeUndefined();
  });
});

describe("isSetupDone", () => {
  it("needs product, delivery, theme, identity and wallet", () => {
    expect(isSetupDone(all, STORE)).toBe(true);
    expect(isSetupDone(required, STORE)).toBe(true);
    for (const key of ["template", "brand", "product", "shipping", "wallet"] as const) {
      expect(isSetupDone({ ...all, [key]: false }, STORE)).toBe(false);
    }
  });

  it("never needs domain, SEO, payments or publishing", () => {
    expect(isSetupDone({ ...required, domain: false, seo: false, payments: false, publish: false }, STORE)).toBe(true);
  });

  it("needs the product and the wallet when the seller has no store", () => {
    expect(isSetupDone({ ...none, product: true }, null)).toBe(false);
    expect(isSetupDone({ ...none, product: true, wallet: true }, null)).toBe(true);
  });
});

describe("showSetupOnlyHome", () => {
  it("shows only the setup cards to a new seller with setup open", () => {
    expect(showSetupOnlyHome({ flags: none, storeId: STORE, hasRealOrders: false })).toBe(true);
    expect(showSetupOnlyHome({ flags: { ...all, wallet: false }, storeId: STORE, hasRealOrders: false })).toBe(true);
  });

  it("shows the metrics once the required steps are done", () => {
    expect(showSetupOnlyHome({ flags: required, storeId: STORE, hasRealOrders: false })).toBe(false);
  });

  it("always shows the metrics to a seller with real orders, even with a step missing", () => {
    expect(showSetupOnlyHome({ flags: none, storeId: STORE, hasRealOrders: true })).toBe(false);
  });
});

describe("showFirstOrderHome (F-145a, D4)", () => {
  it("hides the metric blocks until the first real order, whatever the setup", () => {
    expect(showFirstOrderHome({ hasRealOrders: false })).toBe(true);
    expect(showFirstOrderHome({ hasRealOrders: true })).toBe(false);
  });
});

describe("buildSetupTasks (prompt steps, same keys)", () => {
  it("leads with the product: product, template, brand, shipping (owner 2026-11-25)", () => {
    expect(buildSetupTasks(none, STORE).map((t) => t.key)).toEqual(["product", "template", "brand", "shipping"]);
    expect(buildSetupTasks(none, null).map((t) => t.key)).toEqual(["product"]);
    expect(buildSetupTasks(none, STORE).filter((t) => t.optional).map((t) => t.key)).toEqual(["shipping"]);
  });
});

describe("shared setup rule (F-94 reminder emails)", () => {
  it("is the same rule as @workspace/lib's isStoreSetupDone for every flag combination", async () => {
    const { STORE_SETUP_STEP_KEYS, STORE_SETUP_REQUIRED_STEP_KEYS, isStoreSetupDone } = await import("@workspace/lib/sellers");
    expect(buildHomeSteps(none, STORE).map((s) => s.key)).toEqual([...STORE_SETUP_STEP_KEYS]);
    expect(buildHomeSteps(none, STORE).filter((s) => !s.optional).map((s) => s.key)).toEqual([...STORE_SETUP_REQUIRED_STEP_KEYS]);
    const keys = [...Object.keys(none), "walletFunded"] as (keyof SetupFlags)[];
    for (let mask = 0; mask < 1 << keys.length; mask++) {
      const flags = Object.fromEntries(keys.map((k, i) => [k, Boolean(mask & (1 << i))])) as unknown as SetupFlags;
      expect(isSetupDone(flags, STORE)).toBe(isStoreSetupDone(flags));
      expect(isSetupDone({ ...flags, marked: ["theme", "wallet"] }, STORE)).toBe(isStoreSetupDone({ ...flags, marked: ["theme", "wallet"] }));
    }
  });
});

describe("a wallet above 0 (owner 2026-11-28)", () => {
  it("hides the wallet step and counts it as done", () => {
    const flags: SetupFlags = { ...required, wallet: false, walletFunded: true };
    expect(buildHomeSteps(flags, STORE).map((s) => s.key)).not.toContain("wallet");
    expect(buildHomeSteps({ ...none, walletFunded: true }, null).map((s) => s.key)).toEqual(["product"]);
    expect(isSetupDone(flags, STORE)).toBe(true);
  });

  it("keeps the wallet step for an empty or negative wallet", () => {
    expect(buildHomeSteps({ ...none, walletFunded: false }, STORE).map((s) => s.key)).toContain("wallet");
  });
});

describe("Get the app (F-141; Android only, after the first product, F-145a D5)", () => {
  it("waits for the product step, then sits right after it and is never the next step", () => {
    expect(buildHomeSteps(none, STORE, { showApp: true }).map((s) => s.key)).not.toContain("app");
    const steps = buildHomeSteps({ ...none, product: true }, STORE, { showApp: true });
    expect(steps.map((s) => s.key)).toEqual(["product", "app", "delivery", "theme", "identity", "wallet", "domain", "seo"]);
    expect(steps[1]).toMatchObject({
      href: ANDROID_APP_URL,
      external: true,
      counts: false,
      optional: false,
      canMark: false,
      markedByHand: false,
      done: false,
    });
    expect(nextHomeStep(steps)?.key).toBe("delivery");
    expect(buildHomeSteps({ ...none, product: true }, null, { showApp: true }).map((s) => s.key)).toEqual(["product", "app", "wallet"]);
    // A product marked done by hand counts too.
    expect(buildHomeSteps({ ...none, marked: ["product"] }, STORE, { showApp: true }).map((s) => s.key)).toContain("app");
  });

  it("shows no app card by default, so other callers keep their steps", () => {
    expect(buildHomeSteps(none, STORE).map((s) => s.key)).not.toContain("app");
    expect(buildHomeSteps(none, STORE, {}).every((s) => s.counts && !s.external)).toBe(true);
  });

  it("shows only on Android, and never once the app was opened or the card skipped", () => {
    const show = (userAgent: string | null, closed = false) => shouldShowAppStep({ android: isAndroidUserAgent(userAgent), closed });
    expect(show("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36")).toBe(true);
    expect(show("Mozilla/5.0 (Linux; Android 14; Pixel 8)", true)).toBe(false);
    // Not on computers, iPhones or iPads.
    expect(show("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36")).toBe(false);
    expect(show("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Safari/605.1.15")).toBe(false);
    expect(show("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")).toBe(false);
    expect(show("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)")).toBe(false);
    expect(show(null)).toBe(false);
  });

  it("makes the product the next step when the app card isn't shown", () => {
    expect(nextHomeStep(buildHomeSteps(none, STORE, { showApp: false }))?.key).toBe("product");
  });

  it("never counts toward setup: the ring, isSetupDone and showSetupOnlyHome are unchanged", () => {
    const product = { ...none, product: true };
    expect(countedHomeSteps(buildHomeSteps(product, STORE, { showApp: true })).map((s) => s.key)).toEqual(["product", "delivery", "theme", "identity", "wallet"]);
    expect(countedHomeSteps(buildHomeSteps(product, STORE, { showApp: true }))).toEqual(countedHomeSteps(buildHomeSteps(product, STORE)));
    // Setup done with the app card still open: nothing is next.
    const steps = buildHomeSteps(required, STORE, { showApp: true });
    expect(steps.map((s) => s.key)).toContain("app");
    expect(nextHomeStep(steps)).toBeUndefined();
    expect(isSetupDone(required, STORE)).toBe(true);
    expect(showSetupOnlyHome({ flags: required, storeId: STORE, hasRealOrders: false })).toBe(false);
  });
});

describe("Mark as done (owner 2026-11-28)", () => {
  it("counts a marked step as done and offers to undo only a hand mark", () => {
    const steps = buildHomeSteps({ ...none, template: true, shipping: true, marked: ["product", "theme", "seo"] }, STORE);
    const by = Object.fromEntries(steps.map((s) => [s.key, s]));
    expect(by.product).toMatchObject({ done: true, markedByHand: true, canMark: false });
    // Done by its data: the mark changes nothing and there's nothing to undo.
    expect(by.theme).toMatchObject({ done: true, markedByHand: false, canMark: false });
    expect(by.identity).toMatchObject({ done: false, markedByHand: false, canMark: true });
    expect(nextHomeStep(steps)?.key).toBe("identity");
  });

  it("finishes setup once every required step is marked", () => {
    expect(isSetupDone({ ...none, marked: ["product", "theme", "identity", "wallet"] }, STORE)).toBe(false);
    expect(isSetupDone({ ...none, marked: ["product", "delivery", "theme", "identity", "wallet"] }, STORE)).toBe(true);
  });

  it("can't mark a store step when the seller has no store", () => {
    const by = Object.fromEntries(buildHomeSteps(none, null).map((s) => [s.key, s.canMark]));
    expect(by).toEqual({ product: false, wallet: true });
  });
});

describe("the delivery step (F-145a)", () => {
  it("is required, needs a store, and can be marked done by hand", () => {
    expect(buildHomeSteps(none, null).map((s) => s.key)).not.toContain("delivery");
    const by = Object.fromEntries(buildHomeSteps(none, STORE).map((s) => [s.key, s]));
    expect(by.delivery).toMatchObject({ optional: false, counts: true, done: false, canMark: true });
    expect(isSetupDone({ ...required, shipping: false, marked: ["delivery"] }, STORE)).toBe(true);
  });
});

describe("the preset theme (F-145a)", () => {
  it("stays done and is flagged so the card says a theme is already set", () => {
    const by = Object.fromEntries(buildHomeSteps({ ...none, template: true, templatePreset: true }, STORE).map((s) => [s.key, s]));
    expect(by.theme).toMatchObject({ done: true, preset: true });
    expect(isSetupDone({ ...required, templatePreset: true }, STORE)).toBe(true);
  });

  it("is not flagged for a theme the seller picked", () => {
    const by = Object.fromEntries(buildHomeSteps({ ...none, template: true }, STORE).map((s) => [s.key, s]));
    expect(by.theme?.preset).toBeUndefined();
  });
});

describe("header next step and home badge agree (F-145a)", () => {
  it("is the same step for every flag combination, with or without the app card", () => {
    const keys = ["product", "shipping", "template", "brand", "wallet", "walletFunded"] as const;
    for (let mask = 0; mask < 1 << keys.length; mask++) {
      const flags = { ...none, ...Object.fromEntries(keys.map((k, i) => [k, Boolean(mask & (1 << i))])) } as SetupFlags;
      for (const storeId of [STORE, null]) {
        const header = pickSetupNextStep(flags, storeId);
        for (const showApp of [true, false]) {
          const badge = nextHomeStep(buildHomeSteps(flags, storeId, { showApp }));
          expect(header.done ? undefined : header.key).toBe(badge?.key);
        }
      }
    }
  });
});

describe("walletStepDaysLeft (F-145a, D3)", () => {
  const at = new Date("2026-12-13T10:00:00Z");
  const lock = (over: Partial<OrderLock> = {}): OrderLock => ({
    activated: false,
    ordersLocked: false,
    firstOrderId: null,
    pendingReview: false,
    storeOffline: false,
    grace: { endsAt: "2026-12-15T10:00:00Z", offlineAt: "2026-12-15T10:00:00Z", firstOrderReceived: false, endedBy: null },
    ...over,
  });

  it("counts the days until the stores go offline, like the top-up notice", () => {
    expect(walletStepDaysLeft(lock(), at)).toBe(2);
    expect(walletStepDaysLeft(lock({ grace: { endsAt: "x", offlineAt: "2026-12-13T20:00:00Z", firstOrderReceived: false, endedBy: null } }), at)).toBe(1);
  });

  it("is null with no countdown: activated, before the USD switch, a top-up in review, or already offline", () => {
    expect(walletStepDaysLeft(lock({ activated: true }), at)).toBeNull();
    expect(walletStepDaysLeft(lock({ grace: null }), at)).toBeNull();
    expect(walletStepDaysLeft(lock({ pendingReview: true }), at)).toBeNull();
    expect(walletStepDaysLeft(lock({ storeOffline: true }), at)).toBeNull();
  });
});
