import { beforeEach, describe, expect, it, vi } from "vitest";

/** Photo links of REST and MCP: limits, and nothing left behind by a refused product. No network and no storage. */
const h = vi.hoisted(() => ({ fetchError: null as string | null, reserve: true, bytes: true, stored: [] as string[], removed: [] as string[][] }));

vi.mock("@workspace/lib/agents/server", () => {
  class SafeFetchError extends Error {
    constructor(readonly code: string) {
      super(code);
    }
  }
  return {
    SafeFetchError,
    fetchPublicImage: async () => {
      if (h.fetchError) throw new SafeFetchError(h.fetchError);
      return { bytes: new Uint8Array(10), mime: "image/png", ext: "png" };
    },
  };
});
vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));
vi.mock("@workspace/db/supabase/service", () => ({
  getServiceClient: () => ({
    storage: {
      from: () => ({
        upload: async (path: string) => {
          h.stored.push(path);
          return { data: { path }, error: null };
        },
        remove: async (paths: string[]) => {
          h.removed.push(paths);
          return { error: null };
        },
      }),
    },
  }),
}));
vi.mock("@workspace/lib/products/image-imports/server", () => ({
  IMAGE_IMPORTS_PER_REQUEST: 30,
  reserveImageImport: async () => h.reserve,
  countImageImportBytes: async () => h.bytes,
}));

const { importProductImages } = await import("./images");
const { StoreApiError } = await import("@workspace/lib/store-api");

const link = (i: number) => `https://cdn.example.com/${i}.png`;

beforeEach(() => {
  Object.assign(h, { fetchError: null, reserve: true, bytes: true, stored: [], removed: [] });
});

describe("importProductImages", () => {
  it("keeps the photos of a saved product, and deletes those of a refused one", async () => {
    expect(await importProductImages("seller", (upload) => upload(link(1)))).toMatchObject({ ok: true });
    expect(h.removed).toEqual([]);

    h.stored = [];
    const refused = importProductImages("seller", async (upload) => {
      await upload(link(1));
      await upload(link(2));
      throw new StoreApiError("conflict", "The SKU is taken.");
    });
    await expect(refused).rejects.toThrow("SKU");
    expect(h.stored).toHaveLength(2);
    expect(h.removed).toEqual([h.stored]);
  });

  it("keeps them after a fault of ours, when the product may be saved", async () => {
    await expect(
      importProductImages("seller", async (upload) => {
        await upload(link(1));
        throw new Error("connection lost after the commit");
      }),
    ).rejects.toThrow();
    expect(h.removed).toEqual([]);
  });

  it("takes 30 new photos in one request", async () => {
    const answers = await importProductImages("seller", (upload) => Promise.all(Array.from({ length: 32 }, (_, i) => upload(link(i)))));
    expect(answers.filter(({ ok }) => ok)).toHaveLength(30);
    expect(h.stored).toHaveLength(30);
  });

  it("stops at the seller's limit of the day, by count and by bytes, before storing", async () => {
    h.reserve = false;
    expect(await importProductImages("seller", (upload) => upload(link(1)))).toMatchObject({ ok: false, reason: expect.stringContaining("limit") });
    h.reserve = true;
    h.bytes = false;
    expect(await importProductImages("seller", (upload) => upload(link(1)))).toMatchObject({ ok: false });
    expect(h.stored).toEqual([]);
  });

  it("gives one answer for everything about reaching the address", async () => {
    const reasonOf = async (code: string) => {
      h.fetchError = code;
      const answer = await importProductImages("seller", (upload) => upload(link(1)));
      return answer.ok ? null : answer.reason;
    };
    const reach = await Promise.all(["bad_url", "private_address", "http_error", "timeout"].map(reasonOf));
    expect(new Set(reach).size).toBe(1);
    expect(await reasonOf("too_large")).toContain("5 MB");
  });
});
