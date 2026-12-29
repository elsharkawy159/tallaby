import type { Metadata } from "next";
import { FREELANCER_CURRENCIES, FREELANCER_LANGUAGES, freelancerImageUrl, type FreelancerCurrency, type ServiceState, type TalentCategory } from "@workspace/lib/freelancers";
import { talentOrigin } from "@workspace/lib/storefront/platform-hosts";
import { localePath, type AppLocale } from "@/i18n/routing";

/** The public lists and pages (ROADMAP.md F-189): addresses, filters and what search engines get. Pure. */

const NOT_SHOWN: ServiceState[] = ["in_review", "rejected", "hidden"];

/** Others can see this service, as long as its freelancer isn't paused. */
export const isShown = ({ state, isVisible }: { state: ServiceState; isVisible: boolean }) => isVisible && !NOT_SHOWN.includes(state);

/** A list's filters live in the address. `category` is an address part, not a key. */
export type ListFilters = {
  q: string;
  category: string;
  sort: "top" | "new";
  page: number;
  /** Services: the most to pay in `currency`, and delivery within so many days. 0 is any. */
  price: number;
  currency: FreelancerCurrency;
  days: number;
  /** At least so many stars. 0 is any. */
  stars: number;
  /** People. */
  language: string;
  country: string;
  available: boolean;
};
export const DELIVERY_CHOICES = [3, 7, 14, 30];
export const MAX_PRICE = 9_999_999;
const DEFAULT_CURRENCY: FreelancerCurrency = "EGP";
const PRICE = /^\d{1,7}$/;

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
    price: PRICE.test(read("price")) ? Number(read("price")) : 0,
    currency: FREELANCER_CURRENCIES.find((code) => code === read("currency")) ?? DEFAULT_CURRENCY,
    days: DELIVERY_CHOICES.find((days) => String(days) === read("days")) ?? 0,
    stars: read("stars") === "4" ? 4 : 0,
    language: FREELANCER_LANGUAGES.find((code) => code === read("language")) ?? "",
    country: /^[A-Z]{2}$/.test(read("country")) ? read("country") : "",
    available: read("available") === "1",
  };
}

export function listHref(path: string, { q, category, sort, page, price, currency, days, stars, language, country, available }: Partial<ListFilters>): string {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (category) params.set("category", category);
  if (sort === "new") params.set("sort", sort);
  if (price) params.set("price", String(price));
  if (price && currency && currency !== DEFAULT_CURRENCY) params.set("currency", currency);
  if (days) params.set("days", String(days));
  if (stars) params.set("stars", String(stars));
  if (language) params.set("language", language);
  if (country) params.set("country", country);
  if (available) params.set("available", "1");
  if (page && page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

/** How many of a list's own filters are on, beside the search and the category. */
export const countFilters = ({ price, days, stars, language, country, available }: ListFilters, list: "services" | "people") => (list === "services" ? [price, days, stars] : [stars, language, country, available]).filter(Boolean).length;

/** Something narrows the list, so an empty one isn't an empty site. */
export const hasFilters = (filters: ListFilters) => Boolean(filters.q || filters.category) || countFilters(filters, "services") + countFilters(filters, "people") > 0;

/** The plain list. A searched, sorted or longer one is the same page to a search engine. */
export const isPlainList = (filters: ListFilters) => !hasFilters(filters) && filters.sort === "top" && filters.page === 1;

/** How many services a category's own page needs before search engines are sent there. */
const INDEXED_CATEGORY_MIN = 3;

/** Services by category, a main one with its subcategories'. */
export function categoryTotals(categories: TalentCategory[], counts: Partial<Record<string, number>>): Record<string, number> {
  return Object.fromEntries(
    categories.map(({ key }) => [key, categories.filter((one) => one.key === key || one.parentKey === key).reduce((sum, one) => sum + (counts[one.key] ?? 0), 0)]),
  );
}

/** How many services everyone can see before `/` is the marketplace and not the page for freelancers. */
const HOME_MIN_SERVICES = 3;
export const isMarketplaceOpen = (counts: Partial<Record<string, number>>) => Object.values(counts).reduce<number>((sum, count) => sum + (count ?? 0), 0) >= HOME_MIN_SERVICES;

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
