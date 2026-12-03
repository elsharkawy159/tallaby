import type { Metadata } from "next";
import { usedCategories } from "@workspace/apps";
import { appsOrigin } from "@workspace/lib/storefront/platform-hosts";
import { routing } from "@/i18n/routing";
import { serializeMarketingSitemap } from "@/lib/marketing/sitemap.lib";
import { SITE_URL, SOCIAL_LINKS } from "@/lib/marketing/site.lib";
import { serializeRobots } from "@/lib/sitemap/robots.lib";
import { SITE_APPS } from "./apps-catalog";
import { appPath, appsHreflang, appsUrl, categoryPath } from "./apps-urls.lib";

/** What search engines and link previews read on apps.tallaby.com. */

/** Title, description, canonical, hreflang and share data. */
export function appsMetadata({
  locale,
  path,
  siteName,
  title,
  description,
}: {
  locale: string;
  path: string;
  siteName: string;
  title: string;
  description: string;
}): Metadata {
  const url = appsUrl(locale, path);
  const images = [{ url: `${SITE_URL}/og-image.jpg`, width: 1200, height: 630, alt: siteName }];
  return {
    // The home page's title is complete as it is.
    title: path === "/" ? { absolute: `${title} | ${siteName}` } : title,
    description,
    alternates: { canonical: url, languages: appsHreflang(path) },
    openGraph: {
      type: "website",
      siteName,
      locale: locale === "ar" ? "ar_EG" : "en_US",
      alternateLocale: locale === "ar" ? "en_US" : "ar_EG",
      url,
      title,
      description,
      images,
    },
    twitter: { card: "summary_large_image", site: SOCIAL_LINKS.x.handle, title, description, images },
  };
}

/** /sitemap.xml: the home, the list, every category and every app, one row per language. No dates: an app has none. */
export function appsSitemap(): string {
  const paths = ["/", "/all", ...usedCategories().map(categoryPath), ...SITE_APPS.map(({ slug }) => appPath(slug))];
  return serializeMarketingSitemap(
    paths.flatMap((path) => routing.locales.map((locale) => ({ url: appsUrl(locale, path), alternates: { languages: appsHreflang(path) } }))),
  );
}

/** /robots.txt: everything here is public. */
export function appsRobots(): string {
  const origin = appsOrigin();
  return serializeRobots({ rules: { userAgent: "*", allow: "/", disallow: "/api/" }, host: origin, sitemap: `${origin}/sitemap.xml` });
}
