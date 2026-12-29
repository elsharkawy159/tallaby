import type { Metadata } from "next";
import { freelancerImageUrl, type ServiceState, type TalentCategory } from "@workspace/lib/freelancers";
import { talentOrigin } from "@workspace/lib/storefront/platform-hosts";
import { localePath, type AppLocale } from "@/i18n/routing";

/** The public lists and pages (ROADMAP.md F-189): addresses, filters and what search engines get. Pure. */

const NOT_SHOWN: ServiceState[] = ["in_review", "rejected", "hidden"];

/** Others can see this service, as long as its freelancer isn't paused. */
export const isShown = ({ state, isVisible }: { state: ServiceState; isVisible: boolean }) => isVisible && !NOT_SHOWN.includes(state);

/** A list's filters live in the address. `category` is an address part, not a key. */
export type ListFilters = { q: string; category: string; sort: "top" | "new"; page: number };
export type SearchParams = Record<string, string | string[] | undefined>;

export function parseListFilters(params: SearchParams): ListFilters {
  const read = (key: string) => {
    const value = params[key];
    return (Array.isArray(value) ? value[0] : value) ?? "";
  };
  const category = read("category");
  return {
    q: read("q").trim().slice(0, 100),
    category: /^[a-z0-9-]{1,60}$/.test(category) ? category : "",
    sort: read("sort") === "new" ? "new" : "top",
    page: /^\d{1,3}$/.test(read("page")) ? Math.max(1, Number(read("page"))) : 1,
  };
}

export function listHref(path: string, { q, category, sort, page }: Partial<ListFilters>): string {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (category) params.set("category", category);
  if (sort === "new") params.set("sort", sort);
  if (page && page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

/** The plain list. A searched, sorted or longer one is the same page to a search engine. */
export const isPlainList = ({ q, category, sort, page }: ListFilters) => !q && !category && sort === "top" && page === 1;

/** How many services a category's own page needs before search engines are sent there. */
const INDEXED_CATEGORY_MIN = 3;

/** Services by category, a main one with its subcategories'. */
export function categoryTotals(categories: TalentCategory[], counts: Partial<Record<string, number>>): Record<string, number> {
  return Object.fromEntries(
    categories.map(({ key }) => [key, categories.filter((one) => one.key === key || one.parentKey === key).reduce((sum, one) => sum + (counts[one.key] ?? 0), 0)]),
  );
}

export const isIndexedCategory = (total: number | undefined) => (total ?? 0) >= INDEXED_CATEGORY_MIN;

const url = (path: string, locale: AppLocale) => `${talentOrigin()}${encodeURI(localePath(path, locale))}`;

/** The page in each language, for hreflang and the sitemap. */
export const pageLanguages = (path: string) => ({ ar: url(path, "ar"), en: url(path, "en"), "x-default": url(path, "ar") });

/** The start of a text on one line, for a description. */
export function excerpt(text: string, max = 155): string {
  const line = text.replace(/\s+/g, " ").trim();
  if (line.length <= max) return line;
  const cut = line.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 30)).trimEnd()}…`;
}

export function publicMetadata({ path, locale, title, description, index, image }: { path: string; locale: AppLocale; title: string; description: string; index: boolean; /** A stored picture; the landing page's image without one. */ image?: string | null }): Metadata {
  const languages = pageLanguages(path);
  const picture = freelancerImageUrl(image ?? null) ?? `${talentOrigin()}/join/share.${locale}.png`;
  return {
    title,
    description,
    robots: { index, follow: true },
    alternates: { canonical: languages[locale], languages },
    openGraph: { type: "website", url: languages[locale], title, description, images: [picture], locale: locale === "ar" ? "ar_EG" : "en_US" },
    twitter: { card: "summary_large_image", title, description, images: [picture] },
  };
}

/** JSON for a script tag. `<` is escaped, so a text can't close the tag. */
export const jsonLd = (data: object) => JSON.stringify(data).replace(/</g, "\\u003c");
