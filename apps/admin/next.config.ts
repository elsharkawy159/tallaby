import path from "node:path";
import type { NextConfig } from "next";
import { OPTIMIZED_IMAGE_HOSTS } from "./lib/image-hosts";
import { withDevNoindex } from "@workspace/lib/env/noindex";

// Self-hosted Docker image (docs/plans/hetzner-migration.md §6 step 2.1):
// `NEXT_OUTPUT=standalone` (set only by apps/admin/Dockerfile) emits
// `.next/standalone`, traced from the monorepo root so workspace packages are
// included. Without the flag (Vercel) the config is exactly as before.
const standalone = process.env.NEXT_OUTPUT === "standalone";

// Pages removed on 2026-12-25 (ROADMAP.md F-156): old links and bookmarks open Home.
const REMOVED_PAGES = ["/templates", "/sections", "/external-orders", "/pricing-calculator"];

const nextConfig: NextConfig = {
  redirects: async () => [
    ...REMOVED_PAGES.map((page) => ({ source: `${page}/:path*`, destination: "/", permanent: false })),
    // One page checks every ID since F-217.
    { source: "/tallaby-pay/kyc", destination: "/identity-checks", permanent: false },
    { source: "/referrals", has: [{ type: "query", key: "view", value: "ids" }], destination: "/identity-checks", permanent: false },
  ],
  ...(standalone ? { output: "standalone" as const, outputFileTracingRoot: path.join(__dirname, "../..") } : {}),
  // `eslint` was removed in Next.js 16 — builds no longer run ESLint, so the
  // key only produced an "Unrecognized key(s)" warning on every dev start.
  // Linting runs via the `lint` script instead.
  // Pages render a static frame and stream admin data inside <Suspense>
  // (same approach as apps/dashboard, docs/plans/dashboard-static-shell.md).
  cacheComponents: true,
  // Links prefetch each route's App Shell once (static frame + per-session
  // header), so a click shows the page frame instantly and data streams in.
  // No link sets `prefetch`; see the Next 16.5 "Adopting Partial Prefetching" guide.
  partialPrefetching: true,
  typescript: { ignoreBuildErrors: true },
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
};

export default withDevNoindex(nextConfig);
