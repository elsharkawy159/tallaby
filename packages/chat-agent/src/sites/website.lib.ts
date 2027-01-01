import { hostnameOf, storeRootDomain, storefrontRootDomain } from "@workspace/lib/storefront";

/** The website address a person types, before anything is read or saved. */

export type WebsiteError = "invalid" | "tallaby_store" | "not_a_store";
export type Website = { url: string; host: string };

/** Pages on someone else's site: there is nowhere to put our code, and no shop of their own to read. */
const OTHERS = ["facebook.com", "fb.com", "fb.me", "instagram.com", "tiktok.com", "twitter.com", "x.com", "youtube.com", "youtu.be", "snapchat.com", "pinterest.com", "linkedin.com", "wa.me", "whatsapp.com", "t.me", "telegram.me", "linktr.ee", "google.com", "noon.com", "etsy.com", "alibaba.com", "aliexpress.com", "dubizzle.com", "opensooq.com"];
const MARKETPLACES = /(^|\.)(amazon|ebay|jumia|olx)\.(com|co)?(\.?[a-z]{2})?$/;

const under = (host: string, root: string) => host === root || host.endsWith(`.${root}`);

export function parseWebsite(text: string): ({ ok: true } & Website) | { ok: false; error: WebsiteError } {
  const typed = text.trim();
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(typed) ? typed : `https://${typed}`);
  } catch {
    return { ok: false, error: "invalid" };
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, "").replace(/^www\./, "");
  const named = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z]{2,63}|xn--[a-z0-9-]{2,59})$/.test(host);
  const local = /\.(local|localhost|internal|lan|home|test|invalid|example|onion)$/.test(host);
  if (!["http:", "https:"].includes(url.protocol) || url.port || url.username || url.password || !named || local) return { ok: false, error: "invalid" };
  if ([storefrontRootDomain(), storeRootDomain(), "tallaby.com", "mytallaby.com"].some((root) => under(host, hostnameOf(root)))) return { ok: false, error: "tallaby_store" };
  if (OTHERS.some((other) => under(host, other)) || MARKETPLACES.test(host)) return { ok: false, error: "not_a_store" };
  return { ok: true, url: `${url.protocol}//${url.hostname.toLowerCase().replace(/\.$/, "")}/`, host };
}
