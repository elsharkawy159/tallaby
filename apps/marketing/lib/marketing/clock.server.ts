import { cacheLife } from "next/cache";

/**
 * "Now" for the pages, read through a daily cache. Cache Components never reads
 * the clock while prerendering a static page, so the time-based facts (the
 * footers' year, comparisons whose facts are too old turning noindex,
 * compare.lib.ts) take this instead, and the pages that use it are rebuilt at
 * least daily, as they were with `revalidate = 86400`.
 */
export async function getPageNow(): Promise<number> {
  "use cache";
  cacheLife("day");
  return Date.now();
}

/** This year, for the footers' "© <year>". */
export async function getCurrentYear(): Promise<number> {
  return new Date(await getPageNow()).getFullYear();
}
