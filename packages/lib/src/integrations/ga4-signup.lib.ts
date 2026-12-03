/**
 * GA4's recommended `sign_up` event for a new seller account, sent to
 * tallaby.com's own GA4 property so a registration can be tied to the visit
 * (organic search, an AI assistant, an ad) that brought it. Client-safe.
 *
 * - gtag keeps its visitor and session cookies on `.tallaby.com`, so the same
 *   property on dashboard.tallaby.com continues the visit that began on
 *   www.tallaby.com.
 * - It needs the `_ga` cookie: a visitor who declined tracking on tallaby.com
 *   has none (clearTagCookies), and the dashboard never starts tracking anyone.
 *   Sign-ups that never touched the public site are not counted.
 * - Production hosts only (the pixel's list), never in a frame, once per account
 *   and browser. No personal data, and no query string in the page address.
 */
import { isTallabyPixelHost } from "./meta-pixel.lib";
import type { SignupMethod } from "./meta-signup.lib";

/** tallaby.com's GA4 web stream (apps/marketing/components/layout/google-analytics.tsx). */
export const TALLABY_GA4_ID = "G-ET1FTMXB9X";

type Gtag = (...args: unknown[]) => void;

export type Ga4Window = {
  gtag?: Gtag;
  dataLayer?: unknown[];
  self: unknown;
  top: unknown;
  location: { hostname: string; origin: string; pathname: string };
  localStorage?: Pick<Storage, "getItem" | "setItem">;
  document: {
    cookie: string;
    createElement(tag: "script"): { async: boolean; src: string };
    head: { appendChild(node: unknown): unknown };
  };
};

/** The page's gtag, loading Google's tag without a page view where the app has none (the dashboard). */
function tallabyGtag(win: Ga4Window): Gtag {
  if (win.gtag) return win.gtag;
  const dataLayer = (win.dataLayer ??= []);
  // gtag.js only reads `arguments` objects from the queue, never plain arrays.
  const gtag: Gtag = function () {
    // eslint-disable-next-line prefer-rest-params
    dataLayer.push(arguments);
  };
  win.gtag = gtag;
  gtag("js", new Date());
  gtag("config", TALLABY_GA4_ID, { send_page_view: false });
  const script = win.document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${TALLABY_GA4_ID}`;
  win.document.head.appendChild(script);
  return gtag;
}

/** Sends `sign_up` once per account and browser; false when it must not run here. */
export function trackTallabyGa4Signup(
  eventId: string,
  method: SignupMethod,
  win: Ga4Window | null = typeof window === "undefined" ? null : (window as unknown as Ga4Window),
): boolean {
  try {
    if (!win || !isTallabyPixelHost(win.location.hostname) || win.self !== win.top) return false;
    if (!/(?:^|;\s*)_ga=/.test(win.document.cookie)) return false;
    const key = `tb_ga4_sent_${eventId}`;
    try {
      if (win.localStorage?.getItem(key)) return false;
      win.localStorage?.setItem(key, "1");
    } catch {
      // Storage blocked: the caller drops `signup` from the URL, so a refresh doesn't repeat it.
    }
    tallabyGtag(win)("event", "sign_up", {
      method,
      send_to: TALLABY_GA4_ID,
      page_location: `${win.location.origin}${win.location.pathname}`,
    });
    return true;
  } catch {
    // Ad blockers / CSP must never break the page.
    return false;
  }
}
