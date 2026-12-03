import { describe, expect, it, vi } from "vitest";
import { SITE_URL } from "./site.lib";

vi.mock("@/lib/marketing/templates.server", () => ({ getTemplateGallery: async () => [{ id: "sage" }] }));
vi.mock("@/lib/marketing/stores.server", () => ({
  getDirectoryStores: async () => [
    { name: "Wasel", url: "https://wasel.tallaby.com", logoUrl: null, industry: null, productCount: 4 },
    { name: "Tafawok", url: "https://tafawokcom.site", logoUrl: null, industry: null, productCount: 9 },
  ],
}));

const { getMarketingSitemapEntries } = await import("./sitemap.server");

describe("getMarketingSitemapEntries", () => {
  it("lists only URLs on tallaby.com's own host (a sitemap may not list other hosts)", async () => {
    const entries = await getMarketingSitemapEntries();
    const host = new URL(SITE_URL).host;
    const urls = entries.flatMap((e) => [e.url, ...Object.values(e.alternates.languages)]);
    expect(urls.some((u) => u.endsWith("/stores"))).toBe(true);
    expect(urls).toContain(`${SITE_URL}/blog/dms-to-store`);
    expect(urls).toContain(`${SITE_URL}/en/blog/dms-to-store`);
    for (const url of urls) expect(new URL(url).host, url).toBe(host);
  });
});
