// Redirects for this app, read by next.config.mjs. Add a row here to send a
// path somewhere else; `destination` may be a path or a full URL.
// `permanent: true` (308) is cached by browsers for good, so use it only when
// the old path will never come back; otherwise leave it false (307).
// Rows with `has: [PLATFORM_HOST]` only fire on tallaby.com, never on seller
// storefronts (subdomains and custom domains). The default locale (ar) has no
// prefix, so list the /en variant too.

const PLATFORM_HOST = { type: "host", value: "(?:www\\.)?tallaby\\.com" };

/** Old marketplace pages with no page on tallaby.com now (redirected to the home page below). */
export const MARKETPLACE_PAGES = ["categories", "products", "wishlist"];

export const redirects = [
  // The marketplace seller pages are gone: the marketing home has the signup.
  { source: "/become-seller", destination: "/", permanent: true },
  { source: "/sell", destination: "/", permanent: true },
  { source: "/en/become-seller", destination: "/en", permanent: true, has: [PLATFORM_HOST] },
  { source: "/en/sell", destination: "/en", permanent: true, has: [PLATFORM_HOST] },

  // The all-stores directory is gone (owner, 2026-12-21: competitors would use it to contact every
  // seller). Old links and indexed pages go to the home page.
  { source: "/stores", destination: "/", permanent: true, has: [PLATFORM_HOST] },
  { source: "/stores/:path*", destination: "/", permanent: true, has: [PLATFORM_HOST] },
  { source: "/en/stores", destination: "/en", permanent: true, has: [PLATFORM_HOST] },
  { source: "/en/stores/:path*", destination: "/en", permanent: true, has: [PLATFORM_HOST] },

  // The old marketplace's catalog and wishlist are gone from tallaby.com, but
  // search engines still crawl them (Search Console 404s, 2026-11-27): each
  // goes to its language's home page. The query (e.g. ?category=) is passed on
  // and ignored there; the home page's canonical has none.
  ...MARKETPLACE_PAGES.flatMap((page) =>
    [`/${page}`, `/${page}/:path*`].flatMap((source) => [
      { source, destination: "/", permanent: true, has: [PLATFORM_HOST] },
      { source: `/en${source}`, destination: "/en", permanent: true, has: [PLATFORM_HOST] },
    ]),
  ),

  // Old marketplace addresses with a page that does the same job now. The old
  // paths are gone for good, so these are permanent (308): a 307 tells search
  // engines to keep the old URL indexed (/help still had 154 Search Console
  // impressions in Sep–Nov 2026).
  { source: "/help", destination: "/faq", permanent: true, has: [PLATFORM_HOST] },
  { source: "/en/help", destination: "/en/faq", permanent: true, has: [PLATFORM_HOST] },
  { source: "/affiliate", destination: "/partners", permanent: true, has: [PLATFORM_HOST] },
  { source: "/en/affiliate", destination: "/en/partners", permanent: true, has: [PLATFORM_HOST] },
  // The affiliate program page became the partners page (ROADMAP.md F-218).
  { source: "/affiliates", destination: "/partners", permanent: true, has: [PLATFORM_HOST] },
  { source: "/en/affiliates", destination: "/en/partners", permanent: true, has: [PLATFORM_HOST] },

  // Media buyers became one kind of freelancer, on a site of its own (ROADMAP.md F-182).
  { source: "/media-buyers", destination: "https://talent.tallaby.com/join", permanent: true, has: [PLATFORM_HOST] },
  { source: "/en/media-buyers", destination: "https://talent.tallaby.com/en/join", permanent: true, has: [PLATFORM_HOST] },

  // /templates moved to themes.tallaby.com: templatesRedirect in lib/themes/themes-routing.ts, called by proxy.ts.

  // Seller onboarding lives in the dashboard.
  {
    source: "/onboarding",
    destination: "https://dashboard.tallaby.com/",
    permanent: false,
    has: [PLATFORM_HOST],
  },
  {
    source: "/en/onboarding",
    destination: "https://dashboard.tallaby.com/",
    permanent: false,
    has: [PLATFORM_HOST],
  },
];
