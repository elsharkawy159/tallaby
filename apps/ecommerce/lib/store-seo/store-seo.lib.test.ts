import { resolveTitle } from "next/dist/lib/metadata/resolvers/resolve-title";
import { describe, expect, it } from "vitest";
import { DEFAULT_STORE_SEO } from "@workspace/lib/stores";
import { NO_SHOP_FILTERS } from "@/lib/store-site/shop-filters.lib";
import {
  buildStoreMetadata,
  SHARE_DESCRIPTION_MAX,
  shareDescription,
  STORE_NOINDEX,
  storeXHandle,
  storeAlternates,
  storeCatalogSeo,
  storeHomeMetadata,
  storeIndexLocales,
  storePageMetadata,
  storeSeoFallback,
  storeShareImage,
  storeStructuredData,
  type StoreMetadataInput,
} from "./store-seo.lib";

const store = (seo: Partial<StoreMetadataInput["seo"]>): StoreMetadataInput => ({
  displayName: "Shop",
  subdomain: "shop",
  customDomain: "shop.com",
  description: null,
  logoUrl: null,
  bannerUrl: null,
  seo: { ...DEFAULT_STORE_SEO, ...seo },
});

describe("buildStoreMetadata verification", () => {
  it("renders Meta's facebook-domain-verification tag", () => {
    const meta = buildStoreMetadata(store({ facebookDomainVerification: "abc123def456" }), "ar", { indexable: true });
    expect(meta.verification).toEqual({ other: { "facebook-domain-verification": "abc123def456" } });
  });

  it("renders Google and Meta together", () => {
    const meta = buildStoreMetadata(
      store({ googleSiteVerification: "google-token_1", facebookDomainVerification: "abc123def456" }),
      "ar",
      { indexable: true },
    );
    expect(meta.verification).toEqual({
      google: "google-token_1",
      other: { "facebook-domain-verification": "abc123def456" },
    });
  });

  it("renders nothing for a missing or bad token", () => {
    expect(buildStoreMetadata(store({}), "ar", { indexable: true }).verification).toBeUndefined();
    const bad = buildStoreMetadata(store({ facebookDomainVerification: '"><script>' }), "ar", { indexable: true });
    expect(bad.verification).toBeUndefined();
  });
});

describe("storeSeoFallback", () => {
  it("uses the category label in both languages", () => {
    expect(storeSeoFallback("Shop", "Fashion", "en").title).toBe("Buy Fashion from Shop now");
    expect(storeSeoFallback("شوب", "أزياء", "ar").title).toBe("اشتري أزياء من شوب الآن");
    expect(storeSeoFallback("Shop", "Fashion", "en").description).toContain("Fashion from Shop");
    expect(storeSeoFallback("شوب", "أزياء", "ar").description).toContain("أزياء من شوب");
  });

  it("names the goods of industries whose name is not a product (pets, kids…)", () => {
    expect(storeSeoFallback("Pawsandclaws", "حيوانات أليفة", "ar").title).toBe("اشتري مستلزمات الحيوانات الأليفة من Pawsandclaws الآن");
    expect(storeSeoFallback("Pawsandclaws", "Pets", "en").title).toBe("Buy Pet Supplies from Pawsandclaws now");
    expect(storeSeoFallback("Pawsandclaws", "Pets", "en").description).toBe("Browse Pet Supplies from Pawsandclaws and order online in a few simple steps.");
    expect(storeSeoFallback("شوب", "أطفال وألعاب", "ar").title).toBe("اشتري ألعاب ومستلزمات أطفال من شوب الآن");
    // The category in the other language still gives the visitor's language.
    expect(storeSeoFallback("Shop", "حيوانات أليفة", "en").title).toBe("Buy Pet Supplies from Shop now");
    expect(storeSeoFallback("Shop", "  pets ", "ar").title).toBe("اشتري مستلزمات الحيوانات الأليفة من Shop الآن");
    // Other categories are used as written.
    expect(storeSeoFallback("Shop", "Electronics", "en").title).toBe("Buy Electronics from Shop now");
  });

  it("has a sensible phrase without a category", () => {
    for (const category of [null, undefined, "  "]) {
      expect(storeSeoFallback("Shop", category, "en").title).toBe("Shop from Shop now");
      expect(storeSeoFallback("شوب", category, "ar").title).toBe("تسوّق من شوب الآن");
    }
    expect(storeSeoFallback("Shop", null, "en").description).toContain("Shop's products");
    expect(storeSeoFallback("شوب", null, "ar").description).toContain("منتجات شوب");
  });
});

