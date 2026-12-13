import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { localize, usedCategories, type AppCategory } from "@workspace/apps";
import { SITE_URL } from "@/lib/marketing/site.lib";
import { serializeJsonLd } from "@/lib/marketing/structured-data.lib";
import ar from "@/messages/marketing/apps.ar.json";
import en from "@/messages/marketing/apps.en.json";
import shareImages from "./app-share-images.generated.json";
import { SITE_APPS, findSiteApp } from "./apps-catalog";
import {
  APPS_DESCRIPTION_MAX,
  APPS_DESCRIPTION_MIN,
  appMetaDescription,
  appShareImage,
  appsLlmsTxt,
  appsMetadata,
  categoryApps,
  categoryMetaDescription,
  fitDescription,
} from "./apps-seo.lib";
import { appSchema, appsCollectionSchema, appsHomeSchema } from "./apps-structured-data.lib";
import { appsHreflang } from "./apps-urls.lib";

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com"));
afterEach(() => vi.unstubAllEnvs());

const languages = [
  ["ar", ar.apps],
  ["en", en.apps],
] as const;
type Words = (typeof languages)[number][1];

/** The same text apps-meta.server.ts builds, from the message files. */
const describeApp = (locale: "ar" | "en", words: Words, slug: string) => {
  const app = findSiteApp(slug)!;
  const categories = words.categories as Record<string, { text: string; name: string }>;
  return appMetaDescription({
    app,
    locale,
    maker: app.kind === "integration" ? words.meta.appConnects.replace("{vendor}", localize(app.vendor, locale)) : words.meta.appMaker,
    categoryText: categories[app.category]!.text,
    closing: words.meta.closing,
  });
};
const describeCategory = (locale: "ar" | "en", words: Words, category: AppCategory) =>
  categoryMetaDescription({
    locale,
    text: (words.categories as Record<string, { text: string }>)[category]!.text,
    names: categoryApps(category).map(({ name }) => localize(name, locale)),
    intro: (apps) => words.meta.categoryApps.replace("{apps}", apps),
    closing: words.meta.closing,
  });

/** Parses as the browser's JSON-LD reader does. */
const roundTrip = (data: unknown) => JSON.parse(serializeJsonLd(data)) as Record<string, unknown>;

describe("meta descriptions", () => {
  const inRange = (text: string, label: string) => {
    expect(text.length, `${label}: ${text}`).toBeGreaterThanOrEqual(APPS_DESCRIPTION_MIN);
    expect(text.length, `${label}: ${text}`).toBeLessThanOrEqual(APPS_DESCRIPTION_MAX);
  };

  it(`every app's, in both languages, is ${APPS_DESCRIPTION_MIN}–${APPS_DESCRIPTION_MAX} characters, starts with its summary and names no price`, () => {
    for (const [locale, words] of languages) {
      for (const app of SITE_APPS) {
        const text = describeApp(locale, words, app.slug);
        inRange(text, `${locale} ${app.slug}`);
        expect(text.startsWith(localize(app.summary, locale).trim()), `${locale} ${app.slug}`).toBe(true);
        expect(text).not.toMatch(/\$|جنيه|دولار|EGP|USD/);
      }
    }
  });

  it("every category's, the list's and the home page's fit too, and no two pages share one", () => {
    for (const [locale, words] of languages) {
      const all = [words.meta.description, words.list.metaDescription, ...usedCategories().map((category) => describeCategory(locale, words, category))];
      all.forEach((text, index) => inRange(text, `${locale} #${index}`));
      const apps = SITE_APPS.map(({ slug }) => describeApp(locale, words, slug));
      expect(new Set([...all, ...apps]).size, locale).toBe(all.length + apps.length);
    }
  });

  it("a category's names its apps", () => {
    expect(describeCategory("en", en.apps, "shipping")).toContain("Bosta");
    expect(describeCategory("ar", ar.apps, "payments")).toContain("، ");
  });

  it("adds sentences while they fit, skipping one that would not", () => {
    expect(fitDescription(["One", "two words"])).toBe("One. two words.");
    expect(fitDescription(["A".repeat(150), "B".repeat(20), "Cc"])).toBe(`${"A".repeat(150)}. Cc.`);
    expect(fitDescription(["Ends with a question؟"])).toBe("Ends with a question؟");
  });
});

