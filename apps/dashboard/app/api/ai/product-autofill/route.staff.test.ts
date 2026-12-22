import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { asStaff, defaultWorld, OWNER, OWNER_STORE_2, STORE, staffWorldModule, type World } from "@/lib/auth/staff-world.fixture";

/**
 * AI product autofill for staff (F-09d, threat T17): a products member of a
 * shared store uses AI with the OWNER's account, so the daily cap, credits
 * and usage rows are the owner's. Other roles and stores are refused before
 * any AI or cap check.
 */

let world: World = defaultWorld();
const ai = vi.hoisted(() => ({
  checkDailyCap: vi.fn(async () => ({ allowed: true, remaining: 5 })),
  autofillProduct: vi.fn(async () => ({ output: { ok: true }, cached: false })),
  recordAutofillPrompt: vi.fn(async () => {}),
  billingLive: false,
  claimAiCredits: vi.fn(async () => ({ ok: true, reference: "ref-1" })),
  getAiCreditStatus: vi.fn(async () => ({ total: 42 })),
}));

vi.mock("@/lib/auth/require-seller.server", () => staffWorldModule(() => world));
vi.mock("@workspace/ai", () => ({
  aiConfigured: () => true,
  aiErrorKind: () => "failed",
  checkDailyCap: ai.checkDailyCap,
  logAiUsage: vi.fn(),
  modelIdForTier: () => "model",
}));
vi.mock("@workspace/db", () => ({
  db: { select: () => ({ from: () => ({ where: async () => [{ plan: "free", planExpiresAt: null, planGraceUntil: null }] }) }) },
  eq: vi.fn(),
  sellers: {},
}));
vi.mock("@workspace/lib/billing", () => ({ isPaidActive: () => false }));
vi.mock("@workspace/lib/billing/credits", () => ({
  claimAiCredits: ai.claimAiCredits,
  getAiCreditStatus: ai.getAiCreditStatus,
  refundAiCredit: vi.fn(async () => {}),
}));
vi.mock("@workspace/lib/billing/credit-costs", () => ({ aiCreditCost: () => 1 }));
vi.mock("@workspace/lib/billing/server", () => ({ getBillingState: async () => ({ billingLive: ai.billingLive }) }));
vi.mock("@workspace/lib/products/ai-prompts/server", () => ({ recordAutofillPrompt: ai.recordAutofillPrompt }));
vi.mock("@/app/[locale]/(main)/stores/[storeId]/products/add/ai/ai-autofill.server", () => ({ autofillProduct: ai.autofillProduct }));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: async () => true }));
vi.mock("@workspace/lib/stores/scope/server", () => ({
  productInStore: () => "IN",
  storeHasProduct: async () => true,
  taxonomyItemsInStore: async () => true,
}));
vi.mock("next/navigation", () => ({ notFound: vi.fn() }));
vi.mock("@/i18n/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "ar" }));

const { POST } = await import("./route");

function request(storeId: string): NextRequest {
  const body = new FormData();
  body.append("text", "Cotton shirt, blue");
  body.append("storeId", storeId);
  return new Request("http://dashboard.test/api/ai/product-autofill", { method: "POST", body }) as unknown as NextRequest;
}

beforeEach(() => {
  world = defaultWorld();
  vi.clearAllMocks();
  ai.billingLive = false;
});

describe("product autofill: whose AI allowance", () => {
  it("the owner spends their own (unchanged)", async () => {
    const response = await POST(request(STORE));
    expect(response.status).toBe(200);
    expect(ai.checkDailyCap).toHaveBeenCalledWith(OWNER, expect.any(String), expect.any(Number));
    expect(ai.autofillProduct).toHaveBeenCalledWith(expect.objectContaining({ sellerId: OWNER, storeId: STORE }), expect.anything());
  });

  it("a products member of the store spends the OWNER's, under the owner's daily cap", async () => {
    asStaff(world, "products");
    const response = await POST(request(STORE));
    expect(response.status).toBe(200);
    expect(ai.checkDailyCap).toHaveBeenCalledWith(OWNER, expect.any(String), expect.any(Number));
    expect(ai.recordAutofillPrompt).toHaveBeenCalledWith(expect.objectContaining({ sellerId: OWNER, storeId: STORE }));
  });

  it("the credit balance is the owner's to see: staff get none in the answer", async () => {
    ai.billingLive = true;
    const owner = await (await POST(request(STORE))).json();
    expect(owner.result.creditsRemaining).toBe(42);
    asStaff(world, "products");
    const staff = await (await POST(request(STORE))).json();
    expect(staff.ok).toBe(true);
    expect(staff.result).not.toHaveProperty("creditsRemaining");
    expect(ai.claimAiCredits).toHaveBeenLastCalledWith(OWNER, expect.any(String), 1);
    expect(ai.getAiCreditStatus).toHaveBeenCalledTimes(1);
  });

  it("refuses the orders and website roles, another store and removed members before any AI", async () => {
    for (const [role, store, status] of [
      ["orders", STORE, "active"],
      ["website", STORE, "active"],
      ["products", OWNER_STORE_2, "active"],
      ["products", STORE, "removed"],
    ] as const) {
      asStaff(world, role, store, status);
      expect((await POST(request(STORE))).status).toBe(401);
    }
    expect(ai.checkDailyCap).not.toHaveBeenCalled();
    expect(ai.autofillProduct).not.toHaveBeenCalled();
  });
});
