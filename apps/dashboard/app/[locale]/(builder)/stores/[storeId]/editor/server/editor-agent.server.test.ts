import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentEvent } from "@workspace/agent/site";
import { joinSectionFile } from "@workspace/store-sections/code-file";

const mocks = vi.hoisted(() => ({
  /** "Try with the stronger AI" (F-142i): off unless a test turns it on. */
  smartTierAvailable: vi.fn(() => false),
  requireStore: vi.fn(),
  generateStructured: vi.fn(),
  checkDailyCap: vi.fn(),
  checkDailySpend: vi.fn(),
  logAiMessage: vi.fn(async (_row: unknown): Promise<string | null> => null),
  logAiUsage: vi.fn(),
  claimAiCredits: vi.fn(),
  refundAiCredit: vi.fn(),
  getBillingState: vi.fn(),
  isSwitchOn: vi.fn(),
  loadCodePreviewCatalog: vi.fn(),
  ownMediaImages: vi.fn(),
  categories: vi.fn(async (): Promise<unknown[]> => []),
  searchPexels: vi.fn(async (): Promise<unknown> => ({ photos: [], hasMore: false })),
}));

class FakeAccessError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

const DB_ROW = { plan: "free", planExpiresAt: null, planGraceUntil: null, defaultLocale: "ar", supportedLocales: ["ar", "en"] };

vi.mock("@/lib/auth/require-seller.server", () => ({
  requireStore: mocks.requireStore, resolveStaffStore: async () => null,
  isAccessError: (error: unknown) => error instanceof FakeAccessError,
}));
vi.mock("@workspace/ai", () => ({
  aiConfigured: () => true,
  aiErrorKind: () => "failed",
  checkDailyCap: mocks.checkDailyCap,
  checkDailySpend: mocks.checkDailySpend,
  generateStructured: mocks.generateStructured,
  streamStructured: mocks.generateStructured,
  logAiUsage: mocks.logAiUsage,
  logAiMessage: mocks.logAiMessage,
  modelIdForTier: () => "model",
  smartTierAvailable: mocks.smartTierAvailable,
}));
vi.mock("@workspace/db", () => ({
  db: { select: () => ({ from: () => ({ where: () => Object.assign(Promise.resolve([DB_ROW]), { limit: async () => [DB_ROW] }) }) }) },
  and: () => null,
  eq: () => null,
  isNull: () => null,
  sellers: { id: "id", plan: "plan", planExpiresAt: "e", planGraceUntil: "g" },
  stores: { id: "id", sellerId: "s", deletedAt: "d", defaultLocale: "l", supportedLocales: "sl" },
}));
vi.mock("@workspace/lib", () => ({ currencyLabelText: () => "ج.م", parseStoreCurrency: () => ({ currency: "EGP", label: null }) }));
vi.mock("@workspace/lib/billing", () => ({ isPaidActive: () => false }));
vi.mock("@workspace/lib/billing/credits", () => ({ claimAiCredits: mocks.claimAiCredits, refundAiCredit: mocks.refundAiCredit }));
vi.mock("@workspace/lib/billing/server", () => ({ getBillingState: mocks.getBillingState }));
vi.mock("@workspace/lib/store-sites/preview-product", () => ({ getStorePreviewProduct: async () => null }));
vi.mock("@workspace/lib/storefront", () => ({ storeUrl: () => "https://shop.example" }));
vi.mock("@workspace/lib/storefront/server", () => ({ findActiveCustomDomainForSubdomain: async () => null }));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: mocks.isSwitchOn }));
vi.mock("./code-preview.data", () => ({
  codePreviewShop: () => ({}), previewTheme: () => null,
  loadCodePreviewPages: async () => [],
  loadCodePreviewStore: async () => ({ name: "متجري", subdomain: "shop", logoUrl: null, settings: {}, colors: { primary: "#145163" }, typography: {}, spacing: {}, pageKind: "page" }),
  loadCodePreviewCatalog: mocks.loadCodePreviewCatalog,
}));

