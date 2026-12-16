/**
 * Cookie attributes for "Preview on my store" (PLAN.md P4-08) and the AI
 * builder's preview pane (F-82i). Stores live on their own root
 * (`*.mytallaby.com`) while the dashboard stays on `dashboard.tallaby.com`,
 * so the builder's iframe is cross-site: a `SameSite=Lax` cookie set inside
 * it is never sent back, and browsers that block third-party cookies drop
 * unpartitioned ones. Outside development both preview cookies (ours and
 * Next's Draft Mode `__prerender_bypass`) are therefore
 * `SameSite=None; Secure; Partitioned`. A partitioned cookie set in a
 * top-level tab (the editor's "Preview on my store") is keyed to the store
 * itself, so that flow works as before. Development keeps Lax over http,
 * as Next does for its own cookie.
 */

/** Next's Draft Mode cookie (next/dist/server/api-utils COOKIE_NAME_PRERENDER_BYPASS). */
export const DRAFT_MODE_COOKIE = "__prerender_bypass";

export type PreviewCookieAttributes = {
  httpOnly: true;
  path: "/";
  secure: boolean;
  sameSite: "none" | "lax";
  partitioned?: true;
};

export function previewCookieAttributes(nodeEnv: string | undefined = process.env.NODE_ENV): PreviewCookieAttributes {
  if (nodeEnv === "development") return { httpOnly: true, path: "/", secure: false, sameSite: "lax" };
  return { httpOnly: true, path: "/", secure: true, sameSite: "none", partitioned: true };
}
