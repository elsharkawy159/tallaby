import { JOB_LEVELS, JOB_PLACES, type JobLevel, type JobPlace } from "@workspace/lib/freelancers";
import type { SearchParams } from "./public.lib";

/** The public list of jobs (ROADMAP.md F-189d): its filters live in the address. Pure. */

export type JobFilters = {
  q: string;
  /** A category's address part, not its key. */
  category: string;
  place: JobPlace | "";
  /** "any" is every level, so it isn't a filter. */
  level: Exclude<JobLevel, "any"> | "";
  sort: "new" | "ending";
  page: number;
};

export const JOB_LEVEL_CHOICES = JOB_LEVELS.filter((level) => level !== "any");

export function parseJobFilters(params: SearchParams): JobFilters {
  const read = (key: string) => {
    const value = params[key];
    return (Array.isArray(value) ? value[0] : value) ?? "";
  };
  return {
    q: read("q").trim().slice(0, 100),
    category: /^[a-z0-9-]{1,60}$/.test(read("category")) ? read("category") : "",
    place: JOB_PLACES.find((place) => place === read("place")) ?? "",
    level: JOB_LEVEL_CHOICES.find((level) => level === read("level")) ?? "",
    sort: read("sort") === "ending" ? "ending" : "new",
    page: /^\d{1,3}$/.test(read("page")) ? Math.max(1, Number(read("page"))) : 1,
  };
}

export function jobsHref({ q, category, place, level, sort, page }: Partial<JobFilters>): string {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (category) params.set("category", category);
  if (place) params.set("place", place);
  if (level) params.set("level", level);
  if (sort === "ending") params.set("sort", sort);
  if (page && page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/jobs?${query}` : "/jobs";
}

/** How many filters are on, beside the search. */
export const countJobFilters = ({ category, place, level }: JobFilters) => [category, place, level].filter(Boolean).length;
export const hasJobFilters = (filters: JobFilters) => Boolean(filters.q) || countJobFilters(filters) > 0;
/** The plain list. A searched, sorted or longer one is the same page to a search engine. */
export const isPlainJobs = (filters: JobFilters) => !hasJobFilters(filters) && filters.sort === "new" && filters.page === 1;
