import { beforeEach, describe, expect, it, vi } from "vitest";
import { SITE_SURFACES, type AgentEvent } from "@workspace/agent/site";
import { AI_CREDIT_COSTS } from "@workspace/lib/billing/credit-costs";
import { joinSectionFile } from "@workspace/store-sections/code-file";

const mocks = vi.hoisted(() => ({
  /** "Try with the stronger AI" (F-142i): off unless a test turns it on. */
  smartTierAvailable: vi.fn(() => false),
  requireStore: vi.fn(),
  isSwitchOn: vi.fn(),
  generateStructured: vi.fn(),
  checkDailyCap: vi.fn(),
  checkDailySpend: vi.fn(),
  logAiMessage: vi.fn(async (_row: unknown): Promise<string | null> => null),
  logAiUsage: vi.fn(),
  claimAiCredits: vi.fn(),
  refundAiCredit: vi.fn(),
  getAiCreditStatus: vi.fn(),
  getBillingState: vi.fn(),
  getStoreForEditor: vi.fn(),
  agentLookCheck: vi.fn(),
  checkRendered: vi.fn(),
  /** `CODE_EDITOR_AI_AVAILABLE`: on for these tests, so the action paths run; the "off in code" test turns it off. */
  available: true,
}));

class FakeAccessError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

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
  db: { select: () => ({ from: () => ({ where: async () => [{ plan: "free", planExpiresAt: null, planGraceUntil: null }] }) }) },
  eq: () => null,
  sellers: { id: "id", plan: "plan", planExpiresAt: "e", planGraceUntil: "g" },
}));
vi.mock("@workspace/lib/billing", () => ({ isPaidActive: () => false }));
vi.mock("@workspace/lib/billing/credits", () => ({ claimAiCredits: mocks.claimAiCredits, refundAiCredit: mocks.refundAiCredit, getAiCreditStatus: mocks.getAiCreditStatus }));
vi.mock("@workspace/lib/billing/server", () => ({ getBillingState: mocks.getBillingState }));
vi.mock("@workspace/lib/store-sites/server", () => ({ getStoreForEditor: mocks.getStoreForEditor }));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: mocks.isSwitchOn }));
vi.mock("../../server/code-preview.data", () => ({
  loadCodePreviewStore: async () => ({ name: "متجري", subdomain: "shop", settings: {}, colors: { primary: "#145163" }, typography: {}, spacing: {}, pageKind: "page" }),
}));
// The look check (F-142h) is tested with its renderer in agent-look.server.test.ts; here only that the core passes it.
vi.mock("../../server/agent-look.server", () => ({ agentLookCheck: mocks.agentLookCheck }));
vi.mock("../../editor-entry.lib", () => ({
  get CODE_EDITOR_AI_AVAILABLE() {
    return mocks.available;
  },
}));

const { codeEditorAiTurn } = await import("./code-editor-ai.server");
const { runCodeEditorAiSurface } = await import("./code-editor-ai-turn.server");

const STORE_ID = "11111111-1111-4111-8111-111111111111";
const PAGE_ID = "22222222-2222-4222-8222-222222222222";
const OTHER_PAGE_ID = "99999999-9999-4999-8999-999999999999";

const OLD = { source: '<div class="sg"><h2>{{ section.settings.title }}</h2></div>', css: ".sg { padding-inline: 16px; }" };
// As the validator stores it, so the stored text and the engine's text agree.
const SCHEMA = { name: "Size guide", settings: [{ id: "title", label: "Title", type: "text", default: { ar: "المقاسات", en: "Sizes" } }], blocks: [] };
const OLD_FILE = joinSectionFile({ ...OLD, schema: SCHEMA });
const NEW_FILE = joinSectionFile({ source: '<div class="sg"><h3>{{ section.settings.title }}</h3></div>', css: OLD.css, schema: SCHEMA });

const codeSection = () => ({
  id: "s-code",
  sectionId: "custom-section",
  version: 1,
  props: {},
  componentTree: [
    { id: "n-root", type: "section", props: {}, children: [{ id: "n-code", type: "code", props: { ...OLD, schema: SCHEMA, settings: {}, blocks: [] }, children: [] }] },
  ],
});
const treeSection = () => ({
  id: "s-hero",
  sectionId: "custom-section",
  version: 1,
  props: {},
  componentTree: [{ id: "n-hroot", type: "section", props: {}, children: [{ id: "n-title", type: "heading", props: { text: "أهلا", level: "h2" }, children: [] }] }],
});