describe("share images", () => {
  it("an app with its image uses it in both languages; others keep tallaby.com's", () => {
    const meta = appsMetadata({ locale: "en", path: "/bosta", siteName: "Tallaby Apps", title: "t", description: "d", image: { url: "https://apps.tallaby.com/app-share/bosta.en.jpg", alt: "Bosta" } });
    expect(meta.openGraph?.images).toEqual([{ url: "https://apps.tallaby.com/app-share/bosta.en.jpg", alt: "Bosta", width: 1200, height: 630 }]);
    expect(meta.twitter?.images).toEqual(meta.openGraph?.images);
    const generic = appsMetadata({ locale: "en", path: "/all", siteName: "Tallaby Apps", title: "t", description: "d" });
    expect(generic.openGraph?.images).toEqual([{ url: `${SITE_URL}/og-image.jpg`, alt: "Tallaby Apps", width: 1200, height: 630 }]);
  });

  // Missing one? pnpm --filter marketing apps:share-images <slug>
  it("every listed image is on disk, in both languages", () => {
    for (const slug of shareImages.slugs) {
      for (const locale of ["ar", "en"]) {
        const { pathname } = new URL(appShareImage(slug, locale)!);
        expect(fs.existsSync(path.resolve(__dirname, "../../public", `.${pathname}`)), pathname).toBe(true);
      }
    }
    expect(appShareImage("not-an-app", "en")).toBeNull();
  });

  // A page without one still works (tallaby.com's image); this keeps a new manifest from shipping without its own.
  it("every app has its own share image", () => {
    const missing = SITE_APPS.filter(({ slug }) => !shareImages.slugs.includes(slug)).map(({ slug }) => slug);
    expect(missing, "run: pnpm --filter marketing apps:share-images <slug>").toEqual([]);
  });
});

describe("structured data", () => {
  it("an app is a SoftwareApplication with absolute addresses and no rating, review or price", () => {
    for (const [locale, words] of languages) {
      for (const app of SITE_APPS) {
        const data = roundTrip(
          appSchema({ app, locale, description: describeApp(locale, words, app.slug), categoryName: "Shipping", image: appShareImage(app.slug, locale) ?? "/app-logos/bosta.png" }),
        );
        expect(data).toMatchObject({
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          name: localize(app.name, locale),
          url: `https://apps.tallaby.com${locale === "en" ? "/en" : ""}/${app.slug}`,
          applicationCategory: "BusinessApplication",
          applicationSubCategory: "Shipping",
          operatingSystem: "Web",
          inLanguage: locale,
          publisher: { "@type": "Organization", "@id": `${SITE_URL}/#organization` },
        });
        expect(String(data.image)).toMatch(/^https:\/\/apps\.tallaby\.com\//);
        for (const key of ["aggregateRating", "review", "offers", "interactionStatistic", "price"]) expect(data, `${app.slug} ${key}`).not.toHaveProperty(key);
        if (app.kind === "integration") expect(data.about, app.slug).toBeTruthy();
        else expect(data, app.slug).not.toHaveProperty("about");
      }
    }
  });

  it("an integration names each company it connects to", () => {
    const data = roundTrip(appSchema({ app: findSiteApp("bosta")!, locale: "en", description: "d", categoryName: "Shipping", image: null }));
    expect(data.about).toEqual([{ "@type": "Organization", name: "Bosta" }]);
    expect(data).not.toHaveProperty("image");
  });

  it("the home page is the WebSite, searchable through /all?q=, and Tallaby", () => {
    const data = roundTrip(appsHomeSchema({ locale: "en", name: "Tallaby Apps", description: "d" }));
    const [organization, website] = data["@graph"] as Record<string, unknown>[];
    expect(organization).toMatchObject({ "@type": "Organization", "@id": `${SITE_URL}/#organization`, url: SITE_URL });
    expect(website).toMatchObject({
      "@type": "WebSite",
      name: "Tallaby Apps",
      url: "https://apps.tallaby.com/en",
      inLanguage: "en",
      publisher: { "@id": `${SITE_URL}/#organization` },
      potentialAction: { "@type": "SearchAction", target: { urlTemplate: "https://apps.tallaby.com/en/all?q={search_term_string}" }, "query-input": "required name=search_term_string" },
    });
  });

  it("a list page is a CollectionPage of its apps, in order", () => {
    const data = roundTrip(appsCollectionSchema({ locale: "ar", path: "/categories/shipping", name: "تطبيقات الشحن", description: "d", apps: [{ slug: "bosta", name: "بوسطة" }, { slug: "wassalha", name: "وصّلها" }] }));
    expect(data).toMatchObject({
      "@type": "CollectionPage",
      url: "https://apps.tallaby.com/categories/shipping",
      inLanguage: "ar",
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: 2,
        itemListElement: [
          { "@type": "ListItem", position: 1, url: "https://apps.tallaby.com/bosta", name: "بوسطة" },
          { "@type": "ListItem", position: 2, url: "https://apps.tallaby.com/wassalha", name: "وصّلها" },
        ],
      },
    });
  });
});

describe("hreflang and llms.txt", () => {
  it("names both languages and x-default (Arabic)", () => {
    expect(appsHreflang("/bosta")).toEqual({ ar: "https://apps.tallaby.com/bosta", en: "https://apps.tallaby.com/en/bosta", "x-default": "https://apps.tallaby.com/bosta" });
  });

  it("llms.txt lists every app once, under its category, with its Arabic name and no price", () => {
    const text = appsLlmsTxt({ description: en.apps.meta.description, categoryName: (category) => (en.apps.categories as Record<string, { name: string }>)[category]!.name });
    expect(text.startsWith("# Tallaby Apps")).toBe(true);
    for (const app of SITE_APPS) expect(text.split(`(https://apps.tallaby.com/en/${app.slug})`).length - 1, app.slug).toBe(1);
    expect(text).toContain("- [Bosta (بوسطة)](https://apps.tallaby.com/en/bosta): ");
    expect(text).not.toMatch(/\$|EGP|USD/);
  });
});
