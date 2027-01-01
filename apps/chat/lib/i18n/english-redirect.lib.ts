import { routing } from "@/i18n/routing";

/** Client navigations, prefetches and server actions keep the address they asked for. */
function isPageLoad(method: string, headers: Pick<Headers, "get">): boolean {
  if (method !== "GET" || headers.get("next-action") || headers.get("rsc") || headers.get("next-router-prefetch")) return false;
  const dest = headers.get("sec-fetch-dest");
  return !dest || dest === "document";
}

/**
 * Where someone who chose English goes when they open an address without a
 * language, e.g. from an email; null serves the address as it is. The same rule
 * as the seller dashboard.
 */
export function englishRedirect({ method, pathname, search, headers, locale }: { method: string; pathname: string; search: string; headers: Pick<Headers, "get">; locale: string | undefined }): string | null {
  if (locale !== "en" || !isPageLoad(method, headers)) return null;
  if (routing.locales.some((prefix) => pathname === `/${prefix}` || pathname.startsWith(`/${prefix}/`))) return null;
  return `/en${pathname === "/" ? "" : pathname}${search}`;
}
