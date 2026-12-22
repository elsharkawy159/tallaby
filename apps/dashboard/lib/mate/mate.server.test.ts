import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StoreHealth } from "@workspace/lib/stores/health";

const mocks = vi.hoisted(() => ({
  isSwitchOn: vi.fn(),
  requireStore: vi.fn(),
  generateStructured: vi.fn(),
  checkDailyCap: vi.fn(),
  logAiUsage: vi.fn(),
  claimAiCredit: vi.fn(),
  refundAiCredit: vi.fn(),
  getAiCreditStatus: vi.fn(),
  getBillingState: vi.fn(),
  findDocsForQuestion: vi.fn(),
  getStoreHealth: vi.fn(),
  logMateQuestion: vi.fn(),
  sellerStores: [] as { id: string }[],
}));

class FakeAccessError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

vi.mock("next-intl/server", () => ({
  getTranslations: async ({ locale }: { locale: string }) => (key: string, values?: Record<string, unknown>) =>
    `${locale}:${key}${values ? JSON.stringify(values) : ""}`,
}));
vi.mock("@/lib/auth/require-seller.server", () => ({
  requireStore: mocks.requireStore,
  isAccessError: (error: unknown) => error instanceof FakeAccessError,
}));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: mocks.isSwitchOn }));
vi.mock("@workspace/ai", () => ({
  aiConfigured: () => true,
  aiErrorKind: () => "busy",
  checkDailyCap: mocks.checkDailyCap,
  generateStructured: mocks.generateStructured,
  logAiUsage: mocks.logAiUsage,
  modelIdForTier: () => "model",
}));
vi.mock("@workspace/db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () =>
          Object.assign(Promise.resolve([{ plan: "free", planExpiresAt: null, planGraceUntil: null }]), {
            limit: async () => mocks.sellerStores,
          }),
      }),
    }),
  },
  and: () => null,
  eq: () => null,
  isNull: () => null,
  sellers: { id: "id", plan: "plan", planExpiresAt: "e", planGraceUntil: "g" },
  stores: { id: "id", sellerId: "seller_id", deletedAt: "deleted_at" },
}));
vi.mock("@workspace/lib/billing", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/lib/billing")>()),
  isPaidActive: () => false,
}));
vi.mock("@workspace/lib/billing/credits", () => ({
  claimAiCredit: mocks.claimAiCredit,
  refundAiCredit: mocks.refundAiCredit,
  getAiCreditStatus: mocks.getAiCreditStatus,
}));
vi.mock("@workspace/lib/billing/server", () => ({ getBillingState: mocks.getBillingState }));
vi.mock("@workspace/lib/docs/docs-knowledge/server", () => ({
  DOCS_BUNDLE_VERSION: "v1-docs-bundle",
  findDocsForQuestion: mocks.findDocsForQuestion,
  docsPageByPath: (locale: string, path: string) => (path === "/marketing/coupons" ? { path, title: `${locale}:Coupons` } : null),
}));
vi.mock("@workspace/lib/stores/health/server", () => ({ getStoreHealth: mocks.getStoreHealth }));
vi.mock("./mate-log.server", () => ({ logMateQuestion: mocks.logMateQuestion }));

const { askMate, candidateStoreId, mateHealthCard } = await import("./mate.server");

const SELLER = { sellerId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", userId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" };
const OWN_STORE = "11111111-1111-4111-8111-111111111111";
const FOREIGN_STORE = "99999999-9999-4999-8999-999999999999";
const COUPONS_DOC = { path: "/marketing/coupons", title: "Coupons", description: "", section: "marketing", body: "Open Coupons, press Add coupon." };
const HEALTH: StoreHealth = { score: 50, passed: 1, total: 2, checks: [{ key: "website_live", status: "fail", href: "/x" }] };

const ask = (message: string, extra: Partial<Parameters<typeof askMate>[1]> = {}) =>
  askMate(SELLER, { message, history: [], pagePath: `/en/stores/${OWN_STORE}/products`, locale: "en", ...extra });

