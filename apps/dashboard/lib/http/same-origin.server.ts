import { requestOrigin } from "@workspace/lib/http/request-origin";

/**
 * A browser request from this app (CSRF guard for cookie-carrying API routes):
 * `Sec-Fetch-Site` (set by the browser, a page can't forge it) must say
 * same-origin; without it, `Origin` must be this app's public origin. A request
 * with neither is refused.
 */
export function isSameOriginRequest(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === requestOrigin(request);
  } catch {
    return false;
  }
}
