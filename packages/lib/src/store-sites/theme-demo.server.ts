/**
 * Keeps a theme's live demo inside our own pages (ROADMAP.md F-122j;
 * docs/superpowers/specs/2026-12-30-theme-page-and-protected-demo-design.md).
 *
 * 1. A page frames `/api/template-frame/<key>` on its own host
 *    (`themeDemoSrc`). `themeDemoFrame` answers only such a frame and sends it
 *    to preview.<root> with a pass bound to the theme and good for 2 minutes.
 * 2. The storefront's proxy asks `themeDemoGate` about every
 *    `/template-preview` request. A pass opens the demo and is swapped for a
 *    cookie, so moving between the demo's pages works for 30 more minutes.
 *    Opened as a page of its own, or by a known bot, it goes to the theme's
 *    page; anything else gets a short 403 page.
 *
 * It stops direct opening, simple bots and full-page captures. It can't stop
 * a screenshot of the screen, or someone who forges a browser's headers.
 *
 * Server-only: node:crypto and a secret.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { hostnameOf, isLocalStorefrontRoot, storefrontRootDomain } from "../storefront/index";
import { templatePreviewOrigin, themesOrigin } from "../storefront/platform-hosts.lib";

type Env = Record<string, string | undefined>;

export const THEME_PASS_PARAM = "pass";
export const THEME_PASS_SECONDS = 2 * 60;
export const THEME_VISIT_SECONDS = 30 * 60;

/** Always on in production; `TEMPLATE_PREVIEW_GUARD=1` turns it on elsewhere, so the screenshot scripts work in development. */
export function themeDemoGuarded(env: Env = process.env): boolean {
  return env.NODE_ENV === "production" || env.TEMPLATE_PREVIEW_GUARD === "1";
}

/** REVALIDATE_SECRET is the one secret every app shares; the label keeps this key apart from its other uses. */
function signingKey(env: Env): Buffer | null {
  const secret = env.REVALIDATE_SECRET?.trim();
  return secret ? createHmac("sha256", secret).update("tallaby:theme-demo:v1").digest() : null;
}

/** `pass` opens the demo once from our page; `visit` is the cookie that keeps it open. One is never good as the other. */
type PassKind = "pass" | "visit";

const LIFE: Record<PassKind, number> = { pass: THEME_PASS_SECONDS, visit: THEME_VISIT_SECONDS };

const signature = (secret: Buffer, kind: PassKind, key: string, expiry: number) =>
  createHmac("sha256", secret).update(`${kind}:${key}:${expiry}`).digest();

/** `<expiry in seconds>.<signature>`, or null without a secret. */
export function signThemePass(kind: PassKind, key: string, { env = process.env as Env, now = Date.now() } = {}): string | null {
  const secret = signingKey(env);
  if (!secret) return null;
  const expiry = Math.floor(now / 1000) + LIFE[kind];
  return `${expiry}.${signature(secret, kind, key, expiry).toString("base64url")}`;
}

