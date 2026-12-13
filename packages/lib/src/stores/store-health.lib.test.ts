import { describe, expect, it } from "vitest";
import type { StoreSetupFlags } from "../sellers/store-setup.lib";
import { buildStoreHealth, STORE_HEALTH_GOOD_PRODUCT_COUNT, type StoreHealthCheck, type StoreHealthFacts } from "./store-health.lib";

const STORE = "6f1c1f3e-2b7a-4c3d-9e8f-0a1b2c3d4e5f";

const allSetup: StoreSetupFlags = {
  template: true,
  brand: true,
  product: true,
  publish: true,
  shipping: true,
  payments: true,
  domain: true,
  seo: true,
  wallet: true,
  walletFunded: true,
  marked: [],
};

const healthy: StoreHealthFacts = {
  setup: allSetup,
  siteStatus: "published",
  billingOffline: false,
  activeProducts: 25,
  activeProductsWithoutPhoto: 0,
  hasContact: true,
  hasReturnPolicy: true,
  ordersWaiting: 0,
  lowStockProducts: 0,
  unansweredQuestions: 0,
  walletNegative: false,
};

const check = (checks: StoreHealthCheck[], key: StoreHealthCheck["key"]) => {
  const found = checks.find((c) => c.key === key);
  if (!found) throw new Error(`no check ${key}`);
  return found;
};