vi.mock("./agent-images.server", async (original) => ({ ...(await original<typeof import("./agent-images.server")>()), ownMediaImages: mocks.ownMediaImages }));

vi.mock("@/app/[locale]/(main)/stores/[storeId]/products/categories-brands/taxonomy-shared.server", () => ({ loadCategoryNodes: mocks.categories }));
vi.mock("@/lib/stock-photos/pexels.server", () => ({ pexelsConfigured: () => true, searchPexels: mocks.searchPexels }));

// Off in code (owner, 2026-12-02): on for these tests, so the action paths run.
const inCode = vi.hoisted(() => ({ available: true }));
vi.mock("../editor-entry.lib", () => ({
  get DRAG_DROP_AI_AVAILABLE() {
    return inCode.available;
  },
}));

const { editorAgentTurn } = await import("./editor-agent.server");
const { runEditorAgentSurface } = await import("./editor-agent-turn.server");

const STORE_ID = "11111111-1111-4111-8111-111111111111";

const hero = {
  id: "s-hero",
  sectionId: "custom-section",
  version: 1,
  props: {},
  componentTree: [{ id: "n-root", type: "section", props: {}, children: [{ id: "n-title", type: "heading", props: { text: "أهلا", level: "h2" }, children: [] }] }],
};

const EMPTY_ROW = {
  sectionId: null, nodeId: null, after: null, to: null, file: null, name: null, prop: null, src: null, ar: null, en: null,
  breakpoint: null, device: null, styleJson: null, css: null, href: null, settingsJson: null, blocksJson: null, editsJson: null,
};
const TEXT_OP = { ...EMPTY_ROW, op: "set_text", sectionId: "s-hero", nodeId: "n-title", prop: "text", ar: "اطلب الآن", en: "Order now" };
const FILE = joinSectionFile({
  source: '<div class="sg"><h2>{{ section.settings.title }}</h2></div>',
  css: ".sg { padding-inline: 16px; }",
  schema: { name: "Size guide", settings: [{ type: "text", id: "title", label: "Title", default: { ar: "المقاسات", en: "Sizes" } }] },
});
const CODE_OP = { ...EMPTY_ROW, op: "add_code_section", file: FILE };

const input = (extra: Record<string, unknown> = {}) =>
  ({
    message: "change the button text to اطلب الآن",
    uiLocale: "ar",
    contentLocale: "ar",
    target: { kind: "page", sectionId: "s-hero" },
    section: hero,
    outline: [{ id: "s-hero", name: "Hero", kind: "tree" }],
    history: [],
    ...extra,
  }) as never;

