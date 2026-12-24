import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ render: vi.fn() }));
vi.mock("./agent-previews.server", () => ({ renderAgentCodePreviews: mocks.render }));

const { agentLookCheck } = await import("./agent-look.server");

const ROW = { name: "متجري", subdomain: "shop", logoUrl: null, settings: {}, colors: {}, typography: {}, spacing: {}, pageKind: "page" } as never;
const node = (nodeId: string, opIndex: number, file = "<div>{{ section.settings.title }}</div>") => ({ nodeId, opIndex, file, props: { name: "Size guide" } as never });

describe("agentLookCheck", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://xyz.supabase.co");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("renders the nodes for the session's store and maps the look issues, named by section and op", async () => {
    mocks.render.mockResolvedValue({
      a: { html: "<p>Hi</p>", css: ".x { color: #e91e63; max-inline-size: var(--sf-max-width); }", props: {} },
      b: { html: '<img src="https://xyz.supabase.co/storage/v1/object/public/sellers/p.jpg" alt="">', css: ".y { color: var(--sf-ink); }", props: {} },
    });
    const check = agentLookCheck("seller-1", "store-1", ROW, "ar", "en");
    const nodes = [node("a", 0), node("b", 2)];
    const issues = await check(nodes);
    expect(mocks.render).toHaveBeenCalledWith("seller-1", "store-1", ROW, "ar", "en", nodes, undefined);
    expect(issues).toEqual([{ code: "look_hardcoded_color", message: expect.stringMatching(/^Section "Size guide" \(op 1\): The CSS uses fixed colours \(#e91e63\)/) }]);
  });

  it("flags a photo URL written in the file, a missing alt and an empty section; a tree is not empty", async () => {
    const file = '<img src="https://images.example.com/x.jpg">';
    mocks.render.mockResolvedValue({
      a: { html: '<img src="https://images.example.com/x.jpg">', css: "", props: {} },
      b: { html: "", css: "", props: {} },
      c: { html: "", css: "", tree: [], props: {} },
    });
    const issues = await agentLookCheck("seller-1", "store-1", ROW, "ar", "ar")([node("a", 0, file), node("b", 1), node("c", 2)]);
    expect(issues.map((i) => i.code)).toEqual(["look_raw_image", "look_missing_alt", "look_empty"]);
    expect(issues[2]!.message).toMatch(/^Section "Size guide" \(op 2\)/);
  });

  it("a render that throws counts as no issues and logs ids only", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.render.mockRejectedValue(new Error("secret store data"));
    expect(await agentLookCheck("seller-1", "store-1", ROW, "ar", "ar")([node("a", 0)])).toEqual([]);
    expect(error).toHaveBeenCalledWith("[agent-look] render failed", { storeId: "store-1", nodes: ["a"], kind: "Error" });
    expect(JSON.stringify(error.mock.calls)).not.toContain("secret");
    error.mockRestore();
  });

  it("no nodes: renders nothing", async () => {
    expect(await agentLookCheck("seller-1", "store-1", ROW, "ar", "ar")([])).toEqual([]);
    expect(mocks.render).not.toHaveBeenCalled();
  });
});
