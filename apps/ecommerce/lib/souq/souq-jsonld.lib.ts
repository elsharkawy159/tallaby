/**
 * Structured data of Tallaby Souq (F-118g B3; spec §9, audit H7). Pure.
 * `WebSite` + `SearchAction` and `Organization` on home, `BreadcrumbList` on
 * category, store and product pages, `ItemList` of the visible cards on
 * listings (Souq product page URLs only). Never `Product` or `Offer`: the
 * store's own page carries those (D3). Rendered by `components/seo/json-ld.tsx`,
 * which escapes `<`.
 */

import { souqOrigin } from "@workspace/lib/storefront/platform-hosts";
import { souqHref, type SouqLocale } from "./souq-links.lib";
import { SOUQ_SITE_NAME } from "./souq-meta.lib";

type JsonLd = Record<string, unknown>;

const CONTEXT = "https://schema.org";

/** A Souq path (`/c/x`, `/en/c/x`) made absolute on the Souq origin; absolute URLs pass through. */
export function souqAbsolute(href: string, origin: string = souqOrigin()): string {
  return /^https?:\/\//i.test(href) ? href : `${origin}${href.startsWith("/") ? href : `/${href}`}`;
}

/** The Souq site and its search (`/search?q=`), in the page's language. */
export function souqWebsiteJsonLd(locale: SouqLocale, origin: string = souqOrigin()): JsonLd {
  return {
    "@context": CONTEXT,
    "@type": "WebSite",
    "@id": `${origin}/#website`,
    name: SOUQ_SITE_NAME[locale],
    alternateName: SOUQ_SITE_NAME[locale === "ar" ? "en" : "ar"],
    url: souqAbsolute(souqHref(locale, "/"), origin),
    inLanguage: locale,
    publisher: { "@id": `${origin}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${souqAbsolute(souqHref(locale, "/search"), origin)}?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

/** Souq as an organization (part of Tallaby / طلبي). */
export function souqOrganizationJsonLd(locale: SouqLocale, origin: string = souqOrigin()): JsonLd {
  return {
    "@context": CONTEXT,
    "@type": "Organization",
    "@id": `${origin}/#organization`,
    name: SOUQ_SITE_NAME[locale],
    alternateName: SOUQ_SITE_NAME[locale === "ar" ? "en" : "ar"],
    url: `${origin}/`,
    logo: `${origin}/logo-primary.png`,
    parentOrganization: { "@type": "Organization", name: locale === "ar" ? "طلبي" : "Tallaby" },
  };
}

/**
 * The breadcrumb trail. An item with no href (the current page) gets no
 * `item`, which Google allows for the last one.
 */
export function souqBreadcrumbJsonLd(
  items: { label: string; href: string | null }[],
  origin: string = souqOrigin(),
): JsonLd {
  return {
    "@context": CONTEXT,
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.label,
      ...(item.href && { item: souqAbsolute(item.href, origin) }),
    })),
  };
}

/** The cards shown on a listing page, as Souq product page URLs (no Product data). */
export function souqItemListJsonLd(hrefs: string[], origin: string = souqOrigin()): JsonLd {
  return {
    "@context": CONTEXT,
    "@type": "ItemList",
    numberOfItems: hrefs.length,
    itemListElement: hrefs.map((href, i) => ({ "@type": "ListItem", position: i + 1, url: souqAbsolute(href, origin) })),
  };
}
