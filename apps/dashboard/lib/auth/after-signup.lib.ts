import { INSTALL_APP_PATH, installLinkPath, type InstallLinkPath } from "@/app/[locale]/apps/install/install-app.lib";
import { freelancerLinkPath, type FreelancerLinkPath } from "@/app/[locale]/(main)/freelancers/freelancer-link.lib";
import { themeLinkPath, USE_THEME_PATH, type ThemeLinkPath } from "@/app/[locale]/(main)/themes/use/use-theme.lib";

/**
 * Where a seller goes right after signup when they came for the AI Store
 * Builder (F-54): `/ai-builder`, or `/ai-builder?intake=<uuid>` for a hero
 * composer intake (F-82d); or for Pro (tallaby.com's Pro button): `/settings/plan`,
 * where the seller upgrades through the normal flow (a redirect hint only,
 * never a plan change); or for a theme (themes.tallaby.com, F-122c):
 * `/themes/use?theme=<key>[&edition=<nicheId>]`, or for an app (apps.tallaby.com,
 * F-124): `/apps/install?app=<slug>`, or for a freelancer (talent.tallaby.com, F-189b):
 * `/freelancers/<id>` or `/freelancers/services/<id>`, all in canonical form only.
 * Never a free redirect: anything else is null.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Request header set by proxy.ts: where the page asked for wants a new seller to land (read by `SellerGate`, checked again there). */
export const AFTER_SIGNUP_HEADER = "x-tallaby-after-signup";

export type AfterSignupPath = "/ai-builder" | `/ai-builder?intake=${string}` | "/settings/plan" | ThemeLinkPath | InstallLinkPath | FreelancerLinkPath;

export function afterSignupPath(next: unknown): AfterSignupPath | null {
  if (typeof next !== "string") return null;
  if (next === "/ai-builder") return "/ai-builder";
  if (next === "/settings/plan") return "/settings/plan";
  if (next.startsWith(`${USE_THEME_PATH}?`)) {
    const query = new URLSearchParams(next.slice(USE_THEME_PATH.length + 1));
    const path = themeLinkPath({ theme: query.get("theme"), edition: query.get("edition") });
    return path === next ? path : null;
  }
  if (next.startsWith(`${INSTALL_APP_PATH}?`)) {
    const path = installLinkPath({ app: new URLSearchParams(next.slice(INSTALL_APP_PATH.length + 1)).get("app") });
    return path === next ? path : null;
  }
  const freelancer = freelancerLinkPath(next);
  if (freelancer) return freelancer;
  const match = /^\/ai-builder\?intake=([^&#]+)$/.exec(next);
  return match && UUID.test(match[1]!) ? `/ai-builder?intake=${match[1]!.toLowerCase()}` : null;
}

/** `path` plus query parameters, whether or not it already has a query. */
export function withQuery(path: string, params: Record<string, string | undefined>): string {
  const query = new URLSearchParams(Object.entries(params).filter((entry): entry is [string, string] => Boolean(entry[1]))).toString();
  if (!query) return path;
  return `${path}${path.includes("?") ? "&" : "?"}${query}`;
}
