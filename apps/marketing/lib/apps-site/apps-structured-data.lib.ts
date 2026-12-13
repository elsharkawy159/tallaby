import { localize, type AppManifest } from "@workspace/apps";
import { appsOrigin } from "@workspace/lib/storefront/platform-hosts";
import { SITE_URL, SOCIAL_LINKS } from "@/lib/marketing/site.lib";
import { organizationReference } from "@/lib/marketing/structured-data.lib";
import { appPath, appsUrl } from "./apps-urls.lib";

/**
 * schema.org data for apps.tallaby.com. Only what the page shows: never a
 * rating, a review, an install count, a price or an offer (owner: no prices on
 * the site, no made-up ratings).
 */

const CONTEXT = "https://schema.org";

/** The app store in one language, as other nodes name it. */
const websiteId = (locale: string): string => `${appsUrl(locale, "/")}/#website`;

/** The same Organization as tallaby.com's pages (one @id), so all of them describe one company. */
const organization = () => organizationReference();

/** The home page: Tallaby, and this site with its search (/all reads ?q=). */
export function appsHomeSchema({ locale, name, description }: { locale: string; name: string; description: string }) {
  return {
    "@context": CONTEXT,
    "@graph": [
      { ...organization(), url: SITE_URL, sameAs: Object.values(SOCIAL_LINKS).map(({ href }) => href) },
      {
        "@type": "WebSite",
        "@id": websiteId(locale),
        name,
        url: appsUrl(locale, "/"),
        description,
        inLanguage: locale,
        publisher: { "@id": organization()["@id"] },
        potentialAction: {
          "@type": "SearchAction",
          target: { "@type": "EntryPoint", urlTemplate: `${appsUrl(locale, "/all")}?q={search_term_string}` },
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };
}

/** /all and a category page: the page and the apps it lists, in its order. */
export function appsCollectionSchema({
  locale,
  path,
  name,
  description,
  apps,
}: {
  locale: string;
  path: string;
  name: string;
  description: string;
  apps: readonly { slug: string; name: string }[];
}) {
  const url = appsUrl(locale, path);
  return {
    "@context": CONTEXT,
    "@type": "CollectionPage",
    "@id": url,
    name,
    description,
    url,
    inLanguage: locale,
    isPartOf: { "@type": "WebSite", "@id": websiteId(locale), url: appsUrl(locale, "/") },
    publisher: organization(),
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: apps.length,
      itemListElement: apps.map((app, index) => ({ "@type": "ListItem", position: index + 1, url: appsUrl(locale, appPath(app.slug)), name: app.name })),
    },
  };
}

/** An absolute address on this site for a path from a manifest ("/app-logos/bosta.png"); full URLs stay as they are. */
const absolute = (src: string): string => (/^https?:\/\//.test(src) ? src : `${appsOrigin()}${src.startsWith("/") ? "" : "/"}${src}`);

/**
 * One app. Tallaby makes and publishes every app here; an integration is also
 * `about` the company it connects to (its manifest `vendor`, "Meta · Google"
 * naming several).
 */
export function appSchema({
  app,
  locale,
  description,
  categoryName,
  image,
}: {
  app: Pick<AppManifest, "slug" | "kind" | "name" | "vendor" | "highlights" | "screenshots">;
  locale: string;
  description: string;
  categoryName: string;
  image: string | null;
}) {
  const url = appsUrl(locale, appPath(app.slug));
  const vendors = localize(app.vendor, locale)
    .split("·")
    .map((name) => name.trim())
    .filter(Boolean);
  return {
    "@context": CONTEXT,
    "@type": "SoftwareApplication",
    "@id": `${url}#app`,
    name: localize(app.name, locale),
    description,
    url,
    mainEntityOfPage: url,
    ...(image ? { image: absolute(image) } : {}),
    applicationCategory: "BusinessApplication",
    applicationSubCategory: categoryName,
    operatingSystem: "Web",
    inLanguage: locale,
    author: organization(),
    publisher: organization(),
    isPartOf: { "@type": "WebSite", "@id": websiteId(locale), url: appsUrl(locale, "/") },
    ...(app.highlights.length ? { featureList: app.highlights.map((line) => localize(line, locale)) } : {}),
    ...(app.screenshots.length ? { screenshot: app.screenshots.map(({ src }) => absolute(src)) } : {}),
    ...(app.kind === "integration" && vendors.length ? { about: vendors.map((name) => ({ "@type": "Organization", name })) } : {}),
  };
}