describe("buildStoreMetadata title and description", () => {
  const title = (meta: ReturnType<typeof buildStoreMetadata>) => meta.title as { absolute: string; template: string };

  it("falls back when the seller wrote nothing, and the store name appears once", () => {
    const meta = buildStoreMetadata(store({}), "en", { indexable: true, category: "Fashion" });
    expect(title(meta).absolute).toBe("Buy Fashion from Shop now");
    // Next.js runs the template over child pages' titles only, never over this one.
    expect(title(meta).template).toBe("%s | Shop");
    expect(meta.description).toBe("Browse Fashion from Shop and order online in a few simple steps.");
    expect(meta.openGraph?.title).toBe("Buy Fashion from Shop now");
  });

  it("uses the Arabic wording on the Arabic site", () => {
    const meta = buildStoreMetadata(store({}), "ar", { indexable: true, category: "أزياء" });
    expect(title(meta).absolute).toBe("اشتري أزياء من Shop الآن");
  });

  it("the seller's own text always wins", () => {
    const written = buildStoreMetadata(store({ description: "My words", titleTemplate: "%s - Mine" }), "en", { indexable: true, category: "Fashion" });
    expect(written.description).toBe("My words");
    expect(title(written)).toEqual({ absolute: "Shop", template: "%s - Mine" });
    const bio = buildStoreMetadata({ ...store({}), description: "About us" }, "en", { indexable: true });
    expect(bio.description).toBe("About us");
    const storeBio = buildStoreMetadata({ ...store({}), storeDescription: "Store text" }, "en", { indexable: true });
    expect(storeBio.description).toBe("Store text");
  });
});

describe("storeIndexLocales", () => {
  it("keeps the store's languages and treats a missing or unusable setting as both", () => {
    expect(storeIndexLocales(["ar"])).toEqual(["ar"]);
    expect(storeIndexLocales(["en", "ar"])).toEqual(["ar", "en"]);
    expect(storeIndexLocales(null)).toEqual(["ar", "en"]);
    expect(storeIndexLocales(["fr"])).toEqual(["ar", "en"]);
  });
});

describe("storeAlternates", () => {
  const both = store({});

  it("names the page itself in its language, with ar unprefixed and en under /en", () => {
    expect(storeAlternates(both, "ar", "/about")).toEqual({
      canonical: "https://shop.com/about",
      languages: { en: "https://shop.com/en/about", ar: "https://shop.com/about", "x-default": "https://shop.com/about" },
    });
    expect(storeAlternates(both, "en", "/about").canonical).toBe("https://shop.com/en/about");
    expect(storeAlternates(both, "en", "").canonical).toBe("https://shop.com/en");
  });

  it("uses each language's own slug", () => {
    const alternates = storeAlternates(both, "en", { ar: "/products/kob", en: "/products/mug" });
    expect(alternates.canonical).toBe("https://shop.com/en/products/mug");
    expect(alternates.languages?.ar).toBe("https://shop.com/products/kob");
  });

  it("lists only a language the page really has", () => {
    const alternates = storeAlternates(both, "ar", { ar: "/products/kob" });
    expect(alternates).toEqual({ canonical: "https://shop.com/products/kob" });
  });

  it("points a language the store doesn't offer at the one it does", () => {
    const arOnly = { ...both, supportedLocales: ["ar"] };
    expect(storeAlternates(arOnly, "en", "/about")).toEqual({ canonical: "https://shop.com/about" });
    const enOnly = { ...both, supportedLocales: ["en"] };
    expect(storeAlternates(enOnly, "ar", "")).toEqual({ canonical: "https://shop.com/en" });
  });

  it("still has a canonical when the only translation is in a language the store doesn't offer", () => {
    const arOnly = { ...both, supportedLocales: ["ar"] };
    expect(storeAlternates(arOnly, "en", { en: "/products/mug" }).canonical).toBe("https://shop.com/en/products/mug");
  });
});

