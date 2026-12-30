import { beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_SITE_FILE_BYTES, MAX_THEME_ZIP_BYTES } from "@workspace/lib/store-sites/site-files";

const mocks = vi.hoisted(() => ({
  requireStore: vi.fn(),
  isSwitchOn: vi.fn(),
  check: vi.fn(),
  loadCodePreviewStore: vi.fn(),
  loadCodePreviewEnv: vi.fn(),
  saveStorePageDraft: vi.fn(),
  undoStoreTemplate: vi.fn(),
  theme: { exportThemeZip: vi.fn(), importThemeZip: vi.fn() },
  blocks: {
    addSiteSection: vi.fn(),
    deleteSiteSection: vi.fn(),
    loadSiteFiles: vi.fn(),
    moveSiteSection: vi.fn(),
    replaceChromeWithCode: vi.fn(),
    replaceProductCard: vi.fn(),
    restoreChrome: vi.fn(),
    restoreProductCard: vi.fn(),
    saveCodeValues: vi.fn(),
    saveSiteFile: vi.fn(),
    setSectionHidden: vi.fn(),
  },
}));

class FakeAccessError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

vi.mock("@/lib/auth/require-seller.server", () => ({ requireStore: mocks.requireStore, resolveStaffStore: async () => null, isAccessError: (error: unknown) => error instanceof FakeAccessError }));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: mocks.isSwitchOn }));
vi.mock("@/lib/rate-limit.lib", () => ({ createRateLimiter: () => ({ check: mocks.check }) }));
vi.mock("@workspace/lib/store-sites/blocks/server", () => mocks.blocks);
vi.mock("@workspace/lib/store-sites/server", () => ({ saveStorePageDraft: mocks.saveStorePageDraft, undoStoreTemplate: mocks.undoStoreTemplate }));
vi.mock("@workspace/lib/store-sites/theme-package/server", () => mocks.theme);
vi.mock("../../server/code-preview.data", () => ({ loadCodePreviewStore: mocks.loadCodePreviewStore, loadCodePreviewEnv: mocks.loadCodePreviewEnv, previewTheme: () => null }));

const actions = await import("./code-editor.server");

const STORE = "11111111-1111-4111-8111-111111111111";
const PAGE = "22222222-2222-4222-8222-222222222222";
const P1 = "33333333-3333-4333-8333-333333333333";
const FILE = `page:${PAGE}:s1`;
const code = { source: "<p>x</p>" };
const save = { fileId: FILE, text: "<p>new</p>", baseVersion: 3 };
const values = { fileId: "header", values: { settings: { title: "x" }, blocks: [] }, baseVersion: 3 };
const card = { nodeId: "n1", file: "<b>{{ product.title }}</b>", settings: {}, blocks: [], locale: "en" as const, productIds: [P1] };

/** Every action with a valid input. */
const CALLS: [string, () => Promise<unknown>][] = [
  ["loadFiles", () => actions.loadFiles(STORE)],
  ["saveFile", () => actions.saveFile(STORE, save)],
  ["saveValues", () => actions.saveValues(STORE, values)],
  ["addSection", () => actions.addSection(STORE, { pageId: PAGE, afterSectionId: null, code, version: 1 })],
  ["removeSection", () => actions.removeSection(STORE, { pageId: PAGE, sectionId: "s1", version: 1 })],
  ["moveSection", () => actions.moveSection(STORE, { pageId: PAGE, sectionId: "s1", toIndex: 0, version: 1 })],
  ["hideSection", () => actions.hideSection(STORE, { pageId: PAGE, sectionId: "s1", hidden: true, version: 1 })],
  ["savePage", () => actions.savePage(STORE, { pageId: PAGE, content: { sections: [] }, version: 1 })],
  ["replacePart", () => actions.replacePart(STORE, { part: "header", code, version: 1 })],
  ["restorePart", () => actions.restorePart(STORE, { part: "card", version: "c1" })],
  ["previewCard", () => actions.previewCard(STORE, card)],
  ["changeFile", () => actions.changeFile(STORE, { type: "snippet", add: { name: "badge", text: "<p></p>" }, version: 1 })],
  ["exportTheme", () => actions.exportTheme(STORE)],
  ["importTheme", () => actions.importTheme(STORE, { zip: new Uint8Array([1]), apply: true })],
  ["undoImport", () => actions.undoImport(STORE)],
];
const services = () => [...Object.values(mocks.blocks), mocks.saveStorePageDraft, mocks.undoStoreTemplate, ...Object.values(mocks.theme), mocks.loadCodePreviewStore];
const switches = (on: string[]) => mocks.isSwitchOn.mockImplementation(async (key: string) => on.includes(key));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireStore.mockResolvedValue({ seller: { sellerId: "seller-1" }, store: { id: STORE } });
  switches(["code_sections", "code_blocks"]);
  mocks.check.mockReturnValue(true);
});

