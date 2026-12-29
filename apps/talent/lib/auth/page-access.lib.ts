/** The landing page, at its own address and as the home page. Open to everyone, signed in or not. */
const PUBLIC_PAGES = ["/", "/join"];

/** The lists anyone can browse, and every page under them. */
const PUBLIC_SECTIONS = ["/freelancers", "/services", "/categories", "/jobs"];

/** Pages for people who aren't signed in. Everything else needs a session. */
const SIGNED_OUT_PAGES = ["/login", "/signup", "/forgot-password"];

/** Where a page view goes instead, or null to show the page. `path` has no language. */
export function pageRedirect(path: string, signedIn: boolean): "/dashboard" | "/login" | null {
  if (PUBLIC_PAGES.includes(path) || PUBLIC_SECTIONS.some((section) => path === section || path.startsWith(`${section}/`))) return null;
  const signedOutPage = SIGNED_OUT_PAGES.includes(path);
  if (signedIn) return signedOutPage ? "/dashboard" : null;
  return signedOutPage ? null : "/login";
}
