import { STANDARD_FIELDS, type Question } from "@workspace/lib/careers";

/* Which columns of the applications table someone sees, and in what order. Pure. */

export const FIXED_COLUMNS = ["job", "stage", "matches", "score", "applied", "stage_time", "recruiter", "email", "phone", "source", "tags"] as const;
export type FixedColumn = (typeof FIXED_COLUMNS)[number];

/** A standard question is the same column on every job, so it goes by its field; any other by its id. */
export const columnOf = (question: Question): string => question.standard ?? question.id;

/** Every column there can be. Without a job only the fields all jobs share. */
export const allColumns = (questions: readonly Question[] | null): string[] => [...FIXED_COLUMNS, ...(questions ? questions.filter(({ type }) => type !== "info").map(columnOf) : STANDARD_FIELDS)];

const USUAL = ["stage", "experience_years", "expected_salary", "matches", "score", "applied", "recruiter"];

/** What was saved, without columns that are gone; the usual ones when nothing was. */
export function shownColumns(saved: string | null, all: readonly string[], hasJob: boolean): string[] {
  try {
    const list: unknown = JSON.parse(saved ?? "null");
    if (Array.isArray(list)) return [...new Set(list)].filter((key) => all.includes(key));
  } catch {
    // Not a list.
  }
  return (hasJob ? USUAL : ["job", ...USUAL]).filter((key) => all.includes(key));
}

type Sort = { by: string; down: boolean };

/** Up, down, off. `keep` (Shift) sorts inside what is already sorted; otherwise it is the only one. */
export function nextSorts(sorts: readonly Sort[], by: string, keep: boolean): Sort[] {
  const now = sorts.find((sort) => sort.by === by);
  const next = !now ? { by, down: false } : now.down ? null : { by, down: true };
  if (!keep) return next ? [next] : [];
  if (!now) return [...sorts, next!].slice(-3);
  return sorts.flatMap((sort) => (sort.by === by ? (next ? [next] : []) : [sort]));
}