const editorData = () => ({
  store: { defaultLocale: "ar", supportedLocales: ["ar", "en"] },
  pages: [{ id: PAGE_ID, isHome: true, kind: "page", draftVersion: 3, draftContent: { sections: [treeSection(), codeSection()] } }],
});

const EMPTY_ROW = {
  sectionId: null, nodeId: null, after: null, to: null, file: null, name: null, prop: null, src: null, ar: null, en: null,
  breakpoint: null, device: null, styleJson: null, css: null, href: null, settingsJson: null, blocksJson: null, editsJson: null,
};
const UPDATE_OP = { ...EMPTY_ROW, op: "update_code_section", sectionId: "s-code", file: NEW_FILE };

const input = (extra: Record<string, unknown> = {}) => ({
  fileId: `page:${PAGE_ID}:s-code`,
  message: "make the title smaller",
  mode: "change",
  uiLocale: "ar",
  ...extra,
});

describe("codeEditorAiTurn", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.smartTierAvailable.mockReturnValue(false);
    mocks.available = true;
    // A new seller each test, so the in-memory burst limiter never interferes.
    mocks.requireStore.mockImplementation(async () => ({ seller: { sellerId: crypto.randomUUID() }, store: { id: STORE_ID } }));
    mocks.isSwitchOn.mockResolvedValue(true);
    mocks.checkDailyCap.mockResolvedValue({ allowed: true, remaining: 10 });
    mocks.checkDailySpend.mockResolvedValue({ allowed: true });
    mocks.getBillingState.mockResolvedValue({ billingLive: true });
    mocks.claimAiCredits.mockResolvedValue({ ok: true, reference: "ref-1" });
    mocks.refundAiCredit.mockResolvedValue(undefined);
    mocks.getAiCreditStatus.mockResolvedValue({ total: 41 });
    mocks.logAiUsage.mockResolvedValue(undefined);
    mocks.getStoreForEditor.mockResolvedValue(editorData());
    mocks.checkRendered.mockResolvedValue([]);
    mocks.agentLookCheck.mockReturnValue(mocks.checkRendered);
    mocks.generateStructured.mockResolvedValue({ object: { reply: "صغّرت العنوان", ops: [UPDATE_OP] }, cached: false });
  });

  it("costs 1 point", () => {
    expect(AI_CREDIT_COSTS.code_editor_ai).toBe(1);
  });

  it("returns the new file, charges 1 point and writes nothing", async () => {
    const result = await codeEditorAiTurn(STORE_ID, input());
    expect(result).toEqual({
      success: true,
      data: { reply: "صغّرت العنوان", file: NEW_FILE, previousFile: OLD_FILE, creditsUsed: 1, creditsRemaining: 41, rejected: [] },
    });
    expect(mocks.requireStore).toHaveBeenCalledWith(STORE_ID, { forWrite: true });
    expect(mocks.getStoreForEditor).toHaveBeenCalledWith(expect.any(String), STORE_ID);
    expect(mocks.claimAiCredits).toHaveBeenCalledWith(expect.any(String), "code_editor_ai", 1);
    expect(mocks.refundAiCredit).not.toHaveBeenCalled();
    const call = mocks.generateStructured.mock.calls[0]?.[0];
    expect(call).toMatchObject({ feature: "code_editor_ai", tier: "fast", thinkingLevel: "minimal", cacheMs: 600_000 });
    // Only the section rewrite is offered.
    expect(call.system).toContain("update_code_section");
    expect(call.system).not.toContain("add_code_section");
    expect(call.system).not.toContain("remove_section");
  });

  it("changes a theme's shared section, never its header or a file the theme doesn't have (F-148)", async () => {
    const theme = { version: 1, sections: { sizes: { ...OLD, schema: SCHEMA }, header: { ...OLD, schema: SCHEMA } }, snippets: {}, settings: { schema: [], values: {} }, words: { ar: {}, en: {} }, css: "" };
    mocks.getStoreForEditor.mockResolvedValue({ ...editorData(), theme });
    mocks.generateStructured.mockResolvedValue({ object: { reply: "تم", ops: [{ ...UPDATE_OP, sectionId: "theme-file" }] }, cached: false });
    expect(await codeEditorAiTurn(STORE_ID, input({ fileId: "section:sizes" }))).toMatchObject({ success: true, data: { file: NEW_FILE, previousFile: OLD_FILE, creditsUsed: 1 } });
    expect(await codeEditorAiTurn(STORE_ID, input({ fileId: "section:gone" }))).toEqual({ success: false, error: "notFound" });
    expect(await codeEditorAiTurn(STORE_ID, input({ fileId: "section:header" }))).toEqual({ success: false, error: "invalidInput" });
  });

  it("logs the turn once, for the session's seller and store, and returns the row's id", async () => {
    mocks.logAiMessage.mockClear();
    mocks.logAiMessage.mockResolvedValueOnce("row-1");
    expect(await codeEditorAiTurn(STORE_ID, input())).toMatchObject({ success: true, data: { messageId: "row-1" } });
    expect(mocks.logAiMessage).toHaveBeenCalledTimes(1);
    expect(mocks.logAiMessage).toHaveBeenCalledWith(expect.objectContaining({ feature: "code_editor_ai", storeId: STORE_ID, status: "ok", request: input().message, response: `صغّرت العنوان\n\n${NEW_FILE}` }));
  });

  it("passes the look check for the session's store, and its problems start the one retry (F-142h)", async () => {
    mocks.checkRendered.mockResolvedValueOnce([{ code: "look_missing_alt", message: 'Section "Size guide" (op 1): An <img> has no alt text' }]);
    const result = await codeEditorAiTurn(STORE_ID, input());
    expect(result).toMatchObject({ success: true, data: { file: NEW_FILE, creditsUsed: 1 } });
    expect(mocks.agentLookCheck).toHaveBeenCalledWith(expect.any(String), STORE_ID, expect.objectContaining({ name: "متجري" }), "ar", "ar");
    expect(mocks.checkRendered).toHaveBeenCalledWith([expect.objectContaining({ nodeId: "n-code", file: NEW_FILE })]);
    expect(mocks.generateStructured).toHaveBeenCalledTimes(2);
    expect(mocks.generateStructured.mock.calls[1]?.[0].content[0].text).toContain("look_missing_alt: Section \"Size guide\" (op 1)");
  });

  it("a fixed colour alone never starts the retry: one call (F-142 W3)", async () => {
    mocks.checkRendered.mockResolvedValueOnce([{ code: "look_hardcoded_color", message: 'Section "Size guide" (op 1): The CSS uses fixed colours (#e11d48)' }]);
    const result = await codeEditorAiTurn(STORE_ID, input());
    expect(result).toMatchObject({ success: true, data: { file: NEW_FILE, creditsUsed: 1 } });
    // The section existed before the edit: checked after and before (only issues the edit brought count).
    expect(mocks.checkRendered).toHaveBeenCalledTimes(2);
    expect(mocks.generateStructured).toHaveBeenCalledTimes(1);
  });

  it("refuses ops other than the section rewrite and gives the point back", async () => {
    const remove = { ...EMPTY_ROW, op: "remove_section", sectionId: "s-hero" };
    const add = { ...EMPTY_ROW, op: "add_code_section", file: NEW_FILE };
    mocks.generateStructured.mockResolvedValue({ object: { reply: "x", ops: [remove, add] }, cached: false });
    const result = await codeEditorAiTurn(STORE_ID, input());
    expect(result).toMatchObject({ success: true, data: { file: null, creditsUsed: 0, rejected: [{ code: "op_not_allowed" }, { code: "op_not_allowed" }] } });
    expect(mocks.refundAiCredit).toHaveBeenCalledWith(expect.any(String), "ref-1");
  });

  it("gives the point back and proposes no file when nothing applied", async () => {
    mocks.generateStructured.mockResolvedValue({ object: { reply: "Which part?", ops: [] }, cached: false });
    const result = await codeEditorAiTurn(STORE_ID, input());
    expect(result).toMatchObject({ success: true, data: { reply: "Which part?", file: null, previousFile: OLD_FILE, creditsUsed: 0 } });
    expect(mocks.refundAiCredit).toHaveBeenCalledTimes(1);
  });

  it("diffs the validated section, so an un-normalised stored schema shows only the real change", async () => {
    const stored = { name: "Size guide", settings: [{ type: "text", id: "title", label: "Title", default: { ar: "المقاسات", en: "Sizes" } }] };
    const section = codeSection();
    section.componentTree[0]!.children[0]!.props.schema = stored as never;
    mocks.getStoreForEditor.mockResolvedValue({ ...editorData(), pages: [{ ...editorData().pages[0]!, draftContent: { sections: [section] } }] });
    // The model sends the file with the schema as the seller stored it, and one template line changed.
    const changed = joinSectionFile({ source: '<div class="sg"><h3>{{ section.settings.title }}</h3></div>', css: OLD.css, schema: stored });
    mocks.generateStructured.mockResolvedValue({ object: { reply: "تم", ops: [{ ...UPDATE_OP, file: changed }] }, cached: false });
    const result = await codeEditorAiTurn(STORE_ID, input());
    if (!result.success || !result.data.file) throw new Error("expected a file");
    const before = result.data.previousFile.split("\n");
    const after = result.data.file.split("\n");
    expect(after).toHaveLength(before.length);
    const differing = before.map((line, i) => (line === after[i] ? null : i)).filter((i) => i !== null);
    expect(differing).toHaveLength(1);
    expect(after[differing[0]!]).toContain("<h3>");
  });

  it("a change that leaves the file as it was proposes no file and gives the point back", async () => {
    const valuesOnly = { ...UPDATE_OP, file: null, settingsJson: JSON.stringify({ title: { ar: "جديد", en: "New" } }) };
    mocks.generateStructured.mockResolvedValue({ object: { reply: "غيّرت العنوان", ops: [valuesOnly] }, cached: false });
    const result = await codeEditorAiTurn(STORE_ID, input());
    // The op applied (nothing rejected); only the stored values would change.
    expect(result).toMatchObject({ success: true, data: { file: null, previousFile: OLD_FILE, creditsUsed: 0, rejected: [] } });
    expect(mocks.refundAiCredit).toHaveBeenCalledTimes(1);
  });

  it("explain offers no op and keeps the point for the answer", async () => {
    mocks.generateStructured.mockResolvedValue({ object: { reply: "This shows the title in a heading.", ops: [UPDATE_OP] }, cached: false });
    const result = await codeEditorAiTurn(STORE_ID, input({ mode: "explain", message: "what does this do?" }));
    expect(result).toMatchObject({ success: true, data: { reply: "This shows the title in a heading.", file: null, creditsUsed: 1, rejected: [{ code: "op_not_allowed" }] } });
    expect(mocks.refundAiCredit).not.toHaveBeenCalled();
    expect(mocks.generateStructured.mock.calls[0]?.[0].system).not.toContain("update_code_section");
  });

  it("fix puts the problem before the seller's message", async () => {
    await codeEditorAiTurn(STORE_ID, input({ mode: "fix", message: "please", issue: { code: "liquid_syntax", message: "Unclosed tag", line: 4 } }));
    const text = mocks.generateStructured.mock.calls[0]?.[0].content[0].text as string;
    expect(text).toContain("Fix this problem in the section's code (liquid_syntax, line 4): Unclosed tag\n\nplease");
    expect(await codeEditorAiTurn(STORE_ID, input({ mode: "fix" }))).toEqual({ success: false, error: "invalidInput" });
  });

  it("fix needs no message of its own, but a request the engine would cut is refused", async () => {
    const issue = { code: "liquid_syntax", message: "Unclosed tag", line: 4 };
    const { message: _message, ...noMessage } = input({ mode: "fix", issue });
    expect(await codeEditorAiTurn(STORE_ID, noMessage)).toMatchObject({ success: true });
    expect(mocks.generateStructured.mock.calls[0]?.[0].content[0].text).toContain("Fix this problem in the section's code (liquid_syntax, line 4): Unclosed tag");
    expect(await codeEditorAiTurn(STORE_ID, input({ mode: "change", message: "" }))).toEqual({ success: false, error: "invalidInput" });
    expect(await codeEditorAiTurn(STORE_ID, input({ mode: "fix", issue: { ...issue, message: "x".repeat(500) }, message: "y".repeat(1000) }))).toEqual({ success: false, error: "invalidInput" });
  });

  describe("fix on unsaved code (draft)", () => {
    const issue = { code: "liquid_syntax", message: "Unclosed tag", line: 1 };
    const DRAFT = OLD_FILE.replace("{{ section.settings.title }}</h2>", "{{ section.settings.title </h2>");

    it("shows the model the draft, diffs from it and returns the checked file", async () => {
      const result = await codeEditorAiTurn(STORE_ID, input({ mode: "fix", message: "", issue, draft: DRAFT }));
      expect(result).toEqual({
        success: true,
        data: { reply: "صغّرت العنوان", file: NEW_FILE, previousFile: DRAFT, creditsUsed: 1, creditsRemaining: 41, rejected: [] },
      });
      const text = mocks.generateStructured.mock.calls[0]?.[0].content[0].text as string;
      expect(text).toContain(DRAFT);
      expect(text).toContain("the seller's UNSAVED version");
      expect(text).not.toContain(OLD.source);
      expect(mocks.refundAiCredit).not.toHaveBeenCalled();
    });

    it("the op still goes through the engine's checks on the saved section", async () => {
      const broken = joinSectionFile({ source: "<div>{% if %}</div>", css: OLD.css, schema: SCHEMA });
      mocks.generateStructured.mockResolvedValue({ object: { reply: "x", ops: [{ ...UPDATE_OP, file: broken }] }, cached: false });
      const result = await codeEditorAiTurn(STORE_ID, input({ mode: "fix", message: "", issue, draft: DRAFT }));
      expect(result).toMatchObject({ success: true, data: { file: null, previousFile: DRAFT, creditsUsed: 0 } });
      if (result.success) expect(result.data.rejected.length).toBeGreaterThan(0);
      expect(mocks.refundAiCredit).toHaveBeenCalledTimes(1);
    });

    it("a fixed file equal to the draft proposes no file and gives the point back", async () => {
      // A valid draft (e.g. a problem only the editor sees): the model sends it back unchanged.
      mocks.generateStructured.mockResolvedValue({ object: { reply: "x", ops: [{ ...UPDATE_OP, file: NEW_FILE }] }, cached: false });
      const result = await codeEditorAiTurn(STORE_ID, input({ mode: "fix", message: "", issue, draft: NEW_FILE }));
      expect(result).toMatchObject({ success: true, data: { file: null, previousFile: NEW_FILE, creditsUsed: 0 } });
      expect(mocks.refundAiCredit).toHaveBeenCalledTimes(1);
    });

    it("is refused outside fix and over the caps, before any AI", async () => {
      expect(await codeEditorAiTurn(STORE_ID, input({ draft: DRAFT }))).toEqual({ success: false, error: "invalidInput" });
      expect(await codeEditorAiTurn(STORE_ID, input({ mode: "explain", message: "what?", draft: DRAFT }))).toEqual({ success: false, error: "invalidInput" });
      expect(await codeEditorAiTurn(STORE_ID, input({ mode: "fix", issue, draft: "x".repeat(24 * 1024 + 1) }))).toEqual({ success: false, error: "invalidInput" });
      // Under the character cap (10,000), over the 24 KB byte cap (30,000 bytes).
      expect(await codeEditorAiTurn(STORE_ID, input({ mode: "fix", issue, draft: "€".repeat(10_000) }))).toEqual({ success: false, error: "invalidInput" });
      expect(mocks.generateStructured).not.toHaveBeenCalled();
      expect(mocks.claimAiCredits).not.toHaveBeenCalled();
    });
  });

  it("is not found while off in code or a switch is off, before any AI", async () => {
    mocks.available = false;
    expect(await codeEditorAiTurn(STORE_ID, input())).toEqual({ success: false, error: "notFound" });
    mocks.available = true;
    for (const off of ["editor_agent", "code_sections", "code_blocks"]) {
      mocks.isSwitchOn.mockImplementation(async (key: string) => key !== off);
      expect(await codeEditorAiTurn(STORE_ID, input())).toEqual({ success: false, error: "notFound" });
    }
    mocks.isSwitchOn.mockResolvedValue(true);
    // The website builder is off for this seller.
    process.env.STORE_BUILDER_SELLER_IDS = "someone-else";
    try {
      expect(await codeEditorAiTurn(STORE_ID, input())).toEqual({ success: false, error: "notFound" });
    } finally {
      delete process.env.STORE_BUILDER_SELLER_IDS;
    }
    expect(mocks.generateStructured).not.toHaveBeenCalled();
    expect(mocks.claimAiCredits).not.toHaveBeenCalled();
  });

  it("is not found for a section that isn't code, or a page of another store", async () => {
    expect(await codeEditorAiTurn(STORE_ID, input({ fileId: `page:${PAGE_ID}:s-hero` }))).toEqual({ success: false, error: "notFound" });
    // The load is scoped to the session's store, so another store's page id finds nothing.
    expect(await codeEditorAiTurn(STORE_ID, input({ fileId: `page:${OTHER_PAGE_ID}:s-code` }))).toEqual({ success: false, error: "notFound" });
    expect(await codeEditorAiTurn(STORE_ID, input({ fileId: `page:${PAGE_ID}:s-missing` }))).toEqual({ success: false, error: "notFound" });
    expect(mocks.generateStructured).not.toHaveBeenCalled();
    expect(mocks.claimAiCredits).not.toHaveBeenCalled();
  });

  it("refuses a file that isn't a page section, and inputs over the caps", async () => {
    for (const fileId of ["header", "theme", "block:b1", "nonsense"]) {
      expect(await codeEditorAiTurn(STORE_ID, input({ fileId }))).toEqual({ success: false, error: "invalidInput" });
    }
    expect(await codeEditorAiTurn(STORE_ID, input({ message: "x".repeat(1501) }))).toEqual({ success: false, error: "invalidInput" });
    expect(await codeEditorAiTurn(STORE_ID, input({ history: Array.from({ length: 7 }, () => ({ role: "user", text: "a" })) }))).toEqual({ success: false, error: "invalidInput" });
    expect(mocks.getStoreForEditor).not.toHaveBeenCalled();
  });

  it("maps access errors", async () => {
    mocks.requireStore.mockRejectedValueOnce(new FakeAccessError("store_read_only"));
    expect(await codeEditorAiTurn(STORE_ID, input())).toEqual({ success: false, error: "readOnly" });
    mocks.requireStore.mockRejectedValueOnce(new FakeAccessError("store_not_found"));
    expect(await codeEditorAiTurn(STORE_ID, input())).toEqual({ success: false, error: "notFound" });
  });

  it("gives the point back when the model fails", async () => {
    mocks.generateStructured.mockRejectedValue(new Error("boom"));
    expect(await codeEditorAiTurn(STORE_ID, input())).toEqual({ success: false, error: "aiFailed" });
    expect(mocks.refundAiCredit).toHaveBeenCalledTimes(1);
  });

  it("stops at the daily cap and without points", async () => {
    mocks.checkDailyCap.mockResolvedValueOnce({ allowed: false, remaining: 0 });
    expect(await codeEditorAiTurn(STORE_ID, input())).toEqual({ success: false, error: "aiDailyLimit" });
    mocks.claimAiCredits.mockResolvedValueOnce({ ok: false, error: "no_credits" });
    expect(await codeEditorAiTurn(STORE_ID, input())).toEqual({ success: false, error: "aiNoCredits" });
    expect(mocks.generateStructured).not.toHaveBeenCalled();
  });

  it("core: emits reading, then the engine's steps, and no result or error event", async () => {
    const events: AgentEvent[] = [];
    const result = await runCodeEditorAiSurface(STORE_ID, input(), (e) => events.push(e));
    expect(result.success).toBe(true);
    const steps = events.filter((e) => e.type === "step").map((e) => (e as { key: string }).key);
    expect(steps).toEqual(["reading", "writing", "checking"]);
    expect(events.some((e) => e.type === "result" || e.type === "error")).toBe(false);
  });

  it("core: stopped after the model answered gives the point back and shows nothing", async () => {
    const controller = new AbortController();
    mocks.generateStructured.mockImplementation(async () => {
      controller.abort();
      return { object: { reply: "صغّرت العنوان", ops: [UPDATE_OP] }, cached: false };
    });
    const result = await runCodeEditorAiSurface(STORE_ID, input(), () => {}, controller.signal);
    expect(result).toEqual({ success: false, error: "stopped" });
    expect(mocks.claimAiCredits).toHaveBeenCalledTimes(1);
    expect(mocks.refundAiCredit).toHaveBeenCalledTimes(1);
  });

  it("core: stopped while the credits are read, after the edit, still gives the point back", async () => {
    const controller = new AbortController();
    mocks.getAiCreditStatus.mockImplementation(async () => {
      controller.abort();
      return { total: 41 };
    });
    const result = await runCodeEditorAiSurface(STORE_ID, input(), () => {}, controller.signal);
    expect(result).toEqual({ success: false, error: "stopped" });
    expect(mocks.refundAiCredit).toHaveBeenCalledTimes(1);
  });

  it("fix on a draft: an op that only sets values (no file) proposes no file, so Accept can't undo the unsaved edits", async () => {
    const issue = { code: "liquid_syntax", message: "Unclosed tag", line: 1 };
    const DRAFT = OLD_FILE.replace("{{ section.settings.title }}</h2>", "{{ section.settings.title </h2>");
    mocks.generateStructured.mockResolvedValue({
      object: { reply: "x", ops: [{ ...UPDATE_OP, file: null, settingsJson: JSON.stringify({ title: { ar: "جديد", en: "New" } }) }] },
      cached: false,
    });
    const result = await codeEditorAiTurn(STORE_ID, input({ mode: "fix", message: "", issue, draft: DRAFT }));
    expect(result).toMatchObject({ success: true, data: { file: null, previousFile: DRAFT, creditsUsed: 0 } });
    expect(mocks.refundAiCredit).toHaveBeenCalledTimes(1);
  });

  it("core: only the registry's ops are allowed", () => {
    expect(SITE_SURFACES.code_editor.allowedOps).toEqual(["update_code_section", "patch_code_section"]);
  });

  describe("patch_code_section", () => {
    const PATCH_OP = { ...EMPTY_ROW, op: "patch_code_section", sectionId: "s-code", editsJson: JSON.stringify([{ find: "<h2>", replace: "<h3>" }, { find: "</h2>", replace: "</h3>" }]) };

    it("is offered, and a patch returns the whole patched file and charges the point", async () => {
      mocks.generateStructured.mockResolvedValue({ object: { reply: "صغّرت العنوان", ops: [PATCH_OP] }, cached: false });
      const result = await codeEditorAiTurn(STORE_ID, input());
      expect(result).toEqual({
        success: true,
        data: { reply: "صغّرت العنوان", file: NEW_FILE, previousFile: OLD_FILE, creditsUsed: 1, creditsRemaining: 41, rejected: [] },
      });
      expect(mocks.generateStructured.mock.calls[0]?.[0].system).toContain("patch_code_section");
      expect(mocks.refundAiCredit).not.toHaveBeenCalled();
    });

    it("a patch that leaves the file as it was proposes no file and gives the point back", async () => {
      const noop = { ...PATCH_OP, editsJson: JSON.stringify([{ find: "<h2>", replace: "<h2>" }]) };
      mocks.generateStructured.mockResolvedValue({ object: { reply: "x", ops: [noop] }, cached: false });
      const result = await codeEditorAiTurn(STORE_ID, input());
      expect(result).toMatchObject({ success: true, data: { file: null, creditsUsed: 0, rejected: [] } });
      expect(mocks.refundAiCredit).toHaveBeenCalledTimes(1);
    });

    it("a find that isn't in the file is refused and the point goes back", async () => {
      const miss = { ...PATCH_OP, editsJson: JSON.stringify([{ find: "<h5>", replace: "<h3>" }]) };
      mocks.generateStructured.mockResolvedValue({ object: { reply: "x", ops: [miss] }, cached: false });
      const result = await codeEditorAiTurn(STORE_ID, input());
      expect(result).toMatchObject({ success: true, data: { file: null, creditsUsed: 0, rejected: [{ code: "patch_no_match" }] } });
      // The one retry ran (a miscopied find is worth a second try), and the point still went back.
      expect(mocks.generateStructured).toHaveBeenCalledTimes(2);
      expect(mocks.refundAiCredit).toHaveBeenCalledTimes(1);
    });

    it("is not offered on a draft fix (its finds would come from the draft but apply to the saved file)", async () => {
      const issue = { code: "liquid_syntax", message: "Unclosed tag", line: 1 };
      const DRAFT = OLD_FILE.replace("{{ section.settings.title }}</h2>", "{{ section.settings.title </h2>");
      mocks.generateStructured.mockResolvedValue({ object: { reply: "x", ops: [PATCH_OP] }, cached: false });
      const result = await codeEditorAiTurn(STORE_ID, input({ mode: "fix", message: "", issue, draft: DRAFT }));
      expect(result).toMatchObject({ success: true, data: { file: null, creditsUsed: 0, rejected: [{ code: "op_not_allowed" }] } });
      const system = mocks.generateStructured.mock.calls[0]?.[0].system as string;
      expect(system).toContain("update_code_section");
      expect(system).not.toContain("patch_code_section");
    });
  });
  describe("try with the stronger AI (F-142i)", () => {
    const BROKEN = joinSectionFile({ source: "<div>{% if %}</div>", css: OLD.css, schema: SCHEMA });
    const brokenAnswer = () => ({ object: { reply: "x", ops: [{ ...UPDATE_OP, file: BROKEN }] }, cached: false });

    it("offers 12 points after the code was refused, with the smart tier set up", async () => {
      mocks.smartTierAvailable.mockReturnValue(true);
      mocks.generateStructured.mockResolvedValue(brokenAnswer());
      const result = await codeEditorAiTurn(STORE_ID, input());
      expect(result).toMatchObject({ success: true, data: { file: null, creditsUsed: 0, escalate: { points: 12 } } });
      expect(mocks.refundAiCredit).toHaveBeenCalledTimes(1);
    });

    it("offers nothing when AI_MODEL_SMART is unset, or when the change applied", async () => {
      mocks.generateStructured.mockResolvedValue(brokenAnswer());
      const failed = await codeEditorAiTurn(STORE_ID, input());
      if (!failed.success) throw new Error(failed.error);
      expect(failed.data).not.toHaveProperty("escalate");
      mocks.smartTierAvailable.mockReturnValue(true);
      mocks.generateStructured.mockResolvedValue({ object: { reply: "ok", ops: [UPDATE_OP] }, cached: false });
      const applied = await codeEditorAiTurn(STORE_ID, input());
      if (!applied.success) throw new Error(applied.error);
      expect(applied.data).not.toHaveProperty("escalate");
    });

    it("escalate: true charges site_edit_smart and runs the smart tier with 6,000 output tokens", async () => {
      mocks.smartTierAvailable.mockReturnValue(true);
      const result = await codeEditorAiTurn(STORE_ID, input({ escalate: true }));
      expect(result).toMatchObject({ success: true, data: { file: NEW_FILE, creditsUsed: 12 } });
      expect(mocks.claimAiCredits).toHaveBeenCalledTimes(1);
      expect(mocks.claimAiCredits).toHaveBeenCalledWith(expect.any(String), "site_edit_smart", 12);
      expect(mocks.generateStructured.mock.calls[0]![0]).toMatchObject({ tier: "smart", feature: "site_edit_smart", maxOutputTokens: 6000 });
    });

    it("escalate: true without the smart tier, or on an explanation, is a normal turn at the normal price", async () => {
      const result = await codeEditorAiTurn(STORE_ID, input({ escalate: true }));
      expect(result).toMatchObject({ success: true, data: { creditsUsed: 1 } });
      expect(mocks.claimAiCredits).toHaveBeenCalledWith(expect.any(String), "code_editor_ai", 1);
      expect(mocks.generateStructured.mock.calls[0]![0]).toMatchObject({ tier: "fast", feature: "code_editor_ai", maxOutputTokens: 12_000 });

      vi.clearAllMocks();
      mocks.smartTierAvailable.mockReturnValue(true);
      mocks.generateStructured.mockResolvedValue({ object: { reply: "It shows the title.", ops: [] }, cached: false });
      await codeEditorAiTurn(STORE_ID, input({ mode: "explain", message: "what is this?", escalate: true }));
      expect(mocks.claimAiCredits).toHaveBeenCalledWith(expect.any(String), "code_editor_ai", 1);
      expect(mocks.generateStructured.mock.calls[0]![0]).toMatchObject({ tier: "fast" });
    });

    it("an escalated turn that changes nothing gives the 12 points back and offers no second retry", async () => {
      mocks.smartTierAvailable.mockReturnValue(true);
      mocks.generateStructured.mockResolvedValue(brokenAnswer());
      const result = await codeEditorAiTurn(STORE_ID, input({ escalate: true }));
      expect(result).toMatchObject({ success: true, data: { file: null, creditsUsed: 0 } });
      if (result.success) expect(result.data).not.toHaveProperty("escalate");
      expect(mocks.claimAiCredits).toHaveBeenCalledWith(expect.any(String), "site_edit_smart", 12);
      expect(mocks.refundAiCredit).toHaveBeenCalledTimes(1);
    });
  });
});