describe("buildStoreHealth", () => {
  it("a healthy store passes every counted check", () => {
    const health = buildStoreHealth(healthy, STORE);
    expect(health.checks.every((c) => c.status === "ok")).toBe(true);
    expect(health.score).toBe(100);
    expect(health.passed).toBe(health.total);
    // 6 setup steps + 10 other checks; the 2 optional steps never count.
    expect(health.checks).toHaveLength(16);
    expect(health.total).toBe(14);
  });

  it("required setup steps not done fail; optional ones are tips and never count", () => {
    const setup: StoreSetupFlags = { ...allSetup, template: false, brand: false, domain: false, seo: false, wallet: false, walletFunded: false };
    const health = buildStoreHealth({ ...healthy, setup }, STORE);
    expect(check(health.checks, "setup_theme").status).toBe("fail");
    expect(check(health.checks, "setup_identity").status).toBe("fail");
    expect(check(health.checks, "setup_wallet").status).toBe("fail");
    expect(check(health.checks, "setup_product").status).toBe("ok");
    expect(check(health.checks, "setup_domain").status).toBe("tip");
    expect(check(health.checks, "setup_seo").status).toBe("tip");
    expect(health.total).toBe(14);
    expect(health.passed).toBe(11);
    expect(health.score).toBe(Math.round((11 / 14) * 100));
  });

  it("a done optional step doesn't raise the score", () => {
    const without = buildStoreHealth({ ...healthy, setup: { ...allSetup, domain: false } }, STORE);
    const withDomain = buildStoreHealth(healthy, STORE);
    expect(without.total).toBe(withDomain.total);
    expect(without.passed).toBe(withDomain.passed);
  });

  it("uses the Home's done rules: a step marked by hand is done, and a funded wallet counts", () => {
    const marked = buildStoreHealth({ ...healthy, setup: { ...allSetup, template: false, marked: ["theme"] } }, STORE);
    expect(check(marked.checks, "setup_theme").status).toBe("ok");
    const funded = buildStoreHealth({ ...healthy, setup: { ...allSetup, wallet: false, walletFunded: true } }, STORE);
    expect(check(funded.checks, "setup_wallet").status).toBe("ok");
  });

  it("the website fails when not published or offline for billing", () => {
    for (const siteStatus of ["draft", "unpublished"]) {
      const c = check(buildStoreHealth({ ...healthy, siteStatus }, STORE).checks, "website_live");
      expect(c).toEqual({ key: "website_live", status: "fail", href: `/stores/${STORE}/website` });
    }
    const billing = check(buildStoreHealth({ ...healthy, billingOffline: true }, STORE).checks, "website_live");
    expect(billing).toEqual({ key: "website_live", status: "fail", href: "/wallet" });
  });

  it("products: 0 fails, 1 to 10 warns, more than 10 is ok", () => {
    const status = (n: number) => check(buildStoreHealth({ ...healthy, activeProducts: n }, STORE).checks, "products");
    expect(status(0)).toMatchObject({ status: "fail", count: 0, href: `/stores/${STORE}/products/add` });
    expect(status(1)).toMatchObject({ status: "warn", count: 1, href: `/stores/${STORE}/products` });
    expect(status(STORE_HEALTH_GOOD_PRODUCT_COUNT)).toMatchObject({ status: "warn", count: 10 });
    expect(status(STORE_HEALTH_GOOD_PRODUCT_COUNT + 1)).toMatchObject({ status: "ok", count: 11 });
  });

  it("counts warn with their count, and are ok at zero", () => {
    const health = buildStoreHealth(
      { ...healthy, activeProductsWithoutPhoto: 3, ordersWaiting: 2, lowStockProducts: 4, unansweredQuestions: 5 },
      STORE,
    );
    expect(check(health.checks, "product_photos")).toEqual({ key: "product_photos", status: "warn", count: 3, href: `/stores/${STORE}/products` });
    expect(check(health.checks, "orders_waiting")).toEqual({ key: "orders_waiting", status: "warn", count: 2, href: `/stores/${STORE}/orders` });
    expect(check(health.checks, "stock")).toEqual({ key: "stock", status: "warn", count: 4, href: `/stores/${STORE}/products/inventory` });
    expect(check(health.checks, "questions")).toEqual({ key: "questions", status: "warn", count: 5, href: "/" });
    expect(check(buildStoreHealth(healthy, STORE).checks, "stock")).toMatchObject({ status: "ok", count: 0 });
  });

  it("shipping and the wallet below zero fail; contact and return policy warn", () => {
    const health = buildStoreHealth(
      { ...healthy, setup: { ...allSetup, shipping: false }, walletNegative: true, hasContact: false, hasReturnPolicy: false },
      STORE,
    );
    expect(check(health.checks, "shipping")).toEqual({ key: "shipping", status: "fail", href: `/stores/${STORE}/settings/delivery` });
    expect(check(health.checks, "wallet_negative")).toEqual({ key: "wallet_negative", status: "fail", href: "/wallet" });
    expect(check(health.checks, "contact")).toEqual({ key: "contact", status: "warn", href: `/stores/${STORE}/settings` });
    expect(check(health.checks, "return_policy")).toEqual({ key: "return_policy", status: "warn", href: `/stores/${STORE}/settings/policies` });
  });

  it("sorts fails, then warns, then tips, then ok, keeping the build order inside a group", () => {
    const health = buildStoreHealth(
      {
        ...healthy,
        setup: { ...allSetup, template: false, domain: false, seo: false, shipping: false },
        hasContact: false,
        unansweredQuestions: 1,
        walletNegative: true,
      },
      STORE,
    );
    const rank = { fail: 0, warn: 1, tip: 2, ok: 3 } as const;
    const ranks = health.checks.map((c) => rank[c.status]);
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    expect(health.checks.filter((c) => c.status === "fail").map((c) => c.key)).toEqual(["setup_theme", "shipping", "wallet_negative"]);
    expect(health.checks.filter((c) => c.status === "warn").map((c) => c.key)).toEqual(["contact", "questions"]);
    expect(health.checks.filter((c) => c.status === "tip").map((c) => c.key)).toEqual(["setup_domain", "setup_seo"]);
  });

  it("every store link carries the store id", () => {
    const health = buildStoreHealth({ ...healthy, setup: { ...allSetup, shipping: false } }, STORE);
    const accountLevel = new Set(["setup_wallet", "wallet_negative", "questions"]);
    for (const c of health.checks) {
      if (!accountLevel.has(c.key)) expect(c.href).toContain(STORE);
      expect(c.href.startsWith("/")).toBe(true);
    }
  });
});