describe("storePageMetadata", () => {
  it("never sets an empty key: Next would treat it as clearing the layout's value", () => {
    const meta = storePageMetadata(store({}), "ar", { paths: "/about", title: "About" });
    expect("robots" in meta).toBe(false);
    expect("description" in meta).toBe(false);
    const noFlag = storePageMetadata(store({}), "ar", { paths: "/about", title: "About", noindex: undefined });
    expect("robots" in noFlag).toBe(false);
  });

  it("gives the page its own Open Graph address, title and language", () => {
    const meta = storePageMetadata(store({}), "en", { paths: "/about", title: "About", description: "Who we are", image: "https://img/x.jpg" });
    expect(meta.openGraph).toMatchObject({
      url: "https://shop.com/en/about",
      title: "About",
      description: "Who we are",
      siteName: "Shop",
      locale: "en_US",
      images: [{ url: "https://img/x.jpg" }],
    });
    expect(meta.twitter).toEqual({ card: "summary_large_image" });
  });

  it("falls back to the store's share image", () => {
    const meta = storePageMetadata(store({ shareImageUrl: "https://img/store.jpg" }), "ar", { paths: "/about", title: "About" });
    expect(meta.openGraph?.images).toEqual([{ url: "https://img/store.jpg" }]);
  });

  it("adds article dates only for an article, and noindex only when asked", () => {
    const meta = storePageMetadata(store({}), "ar", {
      paths: "/blog/x",
      title: "X",
      article: { publishedTime: "2026-01-01T00:00:00Z" },
      noindex: true,
    });
    expect(meta.openGraph).toMatchObject({ type: "article", publishedTime: "2026-01-01T00:00:00Z" });
    expect(meta.robots).toEqual(STORE_NOINDEX);
  });
});

