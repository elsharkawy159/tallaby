import { describe, expect, it } from "vitest";
import {
  ADMIN_AUDIT_ACTIONS,
  adminStoreActionSchema,
  changedFields,
  decimalToPiastres,
  isAdminWriteRole,
  piastresToDecimal,
  sellerOverrideSchema,
  sellerMessageSchema,
  walletAdjustmentSchema,
} from "./admin.lib";

const sellerId = "11111111-1111-4111-8111-111111111111";
const storeId = "22222222-2222-4222-8222-222222222222";
const key = "33333333-3333-4333-8333-333333333333";

describe("decimalToPiastres / piastresToDecimal", () => {
  it("parses exact decimals without floating point", () => {
    expect(decimalToPiastres("12.5")).toBe(1250);
    expect(decimalToPiastres("-0.01")).toBe(-1);
    expect(decimalToPiastres("0.10")).toBe(10);
    expect(decimalToPiastres("99999999.99")).toBe(9_999_999_999);
    expect(decimalToPiastres("-0")).toBe(0);
  });

  it("rejects malformed amounts", () => {
    for (const bad of ["", "1.234", "1e3", "abc", "1,000", "--1", ".5", "123456789"]) {
      expect(decimalToPiastres(bad)).toBeNull();
    }
  });

  it("formats piastres as 2-dp strings", () => {
    expect(piastresToDecimal(1250)).toBe("12.50");
    expect(piastresToDecimal(-1)).toBe("-0.01");
    expect(piastresToDecimal(0)).toBe("0.00");
  });
});

describe("isAdminWriteRole", () => {
  it("allows admins only", () => {
    expect(isAdminWriteRole("admin")).toBe(true);
    expect(isAdminWriteRole("super_admin")).toBe(true);
    for (const role of ["seller", "customer", "support", "moderator", "", null, undefined]) {
      expect(isAdminWriteRole(role)).toBe(false);
    }
  });
});

describe("sellerOverrideSchema", () => {
  const reason = "Owner approved";

  it("accepts each override with a reason", () => {
    const inputs = [
      { action: "set_plan", sellerId, reason, plan: "free" },
      { action: "set_plan", sellerId, reason, plan: "pro" },
      { action: "set_plan", sellerId, reason, plan: "pro", planExpiresAt: null },
      { action: "set_plan", sellerId, reason, plan: "pro", planExpiresAt: "2026-12-01T23:59:59.000Z" },
      { action: "set_store_limit", sellerId, reason, maxStoresOverride: 5 },
      { action: "set_store_limit", sellerId, reason, maxStoresOverride: null },
      { action: "set_fee_plan", sellerId, reason, feePlan: "flat_5" },
      { action: "extend_trial", sellerId, reason, endsAt: "2026-12-01T00:00:00.000Z" },
      { action: "grant_trial", sellerId, reason },
      { action: "revoke_trial", sellerId, reason },
      { action: "set_commission_exempt", sellerId, reason, exempt: true },
      { action: "set_negative_limit", sellerId, reason, negativeLimit: null },
    ];
    for (const input of inputs) expect(sellerOverrideSchema.safeParse(input).success).toBe(true);
  });

  it("normalises the negative limit to 2 dp", () => {
    const parsed = sellerOverrideSchema.parse({ action: "set_negative_limit", sellerId, reason, negativeLimit: "250" });
    expect(parsed).toMatchObject({ negativeLimit: "250.00" });
  });

  it("requires a real reason and rejects unknown plans, fields and ids", () => {
    const bad = [
      { action: "set_plan", sellerId, reason: "  ", plan: "free" },
      { action: "set_plan", sellerId, plan: "free" },
      { action: "set_plan", sellerId, reason, plan: "gold" },
      // Basic is bought from the wallet only: an admin can't set a forever, never-charged Basic.
      { action: "set_plan", sellerId, reason, plan: "basic" },
      { action: "set_plan", sellerId, reason, plan: "pro", planExpiresAt: "next month" },
      { action: "set_fee_plan", sellerId, reason, feePlan: "five_percent" },
      { action: "set_store_limit", sellerId, reason, maxStoresOverride: 1.5 },
      { action: "set_store_limit", sellerId, reason, maxStoresOverride: 101 },
      { action: "set_store_limit", sellerId, reason, maxStoresOverride: -1 },
      { action: "extend_trial", sellerId, reason, endsAt: "tomorrow" },
      { action: "set_negative_limit", sellerId, reason, negativeLimit: "-5" },
      { action: "set_negative_limit", sellerId, reason, negativeLimit: "100001" },
      { action: "grant_trial", sellerId: "not-a-uuid", reason },
      { action: "grant_trial", sellerId, reason, feeTrialStartedAt: null },
      { action: "set_balance", sellerId, reason },
      { action: "set_plan", sellerId, reason: "x".repeat(501), plan: "free" },
    ];
    for (const input of bad) expect(sellerOverrideSchema.safeParse(input).success).toBe(false);
  });
});