describe("askMate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.sellerStores = [];
    mocks.isSwitchOn.mockResolvedValue(true);
    mocks.requireStore.mockImplementation(async (id: string) => {
      if (id !== OWN_STORE) throw new FakeAccessError("not_found");
      return { seller: { sellerId: SELLER.sellerId }, store: { id } };
    });
    mocks.checkDailyCap.mockResolvedValue({ allowed: true, remaining: 10 });
    mocks.getBillingState.mockResolvedValue({ billingLive: true });
    mocks.claimAiCredit.mockResolvedValue({ ok: true, reference: "ref-1" });
    mocks.refundAiCredit.mockResolvedValue(undefined);
    mocks.getAiCreditStatus.mockResolvedValue({ total: 41 });
    mocks.findDocsForQuestion.mockReturnValue([COUPONS_DOC]);
    mocks.getStoreHealth.mockResolvedValue(HEALTH);
    mocks.logMateQuestion.mockResolvedValue("q-1");
    mocks.generateStructured.mockResolvedValue({
      object: { answer: "1. Open **Coupons**.\n2. Press **Add coupon**. https://evil.io", docPaths: ["/marketing/coupons", "/evil/x"], needsHuman: false },
      cached: false,
    });
  });

  it("answers a help question with one AI call and one point", async () => {
    const result = await ask("How do I add a coupon?");
    expect(result).toMatchObject({
      ok: true,
      questionId: "q-1",
      intent: "help",
      answer: "1. Open **Coupons**.\n2. Press **Add coupon**.",
      needsHuman: false,
      creditsRemaining: 41,
      links: [{ kind: "page", href: `/stores/${OWN_STORE}/coupons`, docsPath: "/marketing/coupons" }, { kind: "docs", title: "en:Coupons" }],
    });
    expect(mocks.claimAiCredit).toHaveBeenCalledTimes(1);
    expect(mocks.claimAiCredit).toHaveBeenCalledWith(SELLER.sellerId, "mate");
    expect(mocks.refundAiCredit).not.toHaveBeenCalled();
    const call = mocks.generateStructured.mock.calls[0]![0];
    expect(call).toMatchObject({ feature: "mate", tier: "fast", thinkingLevel: "minimal", cacheMs: 7 * 24 * 60 * 60_000 });
    // The cache key (the prompt) has the route with [storeId], never the store id.
    expect(call.content[0].text).toContain("/stores/[storeId]/products");
    expect(call.content[0].text).not.toContain(OWN_STORE);
    expect(mocks.logMateQuestion).toHaveBeenCalledWith(
      expect.objectContaining({ intent: "help", charged: true, cached: false, storeId: OWN_STORE, docPaths: ["/marketing/coupons"] }),
    );
  });

  it("does not cache a question with history, and sends the history", async () => {
    await ask("and how do I delete one?", { history: [{ role: "user", text: "coupons?" }, { role: "mate", text: "Open Coupons." }] });
    const call = mocks.generateStructured.mock.calls[0]![0];
    expect(call.cacheMs).toBe(0);
    expect(call.content[0].text).toContain("<history>");
  });

  it.each(["hi", "شكرا", "write me a poem about the sea"])("answers %s free, with no AI and no point", async (message) => {
    if (message.startsWith("write")) mocks.findDocsForQuestion.mockReturnValue([]);
    const result = await ask(message);
    expect(result.ok).toBe(true);
    expect(mocks.generateStructured).not.toHaveBeenCalled();
    expect(mocks.claimAiCredit).not.toHaveBeenCalled();
    expect(mocks.checkDailyCap).not.toHaveBeenCalled();
  });

  it.each(["talk to support", "عايز اكلم خدمة العملاء"])("answers a request for the team (%s) free, with the WhatsApp button", async (message) => {
    const result = await ask(message);
    expect(result).toMatchObject({ ok: true, intent: "canned", answer: "en:contact", showWhatsApp: true, links: [] });
    expect(mocks.generateStructured).not.toHaveBeenCalled();
    expect(mocks.claimAiCredit).not.toHaveBeenCalled();
    expect(mocks.logMateQuestion).toHaveBeenCalledWith(expect.objectContaining({ intent: "canned", charged: false }));
  });

  it("shows no WhatsApp button on ordinary answers", async () => {
    mocks.findDocsForQuestion.mockReturnValue([]);
    expect(await ask("what is the capital of France")).not.toHaveProperty("showWhatsApp");
    expect(await ask("my orders look strange")).not.toHaveProperty("showWhatsApp");
  });

  it("refuses off-topic questions with a written reply and the team", async () => {
    mocks.findDocsForQuestion.mockReturnValue([]);
    expect(await ask("what is the capital of France")).toMatchObject({ ok: true, intent: "off_topic", answer: "en:offTopic", needsHuman: true, links: [] });
  });

  it("answers an on-topic question with no docs page for free", async () => {
    mocks.findDocsForQuestion.mockReturnValue([]);
    expect(await ask("my orders look strange")).toMatchObject({ ok: true, intent: "help", answer: "en:noAnswer", needsHuman: true });
    expect(mocks.claimAiCredit).not.toHaveBeenCalled();
  });

  it("gives the point back when the answer came from the cache", async () => {
    mocks.generateStructured.mockResolvedValueOnce({ object: { answer: "Open Coupons.", docPaths: [], needsHuman: false }, cached: true });
    const result = await ask("How do I add a coupon?");
    expect(result).toMatchObject({ ok: true, answer: "Open Coupons." });
    expect(mocks.claimAiCredit).toHaveBeenCalledTimes(1);
    expect(mocks.refundAiCredit).toHaveBeenCalledWith(SELLER.sellerId, "ref-1");
    expect(mocks.logMateQuestion).toHaveBeenCalledWith(expect.objectContaining({ charged: false, cached: true }));
  });

  it("gives the point back when the AI call fails", async () => {
    mocks.generateStructured.mockRejectedValueOnce(new Error("overloaded"));
    expect(await ask("How do I add a coupon?")).toEqual({ ok: false, error: "busy" });
    expect(mocks.refundAiCredit).toHaveBeenCalledTimes(1);
  });

  it("gives the point back when the cleaned answer is empty", async () => {
    mocks.generateStructured.mockResolvedValueOnce({ object: { answer: "<script>x</script>", docPaths: [], needsHuman: false }, cached: false });
    expect(await ask("How do I add a coupon?")).toMatchObject({ ok: true, answer: "en:noAnswer", needsHuman: true });
    expect(mocks.refundAiCredit).toHaveBeenCalledTimes(1);
  });

  it("takes no point while USD billing isn't live", async () => {
    mocks.getBillingState.mockResolvedValue({ billingLive: false });
    const result = await ask("How do I add a coupon?");
    expect(result.ok).toBe(true);
    expect(mocks.claimAiCredit).not.toHaveBeenCalled();
    expect(result).not.toHaveProperty("creditsRemaining");
  });

  it("stops with noCredits before any AI", async () => {
    mocks.claimAiCredit.mockResolvedValue({ ok: false, error: "no_credits" });
    expect(await ask("How do I add a coupon?")).toEqual({ ok: false, error: "noCredits" });
    expect(mocks.generateStructured).not.toHaveBeenCalled();
  });

  it("stops at the daily cap before taking a point, and fails closed when the cap can't be read", async () => {
    mocks.checkDailyCap.mockResolvedValueOnce({ allowed: false, remaining: 0 });
    expect(await ask("How do I add a coupon?")).toEqual({ ok: false, error: "dailyLimit" });
    mocks.checkDailyCap.mockRejectedValueOnce(new Error("no table"));
    expect(await ask("How do I add a coupon?")).toEqual({ ok: false, error: "failed" });
    expect(mocks.claimAiCredit).not.toHaveBeenCalled();
    expect(mocks.generateStructured).not.toHaveBeenCalled();
  });

  it("answers disabled while the switch is off, before anything else", async () => {
    mocks.isSwitchOn.mockResolvedValue(false);
    expect(await ask("hi")).toEqual({ ok: false, error: "disabled" });
    mocks.isSwitchOn.mockRejectedValue(new Error("db down"));
    expect(await ask("How do I add a coupon?")).toEqual({ ok: false, error: "disabled" });
    expect(mocks.requireStore).not.toHaveBeenCalled();
    expect(mocks.generateStructured).not.toHaveBeenCalled();
    expect(mocks.logMateQuestion).not.toHaveBeenCalled();
  });

  it("checks store health only for the seller's own store", async () => {
    const own = await ask("what is my store health?");
    expect(own).toMatchObject({ ok: true, intent: "health", health: HEALTH });
    expect(mocks.getStoreHealth).toHaveBeenCalledWith({ sellerId: SELLER.sellerId, storeId: OWN_STORE });
    const call = mocks.generateStructured.mock.calls[0]![0];
    expect(call.cacheMs).toBe(0);
    expect(call.content[0].text).toContain("Failing: website_live.");

    vi.clearAllMocks();
    const foreign = await ask("what is my store health?", { pagePath: `/en/stores/${FOREIGN_STORE}/products`, storeId: FOREIGN_STORE });
    expect(foreign).toMatchObject({ ok: true, intent: "health", answer: "en:needStore" });
    expect(mocks.getStoreHealth).not.toHaveBeenCalled();
    expect(mocks.generateStructured).not.toHaveBeenCalled();
  });

  it("ignores a foreign store id in the body: no store in links or the log", async () => {
    mocks.generateStructured.mockResolvedValueOnce({ object: { answer: "Open Shipping.", docPaths: ["/orders/shipping"], needsHuman: false }, cached: false });
    mocks.findDocsForQuestion.mockReturnValue([{ ...COUPONS_DOC, path: "/orders/shipping" }]);
    const result = await ask("How do I set delivery prices?", { pagePath: "/en", storeId: FOREIGN_STORE });
    expect(result.ok && result.links).toEqual([expect.objectContaining({ kind: "docs" })]);
    expect(mocks.logMateQuestion).toHaveBeenCalledWith(expect.objectContaining({ storeId: null }));
  });

  it("uses the seller's only store for health outside a store page", async () => {
    mocks.sellerStores = [{ id: OWN_STORE }];
    await ask("store health", { pagePath: "/en" });
    expect(mocks.getStoreHealth).toHaveBeenCalledWith({ sellerId: SELLER.sellerId, storeId: OWN_STORE });
  });

  it("still answers when the log fails", async () => {
    mocks.logMateQuestion.mockResolvedValue(null);
    expect(await ask("How do I add a coupon?")).toMatchObject({ ok: true, questionId: null, intent: "help" });
  });
});