describe("store product page share card", () => {
  const product = (overrides: Partial<Parameters<typeof storePageMetadata>[2]> = {}) =>
    storePageMetadata({ ...store({}), customDomain: null, subdomain: "sandy", displayName: "Sandy" }, "ar", {
      paths: { ar: "/products/messi-wall-art", en: "/products/messi-wall-art-en" },
      title: "لوحة ميسي",
      description: "لوحة فنية",
      image: { url: "https://sandy.tallaby.com/api/share-image/products/a.jpg", width: 1200, height: 630, type: "image/jpeg" },
      imageAlt: "لوحة ميسي",
      price: { amount: 450, currency: "EGP" },
      ...overrides,
    });

  it("names the store's own address as canonical and og:url, never tallaby.com", () => {
    const meta = product();
    expect(meta.alternates?.canonical).toBe("https://sandy.tallaby.com/products/messi-wall-art");
    expect(meta.openGraph).toMatchObject({ url: "https://sandy.tallaby.com/products/messi-wall-art", siteName: "Sandy", locale: "ar_EG", type: "website" });
    const onDomain = storePageMetadata({ ...store({}), displayName: "Sandy" }, "en", { paths: { en: "/products/x" }, title: "X" });
    expect(onDomain.alternates?.canonical).toBe("https://shop.com/en/products/x");
  });

  it("gives the first product image with its size, type and alt, and the price in the store's currency", () => {
    const meta = product();
    expect(meta.openGraph?.images).toEqual([
      { url: "https://sandy.tallaby.com/api/share-image/products/a.jpg", width: 1200, height: 630, type: "image/jpeg", alt: "لوحة ميسي" },
    ]);
    expect(meta.other).toEqual({ "product:price:amount": "450", "product:price:currency": "EGP" });
    expect(product({ price: { amount: 99.5, currency: "SAR" } }).other).toEqual({ "product:price:amount": "99.50", "product:price:currency": "SAR" });
    expect("other" in product({ price: { amount: 0, currency: "EGP" } })).toBe(false);
    expect("other" in product({ price: { amount: 10, currency: "egp" } })).toBe(false);
  });

  it("falls back to the store's logo card, and to no image at all, never Tallaby's", () => {
    const logo = storePageMetadata({ ...store({}), logoUrl: "https://img/logo.png" }, "ar", { paths: "/products/x", title: "X", image: null });
    expect(logo.openGraph?.images).toEqual([
      { url: expect.stringMatching(/^https:\/\/shop\.com\/share-card\.jpg\?v=\w+$/), width: 1200, height: 630, type: "image/jpeg" },
    ]);
    for (const image of [null, ""]) {
      const none = product({ image, imageAlt: undefined });
      expect(none.openGraph).not.toHaveProperty("images");
      expect(none.twitter).toEqual({ card: "summary" });
    }
  });

  it("uses the store's X handle as twitter:site, never Tallaby's", () => {
    expect(product().twitter).toEqual({ card: "summary_large_image" });
    const withX = storePageMetadata(
      { ...store({}), social: [{ platform: "instagram", url: "https://instagram.com/sandy" }, { platform: "x", url: "https://x.com/SandyArt" }] },
      "ar",
      { paths: "/products/x", title: "X" },
    );
    expect(withX.twitter).toEqual({ card: "summary", site: "@SandyArt" });
  });

  it("keeps the share description to one short line", () => {
    const long = `<p>${"كلمة ".repeat(80)}</p>`;
    const description = product({ description: long }).openGraph?.description as string;
    expect(description.length).toBeLessThanOrEqual(SHARE_DESCRIPTION_MAX);
    expect(description.endsWith("…")).toBe(true);
    expect(description).not.toContain("<");
  });
});

describe("storeXHandle and shareDescription", () => {
  it("reads only a real X profile link", () => {
    expect(storeXHandle([{ platform: "x", url: "https://twitter.com/abc_1/" }])).toBe("@abc_1");
    expect(storeXHandle([{ platform: "x", url: "https://x.com/intent/tweet" }])).toBeUndefined();
    expect(storeXHandle([{ platform: "facebook", url: "https://x.com/abc" }])).toBeUndefined();
    expect(storeXHandle(null)).toBeUndefined();
  });

  it("returns nothing for empty text", () => {
    expect(shareDescription("  ")).toBeUndefined();
    expect(shareDescription(" a \n b ")).toBe("a b");
  });
});

describe("buildStoreMetadata", () => {
  it("clears what the Tallaby layout above it sets", () => {
    const meta = buildStoreMetadata(store({}), "ar", { indexable: true });
    // Tallaby's keywords never stay: the store's own (here its name, the default) replace them.
    expect(meta).toMatchObject({ keywords: ["Shop"], authors: null, creator: null, publisher: null, category: null });
    expect(meta.twitter).toEqual({ card: "summary" });
    expect(meta.openGraph).not.toHaveProperty("images");
  });

  it("names Tallaby nowhere on a new store, and gives it its own tab icon", () => {
    for (const locale of ["ar", "en"]) {
      const meta = buildStoreMetadata(store({}), locale, { indexable: true, category: "Fashion" });
      expect(JSON.stringify(meta)).not.toMatch(/tallaby|طلبي|og-image|favicon\.ico/i);
      expect(meta.icons).toMatchObject({ icon: expect.stringMatching(/^\/app-icon\/192\.png\?v=/) });
    }
    const withLogo = buildStoreMetadata({ ...store({}), logoUrl: "https://img/logo.png" }, "ar", { indexable: true });
    expect(withLogo.icons).toMatchObject({ icon: "https://img/logo.png" });
  });

  it("gives /en its own Open Graph address, and adds no noindex to an indexable store", () => {
    const meta = buildStoreMetadata(store({}), "en", { indexable: true });
    expect(meta.openGraph).toMatchObject({ url: "https://shop.com/en", locale: "en_US" });
    expect("robots" in meta).toBe(false);
    expect(buildStoreMetadata(store({}), "ar", { indexable: false }).robots).toEqual(STORE_NOINDEX);
  });
});

