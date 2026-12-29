import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));
vi.mock("@/lib/storefront.server", async () => ({
  storeOfflineReason: ({ siteStatus }: { siteStatus: string }) => (siteStatus === "published" ? "expired" : "unpublished"),
}));
vi.mock("./store-logo", () => ({ StoreLogo: () => null }));
vi.mock("./powered-by-tallaby", () => ({ PoweredByTallaby: ({ label }: { label: string }) => label }));

const { StoreOffline } = await import("./store-offline");
const page = async (siteStatus: "draft" | "published" | "unpublished", locale = "en") =>
  renderToStaticMarkup(await StoreOffline({ store: { displayName: "Shop", logoUrl: null, siteStatus }, locale }));

describe("StoreOffline", () => {
  it("tells visitors of a store offline for billing that the website has expired, with a sign-in for its owner", async () => {
    const html = await page("published");
    expect(html).toContain("expiredTitle");
    expect(html).toContain("expiredPoweredBy");
    expect(html).toMatch(/href="https?:\/\/[^"]*\/en\/login"/);
    expect(await page("published", "ar")).not.toContain("/en/login");
  });

  it("keeps the neutral message for a store its seller took offline or never published", async () => {
    for (const status of ["draft", "unpublished"] as const) {
      const html = await page(status);
      expect(html).toContain("offlineTitle");
      expect(html).not.toContain("expired");
      expect(html).not.toContain("login");
    }
  });
});
