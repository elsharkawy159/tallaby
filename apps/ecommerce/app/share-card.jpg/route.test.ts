import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ branding: null as { store: { logoUrl: string | null } } | null, fetch: vi.fn() }));
vi.mock("@/lib/store-app.server", () => ({ getRequestStoreBranding: async () => h.branding }));
vi.mock("@workspace/lib/agents/server", () => ({ fetchPublicImage: h.fetch }));
vi.mock("@/lib/share-image/logo-card.server", () => ({ renderLogoCard: async () => Buffer.from("card") }));

const { GET } = await import("./route");
const card = (query = "") => GET(new Request(`https://noor.example/share-card.jpg${query}`));

describe("GET /share-card.jpg", () => {
  beforeEach(() => {
    h.branding = { store: { logoUrl: "https://img.example/logo.png" } };
    h.fetch.mockReset().mockResolvedValue({ bytes: new Uint8Array([1]) });
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("draws the host store's logo, cached for good only under a versioned address", async () => {
    const res = await card("?v=abc");
    expect(h.fetch).toHaveBeenCalledWith("https://img.example/logo.png", expect.anything());
    expect([res.status, res.headers.get("content-type"), await res.text()]).toEqual([200, "image/jpeg", "card"]);
    expect(res.headers.get("cache-control")).toContain("immutable");
    expect((await card()).headers.get("cache-control")).toBe("public, max-age=3600");
  });

  it("is not found off a store host, or for a store with no logo", async () => {
    h.branding = { store: { logoUrl: null } };
    expect((await card()).status).toBe(404);
    h.branding = null;
    expect((await card()).status).toBe(404);
    expect(h.fetch).not.toHaveBeenCalled();
  });

  it("sends a logo it can't draw as it is", async () => {
    h.fetch.mockRejectedValue(new Error("bad_body"));
    const res = await card("?v=abc");
    expect([res.status, res.headers.get("location")]).toEqual([302, "https://img.example/logo.png"]);
    expect(res.headers.get("cache-control")).toBe("public, max-age=300");
  });
});