describe("storeShareImage (owner, 2026-12-29)", () => {
  const full = { ...store({ shareImageUrl: "https://img/seo.jpg" }), logoUrl: "https://img/logo.png", bannerUrl: "https://img/cover.jpg" };

  it("uses the seller's SEO image, then the logo, then the cover, then nothing", () => {
    expect(storeShareImage(full)).toEqual({ url: "https://img/seo.jpg" });
    const noSeo = { ...full, seo: { ...DEFAULT_STORE_SEO } };
    expect(storeShareImage(noSeo)?.url).toContain("https://shop.com/share-card.jpg?v=");
    expect(storeShareImage({ ...noSeo, logoUrl: null })).toEqual({ url: "https://img/cover.jpg" });
    expect(storeShareImage({ ...noSeo, logoUrl: null, bannerUrl: null })).toBeNull();
  });

  it("gives a new logo a new address, so apps don't keep the old picture", () => {
    const noSeo = { ...full, seo: { ...DEFAULT_STORE_SEO } };
    expect(storeShareImage({ ...noSeo, logoUrl: "https://img/logo-2.png" })?.url).not.toBe(storeShareImage(noSeo)?.url);
  });
});

describe("storeHomeMetadata", () => {
  it("changes nothing when the seller wrote nothing", () => {
    expect(storeHomeMetadata(store({}), "ar", {})).toEqual({});
    expect(storeHomeMetadata(store({}), "ar", undefined)).toEqual({});
  });

  it("uses the seller's text and keeps the rest of the home page's values", () => {
    const meta = storeHomeMetadata(store({}), "ar", { title: "Best mugs", description: "Mugs in Cairo" });
    expect(meta.title).toEqual({ absolute: "Best mugs | Shop" });
    expect(meta.description).toBe("Mugs in Cairo");
    expect(meta.openGraph).toMatchObject({ url: "https://shop.com", title: "Best mugs", description: "Mugs in Cairo" });
    expect("robots" in meta).toBe(false);
    expect("alternates" in meta).toBe(false);
  });

  it("doesn't add the store name to a title that has it, and honours noindex", () => {
    expect(storeHomeMetadata(store({}), "ar", { title: "Shop for mugs" }).title).toEqual({ absolute: "Shop for mugs" });
    const hidden = storeHomeMetadata(store({}), "ar", { noindex: true });
    expect(hidden.robots).toEqual(STORE_NOINDEX);
    expect("title" in hidden).toBe(false);
  });
});

describe("store titles as Next.js renders them", () => {
  // The (shop) layout above every store: its template must never reach a store's home page.
  const SHOP_TEMPLATE = "%s | Tallaby.com";
  const rendered = (title: unknown) => resolveTitle(title as Parameters<typeof resolveTitle>[0], SHOP_TEMPLATE).absolute;

  it("never adds Tallaby to the store's default or written home title", () => {
    for (const locale of ["ar", "en"]) {
      for (const seo of [{}, { titleTemplate: "%s - Mine" }]) {
        const meta = buildStoreMetadata(store(seo), locale, { indexable: true, category: "Fashion" });
        expect(`${rendered(meta.title)} ${meta.description}`).not.toMatch(/tallaby|طلبي/i);
      }
    }
    expect(rendered(storeHomeMetadata(store({}), "ar", { title: "Best mugs" }).title)).toBe("Best mugs | Shop");
    expect(rendered(storeHomeMetadata(store({ titleTemplate: "%s - Mine" }), "ar", { title: "Best mugs" }).title)).toBe("Best mugs - Mine");
    expect(rendered(storeHomeMetadata(store({}), "ar", { title: "Shop for mugs" }).title)).toBe("Shop for mugs");
  });
});

