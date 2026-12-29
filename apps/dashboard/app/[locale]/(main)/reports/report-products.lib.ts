/** Reports › Products: what the URL may ask for (ROADMAP.md F-197). */

export const PRODUCT_VIEWS = ["best", "weakest"] as const;
export type ProductView = (typeof PRODUCT_VIEWS)[number];
export const PRODUCT_SORTS = ["sales", "units", "orders"] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];

/** Products on one page of the list. */
export const REPORT_PRODUCTS_PAGE = 25;

type Param = string | string[] | undefined;
const first = (value: Param) => (Array.isArray(value) ? value[0] : value);

export const parseProductView = (value: Param): ProductView => PRODUCT_VIEWS.find((view) => view === first(value)) ?? "best";
export const parseProductSort = (value: Param): ProductSort => PRODUCT_SORTS.find((sort) => sort === first(value)) ?? "sales";

/** A page number from the URL; anything else is the first page. */
export function parseReportPage(value: Param): number {
  const n = Number(first(value));
  return Number.isInteger(n) && n >= 1 && n <= 10_000 ? n : 1;
}
