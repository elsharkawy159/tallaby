import { isFreelancerCategory, type FreelancerCategory } from "@workspace/lib/freelancers";

/** The Freelancers list's filters live in the URL: `q`, `category`, `sort`, `page` (ROADMAP.md F-182). Pure. */
export type FreelancerFilters = { q: string; category: FreelancerCategory | null; sort: "top" | "new"; page: number };

const SEARCH_MAX = 100;

export function parseFreelancerFilters(params: Record<string, string | string[] | undefined>): FreelancerFilters {
  const read = (key: string) => {
    const value = params[key];
    return (Array.isArray(value) ? value[0] : value) ?? "";
  };
  const category = read("category");
  const page = /^\d{1,3}$/.test(read("page")) ? Number(read("page")) : 1;
  return {
    q: read("q").trim().slice(0, SEARCH_MAX),
    category: isFreelancerCategory(category) ? category : null,
    sort: read("sort") === "new" ? "new" : "top",
    page: Math.max(page, 1),
  };
}

export function freelancersHref({ q, category, sort, page }: FreelancerFilters): string {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (category) params.set("category", category);
  if (sort === "new") params.set("sort", sort);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/freelancers?${query}` : "/freelancers";
}

/** The number or email inside a `tel:` or `mailto:` address, to show after the seller asked for it. */
export function contactText(url: string): string {
  return decodeURIComponent(url.replace(/^(tel|mailto):/, "").split("?")[0]!);
}
