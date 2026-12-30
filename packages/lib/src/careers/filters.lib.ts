/** The applications page's address: search, answer filters, sorting and page. Pure. */
import { z } from "zod";
import { isUuid } from "./careers.lib";
import { comparisonSchema, STANDARD_FIELDS, type Comparison, type StandardField } from "./form.lib";

/** A question's id, or a standard field (the same on every job). */
export type FilterField = string;
export type Filter = Comparison & { field: FilterField };
export const isStandardField = (field: string): field is StandardField => (STANDARD_FIELDS as readonly string[]).includes(field);

export const PAGE_SIZES = [25, 50, 100] as const;
export const SORT_FIELDS = ["applied", "name", "stage_time", "score"] as const;
const MAX_FILTERS = 12;
const MAX_SORTS = 3;

const fieldSchema = z.string().refine((field) => isUuid(field) || isStandardField(field));
const filtersSchema = z.array(comparisonSchema.extend({ field: fieldSchema })).max(MAX_FILTERS);

export type Sort = { by: string; down: boolean };
export type ApplicationsQuery = {
  jobId: string | null;
  search: string;
  stages: string[];
  recruiterId: string | "none" | null;
  tag: string;
  source: string;
  /** All of the filters, or any of them. */
  match: "all" | "any";
  filters: Filter[];
  sorts: Sort[];
  page: number;
  size: (typeof PAGE_SIZES)[number];
};

type Params = { get(name: string): string | null };

const uuids = (text: string | null) => (text ?? "").split(",").filter(isUuid);

/** Anything unreadable in an address is left out: an old link never breaks the page. */
export function readApplicationsQuery(params: Params): ApplicationsQuery {
  const jobId = params.get("job");
  const recruiter = params.get("recruiter");
  let filters: Filter[] = [];
  try {
    filters = filtersSchema.parse(JSON.parse(params.get("filters") ?? "[]"));
  } catch {
    // Not a filter list.
  }
  const sorts = (params.get("sort") ?? "")
    .split(",")
    .map((part) => ({ by: part.replace(/^-/, ""), down: part.startsWith("-") }))
    .filter(({ by }, index, all) => ((SORT_FIELDS as readonly string[]).includes(by) || isUuid(by) || isStandardField(by)) && all.findIndex((sort) => sort.by === by) === index)
    .slice(0, MAX_SORTS);
  const size = Number(params.get("size"));
  return {
    jobId: isUuid(jobId) ? jobId : null,
    search: (params.get("q") ?? "").trim().slice(0, 100),
    stages: uuids(params.get("stage")).slice(0, 20),
    recruiterId: recruiter === "none" || isUuid(recruiter) ? recruiter : null,
    tag: (params.get("tag") ?? "").trim().slice(0, 40),
    source: (params.get("source") ?? "").trim().slice(0, 40),
    match: params.get("match") === "any" ? "any" : "all",
    filters,
    sorts,
    page: Math.min(Math.max(Math.trunc(Number(params.get("page"))) || 1, 1), 10_000),
    size: PAGE_SIZES.find((option) => option === size) ?? 25,
  };
}

/** The other way round, without what is at its default. */
export function writeApplicationsQuery(query: Partial<ApplicationsQuery>): URLSearchParams {
  const params = new URLSearchParams();
  const put = (name: string, value: string | undefined | null) => value && params.set(name, value);
  put("job", query.jobId);
  put("q", query.search);
  put("stage", query.stages?.join(","));
  put("recruiter", query.recruiterId);
  put("tag", query.tag);
  put("source", query.source);
  put("filters", query.filters?.length ? JSON.stringify(query.filters) : null);
  put("match", query.match === "any" && (query.filters?.length ?? 0) > 1 ? "any" : null);
  put("sort", query.sorts?.map(({ by, down }) => `${down ? "-" : ""}${by}`).join(","));
  put("page", query.page && query.page > 1 ? String(query.page) : null);
  put("size", query.size && query.size !== 25 ? String(query.size) : null);
  return params;
}

export const readTag = (value: unknown): string | null => {
  const tag = typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
  return tag && tag.length <= 40 && !tag.includes(",") ? tag : null;
};
