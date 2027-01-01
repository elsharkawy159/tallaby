import path from "node:path";
import { pathToFileURL } from "node:url";
import { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { OPTIMIZED_IMAGE_HOSTS } from "./lib/image-hosts";
import { withDevNoindex } from "@workspace/lib/env/noindex";

// Self-hosted Docker image (docs/plans/hetzner-migration.md §6 step 2.1):
// `NEXT_OUTPUT=standalone` (set only by apps/dashboard/Dockerfile) emits
// `.next/standalone`, traced from the monorepo root so workspace packages are
// included. Without the flag (Vercel) the config is exactly as before.
const standalone = process.env.NEXT_OUTPUT === "standalone";

const nextConfig: NextConfig = {
  ...(standalone ? { output: "standalone" as const, outputFileTracingRoot: path.join(__dirname, "../..") } : {}),
  // Rollout in docs/plans/dashboard-static-shell.md: segments keep
  // `instant = false` until they adopt a static shell.
  cacheComponents: true,
  // Links prefetch each route's App Shell once (static frame + per-session
  // header), so a click shows the page frame instantly and data streams in.
  // No link sets `prefetch`; see the Next 16.5 "Adopting Partial Prefetching" guide.
  partialPrefetching: true,
  typescript: { ignoreBuildErrors: true },
  experimental: {
    // app/global-not-found.tsx: the root layout sits under [locale] (owner, plan §5.4).
    globalNotFound: true,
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
    remotePatterns: OPTIMIZED_IMAGE_HOSTS.map((hostname) => ({
      protocol: "https" as const,
      hostname,
    })),
  },
  // Only `next dev --webpack` (builds use Turbopack, which needs nothing): a server
  // thread (`@workspace/store-sections/code-import-worker`) is a file on disk, not
  // under the browser's `/_next/`.
  webpack(config, { isServer }) {
    if (isServer) config.output.workerPublicPath = `${pathToFileURL(config.output.path).href}/`;
    return config;
  },
  // Push alerts service worker (F-06): never cached, so a fixed sw.js reaches
  // every device on its next visit (Next docs, Progressive Web Apps guide).
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

const withNextIntl = createNextIntlPlugin();
export default withNextIntl(withDevNoindex(nextConfig));
