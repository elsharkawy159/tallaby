import { describe, expect, it, vi } from "vitest";
import ar from "../../../../messages/ar.json";

// The category tree only holds categories with listed products, and the store
// lookup only returns eligible stores: both pages turn a miss into a 404.
vi.mock("@workspace/lib/souq/server", () => ({
  getSouqCategoryTree: vi.fn(async () => []),
  getSouqStoreBySubdomain: vi.fn(async () => null),
  getSouqListing: vi.fn(async () => {
    throw new Error("no listing read for a 404");
  }),
  getSouqFacets: vi.fn(async () => {
    throw new Error("no facets read for a 404");
  }),
}));

vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  return {
    getLocale: async () => "ar",
    getTranslations: async (namespace: string) => createTranslator({ locale: "ar", messages: ar, namespace } as never),
  };
});

const isNotFound = (error: unknown) =>
  typeof (error as { digest?: unknown })?.digest === "string" && (error as { digest: string }).digest.includes("404");

const props = <P>(params: P) => ({ params: Promise.resolve(params), searchParams: Promise.resolve({}) });

describe("Souq 404s", () => {
  it("a category slug with no listed products (or unknown) is a 404", async () => {
    const { SouqCategoryPageView } = await import("./_pages/category-page.data");
    await expect(SouqCategoryPageView({ slug: "no-such-slug", raw: {} })).rejects.toSatisfy(isNotFound);
    for (const route of ["./c/[slug]/page", "./cached/c/[slug]/page"]) {
      const { generateMetadata } = await import(/* @vite-ignore */ route);
      const meta = await generateMetadata(props({ slug: "no-such-slug" }));
      expect(meta.robots).toEqual({ index: false, follow: false });
    }
  });

  it("a store that isn't on Souq is a 404", async () => {
    const { SouqStorePageView } = await import("./_pages/store-page.data");
    await expect(SouqStorePageView({ subdomain: "not-eligible", raw: {} })).rejects.toSatisfy(isNotFound);
  });
});
