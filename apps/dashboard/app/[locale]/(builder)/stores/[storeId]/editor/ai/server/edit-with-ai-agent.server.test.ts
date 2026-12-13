import { describe, expect, it, vi } from "vitest";

// The summary is pure: no agent runtime, cache or database in this test.
vi.mock("@workspace/agent", () => ({ AgentError: class extends Error {}, createAgentRegistry: vi.fn(), createAgentRuntime: vi.fn(), dbPendingStore: {}, runAgentTurn: vi.fn() }));
vi.mock("@workspace/cache", () => ({ applyInvalidation: vi.fn() }));
vi.mock("./edit-with-ai-files.server", () => ({ mediaProductImageUploader: vi.fn() }));

const { storeTurnSummary } = await import("./edit-with-ai-agent.server");

const PHOTO = "https://x.supabase.co/storage/v1/object/public/store-media/s/t/new.jpg";

describe("storeTurnSummary", () => {
  it("gives the brand skill the photos as media paths, never links", () => {
    const text = storeTurnSummary({ route: "brand", images: [{ src: PHOTO, path: "s/t/new.jpg" }, { src: "x", path: "../evil" }], currency: "EGP", publishProducts: false, history: [] });
    expect(text).toContain('pass one as "mediaPath"');
    expect(text).toContain("photo 1: s/t/new.jpg");
    expect(text).not.toContain(PHOTO);
    expect(text).not.toContain("../evil");
    expect(text).toContain("get_brand");
  });

  it("asks for a photo when a brand turn has none", () => {
    expect(storeTurnSummary({ route: "brand", images: [], currency: "EGP", publishProducts: false, history: [] })).toContain("sent no photo");
  });

  it("keeps the other skills' summary as it was", () => {
    const text = storeTurnSummary({ route: "products", images: [{ src: PHOTO, path: "s/t/new.jpg" }], currency: "EGP", publishProducts: true, history: [{ role: "user", text: "hi" }] });
    expect(text).toBe(`Prices are in the store's currency, EGP.\nThe seller asked for new products to go live.\nPhotos the seller attached (use these exact links in "images"): ${PHOTO}\nRecent chat:\nSeller: hi`);
  });
});
