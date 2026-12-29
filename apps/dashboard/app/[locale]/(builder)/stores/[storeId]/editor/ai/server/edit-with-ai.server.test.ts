import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentEvent } from "@workspace/agent/site";

const mocks = vi.hoisted(() => ({
  /** "Try with the stronger AI" (F-142i): off unless a test turns it on. */
  smartTierAvailable: vi.fn(() => false),
  requireStore: vi.fn(),
  /** A store shared with the session user (staff); null for the owner. */
  resolveStaffStore: vi.fn(async (): Promise<unknown> => null),
  loadPictures: vi.fn(async (): Promise<unknown[]> => []),
  isSwitchOn: vi.fn(),
  generateStructured: vi.fn(),
  checkDailyCap: vi.fn(),
  checkDailySpend: vi.fn(),
  logAiMessage: vi.fn(async (_row: unknown): Promise<string | null> => null),
  logAiUsage: vi.fn(),
  claimAiCredits: vi.fn(),
  refundAiCredit: vi.fn(),
  getBillingState: vi.fn(),
  getStoreForEditor: vi.fn(),
  getAiCreditStatus: vi.fn(),
  renderPreviews: vi.fn(),
  verify: vi.fn(),
  signUploads: vi.fn(),
  fileLink: vi.fn(async () => null),
  runStoreAgentTurn: vi.fn(),
  confirmAction: vi.fn(),
  cancelAction: vi.fn(),
  pendingActionOf: vi.fn(),
  revalidate: vi.fn(),
  collectUntranslated: vi.fn(),
  /** The store's categories, read by seller and store. */
  categories: vi.fn(async (): Promise<unknown[]> => []),
  searchPexels: vi.fn(async (): Promise<unknown> => ({ photos: [], hasMore: false })),
  /** `DRAG_DROP_AI_AVAILABLE`: the editor's AI translation; the translate card shows only while it is on. */
  dragDropAi: true,
  /** `EDIT_WITH_AI_AVAILABLE`: on for these tests, so the action paths run; the "off in code" test turns it off. */
  available: true,
}));

class FakeAccessError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

vi.mock("@/lib/auth/require-seller.server", () => ({
  requireStore: mocks.requireStore,
  resolveStaffStore: mocks.resolveStaffStore,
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
vi.mock("@workspace/lib", () => ({ parseStoreCurrency: () => ({ currency: "EGP", label: null }) }));
vi.mock("@workspace/lib/billing", () => ({ isPaidActive: () => false }));
vi.mock("@workspace/lib/billing/credits", () => ({ claimAiCredits: mocks.claimAiCredits, refundAiCredit: mocks.refundAiCredit, getAiCreditStatus: mocks.getAiCreditStatus }));
vi.mock("@workspace/lib/billing/server", () => ({ getBillingState: mocks.getBillingState }));
vi.mock("@workspace/lib/store-sites/server", () => ({ getStoreForEditor: mocks.getStoreForEditor, collectStoreSiteUntranslated: mocks.collectUntranslated }));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: mocks.isSwitchOn }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: mocks.revalidate }));
vi.mock("../../server/agent-previews.server", () => ({ renderAgentCodePreviews: mocks.renderPreviews, createAgentRenderCache: () => new Map() }));
vi.mock("../../server/code-preview.data", () => ({
  codePreviewShop: () => ({}),
  loadCodePreviewPages: async () => [],
  loadCodePreviewStore: async () => ({ name: "متجري", subdomain: "shop", settings: {}, colors: { primary: "#145163" }, typography: {}, spacing: {} }),
}));
vi.mock("../../server/agent-images.server", () => ({
  mediaPathsIn: () => [],
  ownMediaImages: async () => [],
  mediaImageCheck: (images: { path: string; src: string }[]) => (src: string) => images.find((i) => i.src === src)?.src ?? null,
}));
vi.mock("./edit-with-ai-files.server", () => ({
  verifyEditWithAiAttachments: mocks.verify,
  loadSitePictures: mocks.loadPictures,
  signEditWithAiUploads: mocks.signUploads,
  signEditWithAiFileLink: mocks.fileLink,
}));
vi.mock("./edit-with-ai-agent.server", () => ({
  agentErrorKey: () => "actionFailed",
  editWithAiContext: (input: Record<string, unknown>) => ({ ...input, source: "in_app" }),
  editWithAiRuntime: () => ({ confirmAction: mocks.confirmAction, cancelAction: mocks.cancelAction }),
  pendingActionOf: mocks.pendingActionOf,
  runStoreAgentTurn: mocks.runStoreAgentTurn,
  storeTurnSummary: (input: { route?: string; images: { src: string; path?: string }[] }) =>
    input.route === "brand" ? `media: ${input.images.map((i) => i.path).join(" ")}` : `photos: ${input.images.map((i) => i.src).join(" ")}`,
  toProposalView: (p: unknown) => p,
}));
vi.mock("@/app/[locale]/(main)/stores/[storeId]/products/categories-brands/taxonomy-shared.server", () => ({ loadCategoryNodes: mocks.categories }));
vi.mock("@/lib/stock-photos/pexels.server", () => ({ pexelsConfigured: () => true, searchPexels: mocks.searchPexels }));
vi.mock("../../editor-entry.lib", () => ({
  get EDIT_WITH_AI_AVAILABLE() {
    return mocks.available;
  },
  get DRAG_DROP_AI_AVAILABLE() {
    return mocks.dragDropAi;
  },
}));

const { runEditWithAiSurface } = await import("./edit-with-ai-turn.server");
const { editWithAiTurn, confirmEditWithAiAction, cancelEditWithAiAction, createEditWithAiUploads, editWithAiImportFile } = await import("./edit-with-ai.server");
const { applySectionOps } = await import("@workspace/store-sections/agent");
const serverModule = await import("./edit-with-ai.server");

const STORE_ID = "11111111-1111-4111-8111-111111111111";
const PAGE_ID = "22222222-2222-4222-8222-222222222222";
const ABOUT_ID = "33333333-3333-4333-8333-333333333333";
const PHOTO = "https://x.supabase.co/storage/v1/object/public/store-media/s/t/new.jpg";

const heroSection = () => ({
  id: "s-hero",
  sectionId: "custom-section",
  version: 1,
  props: {},
  componentTree: [
    {
      id: "n-root",
      type: "section",
      props: { label: "Hero" },
      children: [
        { id: "n-title", type: "heading", props: { text: "تشكيلة الشتاء", level: "h1" }, children: [] },
        { id: "n-img", type: "image", props: { src: "https://images.example/old.jpg", alt: "" }, children: [] },
      ],
    },
  ],
});
const faqSection = () => ({
  id: "s-faq",
  sectionId: "custom-section",
  version: 1,
  props: {},
  componentTree: [{ id: "n-froot", type: "section", props: { label: "Returns" }, children: [{ id: "n-ftext", type: "text", props: { text: "Easy returns" }, children: [] }] }],
});
const aboutSection = () => ({
  id: "s-about",
  sectionId: "custom-section",
  version: 1,
  props: {},
  componentTree: [{ id: "n-aroot", type: "section", props: { label: "Our story" }, children: [{ id: "n-atext", type: "text", props: { text: "Since 2020" }, children: [] }] }],
});
const headerSection = () => ({
  id: "s-header",
  sectionId: "custom-section",
  version: 1,
  props: {},
  componentTree: [{ id: "n-hroot", type: "section", props: { label: "Header" }, children: [{ id: "n-ann", type: "text", props: { text: "Welcome" }, children: [] }] }],
});

const editorData = () => ({
  store: { defaultLocale: "ar", supportedLocales: ["ar", "en"], sharedHeader: headerSection(), sharedFooter: null, chromeVersion: 4 },
  designSystem: { colors: {}, typography: {}, spacing: {}, version: 1 },
  pages: [
    { id: PAGE_ID, isHome: true, kind: "page", name: { ar: "الرئيسية", en: "Home" }, draftVersion: 7, draftContent: { sections: [heroSection(), faqSection()] } },
    { id: ABOUT_ID, isHome: false, kind: "page", slug: "about", name: { ar: "من نحن", en: "About" }, draftVersion: 2, draftContent: { sections: [aboutSection()] } },
  ],
});

const ROW = {
  sectionId: null, nodeId: null, after: null, to: null, file: null, name: null, prop: null, src: null, ar: null, en: null,
  breakpoint: null, device: null, styleJson: null, css: null, href: null, settingsJson: null, blocksJson: null, editsJson: null,
};
const editAnswer = (ops: Record<string, unknown>[], reply = "تم") => ({ object: { reply, ops: ops.map((op) => ({ ...ROW, ...op })) }, cached: false });
const IMAGE_OP = { op: "set_image", sectionId: "s-hero", nodeId: "n-img", src: PHOTO };

const input = (extra: Record<string, unknown> = {}) =>
  ({ message: "change the hero image to this photo", uiLocale: "en", attachments: [{ kind: "image", path: "s/t/new.jpg" }], ...extra }) as never;