describe("storeCatalogSeo", () => {
  it("keeps the category and page, and drops sort", () => {
    expect(storeCatalogSeo({})).toEqual({ path: "/products", noindex: false });
    expect(storeCatalogSeo({ category: "mugs", page: 1 }).path).toBe("/products?category=mugs");
    expect(storeCatalogSeo({ category: "mugs", page: 3 }).path).toBe("/products?category=mugs&page=3");
  });

  it("gives a main category's product list its own address (F-95e)", () => {
    expect(storeCatalogSeo({ category: "rough", all: true, page: 2 })).toEqual({ path: "/products?category=rough&view=all&page=2", noindex: false });
    expect(storeCatalogSeo({ all: true }).path).toBe("/products");
  });

  it("keeps search results out of the index, under the catalog's address", () => {
    expect(storeCatalogSeo({ search: "red mug" })).toEqual({ path: "/products", noindex: true });
  });

  it("makes a brand a landing page, and a brand's category a page of its own that is not indexed", () => {
    expect(storeCatalogSeo({ brand: "b-1", page: 2 })).toEqual({ path: "/products?brand=b-1&page=2", noindex: false });
    expect(storeCatalogSeo({ category: "mugs", brand: "b-1" })).toEqual({ path: "/products?category=mugs&brand=b-1", noindex: true });
  });

  it("keeps a filtered page out of the index, under the unfiltered page's address (F-154c)", () => {
    expect(storeCatalogSeo({ category: "k", filters: { ...NO_SHOP_FILTERS, sale: true } })).toEqual({ path: "/products?category=k", noindex: true });
    expect(storeCatalogSeo({ filters: { ...NO_SHOP_FILTERS, brands: ["b1", "b2"] }, page: 3 })).toEqual({ path: "/products", noindex: true });
    expect(storeCatalogSeo({ brand: "b1", filters: { ...NO_SHOP_FILTERS, colors: ["red"] } })).toEqual({ path: "/products?brand=b1", noindex: true });
  });

  it("is unchanged when no filter is on", () => {
    expect(storeCatalogSeo({ brand: "b1" })).toEqual({ path: "/products?brand=b1", noindex: false });
    expect(storeCatalogSeo({ brand: "b1", page: 2, filters: NO_SHOP_FILTERS })).toEqual({ path: "/products?brand=b1&page=2", noindex: false });
  });
});

describe("storeStructuredData", () => {
  const input = {
    displayName: "Shop",
    subdomain: "shop",
    customDomain: "shop.com",
    logoUrl: "https://img/logo.png",
    description: "Mugs",
    social: [{ url: "https://instagram.com/shop" }, { url: "01000000000" }],
    supportEmail: "hi@shop.com",
    supportPhone: null,
  };

  it("describes the store at its own address, never Tallaby", () => {
    const [organization, website] = storeStructuredData(input, "ar");
    expect(organization).toMatchObject({ "@type": "OnlineStore", name: "Shop", url: "https://shop.com", logo: "https://img/logo.png", email: "hi@shop.com" });
    expect(organization).not.toHaveProperty("telephone");
    expect(organization?.sameAs).toEqual(["https://instagram.com/shop"]);
    expect(website).toMatchObject({ "@type": "WebSite", name: "Shop", url: "https://shop.com", inLanguage: "ar" });
    expect(JSON.stringify([organization, website]).toLowerCase()).not.toContain("tallaby");
  });
});

