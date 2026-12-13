import { beforeEach, describe, expect, it, vi } from "vitest";

const query = vi.hoisted(() => vi.fn<() => Promise<string[]>>());
vi.mock("@workspace/lib/storefront/server", () => ({ findStoreHostByCustomDomain: vi.fn(), findStoreHostBySubdomain: vi.fn() }));
vi.mock("@workspace/lib/i18n/storefront-ui/server", () => ({ queryReadyStorefrontUiLanguages: query }));

describe("readyStoreLanguages (F-144a)", () => {
  beforeEach(() => {
    vi.resetModules();
    query.mockReset();
  });

  it("returns the ready languages and keeps them in memory for a minute", async () => {
    query.mockResolvedValue(["de", "fr"]);
    const { readyStoreLanguages } = await import("./custom-domain-lookup");
    expect([...(await readyStoreLanguages())]).toEqual(["de", "fr"]);
    await readyStoreLanguages();
    expect(query).toHaveBeenCalledTimes(1);
  });

  it("reads a failed lookup as nothing ready, never an error", async () => {
    query.mockRejectedValue(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { readyStoreLanguages } = await import("./custom-domain-lookup");
    expect((await readyStoreLanguages()).size).toBe(0);
  });
});
