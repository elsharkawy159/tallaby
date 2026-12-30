import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * setStoreHeroBanners and getStoreHeroBannerSlots with a fake query chain:
 * the write keeps other settings keys, syncs banner_url to the first photo
 * (never a video), and tells "not found" from "read-only" when no row changes.
 */

const SELLER = "11111111-1111-4111-8111-111111111111";
const STORE = "22222222-2222-4222-8222-222222222222";
const PHOTO = "https://x.supabase.co/storage/v1/object/public/store-media/a.webp";
const VIDEO = "https://x.supabase.co/storage/v1/object/public/products/s/clip.mp4";

const mocks = vi.hoisted(() => ({ set: vi.fn(), where: vi.fn(), updated: [] as unknown[], exists: [] as unknown[], row: [] as unknown[] }));

vi.mock("@workspace/db", async () => {
  const drizzle = await import("drizzle-orm");
  const schema = await import("@workspace/db/schema");
  const chain = (rows: () => unknown[]) => {
    const node: Record<string, unknown> = {};
    for (const key of ["from", "innerJoin", "orderBy"]) node[key] = () => node;
    node.where = (condition: unknown) => (mocks.where(condition), node);
    node.limit = () => Promise.resolve(rows());
    return node;
  };
  return {
    ...drizzle,
    stores: schema.stores,
    storePages: schema.storePages,
    db: {
      update: () => ({ set: (values: unknown) => (mocks.set(values), { where: () => ({ returning: () => Promise.resolve(mocks.updated) }) }) }),
      select: (fields: Record<string, unknown>) => chain(() => ("draftContent" in fields ? mocks.row : mocks.exists)),
    },
  };
});

const { setStoreHeroBanners, getStoreHeroBannerSlots } = await import("./hero-banners.server");

beforeEach(() => {
  vi.clearAllMocks();
  mocks.updated = [{ subdomain: "shop" }];
  mocks.exists = [];
  mocks.row = [];
});

describe("setStoreHeroBanners", () => {
  it("saves the list, sets banner_url from the first photo and returns the storefront invalidation", async () => {
    const result = await setStoreHeroBanners(SELLER, STORE, [VIDEO, PHOTO]);
    expect(result.success).toBe(true);
    expect(mocks.set.mock.calls[0]![0]).toMatchObject({ bannerUrl: PHOTO });
    if (result.success) {
      expect(result.data.banners).toEqual([VIDEO, PHOTO]);
      expect(result.data.invalidation.tags.length).toBeGreaterThan(0);
    }
  });

  it("keeps banner_url when every banner is a video", async () => {
    await setStoreHeroBanners(SELLER, STORE, [VIDEO]);
    expect(mocks.set.mock.calls[0]![0]).not.toHaveProperty("bannerUrl");
  });

  it("refuses a bad list (empty, over 8, a bad URL) without writing", async () => {
    for (const bad of [[], Array.from({ length: 9 }, (_, i) => `https://x.com/${i}.jpg`), ["javascript:alert(1)"], "x"]) {
      expect(await setStoreHeroBanners(SELLER, STORE, bad)).toEqual({ success: false, error: "invalid_input" });
    }
    expect(mocks.set).not.toHaveBeenCalled();
  });

  it("tells a read-only store from a missing one when nothing changed", async () => {
    mocks.updated = [];
    expect(await setStoreHeroBanners(SELLER, STORE, [PHOTO])).toEqual({ success: false, error: "not_found" });
    mocks.exists = [{ id: STORE }];
    expect(await setStoreHeroBanners(SELLER, STORE, [PHOTO])).toEqual({ success: false, error: "store_read_only" });
  });
});

describe("getStoreHeroBannerSlots", () => {
  it("is null when the store isn't the seller's or the home page has no hero with photos", async () => {
    expect(await getStoreHeroBannerSlots(SELLER, STORE)).toBeNull();
    mocks.row = [{ settings: {}, draftContent: { sections: [] } }];
    expect(await getStoreHeroBannerSlots(SELLER, STORE)).toBeNull();
  });

  const slide = (id: string, src: string) => ({
    id,
    type: "slide",
    props: {},
    children: [{ id: `${id}-img`, type: "image", props: { src, role: "image" }, children: [] }],
  });
  const carousel = {
    id: "hero",
    sectionId: "custom-section",
    version: 1,
    props: {},
    componentTree: [{ id: "s", type: "section", props: {}, children: [{ id: "c", type: "carousel", props: {}, children: [slide("a", "https://x.com/1.jpg"), slide("b", "https://x.com/2.jpg")] }] }],
  };

  it("never reads the product page (F-142 M12) or another template page", async () => {
    const { PgDialect } = await import("drizzle-orm/pg-core");
    await getStoreHeroBannerSlots(SELLER, STORE);
    const query = new PgDialect().sqlToQuery(mocks.where.mock.calls.at(-1)![0]);
    expect(query.sql).toContain('"store_pages"."kind" = $');
    expect(query.params).toContain("page");
  });

  it("reads a carousel hero's photos, or the saved list over them", async () => {
    mocks.row = [{ settings: {}, draftContent: { sections: [carousel] } }];
    expect(await getStoreHeroBannerSlots(SELLER, STORE)).toEqual({ kind: "carousel", banners: ["https://x.com/1.jpg", "https://x.com/2.jpg"] });
    mocks.row = [{ settings: { heroBanners: [PHOTO] }, draftContent: { sections: [carousel] } }];
    expect(await getStoreHeroBannerSlots(SELLER, STORE)).toEqual({ kind: "carousel", banners: [PHOTO] });
  });
});
