import type { Metadata } from "next";
import { themesOrigin } from "@workspace/lib/storefront/platform-hosts";
import { routing } from "@/i18n/routing";
import { serializeMarketingSitemap } from "@/lib/marketing/sitemap.lib";
import { SITE_URL, SOCIAL_LINKS } from "@/lib/marketing/site.lib";
import { serializeRobots } from "@/lib/sitemap/robots.lib";
import { collectionPath, themeCollections } from "./theme-collections";
import { themesHreflang, themesUrl } from "./themes-urls.lib";
import type { ThemeListItem } from "./themes.types";

/** What search engines and link previews read on themes.tallaby.com. */

/** The top of the theme's desktop screenshot, 1200×630 (scripts/theme-share-images.mjs). */
export const themeShareImage = (key: string): string => `${themesOrigin()}/theme-share/${key}.jpg`;

/** The department's title limit, " | {siteName}" included. */
export const THEMES_TITLE_MAX = 62;

type ThemeTitleT = (key: "theme.metaTitle" | "theme.metaTitleTrade", values: Record<string, string>) => string;

/** A theme page's title before the layout adds " | {siteName}": the theme and its trade when the whole title fits, "{name} theme" when it would not. */
export function themePageTitle({ name, trade, siteName, t }: { name: string; trade?: string | undefined; siteName: string; t: ThemeTitleT }): string {
  const plain = t("theme.metaTitle", { name });
  if (!trade) return plain;
  const full = t("theme.metaTitleTrade", { name, trade });
  return `${full} | ${siteName}`.length <= THEMES_TITLE_MAX ? full : plain;
}

/** Title, description, canonical, hreflang and share data. `theme`: the theme the page shows; its picture is the share image. */
export function themesMetadata({
  locale,
  path,
  siteName,
  title,
  description,
  theme,
}: {
  locale: string;
  path: string;
  siteName: string;
  title: string;
  description: string;
  theme?: Pick<ThemeListItem, "id" | "name">;
}): Metadata {
  const url = themesUrl(locale, path);
  const images = [{ url: theme ? themeShareImage(theme.id) : `${SITE_URL}/og-image.jpg`, width: 1200, height: 630, alt: theme?.name ?? siteName }];
  return {
    // The home page's title is complete as it is.
    title: path === "/" ? { absolute: `${title} | ${siteName}` } : title,
    description,
    alternates: { canonical: url, languages: themesHreflang(path) },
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

/** /sitemap.xml: the home, the list, every theme and every collection, one row per language. No dates: a theme has none. */
export function themesSitemap(themes: readonly ThemeListItem[]): string {
  const paths = ["/", "/themes", ...themes.map(({ id }) => `/themes/${id}`), ...themeCollections(themes).map(({ id }) => collectionPath(id))];
  return serializeMarketingSitemap(
    paths.flatMap((path) => routing.locales.map((locale) => ({ url: themesUrl(locale, path), alternates: { languages: themesHreflang(path) } }))),
  );
}

/** /robots.txt: everything here is public. */
export function themesRobots(): string {
  const origin = themesOrigin();
  return serializeRobots({ rules: { userAgent: "*", allow: "/", disallow: "/api/" }, host: origin, sitemap: `${origin}/sitemap.xml` });
}