describe("store and page keywords (Website › SEO)", () => {
  it("renders the store's saved keywords, else its name and category", () => {
    expect(buildStoreMetadata(store({ keywords: ["bags", "wallets"] }), "ar", { indexable: true }).keywords).toEqual(["bags", "wallets"]);
    const withCategory = { ...store({}), storeCategory: "Bags", storeCategoryAr: "حقائب" };
    expect(buildStoreMetadata(withCategory, "en", { indexable: true }).keywords).toEqual(["Shop", "حقائب", "Bags"]);
  });

  it("gives a page its own keywords, and leaves the store's in place when it has none", () => {
    expect(storePageMetadata(store({}), "ar", { paths: "/about", title: "About", keywords: ["about us"] }).keywords).toEqual(["about us"]);
    expect(storePageMetadata(store({}), "ar", { paths: "/about", title: "About", keywords: [] })).not.toHaveProperty("keywords");
    expect(storePageMetadata(store({}), "ar", { paths: "/about", title: "About" })).not.toHaveProperty("keywords");
  });

  it("adds the home page's own keywords even when it has no other SEO text", () => {
    expect(storeHomeMetadata(store({}), "ar", { keywords: ["home kw"] })).toEqual({ keywords: ["home kw"] });
    expect(storeHomeMetadata(store({}), "ar", { title: "Hi", keywords: ["k"] }).keywords).toEqual(["k"]);
    expect(storeHomeMetadata(store({}), "ar", {})).toEqual({});
  });
});

describe("storeAlternates on an English-default store (owner, 2026-11-14)", () => {
  const english = { ...store({}), defaultLocale: "en" };

  it("leaves English unprefixed, puts Arabic under /ar and makes English the x-default", () => {
    expect(storeAlternates(english, "en", "/about")).toEqual({
      canonical: "https://shop.com/about",
      languages: { en: "https://shop.com/about", ar: "https://shop.com/ar/about", "x-default": "https://shop.com/about" },
    });
    expect(storeAlternates(english, "ar", "/about").canonical).toBe("https://shop.com/ar/about");
    expect(storeAlternates(english, "en", "").canonical).toBe("https://shop.com");
    expect(storeAlternates(english, "ar", "").canonical).toBe("https://shop.com/ar");
  });

  it("uses each language's own slug", () => {
    const alternates = storeAlternates(english, "ar", { ar: "/products/kob", en: "/products/mug" });
    expect(alternates.canonical).toBe("https://shop.com/ar/products/kob");
    expect(alternates.languages).toEqual({
      en: "https://shop.com/products/mug",
      ar: "https://shop.com/ar/products/kob",
      "x-default": "https://shop.com/products/mug",
    });
  });

  it("an English-only store: no hreflang, and an Arabic URL names the English one", () => {
    const enOnly = { ...english, supportedLocales: ["en"] };
    expect(storeAlternates(enOnly, "ar", "")).toEqual({ canonical: "https://shop.com" });
    expect(storeAlternates(enOnly, "en", "/products/mug")).toEqual({ canonical: "https://shop.com/products/mug" });
  });

  it("puts the canonical in Open Graph too", () => {
    const meta = buildStoreMetadata(english, "en", { indexable: true });
    expect(meta.alternates?.canonical).toBe("https://shop.com");
    expect((meta.openGraph as { url?: string }).url).toBe("https://shop.com");
  });
});

describe("storeStructuredData search action", () => {
  const input = { displayName: "Shop", subdomain: "shop", customDomain: "shop.com", logoUrl: null, description: null };

  it("searches the catalog in the store's default language, with no prefix", () => {
    const [, website] = storeStructuredData(input, "en");
    expect(website?.potentialAction).toEqual({
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: "https://shop.com/products?q={search_term_string}" },
      "query-input": "required name=search_term_string",
    });
    const [, english] = storeStructuredData({ ...input, defaultLocale: "en" }, "ar");
    expect((english?.potentialAction as { target: { urlTemplate: string } }).target.urlTemplate).toBe(
      "https://shop.com/products?q={search_term_string}",
    );
  });
});
