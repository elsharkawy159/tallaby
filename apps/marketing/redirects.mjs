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
  { source: "/affiliate", destination: "/affiliates", permanent: true, has: [PLATFORM_HOST] },
  { source: "/en/affiliate", destination: "/en/affiliates", permanent: true, has: [PLATFORM_HOST] },

  // Templates deleted when accessories switched to one template per niche
  // (ROADMAP F-90, 2026-11-12): their pages go to the accessories gallery.
  ...["lulu", "mahr", "jewelry-bold"].flatMap((id) => [
    { source: `/templates/${id}`, destination: "/templates?category=jw", permanent: false, has: [PLATFORM_HOST] },
    { source: `/en/templates/${id}`, destination: "/en/templates?category=jw", permanent: false, has: [PLATFORM_HOST] },
  ]),
  // Templates deleted when every other industry switched to one template per
  // niche (ROADMAP F-90, 2026-11-12): each page goes to its old category's gallery.
  ...Object.entries({
    fa: ["kettan", "nasig", "mawsem"],
    el: ["arcade", "tany", "electronics-bold", "electronics-warm"],
    be: ["bashra", "kohl", "perfumes-luxe", "perfumes-warm"],
    ho: ["sakan", "dar", "mobilia", "nour", "salon", "furniture-bold", "furniture-warm", "daily"],
    fo: ["harvest", "sabaho", "grocery-bold"],
    ki: ["mama"],
    sp: ["pace", "rep", "boxing", "nashat", "sports-warm"],
    au: ["drive", "pitstop", "tarik"],
    ge: ["gifts-bold"],
  }).flatMap(([category, ids]) =>
    ids.flatMap((id) => [
      { source: `/templates/${id}`, destination: `/templates?category=${category}`, permanent: false, has: [PLATFORM_HOST] },
      { source: `/en/templates/${id}`, destination: `/en/templates?category=${category}`, permanent: false, has: [PLATFORM_HOST] },
    ]),
  ),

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
