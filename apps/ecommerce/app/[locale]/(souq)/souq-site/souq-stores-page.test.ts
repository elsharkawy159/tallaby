import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SouqCategoryNode } from "@workspace/lib/souq";
import type { SouqStore, SouqStoreShowcase } from "@workspace/lib/souq/server";
import ar from "../../../../messages/ar.json";

const data = vi.hoisted(() => ({
  stores: [] as SouqStore[],
  showcase: [] as SouqStoreShowcase[],
  tree: [] as SouqCategoryNode[],
  indexable: true,
}));

vi.mock("@workspace/lib/souq/server", () => ({
  getSouqStores: vi.fn(async () => data.stores),
  getSouqStoreShowcase: vi.fn(async () => data.showcase),
  getSouqCategoryTree: vi.fn(async () => data.tree),
}));

vi.mock("@/lib/souq/souq-indexable.server", () => ({ isSouqIndexable: vi.fn(async () => data.indexable) }));

vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  return {
    getLocale: async () => "ar",
    getTranslations: async (namespace: string) => createTranslator({ locale: "ar", messages: ar, namespace } as never),
  };
});

const store = (id: string): SouqStore => ({
  id,
  name: `Store ${id}`,
  subdomain: `s-${id}`,
  logoUrl: null,
  bannerUrl: id === "a" ? "https://cdn.example.com/banner.jpg" : null,
  description: null,
  customDomain: null,
  defaultLocale: "ar",
  productCount: 5,
  createdAt: "2026-01-01T00:00:00.000Z",
});

const fashion: SouqCategoryNode = {
  id: "f",
  parentId: null,
  slug: "fashion",
  name: "Fashion",
  nameAr: "أزياء",
  imageUrl: null,
  image: null,
  directCount: 5,
  totalCount: 5,
  children: [],
};

const isNotFound = (error: unknown) =>
  typeof (error as { digest?: unknown })?.digest === "string" && (error as { digest: string }).digest.includes("404");

beforeEach(() => {
  data.stores = [store("a"), store("b")];
  data.showcase = [{ storeId: "a", categoryIds: ["f"], thumbs: [] }];
  data.tree = [fashion];
  data.indexable = true;
});

describe("/stores metadata", () => {
  it("the clean URL is indexable (switch on), self-canonical with hreflang, titled and described", async () => {
    const { generateMetadata } = await import("./cached/stores/page");
    const meta = await generateMetadata();
    expect(meta.robots).toEqual({ index: true, follow: true });
    expect(meta.alternates).toEqual({
      canonical: "https://souq.tallaby.com/stores",
      languages: {
        ar: "https://souq.tallaby.com/stores",
        en: "https://souq.tallaby.com/en/stores",
        "x-default": "https://souq.tallaby.com/stores",
      },
    });
    expect(meta.title).toEqual({ absolute: "كل المتاجر على سوق طلبي: متاجر مصرية في مكان واحد" });
    expect(meta.description).toBe("تصفّح متجرين على سوق طلبي. قارن المنتجات والأسعار، ثم اطلب من المتجر مباشرة.");
    expect(meta.openGraph).toMatchObject({ url: "https://souq.tallaby.com/stores", siteName: "سوق طلبي" });
    expect(JSON.stringify(meta.openGraph)).toContain("https://cdn.example.com/banner.jpg");
  });

  it("is noindex, follow while the souq_indexable switch is off", async () => {
    data.indexable = false;
    const { generateMetadata } = await import("./cached/stores/page");
    expect((await generateMetadata()).robots).toEqual({ index: false, follow: true });
  });

  it("a department view is noindex with the clean canonical and its own title", async () => {
    const { generateMetadata } = await import("./stores/page");
    const meta = await generateMetadata({ searchParams: Promise.resolve({ dept: "fashion", utm_source: "x" }) });
    expect(meta.robots).toEqual({ index: false, follow: true });
    expect(meta.alternates).toEqual({ canonical: "https://souq.tallaby.com/stores" });
    expect(meta.title).toEqual({ absolute: "متاجر أزياء على سوق طلبي" });
  });

  it("page 2 of the clean list keeps its own canonical", async () => {
    data.stores = Array.from({ length: 50 }, (_, i) => store(`x${i}`));
    const { generateMetadata } = await import("./stores/page");
    const meta = await generateMetadata({ searchParams: Promise.resolve({ page: "2" }) });
    expect(meta.robots).toEqual({ index: true, follow: true });
    expect(meta.alternates?.canonical).toBe("https://souq.tallaby.com/stores?page=2");
  });

  it("an empty list is thin: not indexed", async () => {
    data.stores = [];
    const { generateMetadata } = await import("./cached/stores/page");
    expect((await generateMetadata()).robots).toEqual({ index: false, follow: true });
  });
});

describe("/stores 404s", () => {
  it("an unknown department or a page past the last is a 404", async () => {
    const { SouqStoresPageView } = await import("./_pages/stores-page.data");
    await expect(SouqStoresPageView({ raw: { dept: "nope" } })).rejects.toSatisfy(isNotFound);
    await expect(SouqStoresPageView({ raw: { page: "3" } })).rejects.toSatisfy(isNotFound);
  });
});
