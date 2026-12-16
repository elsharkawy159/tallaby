import { beforeEach, describe, expect, it, vi } from "vitest";
import { convertHtmlPage } from "@workspace/store-sections/code-import";
import { IMPORT_MAX_BYTES } from "@workspace/store-sections/code-import-types";

const calls: string[] = [];
const mocks = vi.hoisted(() => ({
  requireStore: vi.fn(),
  isSwitchOn: vi.fn(),
  convertHtmlPage: vi.fn(),
  loadCodePreviewStore: vi.fn(),
  loadCodePreviewCatalog: vi.fn(),
  productRows: vi.fn(),
  listSavedBlocks: vi.fn(),
  saveBlock: vi.fn(),
  renameSavedBlock: vi.fn(),
  removeSavedBlock: vi.fn(),
}));

class FakeAccessError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

vi.mock("@/lib/auth/require-seller.server", () => ({ requireStore: mocks.requireStore, resolveStaffStore: async () => null, isAccessError: (error: unknown) => error instanceof FakeAccessError }));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: mocks.isSwitchOn }));
vi.mock("@workspace/db", () => ({
  db: { select: () => ({ from: () => ({ where: () => ({ orderBy: () => ({ limit: (n: number) => mocks.productRows(n) }) }) }) }) },
  and: () => null,
  eq: () => null,
  desc: () => null,
  inArray: () => null,
  products: {},
}));
vi.mock("@workspace/lib/stores/scope/server", () => ({ productShownInStore: () => null }));
vi.mock("@workspace/lib", () => ({ currencyLabelText: () => "جنيه", parseStoreCurrency: () => ({ currency: "EGP", label: null }) }));
vi.mock("@workspace/lib/storefront", () => ({ storeUrl: () => "https://shop.example", storeBaseLocale: () => "ar" }));
vi.mock("@workspace/lib/storefront/server", () => ({ findActiveCustomDomainForSubdomain: async () => null }));
vi.mock("@workspace/lib/store-sites/blocks/server", () => ({
  listSavedBlocks: mocks.listSavedBlocks,
  saveBlock: mocks.saveBlock,
  renameSavedBlock: mocks.renameSavedBlock,
  removeSavedBlock: mocks.removeSavedBlock,
}));
vi.mock("./agent-previews.server", () => ({ imageUrl: (path: string) => path || null }));
vi.mock("./code-preview.data", () => ({
  codePreviewShop: () => ({}),
  loadCodePreviewPages: async () => [],
  loadCodePreviewStore: mocks.loadCodePreviewStore,
  loadCodePreviewCatalog: mocks.loadCodePreviewCatalog,
}));
// The real converter runs, without its thread (which needs a bundle: `worker.test.ts` of store-sections runs one); the spy only records the call.
vi.mock("@workspace/store-sections/code-import-worker", () => ({ convertHtmlInWorker: mocks.convertHtmlPage }));

const { importHtml, listBlocks, removeBlock, renameBlock, saveBlock } = await import("./code-blocks.server");

const STORE = "11111111-1111-4111-8111-111111111111";
const P1 = "22222222-2222-4222-8222-222222222221";
const P2 = "22222222-2222-4222-8222-222222222222";
const FOREIGN = "33333333-3333-4333-8333-333333333333";
const HTML = `<!doctype html><html><head><style>.hero{padding:40px}</style></head><body>
<header><a href="/">Logo</a></header>
<section class="hero"><h1>Glow</h1><p onclick="steal()">Soft skin</p><a href="#buy">Buy now</a><script>alert(1)</script><img src="x" onerror="alert(2)"></section>
</body></html>`;
const input = (extra: Record<string, unknown> = {}) => ({ html: HTML, locale: "en", ...extra }) as never;
const on = (keys: string[]) =>
  mocks.isSwitchOn.mockImplementation(async (key: string) => {
    if (key.startsWith("code_")) calls.push(key);
    return keys.includes(key);
  });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.convertHtmlPage.mockImplementation((html, options) => convertHtmlPage(html, options));
  calls.length = 0;
  // A new seller each test, so the in-memory limiters never interfere.
  const sellerId = crypto.randomUUID();
  mocks.requireStore.mockImplementation(async () => {
    calls.push("requireStore");
    return { seller: { sellerId }, store: { id: STORE } };
  });
  on(["code_sections", "code_blocks"]);
  mocks.loadCodePreviewStore.mockResolvedValue({ name: "Shop", subdomain: "shop", logoUrl: null, defaultLocale: "ar", settings: {}, colors: {}, typography: {}, spacing: {}, pageKind: null });
  mocks.loadCodePreviewCatalog.mockResolvedValue({ products: {}, categories: [] });
  mocks.productRows.mockResolvedValue([{ id: P1 }, { id: P2 }]);
});

