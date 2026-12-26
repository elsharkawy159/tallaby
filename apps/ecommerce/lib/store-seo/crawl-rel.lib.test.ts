import { describe, expect, it } from "vitest";
import { crawlRel } from "./crawl-rel.lib";
import { storeCatalogSeo } from "./store-seo.lib";

describe("crawlRel", () => {
  it("lets search engines follow the listing pages they may index", () => {
    for (const href of ["/products", "/products?page=3", "/products?category=c1", "/products?category=c1&view=all&page=2", "/en/products?brand=b1"]) expect(crawlRel(href)).toBeUndefined();
  });

  it("keeps them off searches, sorts, filters and a category of one brand", () => {
    for (const href of ["/products?category=c1&brand=b1", "/products?sort=newest", "/products?search=red", "/products?brand=b1&color=red"]) expect(crawlRel(href)).toBe("nofollow");
  });

  it("never blocks a page storeCatalogSeo indexes", () => {
    for (const query of [{}, { page: 2 }, { category: "c" }, { brand: "b" }, { category: "c", brand: "b" }]) {
      const { path, noindex } = storeCatalogSeo(query);
      expect(crawlRel(path) === "nofollow").toBe(noindex);
    }
  });
});
