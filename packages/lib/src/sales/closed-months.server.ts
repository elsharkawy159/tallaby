import type { Queryable } from "./access.server";

/**
 * The months of a person whose pay is final. The one place that says so: a salary and a
 * last day never change inside them (`./private`, `correctLastDay`). There are none until
 * months can be closed (ROADMAP.md F-202d); that task reads them here.
 */
export async function closedMonths(_q: Queryable, _memberId: string): Promise<ReadonlySet<string>> {
  return new Set();
}