describe("candidateStoreId", () => {
  it("prefers the page path's store, then the body's", () => {
    expect(candidateStoreId(`/ar/stores/${OWN_STORE}/coupons`, FOREIGN_STORE)).toBe(OWN_STORE);
    expect(candidateStoreId(`/stores/${OWN_STORE}`)).toBe(OWN_STORE);
    expect(candidateStoreId("/orders", OWN_STORE)).toBe(OWN_STORE);
    expect(candidateStoreId("/stores/not-a-uuid/x")).toBeNull();
  });
});

describe("mateHealthCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isSwitchOn.mockResolvedValue(true);
    mocks.logMateQuestion.mockResolvedValue("q-2");
    mocks.getStoreHealth.mockResolvedValue(HEALTH);
  });

  it("returns the card with no AI and no point, logged as a free health question", async () => {
    expect(await mateHealthCard(SELLER, { storeId: OWN_STORE, locale: "ar" })).toMatchObject({
      ok: true,
      questionId: "q-2",
      intent: "health",
      answer: 'ar:healthSummary{"score":50}',
      health: HEALTH,
    });
    expect(mocks.generateStructured).not.toHaveBeenCalled();
    expect(mocks.claimAiCredit).not.toHaveBeenCalled();
    expect(mocks.logMateQuestion).toHaveBeenCalledWith(expect.objectContaining({ intent: "health", charged: false }));
  });

  it("refuses a foreign store and a switched-off Mate", async () => {
    expect(await mateHealthCard(SELLER, { storeId: FOREIGN_STORE, locale: "en" })).toEqual({ ok: false, error: "notFound" });
    expect(mocks.getStoreHealth).not.toHaveBeenCalled();
    mocks.isSwitchOn.mockResolvedValue(false);
    expect(await mateHealthCard(SELLER, { storeId: OWN_STORE, locale: "en" })).toEqual({ ok: false, error: "disabled" });
  });
});