describe("editWithAiTurn", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.smartTierAvailable.mockReturnValue(false);
    // A new seller each test, so the in-memory burst limiter never interferes.
    mocks.requireStore.mockImplementation(async () => ({ seller: { sellerId: crypto.randomUUID(), userId: "u1" }, store: { id: STORE_ID, name: "متجري" } }));
    mocks.isSwitchOn.mockResolvedValue(true);
    mocks.checkDailyCap.mockResolvedValue({ allowed: true, remaining: 10 });
    mocks.checkDailySpend.mockResolvedValue({ allowed: true });
    mocks.getBillingState.mockResolvedValue({ billingLive: true });
    mocks.claimAiCredits.mockResolvedValue({ ok: true, reference: "ref-1" });
    mocks.refundAiCredit.mockResolvedValue(undefined);
    mocks.logAiUsage.mockResolvedValue(undefined);
    mocks.getStoreForEditor.mockImplementation(async () => editorData());
    mocks.getAiCreditStatus.mockResolvedValue({ total: 41 });
    mocks.renderPreviews.mockResolvedValue({});
    mocks.verify.mockResolvedValue({ ok: true, images: [{ path: "s/t/new.jpg", src: PHOTO, label: "photo 1" }], files: [], recorded: true });
    mocks.generateStructured.mockResolvedValue(editAnswer([IMAGE_OP]));
  });

  it("returns the ops for the editor to apply, writes nothing and charges one credit", async () => {
    const result = await editWithAiTurn(STORE_ID, input());
    if (!result.success) throw new Error(result.error);
    expect(result.data).toMatchObject({ route: "site", creditsUsed: 1, creditsRemaining: 41, rejected: [], proposals: [], cards: [] });
    const changes = result.data.siteChanges!;
    expect(changes).toMatchObject({ pageId: PAGE_ID, target: { kind: "page", sectionId: "s-hero" }, applied: ["Changed a photo"], previews: {}, contentLocale: "ar" });
    // Code picked the hero: one model call (the edit), no router call.
    expect(mocks.generateStructured).toHaveBeenCalledTimes(1);
    expect(mocks.generateStructured.mock.calls[0]![0]).toMatchObject({ feature: "edit_with_ai", tier: "fast", thinkingLevel: "minimal" });
    expect(mocks.generateStructured.mock.calls[0]![0].content[0].text).toContain(PHOTO);
    // The ops are what the editor applies to its own drafts (`applyAgentTurn`): the same result, no other section touched.
    const drafts = { sections: [heroSection(), faqSection()] } as unknown as Parameters<typeof applySectionOps>[0];
    const applied = applySectionOps(drafts, changes.ops, { target: changes.target, defaultLocale: "ar", allowCode: true });
    expect(applied.applied).toHaveLength(1);
    expect((applied.content.sections[0] as unknown as ReturnType<typeof heroSection>).componentTree[0]!.children[1]!.props.src).toBe(PHOTO);
    expect(applied.content.sections[1]).toEqual(faqSection());
    expect(mocks.claimAiCredits).toHaveBeenCalledTimes(1);
    expect(mocks.refundAiCredit).not.toHaveBeenCalled();
    // The credits left are read after the claim settled.
    expect(mocks.getAiCreditStatus.mock.invocationCallOrder[0]!).toBeGreaterThan(mocks.claimAiCredits.mock.invocationCallOrder[0]!);
    expect(mocks.revalidate).toHaveBeenCalledWith(`/stores/${STORE_ID}/website/media`);
  });

  describe("follow-ups, other pages and photos (F-153)", () => {
    const noPhotos = () => mocks.verify.mockResolvedValue({ ok: true, images: [], files: [], recorded: false });
    const faqText = { op: "set_text", sectionId: "s-faq", nodeId: "n-ftext", prop: "text", ar: "استرجاع", en: "Returns" };

    it("says where the change went, and 'make it bigger' then edits that place with one call", async () => {
      noPhotos();
      mocks.generateStructured.mockResolvedValue(editAnswer([faqText]));
      const first = await editWithAiTurn(STORE_ID, input({ message: "make the Returns section shorter", attachments: [] }));
      if (!first.success) throw new Error(first.error);
      expect(first.data.siteChanges!.changed).toEqual({ kind: "page", sectionId: "s-faq" });
      mocks.generateStructured.mockClear();
      const next = await editWithAiTurn(STORE_ID, input({ message: "make it bigger", attachments: [], lastTarget: first.data.siteChanges!.changed! }));
      expect(next).toMatchObject({ success: true, data: { siteChanges: { target: { kind: "page", sectionId: "s-faq" } } } });
      expect(mocks.generateStructured).toHaveBeenCalledTimes(1);
      // A section selected now wins over the last change.
      mocks.generateStructured.mockResolvedValue(editAnswer([IMAGE_OP]));
      const selected = await editWithAiTurn(STORE_ID, input({ message: "make it bigger", attachments: [], lastTarget: { kind: "page", sectionId: "s-faq" }, target: { kind: "page", sectionId: "s-hero" } }));
      expect(mocks.generateStructured.mock.calls.at(-1)![0].content[0].text).toContain("TREE SECTION s-hero");
      expect(selected.success).toBe(true);
    });

    it("a last change that is gone is no target: the router decides, with the recent chat", async () => {
      noPhotos();
      mocks.generateStructured.mockResolvedValue({ object: { route: "none", reply: "Which part?", target: null, sectionId: null, scope: null }, cached: false });
      await editWithAiTurn(STORE_ID, input({ message: "make it bigger", attachments: [], lastTarget: { kind: "page", sectionId: "s-gone" }, history: [{ role: "user", text: "remove the FAQ" }] }));
      const text = mocks.generateStructured.mock.calls[0]![0].content[0].text as string;
      expect(text).toContain('Seller: "remove the FAQ"');
      expect(text).not.toContain("s-gone");
      expect(await editWithAiTurn(STORE_ID, input({ lastTarget: { kind: "page", sectionId: "../x" } }))).toEqual({ success: false, error: "invalidInput" });
    });

    it("changed is null for several sections, and a new section's id is the one the editor gets", async () => {
      noPhotos();
      mocks.generateStructured.mockResolvedValue(editAnswer([faqText, { op: "set_text", sectionId: "s-hero", nodeId: "n-title", prop: "text", ar: "أهلا", en: "Hi" }]));
      const both = await editWithAiTurn(STORE_ID, input({ message: "improve the whole page", attachments: [] }));
      expect(both).toMatchObject({ success: true, data: { siteChanges: { changed: null } } });
      const FILE = '<div class="x">Hi</div>\n{% schema %}\n{"name":"Hello","settings":[]}\n{% endschema %}';
      mocks.generateStructured.mockResolvedValue(editAnswer([{ op: "add_code_section", file: FILE, name: "Hello" }]));
      const added = await editWithAiTurn(STORE_ID, input({ message: "add a new section that says hi", attachments: [] }));
      if (!added.success || !added.data.siteChanges) throw new Error("expected ops");
      const { ops, target, changed } = added.data.siteChanges;
      const applied = applySectionOps({ sections: [heroSection(), faqSection()] } as unknown as Parameters<typeof applySectionOps>[0], ops, { target, defaultLocale: "ar", allowCode: true });
      expect(changed).toEqual({ kind: "page", sectionId: applied.applied[0]!.sectionId });
    });

    it("runs on the page the request names and returns its id; a selection keeps the open page", async () => {
      noPhotos();
      mocks.generateStructured.mockResolvedValue(editAnswer([{ op: "set_text", sectionId: "s-about", nodeId: "n-atext", prop: "text", ar: "منذ 2015", en: "Since 2015" }]));
      const result = await editWithAiTurn(STORE_ID, input({ message: "change the Our story section on the About page", attachments: [], pageId: PAGE_ID }));
      expect(result).toMatchObject({ success: true, data: { siteChanges: { pageId: ABOUT_ID, target: { kind: "page", sectionId: "s-about" }, changed: { kind: "page", sectionId: "s-about" } } } });
      mocks.generateStructured.mockClear();
      await editWithAiTurn(STORE_ID, input({ message: "make this section like the one on the About page", attachments: [], pageId: PAGE_ID, target: { kind: "page", sectionId: "s-hero" } }));
      expect(mocks.generateStructured.mock.calls[0]![0].content[0].text).toContain("TREE SECTION s-hero");
    });

    it("shows the model the turn's own photos; without readable ones the turn still runs", async () => {
      const data = new Uint8Array([1]);
      mocks.loadPictures.mockResolvedValueOnce([{ src: PHOTO, data, mediaType: "image/jpeg" }]);
      expect((await editWithAiTurn(STORE_ID, input())).success).toBe(true);
      const call = mocks.generateStructured.mock.calls[0]![0];
      expect(mocks.loadPictures).toHaveBeenCalledWith(expect.any(String), STORE_ID, [expect.objectContaining({ path: "s/t/new.jpg", src: PHOTO })]);
      expect(call.content[1]).toEqual({ type: "image", data, mediaType: "image/jpeg" });
      expect(call.mediaResolution).toBe("low");
      expect(call.content[0].text).toContain(`1. ${PHOTO}`);
      expect(await editWithAiTurn(STORE_ID, input())).toMatchObject({ success: true, data: { creditsUsed: 1 } });
    });
  });

  describe("photos to tap (F-142, owner 2026-12-25)", () => {
    const CATS = [
      { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", parentId: null, position: 0, name: "Dresses", nameAr: "فساتين" },
      { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", parentId: null, position: 1, name: "Bags", nameAr: "شنط" },
    ];
    const HOW_TO = "أهلاً بك! عشان تغير صور الأقسام، تقدر تروح لإعدادات قسم \"الأقسام\" في القائمة الجانبية";
    const stock = (id: number) => ({ id: String(id), thumbUrl: `https://images.pexels.com/photos/${id}/a.jpg`, previewUrl: "", width: 1, height: 1, alt: "", avgColor: null, photographer: "Sam", pageUrl: "https://www.pexels.com/photo/1/" });
    const list = { id: "s-list", sectionId: "custom-section", version: 1, props: {}, componentTree: [{ id: "n-lroot", type: "section", props: { label: "تسوق حسب النوع" }, children: [{ id: "n-cats", type: "categoryList", props: { level: "all" }, children: [] }] }] };
    const ask = (extra: Record<string, unknown> = {}) => editWithAiTurn(STORE_ID, input({ message: "غير صور الأقسام", uiLocale: "ar", attachments: [], ...extra }));
    beforeEach(() => {
      mocks.verify.mockResolvedValue({ ok: true, images: [], files: [], recorded: false });
      mocks.categories.mockResolvedValue(CATS);
      let id = 1;
      mocks.searchPexels.mockImplementation(async () => ({ photos: Array.from({ length: 8 }, () => stock(id++)), hasMore: false }));
      mocks.getStoreForEditor.mockImplementation(async () => {
        const data = editorData();
        data.pages[0]!.draftContent.sections.push(list as never);
        return data;
      });
      mocks.generateStructured.mockResolvedValue({ object: { reply: HOW_TO, ops: [] }, cached: false });
    });

    it("the owner's request gets photos for each category, one model call, no greeting and no instructions", async () => {
      const result = await ask();
      if (!result.success) throw new Error(result.error);
      expect(mocks.generateStructured).toHaveBeenCalledTimes(1);
      expect(result.data).toMatchObject({ route: "site", siteChanges: null, creditsUsed: 1, reply: "اختار صورة من دول، أو ارفع صورتك." });
      const [card] = result.data.cards;
      if (card?.kind !== "pick_photos") throw new Error("no card");
      expect(card.photos.pageId).toBe(PAGE_ID);
      expect(card.photos.places.map((p) => [p.slot, p.label, p.photos.length])).toEqual(CATS.map((c) => [{ kind: "category", categoryId: c.id }, c.nameAr, 6]));
      expect(mocks.searchPexels).toHaveBeenCalledWith("dresses", 1);
      expect(mocks.refundAiCredit).not.toHaveBeenCalled();
      // The categories are read for this seller and this store.
      expect(mocks.categories).toHaveBeenCalledWith(expect.objectContaining({ storeId: STORE_ID, sellerId: expect.any(String) }));
    });

    it("with no photos to show, the reply asks for an upload only", async () => {
      mocks.searchPexels.mockRejectedValue(new Error("down"));
      expect(await ask()).toMatchObject({ success: true, data: { reply: "ارفع صورتك من هنا.", cards: [{ kind: "pick_photos" }], creditsUsed: 1 } });
    });

    it("a photo the seller attached is the first one to tap", async () => {
      mocks.verify.mockResolvedValue({ ok: true, images: [{ path: "s/t/new.jpg", src: PHOTO, label: "photo 1" }], files: [], recorded: true });
      const result = await ask({ attachments: [{ kind: "image", path: "s/t/new.jpg" }] });
      const card = result.success ? result.data.cards[0] : null;
      if (card?.kind !== "pick_photos") throw new Error("no card");
      expect(card.photos.places[0]!.photos[0]).toEqual({ kind: "media", path: "s/t/new.jpg", thumbUrl: PHOTO });
    });

    it("a selected section's photo: straight to that section, with the model's own search", async () => {
      mocks.generateStructured.mockResolvedValue({ object: { reply: "اختار صورة.", ops: [], photos: [{ sectionId: "s-hero", nodeId: "n-img", settingId: null, blockId: null, categoryId: null, query: "winter coat" }] }, cached: false });
      const result = await ask({ message: "غيّر الصورة", target: { kind: "page", sectionId: "s-hero" } });
      expect(mocks.generateStructured).toHaveBeenCalledTimes(1);
      expect(result).toMatchObject({ success: true, data: { cards: [{ kind: "pick_photos", photos: { part: "page", places: [{ slot: { kind: "node", sectionId: "s-hero", nodeId: "n-img" } }] } }] } });
      expect(mocks.searchPexels).toHaveBeenCalledWith("winter coat", 1);
    });

    it("staff who can't change categories get no card and pay nothing", async () => {
      mocks.resolveStaffStore.mockImplementation(async () => ({ actor: { userId: "staff-1", kind: "staff", role: "website", permissions: ["website.manage", "media.add"] }, seller: { sellerId: "owner-1", userId: "staff-1" }, store: { id: STORE_ID, name: "x" } }));
      expect(await ask()).toMatchObject({ success: true, data: { cards: [], creditsUsed: 0, reply: expect.stringContaining("صاحب المتجر") } });
      expect(mocks.refundAiCredit).toHaveBeenCalledTimes(1);
      mocks.resolveStaffStore.mockImplementation(async () => null);
    });

    it("takes the greeting off the router's answer too", async () => {
      mocks.generateStructured.mockResolvedValue({ object: { route: "none", reply: "Hi there! What should I change?", target: null, sectionId: null, scope: null }, cached: false });
      expect(await ask({ message: "hmm" })).toMatchObject({ success: true, data: { reply: "What should I change?" } });
    });
  });

  describe("staff of a shared store (F-153)", () => {
    const staff = (permissions: string[]) =>
      mocks.resolveStaffStore.mockImplementation(async () => ({
        actor: { userId: "staff-1", kind: "staff", role: "website", permissions },
        seller: { sellerId: "owner-1", userId: "staff-1" },
        store: { id: STORE_ID, name: "متجري" },
      }));
    beforeEach(() => mocks.verify.mockResolvedValue({ ok: true, images: [], files: [], recorded: false }));
    afterEach(() => mocks.resolveStaffStore.mockImplementation(async () => null));

    it("edits the website on the owner's account", async () => {
      staff(["website.manage", "media.add"]);
      mocks.generateStructured.mockResolvedValue(editAnswer([{ op: "set_text", sectionId: "s-hero", nodeId: "n-title", prop: "text", ar: "أهلا", en: "Hi" }]));
      expect(await editWithAiTurn(STORE_ID, input({ message: "change the hero text", attachments: [] }))).toMatchObject({ success: true, data: { creditsUsed: 1 } });
      expect(mocks.resolveStaffStore).toHaveBeenCalledWith(STORE_ID, "website.manage", { forWrite: true });
      expect(mocks.getStoreForEditor).toHaveBeenCalledWith("owner-1", STORE_ID);
      expect(mocks.claimAiCredits).toHaveBeenCalledWith("owner-1", "edit_with_ai", 1);
      expect(mocks.requireStore).not.toHaveBeenCalled();
    });

    it("can't ask for products, settings or shipping without that permission: no model call, no charge", async () => {
      staff(["website.manage", "media.add"]);
      for (const message of ["add product shirt price 200", "set my whatsapp number to 01000000000", "shipping to cairo 50"]) {
        const result = await editWithAiTurn(STORE_ID, input({ message, attachments: [] }));
        expect(result, message).toMatchObject({ success: true, data: { route: "help", proposals: [], creditsUsed: 0, reply: expect.stringContaining("Ask the store owner") } });
      }
      expect(mocks.generateStructured).not.toHaveBeenCalled();
      // The router's own pick is checked too, before the skill is charged or run.
      mocks.generateStructured.mockResolvedValue({ object: { route: "products", reply: null, target: null, sectionId: null, scope: null }, cached: false });
      expect(await editWithAiTurn(STORE_ID, input({ message: "a new shirt for 200", attachments: [] }))).toMatchObject({ success: true, data: { route: "help" } });
      expect(mocks.runStoreAgentTurn).not.toHaveBeenCalled();
      expect(mocks.claimAiCredits).not.toHaveBeenCalled();
    });

    it("confirms, cancels and uploads only what the role may change", async () => {
      staff(["website.manage", "media.add"]);
      const id = "act_abcdefghijklmnopqrstuvwx";
      for (const skill of ["products", "settings", "shipping", "unknown"]) {
        mocks.pendingActionOf.mockResolvedValue({ skill, publishes: false });
        expect(await confirmEditWithAiAction(STORE_ID, id), skill).toEqual({ success: false, error: "notFound" });
        expect(await cancelEditWithAiAction(STORE_ID, id), skill).toEqual({ success: false, error: "notFound" });
      }
      expect(mocks.confirmAction).not.toHaveBeenCalled();
      expect(mocks.cancelAction).not.toHaveBeenCalled();
      expect(await editWithAiImportFile(STORE_ID, "x")).toEqual({ success: false, error: "notFound" });
      expect(await createEditWithAiUploads(STORE_ID, { files: [{ kind: "file", type: "text/csv", size: 10, name: "p.csv" }] })).toEqual({ success: false, error: "uploadUnavailable" });
      expect(mocks.signUploads).not.toHaveBeenCalled();

      mocks.pendingActionOf.mockResolvedValue({ skill: "design", publishes: false });
      mocks.confirmAction.mockResolvedValue({ actionId: id, tool: "set_palette", result: {}, creditsCharged: 0, replayed: false });
      expect((await confirmEditWithAiAction(STORE_ID, id)).success).toBe(true);
      expect(mocks.confirmAction.mock.calls[0]![0]).toMatchObject({ sellerId: "owner-1", userId: "staff-1" });
    });

    it("a manager's product permission is enough", async () => {
      staff(["website.manage", "products.add", "products.edit", "products.delete"]);
      mocks.runStoreAgentTurn.mockResolvedValue({ text: "ok", proposals: [], rejected: [], steps: 1 });
      expect(await editWithAiTurn(STORE_ID, input({ message: "add product shirt price 200", attachments: [] }))).toMatchObject({ success: true, data: { route: "products" } });
    });
  });

  it("has no action that saves a draft or undoes one any more", () => {
    expect(Object.keys(serverModule).sort()).toEqual(["cancelEditWithAiAction", "confirmEditWithAiAction", "createEditWithAiUploads", "editWithAiImportFile", "editWithAiTurn"]);
  });

  it("refuses a photo that isn't the seller's, returns no ops and gives the credit back", async () => {
    mocks.generateStructured.mockResolvedValue(editAnswer([{ ...IMAGE_OP, src: "https://evil.example/x.jpg" }]));
    const result = await editWithAiTurn(STORE_ID, input());
    expect(result).toMatchObject({ success: true, data: { siteChanges: null, creditsUsed: 0, creditsRemaining: 41, rejected: [{ index: 0, code: "image_not_allowed" }] } });
    expect(mocks.refundAiCredit).toHaveBeenCalledWith(expect.any(String), "ref-1");
    // Read after the refund, so the number is the one the seller has.
    expect(mocks.getAiCreditStatus.mock.invocationCallOrder[0]!).toBeGreaterThan(mocks.refundAiCredit.mock.invocationCallOrder[0]!);
  });

  it("a turn answered from the result cache is free", async () => {
    mocks.generateStructured.mockResolvedValue({ ...editAnswer([IMAGE_OP]), cached: true });
    const result = await editWithAiTurn(STORE_ID, input());
    expect(result).toMatchObject({ success: true, data: { creditsUsed: 0, siteChanges: { applied: ["Changed a photo"] } } });
    expect(mocks.refundAiCredit).toHaveBeenCalledWith(expect.any(String), "ref-1");
  });

  it("edits the header for the announcement", async () => {
    mocks.generateStructured.mockResolvedValue(editAnswer([{ op: "set_text", sectionId: "s-header", nodeId: "n-ann", prop: "text", ar: "شحن مجاني فوق ١٠٠٠", en: "Free shipping over 1000" }]));
    const result = await editWithAiTurn(STORE_ID, input({ message: "make the announcement text: free shipping over 1000", attachments: [] }));
    expect(result).toMatchObject({ success: true, data: { siteChanges: { pageId: PAGE_ID, target: { kind: "header" }, ops: [expect.objectContaining({ op: "set_text", sectionId: "s-header" })] } } });
  });

  it("edits the page the editor shows", async () => {
    mocks.verify.mockResolvedValue({ ok: true, images: [], files: [], recorded: false });
    mocks.generateStructured.mockResolvedValue(editAnswer([{ op: "set_text", sectionId: "s-about", nodeId: "n-atext", prop: "text", ar: "منذ 2015", en: "Since 2015" }]));
    const result = await editWithAiTurn(STORE_ID, input({ message: "change the Our story section text to say since 2015", attachments: [], pageId: ABOUT_ID }));
    expect(result).toMatchObject({ success: true, data: { siteChanges: { pageId: ABOUT_ID, target: { kind: "page", sectionId: "s-about" } } } });
    // A page of another store is not found.
    expect(await editWithAiTurn(STORE_ID, input({ pageId: "44444444-4444-4444-8444-444444444444" }))).toEqual({ success: false, error: "notFound" });
  });

  it("targets the section selected on the canvas, without asking the router where", async () => {
    mocks.verify.mockResolvedValue({ ok: true, images: [], files: [], recorded: false });
    mocks.generateStructured.mockResolvedValue(editAnswer([{ op: "set_text", sectionId: "s-faq", nodeId: "n-ftext", prop: "text", ar: "استرجاع سهل", en: "Returns in 14 days" }]));
    // "section" makes it a site request by code; the selection says which one.
    const result = await editWithAiTurn(STORE_ID, input({ message: "make this section say 14 days", attachments: [], target: { kind: "page", sectionId: "s-faq" }, contentLocale: "en" }));
    expect(result).toMatchObject({ success: true, data: { siteChanges: { target: { kind: "page", sectionId: "s-faq" }, contentLocale: "en" } } });
    expect(mocks.generateStructured).toHaveBeenCalledTimes(1);
  });

  it("still asks the router for the route when it is unknown, and keeps the selection as the target", async () => {
    mocks.verify.mockResolvedValue({ ok: true, images: [], files: [], recorded: false });
    mocks.generateStructured
      .mockResolvedValueOnce({ object: { route: "site", target: "page", sectionId: "s-hero", reply: null }, cached: false })
      .mockResolvedValueOnce(editAnswer([{ op: "set_text", sectionId: "s-faq", nodeId: "n-ftext", prop: "text", ar: "استرجاع سهل", en: "Returns in 14 days" }]));
    const result = await editWithAiTurn(STORE_ID, input({ message: "make it say 14 days instead", attachments: [], target: { kind: "page", sectionId: "s-faq" } }));
    expect(result).toMatchObject({ success: true, data: { siteChanges: { target: { kind: "page", sectionId: "s-faq" } } } });
    expect(mocks.generateStructured).toHaveBeenCalledTimes(2);
  });

  it("never trusts a selection that is not in the saved drafts, or a language the store doesn't have", async () => {
    // A made-up section id is no selection: code picks the hero as before.
    const madeUp = await editWithAiTurn(STORE_ID, input({ target: { kind: "page", sectionId: "s-made-up" } }));
    expect(madeUp).toMatchObject({ success: true, data: { siteChanges: { target: { kind: "page", sectionId: "s-hero" } } } });
    // The store has no footer: the selection is dropped.
    const footer = await editWithAiTurn(STORE_ID, input({ target: { kind: "footer" } }));
    expect(footer).toMatchObject({ success: true, data: { siteChanges: { target: { kind: "page", sectionId: "s-hero" } } } });
    // Malformed ids never reach the drafts.
    expect(await editWithAiTurn(STORE_ID, input({ target: { kind: "page", sectionId: "../x" } }))).toEqual({ success: false, error: "invalidInput" });
    expect(await editWithAiTurn(STORE_ID, input({ target: { kind: "header", sectionId: "s-hero" } }))).toEqual({ success: false, error: "invalidInput" });

    mocks.getStoreForEditor.mockImplementation(async () => ({ ...editorData(), store: { ...editorData().store, supportedLocales: ["ar"] } }));
    const locale = await editWithAiTurn(STORE_ID, input({ contentLocale: "en" }));
    expect(locale).toMatchObject({ success: true, data: { siteChanges: { contentLocale: "ar" } } });
  });

  it("renders the previews of the code a turn wrote, as the editor's own agent does", async () => {
    const FILE = '<div class="x">Hi</div>\n{% schema %}\n{"name":"Hello","settings":[]}\n{% endschema %}';
    mocks.verify.mockResolvedValue({ ok: true, images: [], files: [], recorded: false });
    mocks.generateStructured.mockResolvedValue(editAnswer([{ op: "add_code_section", file: FILE, name: "Hello" }]));
    mocks.renderPreviews.mockImplementation(async (_seller: string, _store: string, _row: unknown, _locale: string, _default: string, nodes: { nodeId: string }[]) =>
      Object.fromEntries(nodes.map((node) => [node.nodeId, { html: "<div>Hi</div>", css: "", props: {} }])),
    );
    const result = await editWithAiTurn(STORE_ID, input({ message: "add a new section that says hi", attachments: [], contentLocale: "en" }));
    if (!result.success || !result.data.siteChanges) throw new Error("expected ops");
    expect(Object.values(result.data.siteChanges.previews)).toEqual([{ html: "<div>Hi</div>", css: "", props: {} }]);
    const [, storeId, row, locale, defaultLocale] = mocks.renderPreviews.mock.calls[0]!;
    expect([storeId, locale, defaultLocale]).toEqual([STORE_ID, "en", "ar"]);
    expect(row).toMatchObject({ pageKind: "page" });
  });

  it("checks how the code it wrote looks, for the session's store, and sends the problems to its one retry (F-142h)", async () => {
    const FILE = '<div class="x">Hi</div>\n{% stylesheet %}\n.x { color: #e91e63; }\n{% endstylesheet %}\n{% schema %}\n{"name":"Hello","settings":[]}\n{% endschema %}';
    mocks.verify.mockResolvedValue({ ok: true, images: [], files: [], recorded: false });
    mocks.generateStructured.mockResolvedValue(editAnswer([{ op: "add_code_section", file: FILE, name: "Hello" }]));
    mocks.renderPreviews.mockImplementation(async (_seller: string, _store: string, _row: unknown, _locale: string, _default: string, nodes: { nodeId: string }[]) =>
      Object.fromEntries(nodes.map((node) => [node.nodeId, { html: '<div class="x">Hi<img src="/a.jpg"></div>', css: ".x { color: #e91e63; }", props: {} }])),
    );
    const result = await editWithAiTurn(STORE_ID, input({ message: "add a new section that says hi", attachments: [], contentLocale: "en" }));
    if (!result.success || !result.data.siteChanges) throw new Error("expected ops");
    expect(mocks.generateStructured).toHaveBeenCalledTimes(2);
    const retryText = mocks.generateStructured.mock.calls[1]![0].content[0].text as string;
    expect(retryText).toMatch(/look_missing_alt: Section "Hello" \(op 1\)/);
    // A fixed colour is never sent to the retry (F-142 W3).
    expect(retryText).not.toContain("look_hardcoded_color");
    const [, storeId, row, locale, defaultLocale] = mocks.renderPreviews.mock.calls[0]!;
    expect([storeId, locale, defaultLocale]).toEqual([STORE_ID, "en", "ar"]);
    expect(row).toMatchObject({ pageKind: "page" });
    // The retry looked no better: the first answer stands, at the same price.
    expect(result.data.creditsUsed).toBe(1);
  });

  it("a section with only a hard-coded colour is not retried: one call (F-142 W3)", async () => {
    const FILE = '<div class="x">{{ section.settings.text }}</div>\n{% stylesheet %}\n.x { color: #e11d48; }\n{% endstylesheet %}\n{% schema %}\n{"name":"Hello","settings":[{"type":"text","id":"text","label":{"ar":"النص","en":"Text"},"default":{"ar":"أهلا","en":"Hi"}}]}\n{% endschema %}';
    mocks.verify.mockResolvedValue({ ok: true, images: [], files: [], recorded: false });
    mocks.generateStructured.mockResolvedValue(editAnswer([{ op: "add_code_section", file: FILE, name: "Hello" }]));
    mocks.renderPreviews.mockImplementation(async (_seller: string, _store: string, _row: unknown, _locale: string, _default: string, nodes: { nodeId: string }[]) =>
      Object.fromEntries(nodes.map((node) => [node.nodeId, { html: '<div class="x">Hi</div>', css: ".x { color: #e11d48; }", props: {} }])),
    );
    const result = await editWithAiTurn(STORE_ID, input({ message: "add a new section that says hi in #e11d48", attachments: [], contentLocale: "en" }));
    if (!result.success || !result.data.siteChanges) throw new Error("expected ops");
    expect(mocks.renderPreviews).toHaveBeenCalled();
    expect(mocks.generateStructured).toHaveBeenCalledTimes(1);
    expect(result.data.creditsUsed).toBe(1);
  });

  it("asks the router when code can't pick the section, and uses only an id of the outline", async () => {
    mocks.verify.mockResolvedValue({ ok: true, images: [], files: [], recorded: false });
    mocks.generateStructured
      .mockResolvedValueOnce({ object: { route: "site", target: "page", sectionId: "s-faq", reply: null }, cached: false })
      .mockResolvedValueOnce(editAnswer([{ op: "set_text", sectionId: "s-faq", nodeId: "n-ftext", prop: "text", ar: "استرجاع سهل", en: "Returns in 14 days" }]));
    const result = await editWithAiTurn(STORE_ID, input({ message: "make it say 14 days instead", attachments: [] }));
    expect(result).toMatchObject({ success: true, data: { siteChanges: { target: { kind: "page", sectionId: "s-faq" } }, creditsUsed: 1 } });
    expect(mocks.generateStructured.mock.calls[0]![0].content[0].text).toContain('1. s-faq | "Returns" | tree | photo: no | "Easy returns"');
    expect(mocks.claimAiCredits).toHaveBeenCalledTimes(1);

    mocks.generateStructured.mockReset();
    mocks.generateStructured.mockResolvedValueOnce({ object: { route: "site", target: "page", sectionId: "s-made-up", reply: null }, cached: false });
    const none = await editWithAiTurn(STORE_ID, input({ message: "make it say 14 days instead", attachments: [] }));
    expect(none).toMatchObject({ success: true, data: { siteChanges: null, creditsUsed: 0 } });
    expect(mocks.generateStructured).toHaveBeenCalledTimes(1);
  });

  describe("page scope", () => {
    const noFiles = () => mocks.verify.mockResolvedValue({ ok: true, images: [], files: [], recorded: false });
    const BOTH = [
      { op: "set_text", sectionId: "s-hero", nodeId: "n-title", prop: "text", ar: "شتاء دافئ", en: "A warm winter" },
      { op: "set_text", sectionId: "s-faq", nodeId: "n-ftext", prop: "text", ar: "استرجاع سهل", en: "Easy returns in 14 days" },
    ];

    it("code tells a page-wide request: one call that reads every section and edits several", async () => {
      noFiles();
      mocks.generateStructured.mockResolvedValue({ object: { ...editAnswer(BOTH).object, suggestions: ["Make the headline shorter", "x".repeat(81), "Make the headline shorter", "<b>Add</b> trust points", "Four", "Five"] }, cached: false });
      const result = await editWithAiTurn(STORE_ID, input({ message: "make all buttons and texts clearer", attachments: [] }));
      if (!result.success || !result.data.siteChanges) throw new Error("expected ops");
      // No router call: code knew it was the website and the whole page.
      expect(mocks.generateStructured).toHaveBeenCalledTimes(1);
      const call = mocks.generateStructured.mock.calls[0]![0];
      expect(call).toMatchObject({ feature: "edit_with_ai", tier: "fast", thinkingLevel: "minimal" });
      const text: string = call.content[0].text;
      expect(text).toContain("The request is about the whole page.");
      expect(text).toContain("TREE SECTION s-hero");
      expect(text).toContain("TREE SECTION s-faq");
      expect(text).toContain('Page: "الرئيسية", the store\'s home page.');
      expect(result.data.siteChanges.target).toEqual({ kind: "page", scope: "page" });
      expect(result.data.siteChanges.ops.map((op) => (op as { sectionId: string }).sectionId)).toEqual(["s-hero", "s-faq"]);
      // Still one credit, and the suggestions are cleaned, capped and deduplicated.
      expect(result.data).toMatchObject({ creditsUsed: 1, suggestions: ["Make the headline shorter", "Add trust points", "Four"], links: [] });
      expect(mocks.claimAiCredits).toHaveBeenCalledTimes(1);
      // The editor applies the same ops to its drafts with the returned target.
      const drafts = { sections: [heroSection(), faqSection()] } as unknown as Parameters<typeof applySectionOps>[0];
      expect(applySectionOps(drafts, result.data.siteChanges.ops, { target: result.data.siteChanges.target, defaultLocale: "ar", allowCode: true }).applied).toHaveLength(2);
    });

    it("a section selected on the canvas always wins: the turn stays on it", async () => {
      noFiles();
      mocks.generateStructured.mockResolvedValue(editAnswer(BOTH));
      const result = await editWithAiTurn(STORE_ID, input({ message: "make all the texts in this section clearer", attachments: [], target: { kind: "page", sectionId: "s-faq" } }));
      if (!result.success || !result.data.siteChanges) throw new Error("expected ops");
      const text: string = mocks.generateStructured.mock.calls[0]![0].content[0].text;
      expect(text).not.toContain("TREE SECTION s-hero");
      expect(text).not.toContain("whole page");
      expect(result.data.siteChanges.target).toEqual({ kind: "page", sectionId: "s-faq" });
      // The op on the other section is refused.
      expect(result.data.siteChanges.ops).toHaveLength(1);
      expect(result.data.rejected).toEqual([{ index: 0, code: "outside_target" }]);
    });

    it("the router decides the scope when code can't: page reads the sections, section adds from the outline", async () => {
      noFiles();
      mocks.generateStructured
        .mockResolvedValueOnce({ object: { route: "site", target: "page", sectionId: null, scope: "page", reply: null }, cached: false })
        .mockResolvedValueOnce(editAnswer(BOTH));
      const page = await editWithAiTurn(STORE_ID, input({ message: "make it feel more premium", attachments: [] }));
      expect(page).toMatchObject({ success: true, data: { siteChanges: { target: { kind: "page", scope: "page" } }, creditsUsed: 1 } });
      const routerText: string = mocks.generateStructured.mock.calls[0]![0].content[0].text;
      expect(routerText).toContain('The seller is on: "الرئيسية", the home page.');
      expect(routerText).toContain("No section is selected on the canvas.");
      expect(mocks.generateStructured.mock.calls[1]![0].content[0].text).toContain("TREE SECTION s-faq");

      mocks.generateStructured.mockReset();
      mocks.generateStructured
        .mockResolvedValueOnce({ object: { route: "site", target: "page", sectionId: null, scope: "section", reply: null }, cached: false })
        .mockResolvedValueOnce(editAnswer(BOTH));
      const add = await editWithAiTurn(STORE_ID, input({ message: "make it feel more premium", attachments: [] }));
      const editText: string = mocks.generateStructured.mock.calls[1]![0].content[0].text;
      expect(editText).toContain("No section is selected");
      expect(editText).not.toContain("TREE SECTION");
      // Without page scope the target carries no scope (the op cap stays the section one).
      expect(add).toMatchObject({ success: true, data: { siteChanges: { target: { kind: "page" } } } });
      if (add.success) expect(add.data.siteChanges!.target).not.toHaveProperty("scope");
    });
  });

  describe("advice", () => {
    beforeEach(() => mocks.verify.mockResolvedValue({ ok: true, images: [], files: [], recorded: false }));

    it("answers a question about the page: one fast call, no ops, no credit, counted by the daily cap", async () => {
      mocks.generateStructured.mockResolvedValue({ object: { reply: `1. ${"a".repeat(1200)}`, suggestions: ["Rewrite the hero headline", "Add trust points under the button", "", "Move products up", "One more"] }, cached: false });
      const result = await editWithAiTurn(STORE_ID, input({ message: "review my page, what should I improve?", attachments: [] }));
      if (!result.success) throw new Error(result.error);
      expect(result.data).toMatchObject({ route: "advice", siteChanges: null, proposals: [], creditsUsed: 0, creditsRemaining: 41, links: [] });
      expect(result.data.reply).toHaveLength(900);
      expect(result.data.suggestions).toEqual(["Rewrite the hero headline", "Add trust points under the button", "Move products up"]);
      // Code knew it was a question: no router call.
      expect(mocks.generateStructured).toHaveBeenCalledTimes(1);
      const call = mocks.generateStructured.mock.calls[0]![0];
      // The same feature name, so `generateStructured` logs it and the daily cap counts it.
      expect(call).toMatchObject({ feature: "edit_with_ai", tier: "fast", thinkingLevel: "minimal", refId: STORE_ID });
      expect(call.maxOutputTokens).toBeLessThanOrEqual(1000);
      expect(call.cacheMs).toBeGreaterThan(0);
      const text: string = call.content[0].text;
      expect(text).toContain('0. s-hero | "Hero" | tree | photo: yes');
      expect(text).toContain("Counted by code: 2 sections (0 custom-code), 0 buttons, 1 photos; the first section has a photo.");
      expect(text).toContain("<seller_input>\nreview my page, what should I improve?\n</seller_input>");
      // The outline only: no section's elements, no catalog.
      expect(text).not.toContain("TREE SECTION");
      expect(mocks.checkDailyCap).toHaveBeenCalledTimes(1);
      expect(mocks.claimAiCredits).not.toHaveBeenCalled();
      expect(mocks.refundAiCredit).not.toHaveBeenCalled();
    });

    it("stops at the daily cap before any call, and reports a failed call", async () => {
      mocks.checkDailyCap.mockResolvedValueOnce({ allowed: false, remaining: 0 });
      expect(await editWithAiTurn(STORE_ID, input({ message: "review my page", attachments: [] }))).toEqual({ success: false, error: "aiDailyLimit" });
      expect(mocks.generateStructured).not.toHaveBeenCalled();
      mocks.generateStructured.mockRejectedValue(new Error("busy"));
      expect(await editWithAiTurn(STORE_ID, input({ message: "review my page", attachments: [] }))).toEqual({ success: false, error: "aiFailed" });
      expect(mocks.claimAiCredits).not.toHaveBeenCalled();
    });

    it("is reached through the router too", async () => {
      mocks.generateStructured
        .mockResolvedValueOnce({ object: { route: "advice", target: null, sectionId: null, scope: null, reply: null }, cached: false })
        .mockResolvedValueOnce({ object: { reply: "1. Make the headline say what you sell.", suggestions: null }, cached: false });
      const result = await editWithAiTurn(STORE_ID, input({ message: "is it good enough to launch", attachments: [] }));
      expect(result).toMatchObject({ success: true, data: { route: "advice", reply: "1. Make the headline say what you sell.", suggestions: [], creditsUsed: 0 } });
      expect(mocks.generateStructured).toHaveBeenCalledTimes(2);
      expect(mocks.claimAiCredits).not.toHaveBeenCalled();
    });
  });

  describe("out of reach", () => {
    beforeEach(() => mocks.verify.mockResolvedValue({ ok: true, images: [], files: [], recorded: false }));

    it("answers by code with the page that does it: no model, no cap, no credit", async () => {
      // Adding a page is the pages skill's now (F-142n); deleting one is still done on Pages.
      const result = await editWithAiTurn(STORE_ID, input({ message: "delete the page about our story", attachments: [] }));
      expect(result).toMatchObject({ success: true, data: { route: "help", links: [{ key: "pages", href: `/stores/${STORE_ID}/website/pages` }], siteChanges: null, creditsUsed: 0, suggestions: [] } });
      const coupon = await editWithAiTurn(STORE_ID, input({ message: "اعمل كوبون خصم ١٠٪", uiLocale: "ar", attachments: [] }));
      expect(coupon).toMatchObject({ success: true, data: { route: "help", links: [{ key: "coupons", href: `/stores/${STORE_ID}/coupons` }] } });
      expect(mocks.generateStructured).not.toHaveBeenCalled();
      expect(mocks.checkDailyCap).not.toHaveBeenCalled();
      expect(mocks.claimAiCredits).not.toHaveBeenCalled();
      expect(mocks.runStoreAgentTurn).not.toHaveBeenCalled();
    });

    it("a website edit that only mentions such a thing is still an edit", async () => {
      mocks.generateStructured.mockResolvedValue(editAnswer([{ op: "set_text", sectionId: "s-hero", nodeId: "n-title", prop: "text", ar: "الدفع عند الاستلام", en: "Cash on delivery" }]));
      const result = await editWithAiTurn(STORE_ID, input({ message: "write cash on delivery in the hero heading", attachments: [] }));
      expect(result).toMatchObject({ success: true, data: { route: "site", links: [], siteChanges: { target: { kind: "page", sectionId: "s-hero" } } } });
    });

    it("adds the link when the router or the edit ends with nothing done", async () => {
      mocks.generateStructured.mockResolvedValueOnce({ object: { route: "none", target: null, sectionId: null, scope: null, reply: "I can't do that here." }, cached: false });
      const none = await editWithAiTurn(STORE_ID, input({ message: "what about a coupon for my customers", attachments: [] }));
      expect(none).toMatchObject({ success: true, data: { route: "none", reply: "I can't do that here.", links: [{ key: "coupons", href: `/stores/${STORE_ID}/coupons` }] } });

      mocks.generateStructured.mockReset();
      mocks.generateStructured.mockResolvedValue(editAnswer([], "I can't add a coupon from here."));
      const empty = await editWithAiTurn(STORE_ID, input({ message: "put a coupon box in the hero banner", attachments: [] }));
      expect(empty).toMatchObject({ success: true, data: { route: "site", siteChanges: null, creditsUsed: 0, links: [{ key: "coupons", href: `/stores/${STORE_ID}/coupons` }] } });
      expect(mocks.refundAiCredit).toHaveBeenCalled();
    });
  });

  it("charges one credit even when the edit retries", async () => {
    const SCRIPT = "<div><script>alert(1)</script></div>\n{% schema %}\n{\"name\":\"X\",\"settings\":[]}\n{% endschema %}";
    mocks.generateStructured.mockResolvedValue(editAnswer([{ op: "add_code_section", file: SCRIPT }, IMAGE_OP]));
    const result = await editWithAiTurn(STORE_ID, input());
    expect(mocks.generateStructured).toHaveBeenCalledTimes(2);
    expect(mocks.claimAiCredits).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ success: true, data: { creditsUsed: 1 } });
  });

  describe("try with the stronger AI (F-142i)", () => {
    const GOOD = '<div class="x">Hi</div>\n{% schema %}\n{"name":"Hello","settings":[]}\n{% endschema %}';
    const BROKEN = '<div>{% if %}</div>\n{% schema %}\n{"name":"Hello","settings":[]}\n{% endschema %}';
    const ask = (extra: Record<string, unknown> = {}) => input({ message: "add a new section that says hi", attachments: [], ...extra });
    beforeEach(() => mocks.verify.mockResolvedValue({ ok: true, images: [], files: [], recorded: false }));

    it("offers 12 points after the code was refused, with the smart tier set up; nothing when it is unset", async () => {
      mocks.smartTierAvailable.mockReturnValue(true);
      mocks.generateStructured.mockResolvedValue(editAnswer([{ op: "add_code_section", file: BROKEN, name: "Hello" }]));
      const offered = await editWithAiTurn(STORE_ID, ask());
      expect(offered).toMatchObject({ success: true, data: { route: "site", siteChanges: null, creditsUsed: 0, escalate: { points: 12 } } });
      expect(mocks.refundAiCredit).toHaveBeenCalledTimes(1);

      mocks.smartTierAvailable.mockReturnValue(false);
      const plain = await editWithAiTurn(STORE_ID, ask());
      if (!plain.success) throw new Error(plain.error);
      expect(plain.data).not.toHaveProperty("escalate");
    });

    it("escalate: true charges site_edit_smart and runs the smart tier with 6,000 output tokens", async () => {
      mocks.smartTierAvailable.mockReturnValue(true);
      mocks.generateStructured.mockResolvedValue(editAnswer([{ op: "add_code_section", file: GOOD, name: "Hello" }]));
      const result = await editWithAiTurn(STORE_ID, ask({ escalate: true }));
      expect(result).toMatchObject({ success: true, data: { route: "site", creditsUsed: 12 } });
      expect(mocks.claimAiCredits).toHaveBeenCalledTimes(1);
      expect(mocks.claimAiCredits).toHaveBeenCalledWith(expect.any(String), "site_edit_smart", 12);
      expect(mocks.generateStructured.mock.calls.at(-1)![0]).toMatchObject({ tier: "smart", feature: "site_edit_smart", maxOutputTokens: 6000 });
    });

    it("escalate: true without the smart tier is a normal turn at the normal price", async () => {
      mocks.generateStructured.mockResolvedValue(editAnswer([{ op: "add_code_section", file: GOOD, name: "Hello" }]));
      const result = await editWithAiTurn(STORE_ID, ask({ escalate: true }));
      expect(result).toMatchObject({ success: true, data: { creditsUsed: 1 } });
      expect(mocks.claimAiCredits).toHaveBeenCalledWith(expect.any(String), "edit_with_ai", 1);
      expect(mocks.claimAiCredits).not.toHaveBeenCalledWith(expect.any(String), "site_edit_smart", expect.anything());
      expect(mocks.generateStructured.mock.calls.at(-1)![0]).toMatchObject({ tier: "fast", feature: "edit_with_ai", maxOutputTokens: 12_000 });
    });

    it("an escalated turn that changes nothing gives the 12 points back and offers no second retry", async () => {
      mocks.smartTierAvailable.mockReturnValue(true);
      mocks.generateStructured.mockResolvedValue(editAnswer([{ op: "add_code_section", file: BROKEN, name: "Hello" }]));
      const result = await editWithAiTurn(STORE_ID, ask({ escalate: true }));
      expect(result).toMatchObject({ success: true, data: { siteChanges: null, creditsUsed: 0 } });
      if (result.success) expect(result.data).not.toHaveProperty("escalate");
      expect(mocks.claimAiCredits).toHaveBeenCalledWith(expect.any(String), "site_edit_smart", 12);
      expect(mocks.refundAiCredit).toHaveBeenCalledTimes(1);
    });
  });

  it("routes a product to the store agent: confirm cards only, no draft save, and the message costs 3 credits", async () => {
    const proposal = { actionId: "act_abcdefghijklmnopqrstuvwx", tool: "create_product", skill: "products", card: { title: "agent.card.products.create.title", lines: [], risk: "low" }, credits: 0, expiresAt: "x" };
    mocks.runStoreAgentTurn.mockResolvedValue({ text: "Proposed", proposals: [proposal], rejected: [], reads: [], steps: 2 });
    const result = await editWithAiTurn(STORE_ID, input({ message: "add this product, price 450" }));
    expect(result).toMatchObject({ success: true, data: { route: "products", proposals: [proposal], siteChanges: null, creditsUsed: 3, creditsRemaining: 41 } });
    const [, ctx, turn] = mocks.runStoreAgentTurn.mock.calls[0]!;
    expect(ctx).toMatchObject({ source: "in_app", publishProducts: false });
    expect(turn).toMatchObject({ skillId: "products", stateSummary: `photos: ${PHOTO}` });
    expect(mocks.generateStructured).not.toHaveBeenCalled();
    expect(mocks.claimAiCredits).toHaveBeenCalledTimes(1);
    expect(mocks.claimAiCredits.mock.calls[0]!.slice(1)).toEqual(["agent_products", 3]);
    // Claimed before the agent ran.
    expect(mocks.claimAiCredits.mock.invocationCallOrder[0]!).toBeLessThan(mocks.runStoreAgentTurn.mock.invocationCallOrder[0]!);
    expect(mocks.refundAiCredit).not.toHaveBeenCalled();
    expect(mocks.confirmAction).not.toHaveBeenCalled();
  });

  describe("store agent credits", () => {
    const shipping = () => input({ message: "set delivery to Cairo at 50 pounds", attachments: [] });

    it("a shipping message costs 1 credit", async () => {
      mocks.runStoreAgentTurn.mockResolvedValue({ text: "Here is the zone", proposals: [], rejected: [], reads: [], steps: 1 });
      const result = await editWithAiTurn(STORE_ID, shipping());
      expect(result).toMatchObject({ success: true, data: { route: "shipping", creditsUsed: 1 } });
      expect(mocks.claimAiCredits.mock.calls[0]!.slice(1)).toEqual(["agent_shipping", 1]);
      expect(mocks.refundAiCredit).not.toHaveBeenCalled();
    });

    it("gives the credits back when the agent turn fails", async () => {
      mocks.runStoreAgentTurn.mockRejectedValue(new Error("boom"));
      const result = await editWithAiTurn(STORE_ID, input({ message: "add this product, price 450" }));
      expect(result).toEqual({ success: false, error: "aiFailed" });
      expect(mocks.claimAiCredits).toHaveBeenCalledTimes(1);
      expect(mocks.refundAiCredit).toHaveBeenCalledTimes(1);
      expect(mocks.refundAiCredit.mock.calls[0]![1]).toBe("ref-1");
    });

    it("gives the credits back when the model answered nothing and proposed nothing", async () => {
      mocks.runStoreAgentTurn.mockResolvedValue({ text: "  ", proposals: [], rejected: [{ tool: "create_product", code: "invalid_input" }], reads: [], steps: 1 });
      const result = await editWithAiTurn(STORE_ID, input({ message: "add this product, price 450" }));
      expect(result).toMatchObject({ success: true, data: { route: "products", creditsUsed: 0 } });
      expect(mocks.refundAiCredit).toHaveBeenCalledTimes(1);
    });

    it("refuses with no credits before running the agent, and logs the block", async () => {
      mocks.claimAiCredits.mockResolvedValue({ ok: false, error: "no_credits" });
      const result = await editWithAiTurn(STORE_ID, input({ message: "add this product, price 450" }));
      expect(result).toEqual({ success: false, error: "aiNoCredits" });
      expect(mocks.runStoreAgentTurn).not.toHaveBeenCalled();
      expect(mocks.logAiUsage).toHaveBeenCalledWith(expect.objectContaining({ feature: "agent_products", status: "blocked", errorCode: "no_credits" }));
    });

    it("claims nothing while billing is off", async () => {
      mocks.getBillingState.mockResolvedValue({ billingLive: false });
      mocks.runStoreAgentTurn.mockResolvedValue({ text: "Proposed", proposals: [], rejected: [], reads: [], steps: 1 });
      const result = await editWithAiTurn(STORE_ID, input({ message: "add this product, price 450" }));
      expect(result).toMatchObject({ success: true, data: { creditsUsed: 0, creditsRemaining: null } });
      expect(mocks.claimAiCredits).not.toHaveBeenCalled();
    });
  });

  describe("brand and pages (F-142n)", () => {
    it("a photo with \"make this our logo\" goes to the brand skill, with the photo as a media path, for 1 credit", async () => {
      mocks.runStoreAgentTurn.mockResolvedValue({ text: "Here is your logo", proposals: [], rejected: [], reads: [], steps: 1 });
      const result = await editWithAiTurn(STORE_ID, input({ message: "make this our logo" }));
      expect(result).toMatchObject({ success: true, data: { route: "brand", creditsUsed: 1 } });
      const [, , turn] = mocks.runStoreAgentTurn.mock.calls[0]!;
      expect(turn).toMatchObject({ skillId: "brand", stateSummary: "media: s/t/new.jpg" });
      expect(mocks.claimAiCredits.mock.calls[0]!.slice(1)).toEqual(["agent_brand", 1]);
      expect(mocks.generateStructured).not.toHaveBeenCalled();
    });

    it("\"add an About page\" goes to the pages skill (no longer a link away), for 1 credit", async () => {
      mocks.verify.mockResolvedValue({ ok: true, images: [], files: [], recorded: false });
      mocks.runStoreAgentTurn.mockResolvedValue({ text: "Here is the page", proposals: [], rejected: [], reads: [], steps: 1 });
      const result = await editWithAiTurn(STORE_ID, input({ message: "add an About page", attachments: [] }));
      expect(result).toMatchObject({ success: true, data: { route: "pages", creditsUsed: 1, links: [] } });
      expect(mocks.runStoreAgentTurn.mock.calls[0]![2]).toMatchObject({ skillId: "pages" });
      expect(mocks.claimAiCredits.mock.calls[0]!.slice(1)).toEqual(["agent_pages", 1]);
    });

    it("the router can send a request to brand or pages", async () => {
      mocks.verify.mockResolvedValue({ ok: true, images: [], files: [], recorded: false });
      mocks.generateStructured.mockResolvedValueOnce({ object: { route: "pages", target: null, sectionId: null, scope: null, reply: null }, cached: false });
      mocks.runStoreAgentTurn.mockResolvedValue({ text: "ok", proposals: [], rejected: [], reads: [], steps: 1 });
      const result = await editWithAiTurn(STORE_ID, input({ message: "make it say 14 days instead", attachments: [] }));
      expect(result).toMatchObject({ success: true, data: { route: "pages" } });
      expect(mocks.runStoreAgentTurn.mock.calls[0]![2]).toMatchObject({ skillId: "pages" });
    });
  });

  describe("code cards", () => {
    const text = (value: string) => ({ text: value, maxLength: 200, refs: [] });
    beforeEach(() => {
      mocks.verify.mockResolvedValue({ ok: true, images: [], files: [], recorded: false });
      mocks.dragDropAi = true;
      mocks.collectUntranslated.mockResolvedValue({ success: true, data: { defaultLocale: "ar", storeName: "متجري", texts: [text("أهلا"), text("اطلب دلوقتي")] } });
    });

    it("\"translate my site to English\" gives the translate card with the batch price: no model, no cap, no credit", async () => {
      const result = await editWithAiTurn(STORE_ID, input({ message: "translate my site to English", attachments: [] }));
      expect(result).toMatchObject({ success: true, data: { route: "translate", cards: [{ kind: "translate_site", batches: 1, credits: 1 }], creditsUsed: 0, siteChanges: null } });
      expect(mocks.collectUntranslated).toHaveBeenCalledWith(expect.any(String), STORE_ID);
      expect(mocks.generateStructured).not.toHaveBeenCalled();
      expect(mocks.checkDailyCap).not.toHaveBeenCalled();
      expect(mocks.claimAiCredits).not.toHaveBeenCalled();
    });

    it("nothing to translate is a plain reply; with the editor's AI translation off the request goes on as an edit", async () => {
      mocks.collectUntranslated.mockResolvedValue({ success: true, data: { defaultLocale: "ar", storeName: "متجري", texts: [] } });
      const none = await editWithAiTurn(STORE_ID, input({ message: "translate my site to English", attachments: [] }));
      expect(none).toMatchObject({ success: true, data: { route: "translate", cards: [], reply: "All the text on your site is already translated." } });

      mocks.dragDropAi = false;
      mocks.collectUntranslated.mockClear();
      mocks.generateStructured.mockResolvedValueOnce({ object: { route: "none", target: null, sectionId: null, scope: null, reply: "Tell me more." }, cached: false });
      const off = await editWithAiTurn(STORE_ID, input({ message: "translate my site to English", attachments: [] }));
      expect(off).toMatchObject({ success: true, data: { route: "none", cards: [] } });
      expect(mocks.generateStructured).toHaveBeenCalledTimes(1);
      expect(mocks.collectUntranslated).not.toHaveBeenCalled();
    });

    it("\"build me a new store for perfumes\" gives the builder card: no model, no credit", async () => {
      const result = await editWithAiTurn(STORE_ID, input({ message: "build me a new store for perfumes", attachments: [] }));
      expect(result).toMatchObject({ success: true, data: { route: "builder", cards: [{ kind: "open_builder", href: "/ai-builder" }], creditsUsed: 0 } });
      expect(mocks.generateStructured).not.toHaveBeenCalled();
      expect(mocks.claimAiCredits).not.toHaveBeenCalled();
      expect(mocks.runStoreAgentTurn).not.toHaveBeenCalled();
    });
  });

  it("turns a products file into an import card without any model or credit", async () => {
    const path = `${"a".repeat(8)}/b/c.csv`;
    mocks.verify.mockResolvedValue({ ok: true, images: [], files: [{ path, ext: "csv", name: "stock.csv" }], recorded: false });
    const result = await editWithAiTurn(STORE_ID, input({ message: "import these products", attachments: [{ kind: "file", path, name: "stock.csv" }] }));
    expect(result).toMatchObject({
      success: true,
      data: { route: "import", cards: [{ kind: "import_products", fileRef: path, fileName: "stock.csv", href: `/stores/${STORE_ID}/products/add/from-file?aiFile=${encodeURIComponent(path)}` }], creditsUsed: 0 },
    });
    expect(mocks.generateStructured).not.toHaveBeenCalled();
    expect(mocks.checkDailyCap).not.toHaveBeenCalled();
    expect(mocks.claimAiCredits).not.toHaveBeenCalled();
  });

  it("reports no credits while billing is off", async () => {
    mocks.getBillingState.mockResolvedValue({ billingLive: false });
    const result = await editWithAiTurn(STORE_ID, input());
    expect(result).toMatchObject({ success: true, data: { creditsUsed: 0, creditsRemaining: null } });
    expect(mocks.claimAiCredits).not.toHaveBeenCalled();
    expect(mocks.getAiCreditStatus).not.toHaveBeenCalled();
  });

  it("refuses attachments that aren't the seller's own uploads, before any AI", async () => {
    mocks.verify.mockResolvedValue({ ok: false });
    expect(await editWithAiTurn(STORE_ID, input({ attachments: [{ kind: "image", path: "other-seller/x/y.jpg" }] }))).toEqual({ success: false, error: "attachmentInvalid" });
    expect(mocks.generateStructured).not.toHaveBeenCalled();
  });

  it("refuses inputs over the caps", async () => {
    expect(await editWithAiTurn(STORE_ID, input({ message: "x".repeat(2001) }))).toEqual({ success: false, error: "invalidInput" });
    expect(await editWithAiTurn(STORE_ID, input({ attachments: Array.from({ length: 7 }, () => ({ kind: "image", path: "p" })) }))).toEqual({ success: false, error: "invalidInput" });
    expect(await editWithAiTurn(STORE_ID, input({ history: Array.from({ length: 9 }, () => ({ role: "user", text: "a" })) }))).toEqual({ success: false, error: "invalidInput" });
    expect(mocks.verify).not.toHaveBeenCalled();
  });

  it("is off while the editor_agent switch is off", async () => {
    mocks.isSwitchOn.mockImplementation(async (key: string) => key !== "editor_agent");
    expect(await editWithAiTurn(STORE_ID, input())).toEqual({ success: false, error: "notFound" });
    expect(await createEditWithAiUploads(STORE_ID, { files: [{ kind: "image", type: "image/jpeg", size: 10, name: "a.jpg" }] })).toEqual({ success: false, error: "notFound" });
    expect(await editWithAiImportFile(STORE_ID, "s/t/products.csv")).toEqual({ success: false, error: "notFound" });
    expect(await cancelEditWithAiAction(STORE_ID, "act_x")).toEqual({ success: false, error: "notFound" });
    expect(mocks.fileLink).not.toHaveBeenCalled();
    expect(mocks.cancelAction).not.toHaveBeenCalled();
    expect(mocks.verify).not.toHaveBeenCalled();
    expect(mocks.generateStructured).not.toHaveBeenCalled();
  });

  it("refuses every action while Edit with AI is off in code, even with the switch on", async () => {
    mocks.available = false;
    try {
      expect(await editWithAiTurn(STORE_ID, input())).toEqual({ success: false, error: "notFound" });
      expect(await createEditWithAiUploads(STORE_ID, { files: [{ kind: "image", type: "image/jpeg", size: 10, name: "a.jpg" }] })).toEqual({ success: false, error: "notFound" });
      expect(await editWithAiImportFile(STORE_ID, "s/t/products.csv")).toEqual({ success: false, error: "notFound" });
      expect(await confirmEditWithAiAction(STORE_ID, "act_abcdefghijklmnopqrstuvwx")).toEqual({ success: false, error: "notFound" });
      expect(await cancelEditWithAiAction(STORE_ID, "act_abcdefghijklmnopqrstuvwx")).toEqual({ success: false, error: "notFound" });
    } finally {
      mocks.available = true;
    }
    expect(mocks.signUploads).not.toHaveBeenCalled();
    expect(mocks.fileLink).not.toHaveBeenCalled();
    expect(mocks.verify).not.toHaveBeenCalled();
    expect(mocks.checkDailyCap).not.toHaveBeenCalled();
    expect(mocks.claimAiCredits).not.toHaveBeenCalled();
    expect(mocks.generateStructured).not.toHaveBeenCalled();
    expect(mocks.runStoreAgentTurn).not.toHaveBeenCalled();
    expect(mocks.pendingActionOf).not.toHaveBeenCalled();
    expect(mocks.confirmAction).not.toHaveBeenCalled();
    expect(mocks.cancelAction).not.toHaveBeenCalled();
  });

  it("stops at the daily cap", async () => {
    mocks.checkDailyCap.mockResolvedValueOnce({ allowed: false, remaining: 0 });
    expect(await editWithAiTurn(STORE_ID, input())).toEqual({ success: false, error: "aiDailyLimit" });
    expect(mocks.claimAiCredits).not.toHaveBeenCalled();
  });

  it("maps access errors", async () => {
    mocks.requireStore.mockRejectedValueOnce(new FakeAccessError("store_read_only"));
    expect(await editWithAiTurn(STORE_ID, input())).toEqual({ success: false, error: "readOnly" });
    expect(mocks.requireStore).toHaveBeenCalledWith(STORE_ID, { forWrite: true });
  });

  describe("core events", () => {
    const stepsOf = (events: AgentEvent[]) => events.filter((e) => e.type === "step").map((e) => (e as { key: string }).key);

    it("a site turn emits reading, then the engine's steps", async () => {
      const events: AgentEvent[] = [];
      const result = await runEditWithAiSurface(STORE_ID, input(), (e) => events.push(e));
      expect(result.success).toBe(true);
      expect(stepsOf(events)).toEqual(["reading", "writing", "checking"]);
      expect(events.some((e) => e.type === "result" || e.type === "error")).toBe(false);
    });

    it("a question emits reading and streams the reply as growth only", async () => {
      mocks.verify.mockResolvedValue({ ok: true, images: [], files: [], recorded: false });
      mocks.generateStructured.mockImplementation(async (args: { onPartial?: (p: unknown) => void }) => {
        args.onPartial?.({ reply: "The" });
        args.onPartial?.({ reply: "The title" });
        args.onPartial?.({ reply: "Other" });
        return { object: { reply: "The title there", suggestions: [] }, cached: false };
      });
      const events: AgentEvent[] = [];
      const result = await runEditWithAiSurface(STORE_ID, input({ message: "review my page, what should I improve?", attachments: [] }), (e) => events.push(e));
      expect(result).toMatchObject({ success: true, data: { route: "advice", reply: "The title there" } });
      expect(stepsOf(events)).toEqual(["reading"]);
      expect(events.filter((e) => e.type === "reply_delta").map((e) => (e as { text: string }).text)).toEqual(["The", " title"]);
    });

    it("a store-data turn emits reading, then proposing before the agent runs", async () => {
      mocks.verify.mockResolvedValue({ ok: true, images: [], files: [], recorded: false });
      mocks.runStoreAgentTurn.mockResolvedValue({ text: "Proposed", proposals: [], rejected: [], reads: [], steps: 1 });
      const events: AgentEvent[] = [];
      const result = await runEditWithAiSurface(STORE_ID, input({ message: "set delivery to Cairo at 50 pounds", attachments: [] }), (e) => events.push(e));
      expect(result.success).toBe(true);
      expect(stepsOf(events)).toEqual(["reading", "proposing"]);
    });

    it("a site turn stopped after the model answered gives the credit back and returns no ops", async () => {
      const controller = new AbortController();
      mocks.generateStructured.mockImplementation(async () => {
        controller.abort();
        return editAnswer([IMAGE_OP]);
      });
      const result = await runEditWithAiSurface(STORE_ID, input(), () => {}, controller.signal);
      expect(result).toEqual({ success: false, error: "stopped" });
      expect(mocks.claimAiCredits).toHaveBeenCalledTimes(1);
      expect(mocks.refundAiCredit).toHaveBeenCalledTimes(1);
    });

    it("a site turn stopped while the credits are read still gives the credit back", async () => {
      const controller = new AbortController();
      mocks.getAiCreditStatus.mockImplementation(async () => {
        controller.abort();
        return { total: 41 };
      });
      const result = await runEditWithAiSurface(STORE_ID, input(), () => {}, controller.signal);
      expect(result).toEqual({ success: false, error: "stopped" });
      expect(mocks.refundAiCredit).toHaveBeenCalledTimes(1);
    });

    it("a store-data turn passes the signal to the agent, and Stop gives the skill price back", async () => {
      mocks.verify.mockResolvedValue({ ok: true, images: [], files: [], recorded: false });
      const controller = new AbortController();
      mocks.runStoreAgentTurn.mockImplementation(async () => {
        controller.abort();
        return { text: "Proposed", proposals: [], rejected: [], reads: [], steps: 1 };
      });
      const result = await runEditWithAiSurface(STORE_ID, input({ message: "add this product, price 450", attachments: [] }), () => {}, controller.signal);
      expect(result).toEqual({ success: false, error: "stopped" });
      expect(mocks.runStoreAgentTurn.mock.calls[0]![3]).toEqual({ abortSignal: controller.signal });
      expect(mocks.claimAiCredits.mock.calls[0]!.slice(1)).toEqual(["agent_products", 3]);
      expect(mocks.refundAiCredit).toHaveBeenCalledTimes(1);
    });

    it("a store-data turn aborted inside the agent (it throws) gives the price back and says stopped", async () => {
      mocks.verify.mockResolvedValue({ ok: true, images: [], files: [], recorded: false });
      const controller = new AbortController();
      mocks.runStoreAgentTurn.mockImplementation(async () => {
        controller.abort();
        throw new DOMException("The operation was aborted.", "AbortError");
      });
      const result = await runEditWithAiSurface(STORE_ID, input({ message: "add this product, price 450", attachments: [] }), () => {}, controller.signal);
      expect(result).toEqual({ success: false, error: "stopped" });
      expect(mocks.refundAiCredit).toHaveBeenCalledTimes(1);
    });

    it("a router call is announced as routing", async () => {
      mocks.verify.mockResolvedValue({ ok: true, images: [], files: [], recorded: false });
      mocks.generateStructured.mockResolvedValue({ object: { route: "none", reply: "Tell me more", target: null, sectionId: null, scope: null }, cached: false });
      const events: AgentEvent[] = [];
      await runEditWithAiSurface(STORE_ID, input({ message: "hmm", attachments: [] }), (e) => events.push(e));
      expect(stepsOf(events)).toEqual(["reading", "routing"]);
    });
  });
});

