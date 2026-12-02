import { describe, expect, it } from "vitest";
import type { SouqCategoryNode } from "@workspace/lib/souq";
import type { SouqStore, SouqStoreShowcase } from "@workspace/lib/souq/server";
import { souqMonthYear, souqStoresIndex, souqStoreThumbs, SOUQ_STORES_PAGE_SIZE } from "./souq-stores.lib";

const node = (id: string, slug: string, children: SouqCategoryNode[] = []): SouqCategoryNode => ({
  id,
  parentId: null,
  slug,
  name: slug,
  nameAr: `ع-${slug}`,
  imageUrl: null,
  image: null,
  directCount: 1,
  totalCount: 1,
  children,
});

const store = (id: string, productCount = 10): SouqStore => ({
  id,
  name: `Store ${id}`,
  subdomain: `s-${id}`,
  logoUrl: null,
  bannerUrl: null,
  description: null,
  customDomain: null,
  defaultLocale: "ar",
  productCount,
  createdAt: "2026-01-01T00:00:00.000Z",
});

const photo = (n: number) => `https://cdn.example.com/p${n}.jpg`;

describe("souqMonthYear", () => {
  it("prints month and year in Cairo time, Western digits", () => {
    // 31 Dec 23:30 UTC is already January in Cairo.
    expect(souqMonthYear("2025-12-31T23:30:00.000Z", "ar")).toBe("يناير 2026");
    expect(souqMonthYear("2026-11-15T10:00:00.000Z", "en")).toBe("November 2026");
  });

  it("is null when unknown or invalid", () => {
    expect(souqMonthYear("", "ar")).toBeNull();
    expect(souqMonthYear(null, "en")).toBeNull();
    expect(souqMonthYear("not a date", "ar")).toBeNull();
  });
});

describe("souqStoreThumbs", () => {
  it("keeps usable photos only, keyed by product", () => {
    const showcase: SouqStoreShowcase = {
      storeId: "a",
      categoryIds: [],
      thumbs: [
        { productId: "p1", imageKey: photo(1) },
        { productId: "p2", imageKey: "javascript:alert(1)" },
      ],
    };
    expect(souqStoreThumbs(showcase).map((t) => t.key)).toEqual(["p1"]);
    expect(souqStoreThumbs(undefined)).toEqual([]);
  });
});

describe("souqStoresIndex", () => {
  const tree = [node("fashion", "fashion", [node("shoes", "shoes")]), node("home", "home"), node("toys", "toys")];
  const stores = [store("a", 30), store("b", 20), store("c", 5)];
  const showcase: SouqStoreShowcase[] = [
    { storeId: "a", categoryIds: ["shoes"], thumbs: [{ productId: "p1", imageKey: photo(1) }] },
    { storeId: "b", categoryIds: ["home", "fashion"], thumbs: [] },
    { storeId: "c", categoryIds: ["home", "unknown"], thumbs: [] },
  ];
  const base = { stores, showcase, tree, dept: null, page: 1, locale: "ar" as const };

  it("lists every store in the given order with its thumbs", () => {
    const index = souqStoresIndex(base);
    expect(index.items.map((i) => i.store.id)).toEqual(["a", "b", "c"]);
    expect(index.items[0]!.thumbs.map((t) => t.key)).toEqual(["p1"]);
    expect(index.total).toBe(3);
    expect(index.pageCount).toBe(1);
    expect(index.active).toBeNull();
    expect(index.unknownDept).toBe(false);
  });

  it("counts stores per department (sub-categories roll up), departments with none left out", () => {
    expect(souqStoresIndex(base).departments).toEqual([
      { id: "fashion", slug: "fashion", name: "ع-fashion", count: 2 },
      { id: "home", slug: "home", name: "ع-home", count: 2 },
    ]);
  });

  it("filters by a department slug", () => {
    const index = souqStoresIndex({ ...base, dept: "fashion", locale: "en" });
    expect(index.active).toEqual({ id: "fashion", slug: "fashion", name: "fashion", count: 2 });
    expect(index.items.map((i) => i.store.id)).toEqual(["a", "b"]);
    expect(index.total).toBe(2);
  });

  it("flags an unknown or empty department", () => {
    expect(souqStoresIndex({ ...base, dept: "nope" }).unknownDept).toBe(true);
    expect(souqStoresIndex({ ...base, dept: "toys" }).unknownDept).toBe(true);
  });

  it("pages by SOUQ_STORES_PAGE_SIZE", () => {
    const many = Array.from({ length: SOUQ_STORES_PAGE_SIZE + 2 }, (_, i) => store(`x${i}`));
    const first = souqStoresIndex({ ...base, stores: many, showcase: [] });
    const second = souqStoresIndex({ ...base, stores: many, showcase: [], page: 2 });
    expect(first.items).toHaveLength(SOUQ_STORES_PAGE_SIZE);
    expect(first.pageCount).toBe(2);
    expect(second.items.map((i) => i.store.id)).toEqual([`x${SOUQ_STORES_PAGE_SIZE}`, `x${SOUQ_STORES_PAGE_SIZE + 1}`]);
  });
});