describe("every Code Editor action", () => {
  it.each(CALLS)("%s refuses another seller's store and an archived one", async (_name, call) => {
    mocks.requireStore.mockRejectedValueOnce(new FakeAccessError("not_found"));
    expect(await call()).toEqual({ success: false, error: "notFound" });
    mocks.requireStore.mockRejectedValueOnce(new FakeAccessError("store_read_only"));
    expect(await call()).toEqual({ success: false, error: "readOnly" });
    expect(mocks.isSwitchOn).not.toHaveBeenCalled();
    for (const service of services()) expect(service).not.toHaveBeenCalled();
  });

  it.each(CALLS)("%s needs both switches, then the rate limit", async (_name, call) => {
    for (const on of [[], ["code_sections"], ["code_blocks"]]) {
      switches(on);
      expect(await call()).toEqual({ success: false, error: "notFound" });
    }
    expect(mocks.check).not.toHaveBeenCalled();
    switches(["code_sections", "code_blocks"]);
    mocks.check.mockReturnValue(false);
    expect(await call()).toEqual({ success: false, error: "rateLimited" });
    expect(mocks.check).toHaveBeenCalledWith("code-editor:seller-1");
    for (const service of services()) expect(service).not.toHaveBeenCalled();
  });

  it("checks its input before any service", async () => {
    const bad = { success: false, error: "invalidInput" };
    expect(await actions.saveFile(STORE, { ...save, baseVersion: -1 })).toEqual(bad);
    expect(await actions.saveFile(STORE, { ...save, text: 5 } as never)).toEqual(bad);
    expect(await actions.saveValues(STORE, { ...values, values: { settings: [], blocks: [] } } as never)).toEqual(bad);
    expect(await actions.saveValues(STORE, { ...values, values: { settings: {}, blocks: "x" } } as never)).toEqual(bad);
    for (const change of [{ type: "layout", remove: "x" }, { type: "snippet" }, { type: "section", add: { name: "", text: "" } }]) expect(await actions.changeFile(STORE, { ...change, version: 1 } as never)).toEqual(bad);
    expect(await actions.addSection(STORE, { pageId: "home", afterSectionId: null, code, version: 1 })).toEqual(bad);
    expect(await actions.moveSection(STORE, { pageId: PAGE, sectionId: "s1", toIndex: 1.5, version: 1 })).toEqual(bad);
    expect(await actions.savePage(STORE, { pageId: PAGE, content: { sections: "x" }, version: 1 } as never)).toEqual(bad);
    expect(await actions.replacePart(STORE, { part: "layout", code, version: 1 } as never)).toEqual(bad);
    // Each part has its own kind of version, and a missing one never means "any".
    for (const at of [{ part: "card", version: 1 }, { part: "card" }, { part: "header", version: "c1" }, { part: "footer", version: null }]) {
      expect(await actions.replacePart(STORE, { ...at, code } as never)).toEqual(bad);
      expect(await actions.restorePart(STORE, at as never)).toEqual(bad);
    }
    expect(await actions.saveFile(STORE, { ...save, text: "x".repeat(MAX_SITE_FILE_BYTES + 1) })).toEqual(bad);
    expect(await actions.previewCard(STORE, { ...card, productIds: ["1"] })).toEqual(bad);
    expect(await actions.previewCard(STORE, { ...card, nodeId: 'x"]{}' })).toEqual(bad);
    for (const service of services()) expect(service).not.toHaveBeenCalled();
  });

  it("imports a theme ZIP only within its size, as the person who sent it", async () => {
    const bad = { success: false, error: "invalidInput" };
    for (const zip of [new Uint8Array(), new Uint8Array(MAX_THEME_ZIP_BYTES + 1), "zip", null]) expect(await actions.importTheme(STORE, { zip, apply: true } as never)).toEqual(bad);
    expect(await actions.importTheme(STORE, { zip: new Uint8Array([1]) } as never)).toEqual(bad);
    expect(mocks.theme.importThemeZip).not.toHaveBeenCalled();

    mocks.requireStore.mockResolvedValue({ seller: { sellerId: "seller-1", userId: "user-1" }, store: { id: STORE } });
    mocks.theme.importThemeZip.mockResolvedValueOnce({ success: false, error: "zip_empty" }).mockResolvedValueOnce({ success: false, error: "version_conflict" });
    const zip = new Uint8Array([1, 2]);
    expect(await actions.importTheme(STORE, { zip, apply: false })).toEqual({ success: false, error: "zipEmpty" });
    expect(await actions.importTheme(STORE, { zip, apply: true })).toEqual({ success: false, error: "versionConflict" });
    expect(mocks.theme.importThemeZip).toHaveBeenLastCalledWith("seller-1", STORE, zip, expect.objectContaining({ apply: true, importedBy: "user-1", allowedSections: expect.anything() }));
  });

  it("never lets a service's failure out", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.blocks.saveSiteFile.mockRejectedValue(new Error("secret <p>new</p>"));
    expect(await actions.saveFile(STORE, save)).toEqual({ success: false, error: "generic" });
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/secret|new/);
    log.mockRestore();
  });
});

