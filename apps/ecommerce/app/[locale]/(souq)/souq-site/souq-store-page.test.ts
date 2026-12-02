import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SouqCategoryFirstPhoto, SouqCategoryNode } from "@workspace/lib/souq";
import type { SouqStore } from "@workspace/lib/souq/server";
import ar from "../../../../messages/ar.json";

const data = vi.hoisted(() => ({
  tree: [] as SouqCategoryNode[],
  photos: new Map<string, SouqCategoryFirstPhoto>(),
  items: [] as { id: string; image: { src?: string } | null }[],
  photoCalls: [] as string[],
}));

const store: SouqStore = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Store A",
  subdomain: "store-a",
  logoUrl: null,
  bannerUrl: null,
  description: null,
  customDomain: null,
  defaultLocale: "ar",
  productCount: 3,
  createdAt: "2026-01-01T00:00:00.000Z",
};

vi.mock("@workspace/lib/souq/server", () => ({
  getSouqStoreBySubdomain: vi.fn(async () => store),
  getSouqCategoryTree: vi.fn(async () => data.tree),
  getSouqFacets: vi.fn(async () => ({
    categories: [
      { id: "shoes", count: 2 },
      { id: "bags", count: 1 },
    ],
  })),
  getSouqListing: vi.fn(async () => ({ items: [], total: 0, page: 1, pageCount: 1 })),
  getSouqStoreCategoryPhotos: vi.fn(async (id: string) => {
    data.photoCalls.push(id);
    return data.photos;
  }),
}));
vi.mock("@/components/souq/souq-category-chips", () => ({
  SouqCircleLinks: ({ items }: { items: typeof data.items }) => {
    data.items = items;
    return null;
  },
}));
vi.mock("@/lib/souq/souq-image.lib", async (orig) => ({
  ...(await orig<typeof import("@/lib/souq/souq-image.lib")>()),
  souqImageSrc: (key: string | null, bucket = "products") => (key ? { src: `${bucket}:${key}`, optimized: false } : null),
}));
vi.mock("@/components/souq/souq-listing", () => ({ SouqListing: () => null }));
vi.mock("@/components/souq/souq-image.client", () => ({ SouqImage: () => null }));
vi.mock("@/components/seo/json-ld", () => ({ JsonLd: () => null }));
vi.mock("@/lib/souq/souq-indexable.server", () => ({ isSouqIndexable: vi.fn(async () => true) }));
vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  return {
    getLocale: async () => "ar",
    getTranslations: async (namespace: string) => createTranslator({ locale: "ar", messages: ar, namespace } as never),
  };
});

const node = (id: string, parentId: string | null, image: string | null, children: SouqCategoryNode[] = []): SouqCategoryNode => ({
  id,
  parentId,
  slug: id,
  name: id,
  nameAr: id,
  imageUrl: null,
  // The site-wide image of the C3 rule: another store's product.
  image: image ? { key: image, bucket: "products" } : null,
  directCount: 1,
  totalCount: 1,
  children,
});

beforeEach(() => {
  data.items = [];
  data.photoCalls = [];
  data.tree = [node("fashion", null, "other-store/fashion.jpg", [node("shoes", "fashion", "other-store/shoes.jpg")]), node("bags", null, "other-store/bags.jpg")];
  data.photos = new Map([
    ["shoes", { imageKey: "own/shoes.jpg", createdAt: 5, productId: "p1" }],
    ["bags", { imageKey: "own/bags-old.jpg", createdAt: 1, productId: "p2" }],
  ]);
});

describe("Souq store page category circles", () => {
  it("use this store's first-added product photo, never the site-wide category image", async () => {
    const { SouqStorePageView } = await import("./_pages/store-page.data");
    const { renderToStaticMarkup } = await import("react-dom/server");
    renderToStaticMarkup(await SouqStorePageView({ subdomain: "store-a", raw: {} }));
    expect(data.photoCalls).toEqual([store.id]);
    expect(data.items.map((i) => i.id)).toEqual(["shoes", "bags"]);
    const src = (id: string) => JSON.stringify(data.items.find((i) => i.id === id)?.image);
    expect(src("shoes")).toContain("own/shoes.jpg");
    expect(src("bags")).toContain("own/bags-old.jpg");
    expect(src("shoes")).not.toContain("other-store");
    expect(src("bags")).not.toContain("other-store");
  });

  it("show no photo (not another store's) when the store has none for the category", async () => {
    data.photos = new Map();
    const { SouqStorePageView } = await import("./_pages/store-page.data");
    const { renderToStaticMarkup } = await import("react-dom/server");
    renderToStaticMarkup(await SouqStorePageView({ subdomain: "store-a", raw: {} }));
    expect(data.items.every((i) => i.image === null)).toBe(true);
  });
});
