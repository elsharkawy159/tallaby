import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_STORE_SEO } from "@workspace/lib/stores";

const STORE = {
  displayName: "Noor", subdomain: "noor", customDomain: null, description: null, logoUrl: null, bannerUrl: null,
  seo: DEFAULT_STORE_SEO, supportedLocales: ["ar", "en"], defaultLocale: "ar",
};
const h = vi.hoisted(() => ({ subdomain: "noor" as string | null }));
vi.mock("@/lib/storefront.server", () => ({
  getRequestStoreSubdomain: async () => h.subdomain,
  getStorefrontBySubdomain: async () => STORE,
  storeCategoryLabel: () => null,
}));
vi.mock("@/lib/storefront-languages.server", () => ({ withSeoLanguages: async (store: object) => store }));

const { requestStoreMetadata, sharedPageMetadata } = await import("./shared-page-metadata.server");
const cookies = { locale: "en", path: "/cookies", title: "Cookie Policy | Tallaby", description: "How Tallaby uses cookies" };
const withoutUrls = (meta: unknown) => JSON.stringify(meta).replace(/https?:\/\/[^"]*/g, "");

describe("pages a store host shares with tallaby.com", () => {
  beforeEach(() => void (h.subdomain = "noor"));

  it("speak for the store on a store host", async () => {
    for (const locale of ["ar", "en"]) {
      const meta = await requestStoreMetadata(locale);
      expect(meta).toMatchObject({ openGraph: { siteName: "Noor" }, authors: null, creator: null, publisher: null, alternates: null });
      expect(withoutUrls(meta)).not.toMatch(/tallaby|طلبي/i);
    }
    const page = await sharedPageMetadata(cookies);
    expect(page).toMatchObject({ title: "Cookie Policy", openGraph: { siteName: "Noor" }, robots: { index: false } });
    expect(withoutUrls(page)).not.toMatch(/tallaby/i);
  });

  it("stay as they were on tallaby.com", async () => {
    h.subdomain = null;
    expect(await requestStoreMetadata("ar")).toBeNull();
    expect((await sharedPageMetadata(cookies)).title).toEqual({ absolute: "Cookie Policy | Tallaby" });
  });
});