describe("saving a file", () => {
  const file = { id: FILE, path: "pages/home/x.liquid", kind: "liquid", title: null, text: "<p>new</p>\n" };
  const site = (version: number) => ({ success: true, data: { files: [file], draft: {}, versions: { pages: { [PAGE]: version }, chromeVersion: 1, designVersion: 1, blocks: {}, card: null } } });

  it("passes the base version and the allowed sections, and returns the stored file", async () => {
    mocks.blocks.saveSiteFile.mockResolvedValue({ success: true, data: { versions: { pages: { [PAGE]: 4 } } } });
    mocks.blocks.loadSiteFiles.mockResolvedValue(site(4));
    expect(await actions.saveFile(STORE, save)).toEqual({ success: true, data: { versions: { pages: { [PAGE]: 4 } }, file } });
    expect(mocks.blocks.saveSiteFile).toHaveBeenCalledWith("seller-1", STORE, FILE, "<p>new</p>", 3, { allowedSections: expect.objectContaining({ "custom-section": expect.any(Number) }) });
  });

  it("returns no file when something else was saved at once, or the read failed", async () => {
    mocks.blocks.saveSiteFile.mockResolvedValue({ success: true, data: { versions: { pages: { [PAGE]: 4 } } } });
    mocks.blocks.loadSiteFiles.mockResolvedValueOnce(site(5));
    expect(await actions.saveFile(STORE, save)).toMatchObject({ success: true, data: { file: null } });
    mocks.blocks.loadSiteFiles.mockRejectedValueOnce(new Error("down"));
    expect(await actions.saveFile(STORE, save)).toMatchObject({ success: true, data: { file: null } });
  });

  it("names the failure in the editor's words, with the file's problems", async () => {
    const issues = [{ code: "unknown_filter", message: "x", line: 2, column: 1 }];
    mocks.blocks.saveSiteFile.mockResolvedValueOnce({ success: false, error: "invalid_content", issues });
    expect(await actions.saveFile(STORE, save)).toEqual({ success: false, error: "invalidContent", issues });
    for (const [from, to] of [["version_conflict", "versionConflict"], ["code_too_large", "codeTooLarge"], ["block_too_large", "blockTooLarge"], ["not_found", "notFound"], ["brand_new", "generic"]]) {
      mocks.blocks.saveSiteFile.mockResolvedValueOnce({ success: false, error: from });
      expect(await actions.saveFile(STORE, save)).toEqual({ success: false, error: to });
    }
  });
});

