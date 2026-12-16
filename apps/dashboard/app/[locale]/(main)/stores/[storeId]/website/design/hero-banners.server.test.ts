import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Store banner save: a video banner (MP4) is kept in the list but never
 * becomes `stores.banner_url`, which shows as an image (marketplace, fallback
 * hero). requireStore is stubbed; the database is a fake that records `set`.
 */

const SELLER_ID = "11111111-1111-4111-8111-111111111111";
const STORE = "22222222-2222-4222-8222-222222222222";
const VIDEO = "https://x.supabase.co/storage/v1/object/public/products/s/2026-12-08/clip.mp4";
const PHOTO = "https://x.supabase.co/storage/v1/object/public/sellers/banners/s/a.webp";

const mocks = vi.hoisted(() => ({ requireStore: vi.fn(), set: vi.fn() }));

vi.mock("@/lib/auth/require-seller.server", () => ({ requireStore: mocks.requireStore, resolveStaffStore: async () => null, isAccessError: () => false }));
vi.mock("@/lib/rate-limit.lib", () => ({ createRateLimiter: () => ({ check: () => true }) }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));
vi.mock("@workspace/cache", () => ({ applyInvalidation: vi.fn(async () => undefined), invalidateStorefront: () => ({ tags: [], paths: [] }) }));
vi.mock("@workspace/db", async () => {
  const drizzle = await import("drizzle-orm");
  const schema = await import("@workspace/db/schema");
  return {
    ...drizzle,
    stores: schema.stores,
    // The write returns the store's subdomain (setStoreHeroBanners in @workspace/lib).
    db: { update: () => ({ set: (values: unknown) => (mocks.set(values), { where: () => ({ returning: () => Promise.resolve([{ subdomain: "shop" }]) }) }) }) },
  };
});

const { saveHeroBanners } = await import("./hero-banners.server");

describe("saveHeroBanners", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireStore.mockResolvedValue({ seller: { sellerId: SELLER_ID }, store: { id: STORE, subdomain: "shop" } });
  });

  it("sets banner_url from the first photo, skipping videos", async () => {
    expect(await saveHeroBanners(STORE, [VIDEO, PHOTO])).toEqual({ success: true });
    expect(mocks.set.mock.calls[0]![0]).toMatchObject({ bannerUrl: PHOTO });
  });

  it("keeps banner_url when every banner is a video", async () => {
    expect(await saveHeroBanners(STORE, [VIDEO])).toEqual({ success: true });
    expect(mocks.set.mock.calls[0]![0]).not.toHaveProperty("bannerUrl");
  });
});