export function verifyThemePass(kind: PassKind, key: string, pass: string | null | undefined, { env = process.env as Env, now = Date.now() } = {}): boolean {
  const secret = signingKey(env);
  const parts = pass?.match(/^(\d{10})\.([\w-]{43})$/);
  if (!secret || !parts) return false;
  const expiry = Number(parts[1]);
  const left = expiry - Math.floor(now / 1000);
  if (left <= 0 || left > LIFE[kind]) return false;
  const given = Buffer.from(parts[2]!, "base64url");
  const expected = signature(secret, kind, key, expiry);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * AI crawlers and assistants, page-capture services and script clients. Search
 * engines have nothing to index here either. Cubot is a phone, not a bot.
 */
const BOTS =
  /(?<!cu)bot\b|crawl|spider|slurp|chatgpt|oai-search|openai|claude-|anthropic|perplexity|google-extended|google-cloudvertex|meta-external|cohere-|diffbot|mistralai|firecrawl|headless|phantomjs|puppeteer|playwright|selenium|screenshot|urlbox|scrapy|httrack|wget|curl\/|python|aiohttp|httpx|okhttp|go-http|java\/|libwww|node-fetch|axios|undici|^node$/i;

/** No user agent at all is a script too. */
export function isDemoBot(userAgent: string | null | undefined): boolean {
  return !userAgent?.trim() || BOTS.test(userAgent);
}

/** A theme key, as the catalog writes them. */
const KEY = /^[a-z0-9][a-z0-9-]{0,63}$/;
/** A page or niche of a theme: letters of any language, digits and dashes. */
const SLUG = /^[\p{L}\p{N}_-]{1,100}$/u;

const NO_STORE = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow, noarchive", "Referrer-Policy": "no-referrer" };

const localePrefix = (locale: string) => (locale === "en" ? "/en" : "");

/** Where someone who opens the demo by itself is sent. */
export function themePageUrl(key: string, locale: string): string {
  return `${themesOrigin()}${localePrefix(locale)}/themes/${encodeURIComponent(key)}`;
}

const redirect = (to: string) => new Response(null, { status: 307, headers: { ...NO_STORE, Location: to } });

function refused(status = 403): Response {
  const page = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>طلبي</title></head>
<body style="display:grid;place-items:center;min-height:100vh;margin:0;padding:2rem;box-sizing:border-box;font-family:system-ui,sans-serif;text-align:center">
<main><h1 style="font-size:1.25rem">انتهت المعاينة. حدّث الصفحة لتفتحها من جديد.</h1><p lang="en" dir="ltr">The preview has ended. Refresh the page to open it again.</p></main>
</body>
</html>`;
  return new Response(page, { status, headers: { ...NO_STORE, "Content-Type": "text/html; charset=utf-8" } });
}

/** A tab of its own, or a bot reading the address. Never a frame: the theme's page would then open inside itself. */
function openedAlone(headers: Headers): boolean {
  const dest = headers.get("sec-fetch-dest");
  return dest === "document" || (dest !== "iframe" && dest !== "empty" && isDemoBot(headers.get("user-agent")));
}

/**
 * Is it a frame on one of our own pages? A browser says so in Sec-Fetch-*,
 * which a page's script can't set. One too old to send them (before 2023)
 * must at least name our page as the referrer.
 */
function framedByOwnPage(headers: Headers): boolean {
  const dest = headers.get("sec-fetch-dest");
  if (dest) return dest === "iframe" && headers.get("sec-fetch-site") === "same-origin";
  const referrer = headers.get("referer");
  const host = headers.get("host");
  if (!referrer || !host || !URL.canParse(referrer)) return false;
  return new URL(referrer).host === host;
}

/** `GET /api/template-frame/<key>` of tallaby.com, the dashboard and Admin: sends the page's frame to the demo with a fresh pass. */
export function themeDemoFrame(request: Request, key: string, env: Env = process.env): Response {
  const params = new URL(request.url).searchParams;
  const locale = params.get("locale") === "en" ? "en" : "ar";
  const page = params.get("page");
  const edition = params.get("edition");
  if (!KEY.test(key) || (page && !SLUG.test(page)) || (edition && !SLUG.test(edition))) return refused(404);

  const demo = new URL(`${templatePreviewOrigin()}${localePrefix(locale)}/template-preview/${key}${page ? `/${encodeURIComponent(page)}` : ""}`);
  if (edition) demo.searchParams.set("edition", edition);
  if (params.get("home") === "landing") demo.searchParams.set("home", "landing");
  if (params.get("thumb") === "1") demo.searchParams.set("thumb", "1");
  if (!themeDemoGuarded(env)) return redirect(demo.toString());

  if (openedAlone(request.headers)) return redirect(themePageUrl(key, locale));
  if (isDemoBot(request.headers.get("user-agent")) || !framedByOwnPage(request.headers)) return refused();
  const pass = signThemePass("pass", key, { env });
  if (!pass) {
    console.error("[theme-demo] REVALIDATE_SECRET is not set: no theme preview can open");
    return refused(503);
  }
  demo.searchParams.set(THEME_PASS_PARAM, pass);
  return redirect(demo.toString());
}

export type ThemeDemoRequest = { key: string; locale: "ar" | "en" };

/** The theme a storefront path previews, however the path is written, or null for every other path. */
export function themeDemoRequestOf(pathname: string): ThemeDemoRequest | null {
  let path = pathname;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    // A broken escape matches no page; the raw path is checked.
  }
  const match = path.match(/^\/+(?:(ar|en)\/+)?template-preview(?:\/+([^/]*).*)?$/i);
  return match ? { key: match[2] ?? "", locale: match[1]?.toLowerCase() === "en" ? "en" : "ar" } : null;
}

/** One cookie per theme, so two themes open in two tabs don't close each other. */
export const themeVisitCookie = (key: string) => `tallaby_theme_${key}`;

export type ThemeDemoGate =
  | { open: false; response: Response }
  /** Draw it, with these headers on the response. */
  | { open: true; headers: Record<string, string> };

/** May this request draw the demo? For the storefront's proxy, on any host. `cookie` reads a cookie of the request. */
export function themeDemoGate(
  request: { url: string; headers: Headers },
  { key, locale }: ThemeDemoRequest,
  cookie: (name: string) => string | undefined,
  env: Env = process.env,
): ThemeDemoGate {
  if (!themeDemoGuarded(env)) return { open: true, headers: {} };
  if (!KEY.test(key)) return { open: false, response: refused(404) };
  const { headers } = request;
  const dest = headers.get("sec-fetch-dest");
  if (openedAlone(headers)) return { open: false, response: redirect(themePageUrl(key, locale)) };

  const visiting = verifyThemePass("visit", key, cookie(themeVisitCookie(key)), { env });
  const passed = verifyThemePass("pass", key, new URL(request.url).searchParams.get(THEME_PASS_PARAM), { env });
  // `empty` is the demo's own shop filters, which load the next list without a new page.
  const allowed = isDemoBot(headers.get("user-agent"))
    ? false
    : dest === "empty"
      ? visiting && headers.get("sec-fetch-site") === "same-origin"
      : (!dest || dest === "iframe") && (visiting || passed);
  if (!allowed) return { open: false, response: refused() };

  // On localhost the page and the demo are two sites, so the cookie needs SameSite=None there.
  const sameSite = isLocalStorefrontRoot() ? "None" : "Lax";
  return {
    open: true,
    headers: {
      ...NO_STORE,
      // The demo's own pages need the referrer only in browsers without Sec-Fetch-*; it never carries the pass to another site.
      "Referrer-Policy": "same-origin",
      "Content-Security-Policy": `frame-ancestors ${themeDemoFrameHosts().join(" ")}`,
      "Set-Cookie": `${themeVisitCookie(key)}=${signThemePass("visit", key, { env })}; Path=/; Max-Age=${THEME_VISIT_SECONDS}; HttpOnly; Secure; SameSite=${sameSite}`,
    },
  };
}

/** The hosts whose pages may frame the demo: tallaby.com, the theme store, the dashboard and Admin. */
export function themeDemoFrameHosts(): string[] {
  if (isLocalStorefrontRoot()) return ["http://localhost:*", "http://*.localhost:*"];
  const root = hostnameOf(storefrontRootDomain());
  return ["", "www.", "themes.", "dashboard.", "admin."].map((name) => `https://${name}${root}`);
}