describe("saving fields", () => {
  const header = { id: "h", sectionId: "custom-section", version: 1, props: {}, componentTree: [{ id: "r", type: "section", props: {}, children: [{ id: "c", type: "code", props: { source: "<b></b>", settings: { title: "clean" }, blocks: [] }, children: [] }] }] };
  const site = (chromeVersion: number) => ({ success: true, data: { files: [], draft: { header, footer: null, pages: [], blocks: [] }, versions: { pages: {}, chromeVersion, designVersion: 1, blocks: {}, card: null } } });

  it("passes only the values and returns them as stored", async () => {
    mocks.blocks.saveCodeValues.mockResolvedValue({ success: true, data: { versions: { chromeVersion: 4 } } });
    mocks.blocks.loadSiteFiles.mockResolvedValue(site(4));
    expect(await actions.saveValues(STORE, { ...values, values: { ...values.values, source: "<script>" } } as never)).toEqual({
      success: true,
      data: { versions: { chromeVersion: 4 }, values: { settings: { title: "clean" }, blocks: [] } },
    });
    expect(mocks.blocks.saveCodeValues).toHaveBeenCalledWith("seller-1", STORE, "header", values.values, 3, { allowedSections: expect.anything() });
  });
  it("returns no values when something else was saved at once, and the failure in the editor's words", async () => {
    mocks.blocks.saveCodeValues.mockResolvedValueOnce({ success: true, data: { versions: { chromeVersion: 4 } } });
    mocks.blocks.loadSiteFiles.mockResolvedValue(site(5));
    expect(await actions.saveValues(STORE, values)).toMatchObject({ success: true, data: { values: null } });
    for (const [from, to] of [["version_conflict", "versionConflict"], ["not_code", "notCode"], ["invalid_content", "invalidContent"]]) {
      mocks.blocks.saveCodeValues.mockResolvedValueOnce({ success: false, error: from });
      expect(await actions.saveValues(STORE, values)).toEqual({ success: false, error: to });
    }
  });
});

describe("the store's parts", () => {
  it("replaces and restores through each part's own service", async () => {
    mocks.blocks.replaceChromeWithCode.mockResolvedValue({ success: true, data: { version: 2 } });
    mocks.blocks.replaceProductCard.mockResolvedValue({ success: false, error: "no_product_lists" });
    mocks.blocks.restoreChrome.mockResolvedValue({ success: false, error: "no_original" });
    expect(await actions.replacePart(STORE, { part: "footer", code, version: 1 })).toEqual({ success: true, data: null });
    expect(mocks.blocks.replaceChromeWithCode).toHaveBeenCalledWith("seller-1", STORE, "footer", code, 1, expect.anything());
    expect(await actions.replacePart(STORE, { part: "card", code, version: null })).toEqual({ success: false, error: "noProductLists" });
    expect(mocks.blocks.replaceProductCard).toHaveBeenCalledWith("seller-1", STORE, code, null, expect.anything());
    mocks.blocks.restoreProductCard.mockResolvedValue({ success: false, error: "version_conflict" });
    expect(await actions.restorePart(STORE, { part: "card", version: "c1" })).toEqual({ success: false, error: "versionConflict" });
    expect(mocks.blocks.restoreProductCard).toHaveBeenCalledWith("seller-1", STORE, "c1", expect.anything());
    expect(await actions.restorePart(STORE, { part: "header", version: 1 })).toEqual({ success: false, error: "noOriginal" });
  });
});

describe("the product card preview", () => {
  it("draws only products the store returned, cleaned", async () => {
    mocks.loadCodePreviewStore.mockResolvedValue({ name: "S" });
    mocks.loadCodePreviewEnv.mockImplementation(async (_seller, _store, _row, queries) => {
      expect(queries.cards).toMatchObject({ source: "selected", productIds: [P1] });
      return {
        locale: "en",
        storeId: STORE,
        store: { name: "S", url: "https://s" },
        pages: [],
        currency: "EGP",
        catalog: { products: { cards: [{ id: P1, title: "Bag", href: "/products/bag", image: null, price: 10 }] }, categories: [] },
        imageUrl: (path: string) => path,
      };
    });
    const result = await actions.previewCard(STORE, { ...card, file: `<b onclick="x()">{{ product.title }}</b>` });
    expect(result).toMatchObject({ success: true, data: { cards: { [P1]: "<b>Bag</b>" } } });
  });
});
