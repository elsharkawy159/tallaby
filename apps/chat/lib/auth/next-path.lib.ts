import { parseWebsite } from "@workspace/chat-agent/website";

const SETUP = /^\/start\/[0-9a-f-]{36}(?:\/(?:look|install))?$/;
const DASHBOARD = /^\/sites\/[0-9a-f-]{36}(?:\/(?:chats(?:\/[0-9a-f-]{36})?|knowledge|products|look|settings))?$/;
const PAGES = ["/start/new", "/reset-password", "/plan"];
/** `/start` too: emails sent before it became the landing page carry it. */
const WITH_SITE = /^\/start(?:\/new)?\?/;
/** Where Paymob sends people back to. What it adds to the address is left out. */
const PAID = /^\/plan\?(?:.*&)?payment=([0-9a-f-]{36})(?:&|$)/;

/** The setup page that asks for the store's link, with the one they typed. */
export const startWith = (site: string) => `/start/new?${new URLSearchParams({ site })}`;

/** A target from a query string: one of our pages, else the fallback. Built again here, so none can leave this site. */
export function nextPath(value: unknown, fallback = "/start/new"): string {
  if (typeof value !== "string") return fallback;
  if (PAGES.includes(value) || SETUP.test(value) || DASHBOARD.test(value)) return value;
  const paid = PAID.exec(value);
  if (paid) return `/plan?payment=${paid[1]}`;
  if (!WITH_SITE.test(value)) return fallback;
  const site = parseWebsite(new URLSearchParams(value.slice(value.indexOf("?"))).get("site") ?? "");
  return site.ok ? startWith(site.host) : fallback;
}

export type SignInPage = "/login" | "/signup" | "/forgot-password";

/** A sign-in page that leads on to `next`. `ended` goes along between these pages, so `pageRedirect` keeps showing them. */
export function signInHref(page: SignInPage, next: string | null, ended = false): string {
  const query = new URLSearchParams({ ...(next && { next }), ...(ended && { notice: "ended" }) }).toString();
  return query ? `${page}?${query}` : page;
}