describe("editorAgentTurn", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.smartTierAvailable.mockReturnValue(false);
    // A new seller each test, so the in-memory burst limiter never interferes.
    mocks.requireStore.mockImplementation(async () => ({ seller: { sellerId: crypto.randomUUID() }, store: { id: STORE_ID } }));
    mocks.checkDailyCap.mockResolvedValue({ allowed: true, remaining: 10 });
    mocks.checkDailySpend.mockResolvedValue({ allowed: true });
    mocks.getBillingState.mockResolvedValue({ billingLive: true });
    mocks.claimAiCredits.mockResolvedValue({ ok: true, reference: "ref-1" });
    mocks.refundAiCredit.mockResolvedValue(undefined);
    mocks.logAiUsage.mockResolvedValue(undefined);
    mocks.isSwitchOn.mockResolvedValue(true);
    mocks.loadCodePreviewCatalog.mockResolvedValue({ products: {}, categories: [] });
    mocks.generateStructured.mockResolvedValue({ object: { reply: "تم", ops: [TEXT_OP] }, cached: false });
  });

  it("a section that lists categories: the sidebar's reply carries photos for each, and keeps its point", async () => {
    const list = { id: "s-hero", sectionId: "custom-section", version: 1, props: {}, componentTree: [{ id: "n-root", type: "section", props: {}, children: [{ id: "n-cats", type: "categoryList", props: {}, children: [] }] }] };
    mocks.categories.mockResolvedValue([{ id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", parentId: null, position: 0, name: "Bags", nameAr: "شنط" }]);
    mocks.searchPexels.mockRejectedValue(new Error("down"));
    mocks.generateStructured.mockResolvedValue({ object: { reply: "أهلاً بك! روح لإعدادات القسم.", ops: [] }, cached: false });
    const result = await editorAgentTurn(STORE_ID, input({ message: "غير صور الأقسام", section: list }));
    expect(result).toMatchObject({
      success: true,
      data: { reply: "ارفع صورتك من هنا.", creditsUsed: 1, ops: [], photos: { part: "page", places: [{ slot: { kind: "category" }, label: "شنط", photos: [] }] } },
    });
  });

  it("returns the applied ops, charges one credit and calls the model the cheap way", async () => {
    const result = await editorAgentTurn(STORE_ID, input());
    expect(result).toMatchObject({ success: true, data: { reply: "تم", creditsUsed: 1, rejected: [] } });
    if (!result.success) throw new Error("expected success");
    expect(result.data.ops).toEqual([{ op: "set_text", sectionId: "s-hero", nodeId: "n-title", prop: "text", ar: "اطلب الآن", en: "Order now" }]);
    expect(result.data.applied).toHaveLength(1);
    expect(mocks.claimAiCredits).toHaveBeenCalledWith(expect.any(String), "editor_agent", 1);
    expect(mocks.refundAiCredit).not.toHaveBeenCalled();
    expect(mocks.generateStructured.mock.calls[0]?.[0]).toMatchObject({ feature: "editor_agent", tier: "fast", thinkingLevel: "minimal", refId: STORE_ID, cacheMs: 600_000 });
    expect(mocks.requireStore).toHaveBeenCalledWith(STORE_ID, { forWrite: true });
  });

  it("gives the credit back when no op applied", async () => {
    mocks.generateStructured.mockResolvedValue({ object: { reply: "Which one?", ops: [] }, cached: false });
    const result = await editorAgentTurn(STORE_ID, input());
    expect(result).toMatchObject({ success: true, data: { creditsUsed: 0, ops: [] } });
    expect(mocks.refundAiCredit).toHaveBeenCalledWith(expect.any(String), "ref-1");
  });

  it("gives the credit back for a cached answer", async () => {
    mocks.generateStructured.mockResolvedValue({ object: { reply: "تم", ops: [TEXT_OP] }, cached: true });
    expect(await editorAgentTurn(STORE_ID, input())).toMatchObject({ success: true, data: { creditsUsed: 0 } });
  });

  it("set_image takes only a photo of the store's media the seller linked", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://x.supabase.co";
    const path = "11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222/33333333-3333-4333-8333-333333333333.jpg";
    const url = `https://x.supabase.co/storage/v1/object/public/store-media/${path}`;
    const withImage = { ...hero, componentTree: [{ ...hero.componentTree[0]!, children: [...hero.componentTree[0]!.children, { id: "n-img", type: "image", props: { src: "", alt: "" }, children: [] }] }] };
    const imageOp = (src: string) => ({ ...EMPTY_ROW, op: "set_image", sectionId: "s-hero", nodeId: "n-img", src });
    mocks.ownMediaImages.mockResolvedValue([{ path, src: url, label: "hero.jpg" }]);
    mocks.generateStructured.mockResolvedValue({ object: { reply: "تم", ops: [imageOp(url), imageOp("https://evil.example/x.jpg")] }, cached: false });
    const result = await editorAgentTurn(STORE_ID, input({ message: `use ${url} in the hero`, section: withImage }));
    expect(result).toMatchObject({ success: true, data: { ops: [{ op: "set_image", src: url }], rejected: [{ index: 1, code: "image_not_allowed" }] } });
    expect(mocks.ownMediaImages).toHaveBeenCalledWith(expect.any(String), STORE_ID, [path]);
    expect(mocks.generateStructured.mock.calls[0]?.[0].content[0].text).toContain(`- ${url} | "hero.jpg"`);
  });

  it("is off while the editor_agent switch is off", async () => {
    mocks.isSwitchOn.mockImplementation(async (key: string) => key !== "editor_agent");
    const result = await editorAgentTurn(STORE_ID, input());
    expect(result).toEqual({ success: false, error: "notFound" });
    expect(mocks.generateStructured).not.toHaveBeenCalled();
  });

  it("refuses code ops while the code_sections switch is off", async () => {
    mocks.isSwitchOn.mockImplementation(async (key: string) => key !== "code_sections");
    mocks.generateStructured.mockResolvedValue({ object: { reply: "x", ops: [CODE_OP] }, cached: false });
    const result = await editorAgentTurn(STORE_ID, input());
    expect(result).toMatchObject({ success: true, data: { ops: [], rejected: [{ index: 0, code: "code_disabled" }], creditsUsed: 0 } });
    expect(mocks.generateStructured.mock.calls[0]?.[0].system).not.toContain("add_code_section");
  });

  it("adds a code section with its canvas preview while the switch is on", async () => {
    mocks.generateStructured.mockResolvedValue({ object: { reply: "x", ops: [CODE_OP] }, cached: false });
    const result = await editorAgentTurn(STORE_ID, input({ message: "add a size guide table" }));
    if (!result.success) throw new Error(result.error);
    const op = result.data.ops[0] as { op: string; newNodeId: string };
    expect(op.op).toBe("add_code_section");
    expect(result.data.previews[op.newNodeId]?.html).toContain("المقاسات");
    expect(result.data.previews[op.newNodeId]?.css).toContain(`[data-node-id="${op.newNodeId}"]`);
  });

  it("checks how the code it wrote looks, and fixes a photo written into the code in its one retry (F-142h)", async () => {
    const raw = { ...CODE_OP, file: FILE.replace("<h2>", '<img src="https://cdn.example.com/a.jpg" alt=""><h2>') };
    mocks.generateStructured
      .mockResolvedValueOnce({ object: { reply: "x", ops: [raw] }, cached: false })
      .mockResolvedValueOnce({ object: { reply: "fixed", ops: [CODE_OP] }, cached: false });
    const result = await editorAgentTurn(STORE_ID, input({ message: "add a size guide table" }));
    if (!result.success) throw new Error(result.error);
    expect(mocks.generateStructured).toHaveBeenCalledTimes(2);
    expect(mocks.generateStructured.mock.calls[1]?.[0].content[0].text).toMatch(/look_raw_image: Section .*\(op 1\): A photo is written into the code/);
    expect(result.data.reply).toBe("fixed");
    expect(result.data.creditsUsed).toBe(1);
    const op = result.data.ops[0] as { newNodeId: string };
    expect(result.data.previews[op.newNodeId]?.html).not.toContain("cdn.example.com");
  });

  it("keeps a fixed colour the seller asked for: no look retry, one call (F-142 W3)", async () => {
    const red = { ...CODE_OP, file: FILE.replace("padding-inline: 16px;", "padding-inline: 16px; color: #e11d48;") };
    mocks.generateStructured.mockResolvedValueOnce({ object: { reply: "red", ops: [red] }, cached: false });
    const result = await editorAgentTurn(STORE_ID, input({ message: "add a size guide table in #e11d48" }));
    if (!result.success) throw new Error(result.error);
    expect(mocks.generateStructured).toHaveBeenCalledTimes(1);
    expect(result.data.reply).toBe("red");
    const op = result.data.ops[0] as { newNodeId: string };
    expect(result.data.previews[op.newNodeId]?.css).toContain("#e11d48");
  });

  it("refuses a sent section that doesn't validate, before any AI", async () => {
    const result = await editorAgentTurn(STORE_ID, input({ section: { ...hero, componentTree: [{ id: "bad id!", type: "nope", props: {}, children: [] }] } }));
    expect(result).toEqual({ success: false, error: "invalidContent" });
    expect(mocks.generateStructured).not.toHaveBeenCalled();
    expect(mocks.claimAiCredits).not.toHaveBeenCalled();
  });

  it("refuses inputs over the caps", async () => {
    expect(await editorAgentTurn(STORE_ID, input({ message: "x".repeat(1501) }))).toEqual({ success: false, error: "invalidInput" });
    expect(await editorAgentTurn(STORE_ID, input({ history: Array.from({ length: 7 }, () => ({ role: "user", text: "a" })) }))).toEqual({ success: false, error: "invalidInput" });
    expect(await editorAgentTurn(STORE_ID, input({ section: { ...hero, props: { pad: "x".repeat(70_000) } } }))).toEqual({ success: false, error: "invalidInput" });
  });

  it("stops at the daily cap and without credits", async () => {
    mocks.checkDailyCap.mockResolvedValueOnce({ allowed: false, remaining: 0 });
    expect(await editorAgentTurn(STORE_ID, input())).toEqual({ success: false, error: "aiDailyLimit" });
    mocks.claimAiCredits.mockResolvedValueOnce({ ok: false, error: "no_credits" });
    expect(await editorAgentTurn(STORE_ID, input())).toEqual({ success: false, error: "aiNoCredits" });
    expect(mocks.generateStructured).not.toHaveBeenCalled();
  });

  it("gives the credit back when the model fails", async () => {
    mocks.generateStructured.mockRejectedValue(new Error("down"));
    expect(await editorAgentTurn(STORE_ID, input())).toEqual({ success: false, error: "aiFailed" });
    expect(mocks.refundAiCredit).toHaveBeenCalled();
  });

  it("maps access errors", async () => {
    mocks.requireStore.mockRejectedValueOnce(new FakeAccessError("store_read_only"));
    expect(await editorAgentTurn(STORE_ID, input())).toEqual({ success: false, error: "readOnly" });
    mocks.requireStore.mockRejectedValueOnce(new FakeAccessError("not_found"));
    expect(await editorAgentTurn(STORE_ID, input())).toEqual({ success: false, error: "notFound" });
  });

  it("refuses before any AI call or credit while it is off in code", async () => {
    inCode.available = false;
    try {
      expect(await editorAgentTurn(STORE_ID, input())).toEqual({ success: false, error: "notFound" });
    } finally {
      inCode.available = true;
    }
    expect(mocks.generateStructured).not.toHaveBeenCalled();
    expect(mocks.claimAiCredits).not.toHaveBeenCalled();
  });

  it("core: emits reading, then the engine's steps, and no result or error event", async () => {
    const events: AgentEvent[] = [];
    const result = await runEditorAgentSurface(STORE_ID, input(), (e) => events.push(e));
    expect(result.success).toBe(true);
    const steps = events.filter((e) => e.type === "step").map((e) => (e as { key: string }).key);
    expect(steps[0]).toBe("reading");
    expect(steps).toEqual(["reading", "writing", "checking"]);
    expect(events.some((e) => e.type === "result" || e.type === "error")).toBe(false);
  });

  it("core: stopped after the model answered gives the credit back and returns no ops", async () => {
    const controller = new AbortController();
    mocks.generateStructured.mockImplementation(async () => {
      controller.abort();
      return { object: { reply: "تم", ops: [TEXT_OP] }, cached: false };
    });
    const result = await runEditorAgentSurface(STORE_ID, input(), () => {}, controller.signal);
    expect(result).toEqual({ success: false, error: "stopped" });
    expect(mocks.claimAiCredits).toHaveBeenCalledTimes(1);
    expect(mocks.refundAiCredit).toHaveBeenCalledTimes(1);
  });

  it("core: stopped while the code previews render still gives the credit back", async () => {
    const controller = new AbortController();
    mocks.generateStructured.mockResolvedValue({ object: { reply: "x", ops: [CODE_OP] }, cached: false });
    mocks.loadCodePreviewCatalog.mockImplementation(async () => {
      controller.abort();
      return { products: {}, categories: [] };
    });
    const result = await runEditorAgentSurface(STORE_ID, input({ message: "add a size guide table" }), () => {}, controller.signal);
    expect(result).toEqual({ success: false, error: "stopped" });
    expect(mocks.refundAiCredit).toHaveBeenCalledTimes(1);
  });

  it("core: emits nothing when a gate refuses", async () => {
    const events: AgentEvent[] = [];
    mocks.isSwitchOn.mockResolvedValue(false);
    expect(await runEditorAgentSurface(STORE_ID, input(), (e) => events.push(e))).toEqual({ success: false, error: "notFound" });
    expect(events).toEqual([]);
  });

  describe("try with the stronger AI (F-142i)", () => {
    const BROKEN_OP = { ...CODE_OP, file: joinSectionFile({ source: "<div>{% if %}</div>", css: ".x { padding: 0; }", schema: { name: "Broken", settings: [] } }) };
    const broken = () => ({ object: { reply: "x", ops: [BROKEN_OP] }, cached: false });

    it("offers 12 points after the code was refused, with the smart tier set up; nothing when it is unset", async () => {
      mocks.smartTierAvailable.mockReturnValue(true);
      mocks.generateStructured.mockResolvedValue(broken());
      const offered = await editorAgentTurn(STORE_ID, input({ message: "add a size guide table" }));
      expect(offered).toMatchObject({ success: true, data: { ops: [], creditsUsed: 0, escalate: { points: 12 } } });
      if (offered.success) expect(offered.data.rejected.some((r) => r.code === "invalid_code")).toBe(true);

      mocks.smartTierAvailable.mockReturnValue(false);
      const plain = await editorAgentTurn(STORE_ID, input({ message: "add a size guide table" }));
      if (!plain.success) throw new Error(plain.error);
      expect(plain.data).not.toHaveProperty("escalate");
    });

    it("escalate: true charges site_edit_smart and runs the smart tier with 6,000 output tokens", async () => {
      mocks.smartTierAvailable.mockReturnValue(true);
      mocks.generateStructured.mockResolvedValue({ object: { reply: "x", ops: [CODE_OP] }, cached: false });
      const result = await editorAgentTurn(STORE_ID, input({ message: "add a size guide table", escalate: true }));
      expect(result).toMatchObject({ success: true, data: { creditsUsed: 12 } });
      expect(mocks.claimAiCredits).toHaveBeenCalledTimes(1);
      expect(mocks.claimAiCredits).toHaveBeenCalledWith(expect.any(String), "site_edit_smart", 12);
      expect(mocks.generateStructured.mock.calls[0]?.[0]).toMatchObject({ tier: "smart", feature: "site_edit_smart", maxOutputTokens: 6000 });
    });

    it("escalate: true without the smart tier, or with code off, is a normal turn at the normal price", async () => {
      await editorAgentTurn(STORE_ID, input({ escalate: true }));
      expect(mocks.claimAiCredits).toHaveBeenLastCalledWith(expect.any(String), "editor_agent", 1);
      expect(mocks.generateStructured.mock.calls.at(-1)?.[0]).toMatchObject({ tier: "fast", feature: "editor_agent", maxOutputTokens: 12_000 });

      mocks.smartTierAvailable.mockReturnValue(true);
      mocks.isSwitchOn.mockImplementation(async (key: string) => key !== "code_sections");
      await editorAgentTurn(STORE_ID, input({ escalate: true }));
      expect(mocks.claimAiCredits).toHaveBeenLastCalledWith(expect.any(String), "editor_agent", 1);
      expect(mocks.generateStructured.mock.calls.at(-1)?.[0]).toMatchObject({ tier: "fast" });
      expect(mocks.claimAiCredits).not.toHaveBeenCalledWith(expect.any(String), "site_edit_smart", expect.anything());
    });

    it("an escalated turn that changes nothing gives the 12 points back and offers no second retry", async () => {
      mocks.smartTierAvailable.mockReturnValue(true);
      mocks.generateStructured.mockResolvedValue(broken());
      const result = await editorAgentTurn(STORE_ID, input({ message: "add a size guide table", escalate: true }));
      expect(result).toMatchObject({ success: true, data: { ops: [], creditsUsed: 0 } });
      if (result.success) expect(result.data).not.toHaveProperty("escalate");
      expect(mocks.claimAiCredits).toHaveBeenCalledWith(expect.any(String), "site_edit_smart", 12);
      expect(mocks.refundAiCredit).toHaveBeenCalledTimes(1);
    });
  });
});
