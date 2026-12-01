/**
 * Page numbers for the Souq pager (F-118d): the first and last page and the
 * current one with its neighbours, "gap" where pages are skipped. The current
 * page is clamped to `pageCount`, so a `?page=` past the end still links back.
 */
export function souqPageLinks(current: number, pageCount: number): (number | "gap")[] {
  const last = Math.trunc(pageCount);
  if (!Number.isFinite(last) || last < 1) return [];
  const page = Math.min(Math.max(1, Math.trunc(current) || 1), last);
  const wanted = [...new Set([1, page - 1, page, page + 1, last])]
    .filter((n) => n >= 1 && n <= last)
    .sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  for (const n of wanted) {
    const prev = out[out.length - 1];
    if (typeof prev === "number" && n - prev > 1) out.push("gap");
    out.push(n);
  }
  return out;
}