describe("adminStoreActionSchema", () => {
  it("accepts the three store actions and rejects others", () => {
    for (const action of ["unpublish_store", "suspend_store", "unsuspend_store"]) {
      expect(adminStoreActionSchema.safeParse({ action, sellerId, storeId, reason: "Policy breach" }).success).toBe(true);
    }
    expect(adminStoreActionSchema.safeParse({ action: "delete_store", sellerId, storeId, reason: "x y z" }).success).toBe(false);
    expect(adminStoreActionSchema.safeParse({ action: "suspend_store", sellerId, storeId }).success).toBe(false);
  });
});

describe("walletAdjustmentSchema", () => {
  const base = { sellerId, reason: "Goodwill credit", idempotencyKey: key };

  it("normalises signed amounts", () => {
    expect(walletAdjustmentSchema.parse({ ...base, amount: "50" }).amount).toBe("50.00");
    expect(walletAdjustmentSchema.parse({ ...base, amount: " -12.5 ", storeId }).amount).toBe("-12.50");
  });

  it("rejects zero, too large, malformed amounts and a missing key or reason", () => {
    for (const amount of ["0", "0.00", "-0", "100000.01", "-100000.01", "1.234", "1e2", ""]) {
      expect(walletAdjustmentSchema.safeParse({ ...base, amount }).success).toBe(false);
    }
    expect(walletAdjustmentSchema.safeParse({ ...base, amount: "100000" }).success).toBe(true);
    expect(walletAdjustmentSchema.safeParse({ ...base, amount: "5", idempotencyKey: "abc" }).success).toBe(false);
    expect(walletAdjustmentSchema.safeParse({ ...base, amount: "5", reason: "" }).success).toBe(false);
    expect(walletAdjustmentSchema.safeParse({ ...base, amount: "5", type: "sale" }).success).toBe(false);
  });

  it("takes EGP only (wallets are EGP since 0217)", () => {
    expect(walletAdjustmentSchema.safeParse({ ...base, amount: "5", currency: "EGP" }).success).toBe(true);
    expect(walletAdjustmentSchema.safeParse({ ...base, amount: "5", currency: "USD" }).success).toBe(false);
  });
});

describe("store-site admin audit actions", () => {
  const NEW_ACTIONS = [
    "open_store_editor", "publish_store_site", "unpublish_store_site", "restore_store_revision",
    "discard_store_draft", "change_store_page", "apply_store_template",
    "update_store_details", "update_store_design", "update_store_social", "update_store_seo",
    "create_template", "publish_template_version", "restore_template_version", "delete_template",
    "create_library_section", "update_library_section", "publish_library_section",
    "hide_library_section", "delete_library_section",
  ];
  it("lists every store-site action once and each fits the DB check (^[a-z][a-z_]{2,63}$)", () => {
    for (const action of NEW_ACTIONS) {
      expect((ADMIN_AUDIT_ACTIONS as readonly string[]).filter((a) => a === action)).toHaveLength(1);
      expect(action).toMatch(/^[a-z][a-z_]{2,63}$/);
    }
    expect(new Set(ADMIN_AUDIT_ACTIONS).size).toBe(ADMIN_AUDIT_ACTIONS.length);
  });
});

describe("changedFields (F-156)", () => {
  it("keeps only the fields that changed", () => {
    expect(changedFields({ a: 1, b: "x", c: { d: 1 } }, { a: 2, b: "x", c: { d: 1 } }, ["a", "b", "c"])).toEqual({
      before: { a: 1 },
      after: { a: 2 },
    });
  });

  it("is null when nothing changed, and only looks at the listed fields", () => {
    expect(changedFields({ a: null, b: 1 }, { a: undefined, b: 2 }, ["a"])).toBeNull();
  });

  it("notes a removed value as null and cuts long ones", () => {
    const change = changedFields<Record<string, unknown>>(
      { text: "x".repeat(600), list: ["y".repeat(3000)], gone: "z" },
      { text: "short", list: [] },
      ["text", "list", "gone"],
    )!;
    expect(change.before.text).toBe(`${"x".repeat(500)}…`);
    expect((change.before.list as string).length).toBe(2001);
    expect(change.after).toEqual({ text: "short", list: [], gone: null });
  });
});

describe("sellerMessageSchema (0131)", () => {
  const ok = {
    sellerId: "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b",
    title: " Hello ",
    body: "Your store is live",
    idempotencyKey: "7f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b",
  };

  it("trims, makes an empty link null and keeps a dashboard path", () => {
    expect(sellerMessageSchema.parse(ok)).toMatchObject({ title: "Hello", link: null });
    expect(sellerMessageSchema.parse({ ...ok, link: "" }).link).toBeNull();
    expect(sellerMessageSchema.parse({ ...ok, link: "/wallet" }).link).toBe("/wallet");
  });

  it("refuses empty text, long text, outside links and extra fields", () => {
    expect(sellerMessageSchema.safeParse({ ...ok, title: "  " }).success).toBe(false);
    expect(sellerMessageSchema.safeParse({ ...ok, body: "x".repeat(501) }).success).toBe(false);
    expect(sellerMessageSchema.safeParse({ ...ok, link: "https://evil.com" }).success).toBe(false);
    expect(sellerMessageSchema.safeParse({ ...ok, link: "//evil.com" }).success).toBe(false);
    expect(sellerMessageSchema.safeParse({ ...ok, idempotencyKey: "x" }).success).toBe(false);
    expect(sellerMessageSchema.safeParse({ ...ok, sellerName: "x" }).success).toBe(false);
  });
});
