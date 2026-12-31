/**
 * Where a visitor came from before they opened a store (ROADMAP.md F-202d, 0248). Pure and
 * edge-safe: the proxies of the marketing site, the dashboard and the marketplace use it,
 * and it imports nothing of the database.
 *
 * Two cookies, as `tallaby_ref`: 60 days, the first valid value stays. `tallaby_src` is
 * the first page of ours they opened; `tallaby_emp` the code of an employee's link. An
 * employee's link looks like a partner's (`?ref=`): the code's shape says whose it is, and
 * `tallaby_ref` never holds an employee's, so one can't block the other.
 *
 * Everything here comes from a browser. It is parsed again wherever it is read, and never
 * decides a partner's commission.
 */
import { sanitizeCampaignValue, sanitizeHost, UTM_FIELDS } from "../campaigns/utm.lib";
import { referralCookieOptions } from "../referrals/referrals.lib";
import { hostnameOf, storefrontRootDomain } from "../storefront";
import { SALES_CODE_RE } from "./code.lib";

export const SOURCE_COOKIE = "tallaby_src";
export const EMPLOYEE_COOKIE = "tallaby_emp";
/** Of the encoded value. It travels with every request, and at an email sign-up inside the session. */
export const ORIGIN_COOKIE_MAX_LENGTH = 1500;
const TEXT_MAX = 100;

export type AdNetwork = "google" | "meta" | "tiktok";
export type FirstTouch = {
  /** ISO time. */
  at: string;
  /** Without the query. */
  path: string;
  utm: Partial<Record<(typeof UTM_FIELDS)[number], string>>;
  /** The host of the site they came from, never one of ours. */
  ref: string | null;
  /** From a click id in the address. The id isn't kept. */
  ad: AdNetwork | null;
};
/**
 * What is saved with the `sellers` row (`signup_origin`). `invite` is the id of the invite they
 * opened, and proves nothing. The sign-up itself adds `emailHash` and `SignupMarks`
 * (./invites/claims.server): they aren't here, so nobody can send them.
 */
export type SignupOrigin = { emp?: string; invite?: string; src?: FirstTouch };

/** Where a merchant came from when no partner and no employee brought them. */
export type VisitSource = "paid_ads" | "organic_search" | "social" | "direct" | "other" | "unknown";
export type AcquisitionSource = "partner_link" | "employee_link" | "employee_invite" | "partner_invite" | "admin" | VisitSource;

/* ---------------------------------------------------------------- reading */

/** Safe characters only, at most 100. Half a character (at a cut, or sent on purpose) is refused by jsonb. */
const text = (value: unknown) => sanitizeCampaignValue(value, TEXT_MAX)?.replace(/\p{Cs}/gu, "") || undefined;

function employeeCode(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const code = value.trim().toUpperCase();
  return SALES_CODE_RE.test(code) ? code : undefined;
}

const UUID_RE = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** Eight digits or more of any script, also with signs between them: a phone number. */
const LONG_NUMBER_RE = /(?:\p{Nd}[^\p{L}\p{Nd}]{0,3}){8}/u;

