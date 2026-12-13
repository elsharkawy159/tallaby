/**
 * What the shared storefront UI words job translates for an extra store
 * language (ROADMAP.md F-144a): the English strings a shopper sees on a store
 * host. Pure: no file or database access.
 *
 * Two parts:
 * - `msg.<namespace>.<key>`: the store-host namespaces of
 *   `apps/ecommerce/messages/en.json`, listed in STOREFRONT_UI_NAMESPACES.
 *   This package can't read the ecommerce app at runtime (it isn't a
 *   dependency, and on a server the app's files aren't there), so
 *   `pnpm --filter @workspace/lib storefront-ui:source` copies them into
 *   `storefront-ui-messages.generated.json`, committed next to this file; a
 *   test fails while it differs from en.json (the docs bundle pattern).
 * - `section.*` / `liquid.*`: STOREFRONT_UI_SOURCE of
 *   `@workspace/store-sections` (section and Liquid words), read at runtime.
 */

/** The prefix of the en.json words in a language's flat key → text map. */
export const STOREFRONT_UI_MESSAGE_PREFIX = "msg.";

/**
 * The en.json namespaces a store host shows a shopper: the storefront itself,
 * product pages, cart and checkout, the thank-you and order pages, sign-in, the
 * shopper's account (orders, addresses, wallet, wishlist), store forms and
 * pop-ups, and the unsubscribe pages linked from store emails. Found by
 * walking the imports of every store-host route (storefront/[subdomain],
 * cart, auth and the PASS_THROUGH pages of lib/storefront-routing.ts).
 *
 * Left out on purpose: tallaby.com and marketing pages (home, pricing, blog,
 * about, careers, contact, faq, legal, affiliates, templates, signup, meta,
 * nav, siteFooter, footer, topbar, metadata, seo: they name Tallaby.com),
 * seller-only text (onboarding, storePreview, affiliate, installApp), Tallaby
 * Souq (souq) and the platform notifications bell. A dotted name keeps only
 * that part of a namespace.
 */
export const STOREFRONT_UI_NAMESPACES = [
  "common",
  "auth",
  "cart",
  "checkout",
  "storeCheckoutForm",
  "storeThankYou",
  "storeOffer",
  "storeWhatsAppButton",
  "storeSalesPopup",
  "stockAlerts",
  "emailUnsubscribe",
  "storeProduct",
  "product",
  "orders",
  "orderLinkConfirm",
  "addresses",
  "profile",
  "wallet",
  "wishlist",
  "breadcrumb",
  "search",
  "notFound",
  "toast",
  "storefront",
  "storefrontBlog",
  "storeForms",
  "customerFields",
  "sizeFinder",
  "catalogShare",
  "trackingConsent",
  "pages.stores",
  "pages.cookies",
  "pages.payment",
] as const;

type MessageTree = { readonly [key: string]: string | MessageTree };

const isTree = (value: unknown): value is MessageTree =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * The listed namespaces of a messages file as one flat `msg.<dotted.key>` →
 * text map, keys sorted (so the generated file diffs cleanly). A missing
 * namespace is skipped; a non-string leaf throws (en.json holds strings only).
 */
export function flattenStorefrontMessages(
  messages: MessageTree,
  namespaces: readonly string[] = STOREFRONT_UI_NAMESPACES,
): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (node: string | MessageTree, path: string) => {
    if (typeof node === "string") {
      out[`${STOREFRONT_UI_MESSAGE_PREFIX}${path}`] = node;
      return;
    }
    if (!isTree(node)) throw new Error(`storefront UI source: ${path} is not a string or an object`);
    for (const [key, value] of Object.entries(node)) walk(value, `${path}.${key}`);
  };
  for (const namespace of namespaces) {
    let node: string | MessageTree | undefined = messages;
    for (const part of namespace.split(".")) node = isTree(node) ? node[part] : undefined;
    if (node !== undefined) walk(node, namespace);
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}
