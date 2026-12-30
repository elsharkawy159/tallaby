import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ render: vi.fn(), prepare: vi.fn() }));
vi.mock("@workspace/lib", () => ({ currencyLabelText: () => "EGP", parseStoreCurrency: () => ({ currency: "EGP", label: null }) }));
vi.mock("@workspace/lib/store-sites/preview-product", () => ({ getStorePreviewProduct: async () => null }));
vi.mock("@workspace/lib/storefront", () => ({ storeUrl: () => "https://shop.example" }));
vi.mock("@workspace/lib/storefront/server", () => ({ findActiveCustomDomainForSubdomain: async () => null }));
vi.mock("@workspace/store-sections/code-preview", () => ({
  prepareCodePreview: mocks.prepare,
  codePreviewQueries: () => [],
  codePreviewContentQueries: () => [],
  renderPreparedCodePreview: mocks.render,
}));
vi.mock("./code-preview.data", () => ({
  codePreviewShop: () => ({}), previewTheme: () => null,
  loadCodePreviewCatalog: async () => ({}),
  loadCodePreviewPages: async () => [],
}));

const { createAgentRenderCache, renderAgentCodePreviews } = await import("./agent-previews.server");
const { agentLookCheck } = await import("./agent-look.server");

const ROW = { name: "Shop", subdomain: "shop", logoUrl: null, settings: {}, colors: {}, typography: {}, spacing: {}, pageKind: "page" } as never;
const node = (nodeId: string, file = "<div>x</div>") => ({ nodeId, opIndex: 0, file, props: { name: "A", settings: {}, blocks: [] } as never });

describe("per-turn render cache", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prepare.mockImplementation((n: unknown) => n);
    mocks.render.mockImplementation(() => ({ html: "<p>ok</p>", css: "", props: {} }));
  });

  it("the look check and the final previews draw a code node once", async () => {
    const cache = createAgentRenderCache();
    const nodes = [node("a")];
    await agentLookCheck("seller-1", "store-1", ROW, "ar", "ar", cache)(nodes);
    const previews = await renderAgentCodePreviews("seller-1", "store-1", ROW, "ar", "ar", nodes, cache);
    expect(mocks.render).toHaveBeenCalledTimes(1);
    expect(previews.a).toMatchObject({ html: "<p>ok</p>" });
  });

  it("a changed file is drawn again, and without a cache nothing is reused", async () => {
    const cache = createAgentRenderCache();
    await renderAgentCodePreviews("s", "st", ROW, "ar", "ar", [node("a", "one")], cache);
    await renderAgentCodePreviews("s", "st", ROW, "ar", "ar", [node("a", "two")], cache);
    expect(mocks.render).toHaveBeenCalledTimes(2);
    await renderAgentCodePreviews("s", "st", ROW, "ar", "ar", [node("a", "two")]);
    expect(mocks.render).toHaveBeenCalledTimes(3);
  });

  it("only the nodes not yet drawn are rendered", async () => {
    const cache = createAgentRenderCache();
    await renderAgentCodePreviews("s", "st", ROW, "ar", "ar", [node("a")], cache);
    const out = await renderAgentCodePreviews("s", "st", ROW, "ar", "ar", [node("a"), node("b")], cache);
    expect(mocks.render).toHaveBeenCalledTimes(2);
    expect(Object.keys(out).sort()).toEqual(["a", "b"]);
  });
});