/** One part of a path as people read it, or `:id` for what may be an id, a secret, an email or a phone number. */
function landingPart(raw: string): string {
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw).normalize("NFKC");
  } catch {
    return ":id";
  }
  // An email, or a part that is still encoded or holds another address.
  if (/[@%/?#\\]/.test(decoded)) return ":id";
  const part = text(decoded) ?? "";
  const token = part.length >= 16 && /\d/.test(part) && (/[A-Z]/.test(part) || !part.includes("-"));
  return token || UUID_RE.test(part.toLowerCase()) || LONG_NUMBER_RE.test(part) ? ":id" : part;
}

/**
 * What follows `/invite/` or `/invite/stop/`: only ever a secret, whatever it looks like. `parts` are
 * decoded already.
 */
const afterInvite = (parts: string[], index: number) => {
  const at = parts.findIndex((part) => part.toLowerCase() === "invite");
  return at > 0 && index > at && parts[index] !== "" && !(index === at + 1 && parts[index] === "stop");
};

/** A path without the ids and secrets some addresses hold (an order, an invitation). */
function landingPath(value: unknown): string {
  const path = typeof value === "string" ? value.split(/[?#]/, 1)[0]!.trim() : "";
  if (!path.startsWith("/")) return "/";
  return path.split("/", 20).map(landingPart).map((part, index, parts) => (afterInvite(parts, index) ? ":id" : part)).join("/").slice(0, TEXT_MAX).replace(/\p{Cs}/gu, "");
}

function parseTouch(raw: unknown): FirstTouch | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const input = raw as Record<string, unknown>;
  const at = typeof input.at === "string" && input.at.length <= 40 ? new Date(input.at) : null;
  // Another year would be refused by the database, each time the save is tried again.
  if (!at || !(at.getUTCFullYear() >= 2020 && at.getUTCFullYear() < 2100)) return undefined;
  const values = input.utm && typeof input.utm === "object" ? (input.utm as Record<string, unknown>) : {};
  const utm: FirstTouch["utm"] = {};
  for (const field of UTM_FIELDS) {
    const value = text(values[field]);
    if (value) utm[field] = value;
  }
  return {
    at: at.toISOString(),
    path: landingPath(input.path),
    utm,
    ref: sanitizeHost(input.ref) ?? null,
    ad: input.ad === "google" || input.ad === "meta" || input.ad === "tiktok" ? input.ad : null,
  };
}

/** Only what it knows, checked and cut. Never throws. */
export function parseSignupOrigin(raw: unknown): SignupOrigin {
  try {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const input = raw as Record<string, unknown>;
    const emp = employeeCode(input.emp);
    const invite = typeof input.invite === "string" ? input.invite.toLowerCase() : "";
    const src = parseTouch(input.src);
    return { ...(emp && { emp }), ...(UUID_RE.test(invite) && { invite }), ...(src && { src }) };
  } catch {
    return {};
  }
}

/** Each value on its own: the one saved first stays. */
export function mergeOrigins(first: unknown, later: unknown): SignupOrigin {
  return { ...parseSignupOrigin(later), ...parseSignupOrigin(first) };
}

function readTouch(cookie: string | null | undefined): FirstTouch | undefined {
  if (!cookie || cookie.length > ORIGIN_COOKIE_MAX_LENGTH) return undefined;
  try {
    return parseSignupOrigin({ src: JSON.parse(cookie) }).src;
  } catch {
    return undefined;
  }
}

type ReadCookie = (name: string) => string | undefined;

/** What the request's cookies know, for a sign-up. */
export function originFromCookies(cookie: ReadCookie): SignupOrigin {
  return parseSignupOrigin({ emp: cookie(EMPLOYEE_COOKIE), src: readTouch(cookie(SOURCE_COOKIE)) });
}

/** For the account's creation: what an email sign-up saved in `user_metadata`, then this browser's cookies. */
export function originForAccount(metadata: Record<string, unknown> | null | undefined, cookie: ReadCookie): SignupOrigin {
  return mergeOrigins(metadata?.signup_origin, originFromCookies(cookie));
}

/** For an email sign-up's `user_metadata`, so another browser can confirm it. */
export function originMetadata(cookie: ReadCookie): { signup_origin?: SignupOrigin } {
  const origin = originFromCookies(cookie);
  return Object.keys(origin).length > 0 ? { signup_origin: origin } : {};
}

/* ------------------------------------------------------------ first touch */

const CLICK_IDS = [
  ["gclid", "google"],
  ["gbraid", "google"],
  ["wbraid", "google"],
  ["ttclid", "tiktok"],
  ["fbclid", "meta"],
] as const;

function refererHost(referrer: string | null): string | null {
  if (!referrer) return null;
  let url: URL;
  try {
    url = new URL(referrer);
  } catch {
    return null;
  }
  if (!["http:", "https:", "android-app:"].includes(url.protocol)) return null;
  const host = sanitizeHost(url.hostname);
  const own = hostnameOf(storefrontRootDomain());
  return !host || host === own || host.endsWith(`.${own}`) ? null : host;
}

export function firstTouchFrom(url: URL, referrer: string | null, now: Date): FirstTouch {
  const params = url.searchParams;
  return parseTouch({
    at: now.toISOString(),
    path: url.pathname,
    utm: Object.fromEntries(UTM_FIELDS.map((field) => [field, params.get(`utm_${field}`)])),
    ref: refererHost(referrer),
    ad: CLICK_IDS.find(([param]) => params.get(param)?.trim())?.[1] ?? null,
  })!;
}

// The same rules as the sellers' own report (dashboard, report-channels.lib.ts).
const PAID_MEDIUM = /^(?:cpc|ppc|cpm|cpv|cpa|ads?|display|banner)$|paid/;
const EMAIL = /^(?:e-?mail|newsletter)$/;
const SEARCH = /^(?:google|bing|yahoo|duckduckgo|yandex|ecosia)$|^google\.[a-z.]+$|(?:^|\.)(?:bing|yahoo|duckduckgo|yandex|ecosia)\.[a-z.]+$|googlequicksearchbox$/;
const SOCIAL =
  /^(?:facebook|fb|instagram|insta|ig|tiktok|snapchat|sc|twitter|x|threads|whatsapp|wa|telegram|youtube|yt|linkedin|pinterest)$|(?:^|\.)(?:facebook|instagram|tiktok|snapchat|twitter|x|threads|whatsapp|telegram|youtube|linkedin|pinterest|messenger)\.(?:com|net)$|(?:^|\.)(?:fb\.com|fb\.me|t\.co|t\.me|wa\.me|youtu\.be|lnkd\.in|pin\.it)$|^com\.(?:facebook|instagram|zhiliaoapp|snapchat|twitter|whatsapp)\./;

/**
 * What the first touch says. gclid and ttclid are only ever added to ads; fbclid is on
 * every link opened from Facebook and Instagram, so an ad there counts as one only when
 * its link says `utm_medium=paid`.
 */
export function sourceOf(touch: FirstTouch | null): VisitSource {
  if (!touch) return "unknown";
  const medium = touch.utm.medium?.toLowerCase() ?? "";
  const source = touch.utm.source?.toLowerCase() ?? "";
  if (touch.ad === "google" || touch.ad === "tiktok" || PAID_MEDIUM.test(medium)) return "paid_ads";
  if (EMAIL.test(medium) || EMAIL.test(source)) return "other";
  const site = source || touch.ref;
  if (!site) return touch.ad === "meta" ? "social" : Object.keys(touch.utm).length > 0 ? "other" : "direct";
  if (SEARCH.test(site)) return "organic_search";
  if (SOCIAL.test(site) || touch.ad === "meta") return "social";
  return "other";
}

/* ---------------------------------------------------------------- cookies */

/** The least useful first, until it fits: Arabic text grows six times when encoded. */
function cookieValue(touch: FirstTouch): string {
  const drops = ["term", "content", "campaign", "medium"] as const;
  const kept: FirstTouch = { ...touch, utm: { ...touch.utm } };
  let value = JSON.stringify(kept);
  for (const field of drops) {
    if (encodeURIComponent(value).length <= ORIGIN_COOKIE_MAX_LENGTH) break;
    delete kept.utm[field];
    value = JSON.stringify(kept);
  }
  return encodeURIComponent(value).length <= ORIGIN_COOKIE_MAX_LENGTH ? value : JSON.stringify({ ...kept, path: "/" });
}

type PageRequest = {
  method: string;
  nextUrl: URL;
  headers: { get(name: string): string | null };
  cookies: { get(name: string): { value: string } | undefined };
};
type PageResponse = { cookies: { set(name: string, value: string, options: ReturnType<typeof referralCookieOptions>): unknown } };

/** A page the visitor opened: not data, a frame, a form or a page fetched ahead. Next hides its own prefetch headers from a proxy, so the browser's decide. */
function isPageLoad({ method, headers, nextUrl }: PageRequest): boolean {
  // A file, such as robots.txt or a sitemap, isn't a page either.
  if (method !== "GET" || /\.[a-z0-9]{2,5}$/i.test(nextUrl.pathname)) return false;
  if (headers.get("sec-purpose")?.includes("prefetch") || headers.get("purpose") === "prefetch") return false;
  const dest = headers.get("sec-fetch-dest");
  return dest ? dest === "document" : Boolean(headers.get("accept")?.includes("text/html"));
}

/**
 * Sets the two cookies that are missing on a page load. For the proxies of our own hosts
 * only: never call it for a seller's storefront. It never breaks the page.
 */
export function rememberOrigin(request: PageRequest, response: PageResponse, now: Date = new Date()): void {
  try {
    if (!isPageLoad(request)) return;
    const options = referralCookieOptions(process.env.REFERRAL_COOKIE_DOMAIN);
    const code = employeeCode(request.nextUrl.searchParams.get("ref"));
    if (code && !employeeCode(request.cookies.get(EMPLOYEE_COOKIE)?.value)) response.cookies.set(EMPLOYEE_COOKIE, code, options);
    if (!readTouch(request.cookies.get(SOURCE_COOKIE)?.value)) {
      response.cookies.set(SOURCE_COOKIE, cookieValue(firstTouchFrom(request.nextUrl, request.headers.get("referer"), now)), options);
    }
  } catch {
    // The page matters more than where its visitor came from.
  }
}
