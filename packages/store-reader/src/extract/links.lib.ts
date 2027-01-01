/** Which addresses on a site are worth opening. */

export const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
};

/** One address per page: same website, http(s), no hash and no tracking. `alias` is the store's other domain: its links become ours. Null for anything else. */
export function cleanLink(href: string, base: string, alias: string | null = null): string | null {
  let url: URL;
  try {
    url = new URL(href, base);
  } catch {
    return null;
  }
  if (!["http:", "https:"].includes(url.protocol) || url.port || url.username || url.password) return null;
  const host = hostOf(url.href);
  if (host !== hostOf(base) && host !== alias) return null;
  const home = new URL(base);
  url.protocol = home.protocol;
  url.hostname = home.hostname;
  url.hash = "";
  for (const key of [...url.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$|srsltid$|ref$|variant$)/i.test(key)) url.searchParams.delete(key);
  return url.href.length <= 2000 ? url.href : null;
}

const readable = (url: string) => {
  try {
    return decodeURIComponent(url);
  } catch {
    return url;
  }
};

const pathOf = (url: string) => {
  const { pathname, search } = new URL(url);
  return readable(pathname + search).toLowerCase();
};

const NOT_PAGES = /\.(jpe?g|png|gif|webp|avif|svg|ico|css|js|json|xml|pdf|zip|mp4|webm|woff2?|gz)$/;
const SKIPPED = /\/(cart|checkout|my-account|account|login|signin|sign-in|register|signup|wishlist|compare|search|feed|tag|tags|blog|blogs|news|author|wp-admin|wp-json|cdn-cgi|product-tag)(\/|$)|[?&](add-to-cart|orderby|sort|filter|page|min_price|s|q)[=_]/;
const LISTS = /\/(product-category|category|categories|collections?|brands?|shop|store|products)\/?$|\/(product-category|category|categories|collections?|brands?)\/(?!.*\/products?\/)/;
const PRODUCTS = /\/(products?|produit|item|items|p|dp|منتج|منتجات|المنتجات)\/[^/]+|[?&]product(_id)?=|\/product[-_][^/]+/;

export type LinkKind = "product" | "list" | "other" | "skip";

export function linkKind(url: string): LinkKind {
  const path = pathOf(url);
  if (path === "/" || NOT_PAGES.test(path.split("?")[0]!) || SKIPPED.test(path)) return "skip";
  if (LISTS.test(path)) return "list";
  return PRODUCTS.test(path) ? "product" : "other";
}

const POLICIES = [
  /shipping|delivery|شحن|توصيل/,
  /return|refund|exchange|warranty|استبدال|استرجاع|إرجاع|ارجاع|ضمان/,
  /contact|تواصل|اتصل/,
  /faq|questions|أسئلة|اسئلة|الأسئلة/,
  /payment|الدفع/,
  /about|من-نحن|من نحن|عننا|عنا/,
  /terms|conditions|شروط|policy|policies|سياسة/,
  /privacy|خصوصية/,
];

/** 0 for the page shoppers ask about most; null when it isn't a rules page. `label` is the link's text. */
export function policyRank(url: string, label = ""): number | null {
  const path = pathOf(url);
  if (linkKind(url) === "product" || /\/(blogs?|news)\//.test(path)) return null;
  const last = path.replace(/\/+$/, "").split("/").at(-1) ?? "";
  // A long name is an article or a product, not a rules page.
  if (last.length > 60) return null;
  const words = `${last} ${label.length <= 40 ? label.toLowerCase() : ""}`;
  const rank = POLICIES.findIndex((pattern) => pattern.test(words));
  return rank === -1 ? null : rank;
}
