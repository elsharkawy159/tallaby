import { talentOrigin } from "@workspace/lib/storefront/platform-hosts";
import { docsUrl } from "@/lib/docs/docs-urls.lib";
import { alternativesLinkTargets, isAlternativesHubPublic, isCompareHubPublic } from "@/lib/marketing/compare.lib";
import { sisterSiteHome } from "@/lib/marketing/sister-sites.lib";

/** A link's label is `footerNav.links.<key>`, or the competitor's own name in the compare column. */
export type FooterLink = { href: string } & ({ key: string } | { competitorId: string });
export type FooterColumn = { id: string; links: FooterLink[] };

/**
 * The site footer's link columns (owner, 2027-01-01: a full footer, with every
 * page a seller or Google should reach from anywhere). Only pages that answer
 * 200 and are in the sitemap: the compare column holds public pages only, and a
 * gated one joins by itself when it goes public. Absolute addresses are other
 * Tallaby sites. Cookie settings is a button, so the footer adds it itself.
 */
export function footerColumns(locale: string, now: number): FooterColumn[] {
  const columns: FooterColumn[] = [
    {
      id: "product",
      links: [
        { href: "/features", key: "allFeatures" },
        { href: "/features/ai-online-store", key: "ai" },
        { href: "/features/store-design", key: "storeDesign" },
        { href: "/features/order-management", key: "orders" },
        { href: "/features/online-payments", key: "payments" },
        { href: "/features/shipping", key: "shipping" },
        { href: "/features/store-app", key: "storeApp" },
        { href: "/pricing", key: "pricing" },
      ],
    },
    {
      id: "ecosystem",
      links: [
        { href: "/ecosystem", key: "allProducts" },
        { href: "/themes", key: "themes" },
        { href: sisterSiteHome("apps", locale), key: "apps" },
        { href: "/integrations", key: "integrations" },
        { href: "/integrations/paymob", key: "paymob" },
        { href: "/integrations/kashier", key: "kashier" },
        { href: "/integrations/bosta", key: "bosta" },
        { href: "/integrations/meta-pixel", key: "metaPixel" },
      ],
    },
    {
      id: "resources",
      links: [
        { href: docsUrl(locale, "/"), key: "docs" },
        { href: "/blog", key: "blog" },
        { href: "/changelog", key: "changelog" },
        { href: "/tools/store-cost-calculator", key: "costCalculator" },
        { href: "/tools/profit-margin-calculator", key: "profitCalculator" },
        { href: "/faq", key: "faq" },
      ],
    },
    {
      id: "solutions",
      links: [
        { href: "/industries/clothing-store", key: "clothing" },
        { href: "/industries/beauty-store", key: "beauty" },
        { href: "/industries/perfume-store", key: "perfume" },
        { href: "/industries/electronics-store", key: "electronics" },
        { href: "/industries/home-furniture-store", key: "furniture" },
        { href: "/industries/jewelry-accessories-store", key: "jewelry" },
        { href: "/industries/food-store", key: "food" },
        { href: "/industries", key: "allIndustries" },
      ],
    },
    {
      id: "guides",
      links: [
        { href: "/solutions/create-online-store", key: "createStore" },
        { href: "/solutions/online-store-egypt", key: "storeEgypt" },
        { href: "/solutions/free-online-store", key: "freeStore" },
        { href: "/solutions/cash-on-delivery-store", key: "codStore" },
        { href: "/blog/best-ecommerce-platforms-egypt", key: "bestPlatforms" },
        { href: "/blog/dms-to-store", key: "dmsToStore" },
        { href: "/blog/reduce-refused-deliveries", key: "refusedDeliveries" },
        { href: "/solutions", key: "allSolutions" },
      ],
    },
    {
      id: "compare",
      links: [
        ...(isAlternativesHubPublic(undefined, now) ? alternativesLinkTargets(now).map(({ id }) => ({ href: `/alternatives/${id}`, competitorId: id })) : []),
        ...(isCompareHubPublic(undefined, now) ? [{ href: "/compare", key: "allPlatforms" }] : []),
      ],
    },
    {
      id: "company",
      links: [
        { href: "/about", key: "about" },
        { href: "/careers", key: "careers" },
        { href: "/affiliates", key: "affiliates" },
        { href: `${talentOrigin()}${locale === "ar" ? "" : `/${locale}`}/join`, key: "freelancers" },
        { href: "/contact", key: "contact" },
      ],
    },
    {
      id: "legal",
      links: [
        { href: "/terms", key: "terms" },
        { href: "/privacy", key: "privacy" },
        { href: "/refund-policy", key: "refund" },
        { href: "/delete-account", key: "deleteAccount" },
      ],
    },
  ];
  return columns.filter((column) => column.links.length > 0);
}
