import { beforeEach, describe, expect, it, vi } from "vitest";
import { asStaff, defaultWorld, OTHER_STORE, OWNER, STORE, staffWorldModule, type World } from "@/lib/auth/staff-world.fixture";

let world: World = defaultWorld();
const mocks = vi.hoisted(() => ({
  on: true,
  limit: true,
  import: vi.fn(),
  verify: vi.fn(),
  invalidate: vi.fn(),
  requireTaxonomy: vi.fn(),
  /** Rows of the category look-up and of the update. */
  found: [{ id: "c" }] as unknown[],
  updated: [{ id: "c" }] as unknown[],
  set: vi.fn(),
  where: vi.fn(),
}));

vi.mock("@/lib/auth/require-seller.server", () => staffWorldModule(() => world));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: async () => mocks.on }));
vi.mock("@/lib/rate-limit.lib", () => ({ createRateLimiter: () => ({ check: () => mocks.limit }) }));
vi.mock("@workspace/db", () => ({
  db: {
    select: () => ({ from: () => ({ where: (w: unknown) => (mocks.where(w), { limit: async () => mocks.found }) }) }),
    update: () => ({ set: (v: unknown) => (mocks.set(v), { where: (w: unknown) => (mocks.where(w), { returning: async () => mocks.updated }) }) }),
  },
  and: (...parts: unknown[]) => parts,
  eq: (_: unknown, value: unknown) => value,
  sql: () => "now",
  sellerProductCategories: { id: "id" },
}));
vi.mock("@workspace/lib/stores/scope/server", () => ({ taxonomyInStore: (_: unknown, scope: unknown) => scope }));
vi.mock("@/app/[locale]/(main)/stores/[storeId]/products/categories-brands/taxonomy-shared.server", () => ({ requireTaxonomyStore: mocks.requireTaxonomy, invalidateTaxonomy: mocks.invalidate }));
vi.mock("../editor-entry.lib", () => ({ EDIT_WITH_AI_AVAILABLE: true, DRAG_DROP_AI_AVAILABLE: true }));
vi.mock("../ai/server/edit-with-ai-files.server", () => ({ verifyEditWithAiAttachments: mocks.verify }));
vi.mock("./explore.server", () => ({ importStockPhoto: mocks.import }));

const { placeAiPhoto } = await import("./place-photo.server");
const { AccessError } = await import("@/lib/auth/staff-world.fixture");

const CATEGORY = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const SRC = "https://x.supabase.co/storage/v1/object/public/store-media/a.jpg";
const stock = { photo: { kind: "stock", id: "123" } };

beforeEach(() => {
  world = defaultWorld();
  vi.clearAllMocks();
  Object.assign(mocks, { on: true, limit: true, found: [{ id: "c" }], updated: [{ id: "c" }] });
  mocks.import.mockResolvedValue({ success: true, data: { url: SRC, altText: { en: "A bag" } } });
  mocks.verify.mockResolvedValue({ ok: true, images: [{ path: "p", src: SRC, label: "" }], files: [], recorded: true });
  mocks.requireTaxonomy.mockResolvedValue({ scope: { sellerId: OWNER, storeId: STORE, catalogSplit: true }, storeId: STORE });
});

describe("placeAiPhoto", () => {
  it("copies a stock photo by id and returns its address; no category is touched", async () => {
    expect(await placeAiPhoto(STORE, stock)).toEqual({ success: true, data: { src: SRC, alt: "A bag" } });
    expect(mocks.import).toHaveBeenCalledWith(STORE, "123");
    expect(mocks.set).not.toHaveBeenCalled();
  });

  it("an upload must be this seller's and store's", async () => {
    expect(await placeAiPhoto(STORE, { photo: { kind: "media", path: "p" } })).toEqual({ success: true, data: { src: SRC, alt: "" } });
    expect(mocks.verify).toHaveBeenCalledWith(OWNER, STORE, [{ kind: "image", path: "p" }]);
    mocks.verify.mockResolvedValue({ ok: false });
    expect(await placeAiPhoto(STORE, { photo: { kind: "media", path: "other/x.jpg" } })).toEqual({ success: false, error: "notFound" });
  });

  it("saves a category's photo in this store's list, then purges its pages", async () => {
    expect(await placeAiPhoto(STORE, { ...stock, categoryId: CATEGORY })).toMatchObject({ success: true });
    expect(mocks.set).toHaveBeenCalledWith(expect.objectContaining({ imageUrl: SRC }));
    for (const [where] of mocks.where.mock.calls) expect(where).toEqual([CATEGORY, { sellerId: OWNER, storeId: STORE, catalogSplit: true }]);
    expect(mocks.invalidate).toHaveBeenCalledTimes(1);
  });

  it("another store's category, or a role without categories: refused before anything is copied", async () => {
    mocks.found = [];
    expect(await placeAiPhoto(STORE, { ...stock, categoryId: CATEGORY })).toEqual({ success: false, error: "notFound" });
    mocks.requireTaxonomy.mockRejectedValue(new AccessError("not_found"));
    expect(await placeAiPhoto(STORE, { ...stock, categoryId: CATEGORY })).toEqual({ success: false, error: "notFound" });
    expect(mocks.import).not.toHaveBeenCalled();
    expect(mocks.set).not.toHaveBeenCalled();
  });

  it("refuses another seller's store, the switch off, a burst, a role without the website, and any link", async () => {
    expect(await placeAiPhoto(OTHER_STORE, stock)).toEqual({ success: false, error: "notFound" });
    for (const bad of [{ photo: { kind: "stock", id: "https://evil.example/a.jpg" } }, { photo: { kind: "url", url: SRC } }, { ...stock, src: SRC }, { ...stock, categoryId: "x" }, null]) {
      expect(await placeAiPhoto(STORE, bad)).toEqual({ success: false, error: "generic" });
    }
    mocks.on = false;
    expect(await placeAiPhoto(STORE, stock)).toEqual({ success: false, error: "notFound" });
    mocks.on = true;
    mocks.limit = false;
    expect(await placeAiPhoto(STORE, stock)).toEqual({ success: false, error: "rateLimited" });
    mocks.limit = true;
    asStaff(world, "orders");
    expect(await placeAiPhoto(STORE, stock)).toEqual({ success: false, error: "notFound" });
    expect(mocks.import).not.toHaveBeenCalled();
  });

  it("passes on what the copy says", async () => {
    mocks.import.mockResolvedValue({ success: false, error: "tooMany" });
    expect(await placeAiPhoto(STORE, { ...stock, categoryId: CATEGORY })).toEqual({ success: false, error: "tooMany" });
    expect(mocks.set).not.toHaveBeenCalled();
  });
});
