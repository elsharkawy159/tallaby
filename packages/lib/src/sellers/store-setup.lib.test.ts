import { describe, expect, it } from "vitest";
import {
  STORE_SETUP_OPTIONAL_STEPS,
  STORE_SETUP_REQUIRED_STEP_KEYS,
  STORE_SETUP_STEP_KEYS,
  isStoreSetupDone,
  missingStoreSetupSteps,
  storeSetupStepHref,
  type StoreSetupFlags,
} from "./store-setup.lib";

const STORE = "33333333-3333-4333-8333-333333333333";
const none: StoreSetupFlags = {
  template: false,
  brand: false,
  product: false,
  publish: false,
  shipping: false,
  payments: false,
  domain: false,
  seo: false,
  wallet: false,
};
const all: StoreSetupFlags = {
  template: true,
  brand: true,
  product: true,
  publish: true,
  shipping: true,
  payments: true,
  domain: true,
  seo: true,
  wallet: true,
};

describe("store setup steps (one ordered path, F-145a, owner 2026-12-13)", () => {
  it("are product, delivery, theme, identity, wallet, then the optional domain and seo", () => {
    expect(STORE_SETUP_STEP_KEYS).toEqual(["product", "delivery", "theme", "identity", "wallet", "domain", "seo"]);
  });

  it("make domain and SEO optional; the rest are required", () => {
    expect([...STORE_SETUP_OPTIONAL_STEPS].sort()).toEqual(["domain", "seo"]);
    expect(STORE_SETUP_REQUIRED_STEP_KEYS).toEqual(["product", "delivery", "theme", "identity", "wallet"]);
    expect(STORE_SETUP_REQUIRED_STEP_KEYS).toEqual(STORE_SETUP_STEP_KEYS.filter((key) => !STORE_SETUP_OPTIONAL_STEPS.has(key)));
  });

  it("are done once every required step is done; optional steps, payments and publishing don't count", () => {
    expect(isStoreSetupDone(all)).toBe(true);
    expect(isStoreSetupDone({ ...all, domain: false, seo: false, payments: false, publish: false })).toBe(true);
    for (const key of ["product", "shipping", "template", "brand", "wallet"] as const) {
      expect(isStoreSetupDone({ ...all, [key]: false })).toBe(false);
    }
    expect(isStoreSetupDone(none)).toBe(false);
  });

  it("list only the missing required steps", () => {
    expect(missingStoreSetupSteps({ ...all, brand: false })).toEqual(["identity"]);
    expect(missingStoreSetupSteps({ ...all, template: false })).toEqual(["theme"]);
    expect(missingStoreSetupSteps({ ...all, shipping: false })).toEqual(["delivery"]);
    expect(missingStoreSetupSteps({ ...all, shipping: false, marked: ["delivery"] })).toEqual([]);
    expect(missingStoreSetupSteps(none)).toEqual(["product", "delivery", "theme", "identity", "wallet"]);
    // The signup preset theme (Classic) is not a choice: the theme step stays open until the seller picks one.
    expect(missingStoreSetupSteps({ ...all, templatePreset: true })).toEqual(["theme"]);
    expect(isStoreSetupDone({ ...all, templatePreset: true })).toBe(false);
  });

  it("link each step to the same dashboard pages as the home cards", () => {
    expect(storeSetupStepHref("product", STORE)).toBe(`/stores/${STORE}/products/add`);
    expect(storeSetupStepHref("delivery", STORE)).toBe(`/stores/${STORE}/settings/delivery`);
    expect(storeSetupStepHref("theme", STORE)).toBe(`/stores/${STORE}/website/templates`);
    expect(storeSetupStepHref("identity", STORE)).toBe(`/stores/${STORE}/website/design`);
    expect(storeSetupStepHref("domain", STORE)).toBe(`/stores/${STORE}/settings/domain`);
    expect(storeSetupStepHref("seo", STORE)).toBe(`/stores/${STORE}/settings/seo`);
    expect(storeSetupStepHref("wallet", STORE)).toBe("/wallet");
  });
});
