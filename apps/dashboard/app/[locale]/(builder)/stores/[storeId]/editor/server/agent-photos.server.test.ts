import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ configured: true, search: vi.fn(), nodes: vi.fn() }));
vi.mock("@/lib/stock-photos/pexels.server", () => ({ pexelsConfigured: () => mocks.configured, searchPexels: mocks.search }));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: async () => true }));
vi.mock("@/app/[locale]/(main)/stores/[storeId]/products/categories-brands/taxonomy-shared.server", () => ({ loadCategoryNodes: mocks.nodes }));

const { photoCard, photoCategories } = await import("./agent-photos.server");
const { cleanPhotoCard } = await import("@workspace/store-editor/lib/ai-photos.lib");

const photo = (id: number) => ({ id: String(id), thumbUrl: `https://images.pexels.com/photos/${id}/a.jpg`, previewUrl: "", width: 1, height: 1, alt: "Bag", avgColor: null, photographer: "Sam", pageUrl: "https://www.pexels.com/photo/1/" });
const CATEGORY = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const asks = [
  { slot: { kind: "category" as const, categoryId: CATEGORY }, label: "Bags", query: "leather bag" },
  { slot: { kind: "node" as const, sectionId: "s-1", nodeId: "n-1" }, label: "Hero", query: "leather bag" },
];
const attached = [{ path: "s/t/a.jpg", src: "https://x.supabase.co/storage/v1/object/public/store-media/s/t/a.jpg", label: "photo 1" }];
const all = ["website.manage", "media.manage", "products.manage"] as const;
const card = (extra: Partial<Parameters<typeof photoCard>[0]> = {}) => photoCard({ sellerId: "seller", storeId: "store", asks, part: "page", pageId: null, attached: [], permissions: all, ...extra });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.configured = true;
  mocks.nodes.mockResolvedValue([]);
  mocks.search.mockResolvedValue({ photos: Array.from({ length: 24 }, (_, i) => photo(i + 1)), hasMore: true });
});

describe("photoCard", () => {
  it("gives each place 6 photos no other place shows; attached ones lead for a category only", async () => {
    const result = (await card({ attached }))!;
    expect(result.places.map((p) => p.photos.length)).toEqual([7, 6]);
    expect(result.places[0]!.photos[0]).toMatchObject({ kind: "media", path: "s/t/a.jpg" });
    const ids = result.places.flatMap((p) => p.photos.flatMap((x) => (x.kind === "stock" ? [x.id] : [])));
    expect(new Set(ids).size).toBe(12);
    // What the server sends is what the chat reads back.
    expect(cleanPhotoCard(result, "https://x.supabase.co")).toEqual(result);
  });

  it("a failed or slow search, no key, or no search words leaves the upload button", async () => {
    const empty = [[], []];
    mocks.search.mockRejectedValue(new Error("pexels 500"));
    expect((await card())!.places.map((p) => p.photos)).toEqual(empty);
    vi.useFakeTimers();
    mocks.search.mockReturnValue(new Promise(() => {}));
    const slow = card();
    await vi.advanceTimersByTimeAsync(4_100);
    expect((await slow)!.places.map((p) => p.photos)).toEqual(empty);
    vi.useRealTimers();
    mocks.configured = false;
    mocks.search.mockClear();
    expect((await card())!.places.map((p) => p.photos)).toEqual(empty);
    mocks.configured = true;
    expect((await card({ asks: [{ ...asks[1]!, query: "" }] }))!.places[0]!.photos).toEqual([]);
    expect(mocks.search).not.toHaveBeenCalled();
  });

  it("a section photo with no search uses what this store sells; a category never borrows one", async () => {
    mocks.nodes.mockResolvedValue([{ id: "a", parentId: null, name: "حقائب" }, { id: "b", parentId: "a", name: "Belts" }, { id: "c", parentId: null, name: "Dresses" }]);
    const result = await card({ asks: asks.map((a) => ({ ...a, query: "" })) });
    expect(mocks.nodes).toHaveBeenCalledWith({ sellerId: "seller", storeId: "store", catalogSplit: true });
    expect(mocks.search.mock.calls).toEqual([["dresses", 1]]);
    expect(result!.places.map((p) => p.photos.length)).toEqual([0, 6]);
  });

  it("keeps to the role: no category places, no stock photos", async () => {
    expect((await card({ permissions: ["website.manage", "media.manage"] }))!.places.map((p) => p.label)).toEqual(["Hero"]);
    expect((await card({ permissions: ["website.manage"] }))!.places[0]!.photos).toEqual([]);
    expect(await card({ asks: [asks[0]!], permissions: ["website.manage"] })).toBeNull();
  });
});

describe("photoCategories", () => {
  const section = (categoryIds: string[]) => ({ id: "s", sectionId: "custom-section", version: 1, props: {}, componentTree: [{ id: "r", type: "section", props: {}, children: [{ id: "c", type: "categoryList", props: { categoryIds }, children: [] }] }] }) as never;
  it("reads this seller's and store's list only; an id of another store names nothing", async () => {
    mocks.nodes.mockResolvedValue([{ id: CATEGORY, parentId: null, position: 0, name: "Bags", nameAr: null }]);
    expect(await photoCategories("seller", "store", [section([CATEGORY, "other-store-category"])])).toEqual([{ id: CATEGORY, name: "Bags", nameAr: null }]);
    expect(mocks.nodes).toHaveBeenCalledWith({ sellerId: "seller", storeId: "store", catalogSplit: true });
  });
  it("no read without a category list, and a failed read is none", async () => {
    expect(await photoCategories("seller", "store", [])).toEqual([]);
    expect(mocks.nodes).not.toHaveBeenCalled();
    mocks.nodes.mockRejectedValue(new Error("db"));
    expect(await photoCategories("seller", "store", [section([])])).toEqual([]);
  });
});
