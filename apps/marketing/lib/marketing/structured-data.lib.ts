/**
 * schema.org data for the tallaby.com pages. Only facts shown on the site:
 * never add ratings, reviews or user counts here unless they are real and
 * visible on the page.
 */
import { FREE_ORDER_FEE_PIASTRES, BASIC_MONTHLY_PIASTRES, PRO_MONTHLY_PIASTRES } from "@workspace/lib/billing";
import { fillPriceTokens, stripBidiIsolates } from "./pricing.lib";
import { CONTACT, SITE_URL, SOCIAL_LINKS } from "./site.lib";

const ORGANIZATION_ID = `${SITE_URL}/#organization`;
const WEBSITE_ID = `${SITE_URL}/#website`;
const BRAND = { name: "Tallaby", alternateName: "طلبي" };
const LOGO_URL = `${SITE_URL}/logo-mark.png`;

/**
 * The Organization as another node names it (a blog post's publisher): the
 * same @id and names as `siteGraph`, so both describe one entity.
 */
export function organizationReference() {
  return { "@type": "Organization", "@id": ORGANIZATION_ID, ...BRAND, logo: { "@type": "ImageObject", url: LOGO_URL } };
}

/**
 * Organization and WebSite for every marketing page. `description` and
 * `knowsAbout` come from the page's language (`site.schema` messages). No
 * founder or founding date: the repo states neither.
 */
export function siteGraph({ description, knowsAbout }: { description: string; knowsAbout: readonly string[] }) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": ORGANIZATION_ID,
        ...BRAND,
        url: SITE_URL,
        logo: LOGO_URL,
        description,
        // Based in Cairo (the About page), serving sellers anywhere.
        address: { "@type": "PostalAddress", addressLocality: "Cairo", addressCountry: "EG" },
        areaServed: "Worldwide",
        knowsAbout: [...knowsAbout],
        sameAs: Object.values(SOCIAL_LINKS).map((s) => s.href),
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "customer support",
          email: CONTACT.email,
          telephone: CONTACT.phoneTel,
          availableLanguage: ["ar", "en"],
        },
      },
      {
        "@type": "WebSite",
        "@id": WEBSITE_ID,
        ...BRAND,
        url: SITE_URL,
        inLanguage: ["ar", "en"],
        publisher: { "@id": ORGANIZATION_ID },
      },
    ],
  };
}

/** An EGP price as schema.org text: "2", "499" (from integer piastres). */
const egpPrice = (piastres: number) => (piastres % 100 === 0 ? String(piastres / 100) : (piastres / 100).toFixed(2));

/**
 * The product itself, for the home and pricing pages. The three plans in EGP,
 * the only currency sellers are billed in (`@workspace/lib/billing`, owner
 * 2026-12-22): Free is 0 a month plus a fee per order, Basic and Pro a monthly
 * price and no order fee.
 */
export function softwareApplicationSchema({ url, description, inLanguage }: { url: string; description: string; inLanguage: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    ...BRAND,
    url,
    description,
    inLanguage,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    publisher: { "@id": ORGANIZATION_ID },
    offers: [
      {
        "@type": "Offer",
        name: "Free",
        price: "0",
        priceCurrency: "EGP",
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: egpPrice(FREE_ORDER_FEE_PIASTRES),
          priceCurrency: "EGP",
          referenceQuantity: { "@type": "QuantitativeValue", value: 1, unitText: "order" },
        },
      },
      monthlyOffer("Plus", BASIC_MONTHLY_PIASTRES),
      monthlyOffer("Pro", PRO_MONTHLY_PIASTRES),
    ],
  };
}

/** A paid plan's monthly offer in EGP, with no order fee. */
function monthlyOffer(name: string, piastres: number) {
  return {
    "@type": "Offer",
    name,
    price: egpPrice(piastres),
    priceCurrency: "EGP",
    priceSpecification: {
      "@type": "UnitPriceSpecification",
      price: egpPrice(piastres),
      priceCurrency: "EGP",
      billingDuration: "P1M",
    },
  };
}

/**
 * FAQPage data from the same strings the accordion shows; price tokens are
 * filled with `prices` (one currency, EGP), bidi isolates removed.
 */
export function faqSchema(items: readonly { q: string; a: string }[], prices: Record<string, string> = {}) {
  const plain = (text: string) => stripBidiIsolates(fillPriceTokens(text, prices));
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: plain(item.q),
      acceptedAnswer: { "@type": "Answer", text: plain(item.a) },
    })),
  };
}

/** A docs page (docs.tallaby.com), written and published by Tallaby. */
export function techArticleSchema({
  url,
  headline,
  description,
  inLanguage,
  dateModified,
  section,
  keywords,
}: {
  url: string;
  headline: string;
  description: string;
  inLanguage: string;
  dateModified: string;
  section: string;
  keywords?: readonly string[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline,
    description,
    url,
    mainEntityOfPage: url,
    inLanguage,
    dateModified,
    articleSection: section,
    ...(keywords && { keywords: [...keywords] }),
    author: organizationReference(),
    publisher: organizationReference(),
  };
}

/** docs.tallaby.com itself, on its home page: a site of the same organization, about Tallaby. */
export function docsWebsiteSchema({ url, name, description, inLanguage }: { url: string; name: string; description: string; inLanguage: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name,
    description,
    url,
    inLanguage,
    about: organizationReference(),
    publisher: organizationReference(),
  };
}

export function breadcrumbSchema(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

/** JSON for a `<script type="application/ld+json">`: `<` escaped so text can never close the tag. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