describe("confirmEditWithAiAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.smartTierAvailable.mockReturnValue(false);
    mocks.requireStore.mockImplementation(async () => ({ seller: { sellerId: crypto.randomUUID(), userId: "u1" }, store: { id: STORE_ID, name: "x" } }));
    mocks.isSwitchOn.mockResolvedValue(true);
    mocks.getBillingState.mockResolvedValue({ billingLive: true });
    mocks.getAiCreditStatus.mockResolvedValue({ total: 40 });
  });

  it("runs the seller's own pending action through the core, free (the message paid)", async () => {
    mocks.pendingActionOf.mockResolvedValue({ skill: "products", publishes: true });
    mocks.confirmAction.mockResolvedValue({ actionId: "act_x", tool: "create_product", result: { productId: "p" }, creditsCharged: 0, replayed: false });
    const result = await confirmEditWithAiAction(STORE_ID, "act_abcdefghijklmnopqrstuvwx");
    expect(result).toEqual({ success: true, data: { tool: "create_product", result: { productId: "p" }, creditsUsed: 0, creditsRemaining: 40 } });
    expect(mocks.claimAiCredits).not.toHaveBeenCalled();
    // The credits left are read after the confirmed write.
    expect(mocks.getAiCreditStatus.mock.invocationCallOrder[0]!).toBeGreaterThan(mocks.confirmAction.mock.invocationCallOrder[0]!);
    expect(mocks.confirmAction.mock.calls[0]![0]).toMatchObject({ publishProducts: true, source: "in_app" });
  });

  it("treats another seller's or store's action as missing", async () => {
    mocks.pendingActionOf.mockResolvedValue(null);
    expect(await confirmEditWithAiAction(STORE_ID, "act_abcdefghijklmnopqrstuvwx")).toEqual({ success: false, error: "notFound" });
    expect(mocks.confirmAction).not.toHaveBeenCalled();
  });
});
