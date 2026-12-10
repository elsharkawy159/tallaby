import { cacheLife } from "next/cache";

/**
 * The calendar year for copyright lines. Cached (`"use cache"`) so a page can
 * keep it in its prerendered static shell (Cache Components refuses a bare
 * `new Date()` there); it is read again at least once a day.
 */
export async function currentYear(): Promise<number> {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}