describe("importHtml", () => {
  it("returns each part with a cleaned preview made for its node id", async () => {
    const result = await importHtml(STORE, input());
    if (!result.success || !result.data.ok) throw new Error(JSON.stringify(result));
    const { sections, productIds } = result.data;
    expect(sections.map((s) => s.kind)).toEqual(["header", "section"]);
    expect(productIds).toEqual([P1, P2]);
    const hero = sections[1]!;
    expect(hero.issues).toEqual([]);
    expect(hero.props.name).toBe(hero.name);
    expect(hero.preview.html).toContain("Glow");
    expect(hero.preview.css).toContain(`[data-node-id="${hero.nodeId}"]`);
    expect(new Set(sections.map((s) => s.nodeId)).size).toBe(2);
    expect(JSON.stringify(result.data)).not.toMatch(/steal|alert\(|onerror|<script/);
    // One catalog read for the whole page, of this store.
    expect(mocks.loadCodePreviewCatalog).toHaveBeenCalledTimes(1);
    expect(mocks.loadCodePreviewCatalog.mock.calls[0]?.[1]).toBe(STORE);
  });

  it("checks the store, then both switches, before anything else", async () => {
    await importHtml(STORE, input());
    expect(mocks.requireStore).toHaveBeenCalledWith(STORE, { forWrite: true });
    expect(calls.slice(0, 3)).toEqual(["requireStore", "code_sections", "code_blocks"]);
  });

  it.each([["code_sections"], ["code_blocks"]])("is off with only %s on, whatever the input", async (key) => {
    on([key]);
    expect(await importHtml(STORE, { html: 42 } as never)).toEqual({ success: false, error: "notFound" });
    expect(mocks.convertHtmlPage).not.toHaveBeenCalled();
    expect(mocks.productRows).not.toHaveBeenCalled();
  });

  it("refuses another seller's store and an archived one", async () => {
    mocks.requireStore.mockRejectedValueOnce(new FakeAccessError("not_found"));
    expect(await importHtml(STORE, input())).toEqual({ success: false, error: "notFound" });
    mocks.requireStore.mockRejectedValueOnce(new FakeAccessError("store_read_only"));
    expect(await importHtml(STORE, input())).toEqual({ success: false, error: "readOnly" });
    expect(mocks.isSwitchOn).not.toHaveBeenCalled();
  });

  it("takes 10 pages a minute per seller, counted before the input is read", async () => {
    for (let i = 0; i < 10; i++) expect(await importHtml(STORE, { html: 1 } as never)).toEqual({ success: false, error: "invalidInput" });
    expect(await importHtml(STORE, input())).toEqual({ success: false, error: "rateLimited" });
    expect(mocks.convertHtmlPage).not.toHaveBeenCalled();
  });

  it("caps the page before converting it", async () => {
    const result = await importHtml(STORE, input({ html: "ب".repeat(IMPORT_MAX_BYTES / 2 + 1) }));
    expect(result).toEqual({ success: true, data: { ok: false, code: "too_large", params: { kb: 512 } } });
    expect(mocks.convertHtmlPage).not.toHaveBeenCalled();
  });

  it("gives the converter only products this store shows", async () => {
    mocks.productRows.mockResolvedValue([{ id: P1 }]);
    await importHtml(STORE, input({ productIds: [FOREIGN, P1], buyProductId: FOREIGN, useStoreProducts: true }));
    expect(mocks.convertHtmlPage.mock.calls[0]?.[1]).toEqual({ productIds: [P1], useStoreProducts: true });
  });

  it("passes the seller's choices on, in their order", async () => {
    await importHtml(STORE, input({ productIds: [P2, P1], buyProductId: P1, useStoreProducts: false }));
    expect(mocks.convertHtmlPage.mock.calls[0]?.[1]).toEqual({ productIds: [P2, P1], useStoreProducts: false, buyProductId: P1 });
  });

  it("answers with the converter's reason when a page can't be converted", async () => {
    const result = await importHtml(STORE, input({ html: "export default function App() { return <div className=\"p-4\">Hi</div>; }" }));
    expect(result).toMatchObject({ success: true, data: { ok: false, code: "react_code" } });
  });

  it("converts one page at a time for a seller, and few for everybody", async () => {
    const waiting: (() => void)[] = [];
    mocks.convertHtmlPage.mockImplementation(() => new Promise((resolve) => waiting.push(() => resolve({ ok: false, code: "no_content" }))));
    const as = (sellerId: string) => mocks.requireStore.mockResolvedValueOnce({ seller: { sellerId }, store: { id: STORE } });
    const busy = { success: false, error: "rateLimited" };
    const done = { success: true, data: { ok: false, code: "no_content" } };
    const [a, b] = [crypto.randomUUID(), crypto.randomUUID()];

    as(a);
    const first = importHtml(STORE, input());
    await vi.waitFor(() => expect(waiting).toHaveLength(1));
    as(a);
    expect(await importHtml(STORE, input())).toEqual(busy);
    as(b);
    const second = importHtml(STORE, input());
    await vi.waitFor(() => expect(waiting).toHaveLength(2));
    as(crypto.randomUUID());
    expect(await importHtml(STORE, input())).toEqual(busy);

    waiting.splice(0).forEach((end) => end());
    expect(await Promise.all([first, second])).toEqual([done, done]);
    // A thread that breaks frees its place too.
    mocks.convertHtmlPage.mockRejectedValueOnce(new Error("worker"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    as(a);
    expect(await importHtml(STORE, input())).toEqual({ success: false, error: "generic" });
    log.mockRestore();
    as(a);
    const again = importHtml(STORE, input());
    await vi.waitFor(() => expect(waiting).toHaveLength(1));
    waiting[0]!();
    expect(await again).toEqual(done);
  });

  it("never logs the pasted code", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.convertHtmlPage.mockRejectedValueOnce(new Error(`bad: ${HTML}`));
    expect(await importHtml(STORE, input())).toEqual({ success: false, error: "generic" });
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/Glow|Soft skin/);
    expect(log).toHaveBeenCalledWith("[code-blocks] failed", { action: "import", storeId: STORE });
    log.mockRestore();
  });
});

describe("My Blocks", () => {
  const instance = { id: "s", sectionId: "custom-section", version: 1, props: {} };

  it("are read in an archived store too, and written only in an active one", async () => {
    mocks.listSavedBlocks.mockResolvedValue([]);
    mocks.saveBlock.mockResolvedValue({ success: true, data: { id: "b" } });
    mocks.renameSavedBlock.mockResolvedValue({ success: true, data: { name: "N" } });
    mocks.removeSavedBlock.mockResolvedValue({ success: true, data: null });
    expect(await listBlocks(STORE)).toEqual({ success: true, data: [] });
    expect(await saveBlock(STORE, { name: "N", instance })).toEqual({ success: true, data: { id: "b" } });
    expect(await renameBlock(STORE, P1, "N")).toEqual({ success: true, data: { name: "N" } });
    expect(await removeBlock(STORE, P1)).toEqual({ success: true, data: null });
    expect(mocks.requireStore.mock.calls.map((call) => call[1])).toEqual([{ forWrite: false }, { forWrite: true }, { forWrite: true }, { forWrite: true }]);
    // The store id is always the checked one.
    for (const service of [mocks.listSavedBlocks, mocks.saveBlock, mocks.renameSavedBlock, mocks.removeSavedBlock]) expect(service.mock.calls[0]?.[1]).toBe(STORE);
    expect(mocks.saveBlock.mock.calls[0]?.[3]).toHaveProperty("allowedSections");
  });

  it("are off with the switch", async () => {
    on(["code_sections"]);
    const off = { success: false, error: "notFound" };
    expect([await listBlocks(STORE), await saveBlock(STORE, { name: "N", instance }), await renameBlock(STORE, P1, "N"), await removeBlock(STORE, P1)]).toEqual([off, off, off, off]);
    expect(mocks.listSavedBlocks).not.toHaveBeenCalled();
  });

  it("say why a save is refused", async () => {
    for (const [code, error] of [["too_many_blocks", "tooManyBlocks"], ["block_too_large", "blockTooLarge"], ["invalid_name", "invalidName"], ["invalid_content", "invalidContent"]] as const) {
      mocks.saveBlock.mockResolvedValueOnce({ success: false, error: code });
      expect(await saveBlock(STORE, { name: "N", instance })).toEqual({ success: false, error });
    }
  });

  it("check their input", async () => {
    const bad = { success: false, error: "invalidInput" };
    expect(await saveBlock(STORE, { name: "N", instance: "x" })).toEqual(bad);
    expect(await renameBlock(STORE, "1; drop", "N")).toEqual(bad);
    expect(await renameBlock(STORE, P1, 5 as never)).toEqual(bad);
    expect(await removeBlock(STORE, "x")).toEqual(bad);
    expect(mocks.saveBlock).not.toHaveBeenCalled();
  });
});
