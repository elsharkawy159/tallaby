import { COMPARE_PUBLIC, compareSlug, publicAlternatives, publicCompetitors } from "./compare.lib";
import { FEATURE_PAGES, INTEGRATION_PAGES } from "./detail-pages.lib";
import { INDUSTRIES } from "./industries.lib";
import { PRODUCT_PAGES } from "./product-pages.lib";
import { SOLUTIONS } from "./solutions.lib";
import { TOOL_SLUGS } from "./tools.lib";

/** The content pages for the sitemap. Compare and alternatives pages join only when they're switched public (per competitor). */
export function contentPagePaths(comparePublic: boolean = COMPARE_PUBLIC): string[] {
  return [
    "/integrations",
    "/industries",
    "/solutions",
    "/features",
    "/tools",
    ...FEATURE_PAGES.map((page) => `/features/${page.slug}`),
    ...PRODUCT_PAGES.map((page) => `/features/${page.slug}`),
    ...INTEGRATION_PAGES.map((page) => `/integrations/${page.slug}`),
    ...TOOL_SLUGS.map((slug) => `/tools/${slug}`),
    ...INDUSTRIES.map((industry) => `/industries/${industry.slug}`),
    ...SOLUTIONS.map((solution) => `/solutions/${solution.slug}`),
    ...comparePaths(comparePublic),
  ];
}

/** /compare, each released comparison and each public alternatives page; nothing while none is public. */
function comparePaths(comparePublic: boolean): string[] {
  const open = publicCompetitors(comparePublic);
  const alternatives = publicAlternatives(comparePublic);
  if (!open.length && !alternatives.length) return [];
  return [
    "/compare",
    ...open.map((competitor) => `/compare/${compareSlug(competitor)}`),
    ...(alternatives.length ? ["/alternatives"] : []),
    ...alternatives.map((competitor) => `/alternatives/${competitor.id}`),
  ];
}
