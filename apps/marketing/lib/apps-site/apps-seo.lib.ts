import type { Metadata } from "next";
import { localize, usedCategories, type AppCategory, type AppManifest } from "@workspace/apps";
import { appsOrigin, docsOrigin } from "@workspace/lib/storefront/platform-hosts";
import { routing } from "@/i18n/routing";
import { serializeMarketingSitemap } from "@/lib/marketing/sitemap.lib";
import { SITE_URL, SOCIAL_LINKS } from "@/lib/marketing/site.lib";
import { serializeRobots } from "@/lib/sitemap/robots.lib";
import shareImages from "./app-share-images.generated.json";
import { SITE_APPS } from "./apps-catalog";
import { appPath, appsHreflang, appsUrl, categoryPath } from "./apps-urls.lib";

/** What search engines and link previews read on apps.tallaby.com. */

/** The department's title limit, " | {siteName}" included. */
export const APPS_TITLE_MAX = 62;

/** An app page's title before the layout adds " | {siteName}": the full "{name} for your online store" when the whole title fits, the app's name alone when it would not. */
export function appPageTitle({ full, name, siteName }: { full: string; name: string; siteName: string }): string {
  return `${full} | ${siteName}`.length <= APPS_TITLE_MAX ? full : name;
}

/** A meta description's length: long enough to say what the page is, short enough not to be cut. */
export const APPS_DESCRIPTION_MIN = 110;
export const APPS_DESCRIPTION_MAX = 160;

const sentence = (text: string): string => {
  const trimmed = text.trim();
  return /[.!?؟…]$/.test(trimmed) ? trimmed : `${trimmed}.`;
};

/** The sentences in order, each one kept only while the whole stays within `max`; the first always. */
export function fitDescription(sentences: readonly string[], max = APPS_DESCRIPTION_MAX): string {
  const [first = "", ...rest] = sentences.filter((text) => text.trim()).map(sentence);
  return rest.reduce((text, next) => (`${text} ${next}`.length <= max ? `${text} ${next}` : text), first);
}

/**
 * An app page's description, from its manifest: the summary, who makes it,
 * what you get, its category. No prices and no promises.
 */
export function appMetaDescription({
  app,
  locale,
  maker,
  categoryText,
  closing,
}: {
  app: Pick<AppManifest, "summary" | "highlights">;
  locale: string;
  /** "Connects your Tallaby store to {vendor}." or "An app by Tallaby for your online store." */
  maker: string;
  categoryText: string;
  closing: string;
}): string {
  return fitDescription([localize(app.summary, locale), maker, ...app.highlights.map((line) => localize(line, locale)), categoryText, closing]);
}

/** A category page's description: what the category is for, then the names of its apps, as many as fit. */
export function categoryMetaDescription({
  locale,
  text,
  names,
  intro,
  closing,
}: {
  locale: string;
  text: string;
  names: readonly string[];
  /** "Apps here: {apps}." */
  intro: (apps: string) => string;
  closing: string;
}): string {
  const separator = locale === "ar" ? "، " : ", ";
  let best = fitDescription([text, closing]);
  for (let count = 1; count <= names.length; count++) {
    const listed = intro(names.slice(0, count).join(separator));
    if (`${sentence(text)} ${sentence(listed)}`.length > APPS_DESCRIPTION_MAX) break;
    best = fitDescription([text, listed, closing]);
  }
  return best;
}

/** One category's apps, the ones a seller can add first, in the App Center's order. */
export function categoryApps(category: AppCategory): AppManifest[] {
  const apps = SITE_APPS.filter((app) => app.category === category);
  const waiting = (app: AppManifest) => app.status === "coming_soon" || app.installMode === "request";
  return [...apps.filter((app) => !waiting(app)), ...apps.filter(waiting)];
}

/** The app's own 1200×630 share image in this language (scripts/app-share-images.ts), or null while it has none. */
export function appShareImage(slug: string, locale: string): string | null {
  return (shareImages.slugs as readonly string[]).includes(slug) ? `${appsOrigin()}/app-share/${slug}.${locale}.jpg` : null;
}

/** Title, description, canonical, hreflang and share data. `image`: the page's own share image; else tallaby.com's. */
export function appsMetadata({
  locale,
  path,
  siteName,
  title,
  description,
  image,
}: {
  locale: string;
  path: string;
  siteName: string;
  title: string;
  description: string;
  image?: { url: string; alt: string } | null;
}): Metadata {
  const url = appsUrl(locale, path);
  const images = [{ ...(image ?? { url: `${SITE_URL}/og-image.jpg`, alt: siteName }), width: 1200, height: 630 }];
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

/**
 * /llms.txt: every app, by category, in English with its Arabic name, for AI
 * assistants. No prices: the dashboard shows an app's cost.
 */
export function appsLlmsTxt({ description, categoryName }: { description: string; categoryName: (category: AppCategory) => string }): string {
  const lines = [
    "# Tallaby Apps (تطبيقات طلبي)",
    "",
    `> ${description}`,
    "",
    `The apps and integrations a store on Tallaby (طلبي) can add. Each app's page is in English at ${appsUrl("en", "/")}/<app> and in Arabic at ${appsOrigin()}/<app>. A seller adds an app from the Tallaby dashboard, which also shows its cost.`,
    "",
    `- [All apps](${appsUrl("en", "/all")})`,
    `- [Tallaby help pages](${docsOrigin()}/llms.txt): how to set up each app`,
    `- [About Tallaby](${SITE_URL}/llms.txt)`,
  ];
  for (const category of usedCategories()) {
    lines.push("", `## [${categoryName(category)}](${appsUrl("en", categoryPath(category))})`, "");
    for (const app of categoryApps(category)) {
      const [en, ar] = [localize(app.name, "en"), localize(app.name, "ar")];
      lines.push(`- [${en}${ar === en ? "" : ` (${ar})`}](${appsUrl("en", appPath(app.slug))}): ${sentence(localize(app.summary, "en"))}`);
    }
  }
  return `${lines.join("\n")}\n`;
}

/** /robots.txt: everything here is public. */
export function appsRobots(): string {
  const origin = appsOrigin();
  return serializeRobots({ rules: { userAgent: "*", allow: "/", disallow: "/api/" }, host: origin, sitemap: `${origin}/sitemap.xml` });
}
