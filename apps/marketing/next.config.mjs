import path from "node:path";
import { fileURLToPath } from "node:url";
import createNextIntlPlugin from "next-intl/plugin";
import { redirects } from "./redirects.mjs";
import { platformRedirects } from "./platform-redirects.mjs";
import { withDevNoindex } from "@workspace/lib/env/noindex";
const withNextIntl = createNextIntlPlugin();

// Self-hosted Docker image (docs/plans/hetzner-migration.md): `NEXT_OUTPUT=standalone`
// emits `.next/standalone`, traced from the monorepo root so workspace packages
// are included (same switch as apps/dashboard/next.config.ts).
const standalone = process.env.NEXT_OUTPUT === "standalone";
const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");

const nextConfig = {
  ...(standalone ? { output: "standalone", outputFileTracingRoot: repoRoot } : {}),
  // The docs pages are static, but their 404 reads the folder at run time for its menu.
  // The sitemap is rebuilt daily at run time and lists the changelog entries.
  outputFileTracingIncludes: { "/*/docs-site/**": ["./content/docs/**/*"], "/sitemap.xml": ["./content/changelog/**/*"] },
  typescript: { ignoreBuildErrors: true },
  // Cache Components: the public pages are prerendered as static HTML, their data cached with
  // "use cache" + cacheLife/cacheTag, and each route group declares `ensureStatic` so a later
  // change can't make a page render per request.
  cacheComponents: true,
  // A <Link> prefetches one shared App Shell per route instead of the whole page it points to.
  partialPrefetching: true,
  // The windows the pages had as `export const revalidate` before Cache Components, now set per
  // cached read with `cacheLife("<name>")`. A page is rebuilt as often as its shortest one. `expire`
  // stays a year like ISR's, so a quiet page is served stale and rebuilt in the background.
  cacheLife: {
    // The home page's live facts: the newest stores and Tallaby Pay's switch (was `revalidate = 60`).
    minute: { stale: 30, revalidate: 60, expire: 31_536_000 },
    // apps.tallaby.com: Tallaby Pay's switch (was `revalidate = 600`).
    tenMinutes: { stale: 300, revalidate: 600, expire: 31_536_000 },
    // The store directory (/stores, the sitemap, the home logo strip; was 900).
    quarterHour: { stale: 300, revalidate: 900, expire: 31_536_000 },
    // The exchange rates behind every price (the billing cron's interval; cleared by `billing:rate`).
    threeHours: { stale: 300, revalidate: 10_800, expire: 31_536_000 },
    // Daily facts: the date (compare pages turn noindex as their facts age), platform counts, templates.
    day: { stale: 300, revalidate: 86_400, expire: 31_536_000 },
  },
  transpilePackages: ["@workspace/ui"],
  // Avoid serving stale homepage RSC payloads on client-side navigation.
  experimental: {
    // app/global-not-found.tsx: the root layout sits under [locale].
    globalNotFound: true,
    // inlineCss stays off (2026-11-06). It put ~445 KB of CSS (341 KB Tailwind, 70 KB @font-face) in a
    // <style> before every <meta> (React writes styles first), so a store product page's og:image sat at
    // byte ~455,000, past where WhatsApp and other link previews stop reading; the same CSS was also
    // repeated twice in the RSC payload (2.0 MB of HTML instead of ~0.7 MB). It was on for PageSpeed
    // (2026-10-30, est. 490 ms on mobile); the stylesheets are cached <link>s again.
    // inlineCss: true,
    staleTimes: {
      dynamic: 0,
      static: 30,
    },
  },
  poweredByHeader: false,
  // Link-preview crawlers that read only the HTML get the metadata in <head> (not streamed into <body>).
  // Next 16.3's default list (next/dist/shared/lib/router/utils/html-bots.js), which this replaces,
  // plus TelegramBot, Facebot, meta-externalagent, Pinterest, Viber, Snapchat, Embedly, Iframely, Mastodon.
  htmlLimitedBots:
    /[\w-]+-Google|Google-[\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight|TelegramBot|Facebot|meta-externalagent|Pinterest|Viber|Snapchat|Embedly|Iframely|Mastodon/i,
  // Baseline headers for every host. No X-Frame-Options / frame-ancestors:
  // the dashboard editor and site preview embed storefronts in iframes.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      // Old marketplace policy pages: still reachable on tallaby.com but written for the marketplace
      // (docs/seo-audit-tallaby-com.md), so out of search there. Store hosts are not matched.
      ...["shipping", "returns", "payment", "cookies"].flatMap((page) => [`/${page}`, `/en/${page}`]).map((source) => ({
        source,
        has: [{ type: "host", value: "(?:www\\.)?tallaby\\.com" }],
        headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }],
      })),
      // The address of these pages holds the token of an invite email (F-202d).
      ...["/invite/:path*", "/:locale(ar|en)/invite/:path*"].map((source) => ({
        source,
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        ],
      })),
      // The section and template library and the WhatsApp messages page are open but never indexed (also a noindex meta).
      ...["dev-library", "whatsapp-messages"].flatMap((page) => [`/${page}`, `/${page}/:path*`, `/:locale(ar|en)/${page}`, `/:locale(ar|en)/${page}/:path*`]).map((source) => ({
        source,
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }],
      })),
    ];
  },
  // The list lives in redirects.mjs; then the storefront pages that moved to
  // account.<root> and preview.<root> (platform-redirects.mjs).
  async redirects() {
    return [...redirects, ...platformRedirects()];
  },
  images: {
    // Storage paths are unique (uploads never overwrite), so optimized sizes
    // stay cached 30 days instead of the 4 h default (docs/egress-audit.md §9).
    minimumCacheTTL: 2_592_000,
    // Half of Next's 16 widths (owner, 2026-12-03): every width of a photo downloads its original again
    // from Supabase, about 23,000 requests a day. 1920 is the largest a page shows.
    deviceSizes: [640, 828, 1200, 1920],
    imageSizes: [64, 128, 256, 384],
    // Vercel Image Optimization returns 402 once the included quota is used.
    // unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "sakwqwocbccpyrmwjowq.supabase.co",
      },
      {
        protocol: "https",
        hostname: "cxqjrwjianxskhzmrkla.supabase.co",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "images.pexels.com",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      {
        protocol: "https",
        hostname: "platform-lookaside.fbsbx.com",
      },
      {
        protocol: "https",
        hostname: "graph.facebook.com",
      },
      {
        protocol: "https",
        hostname: "avatars.githubusercontent.com",
      },
      {
        protocol: "https",
        hostname: "cdn.simpleicons.org",
      },
    ],
  },
};

export default withNextIntl(withDevNoindex(nextConfig));
