import path from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { withDevNoindex } from "@workspace/lib/env/noindex";

// Set only by the Dockerfile: `.next/standalone`, traced from the monorepo root so workspace packages are included.
const standalone = process.env.NEXT_OUTPUT === "standalone";
// Pictures come from the project's own Supabase Storage and nowhere else.
const storage = process.env.NEXT_PUBLIC_SUPABASE_URL;

const nextConfig: NextConfig = {
  ...(standalone ? { output: "standalone" as const, outputFileTracingRoot: path.join(__dirname, "../..") } : {}),
  cacheComponents: true,
  partialPrefetching: true,
  // `pnpm typecheck` covers it, as in the other apps.
  typescript: { ignoreBuildErrors: true },
  experimental: {
    // app/global-not-found.tsx: the root layout sits under [locale].
    globalNotFound: true,
  },
  images: {
    // An upload never replaces a file, so its sizes can stay cached for 30 days.
    minimumCacheTTL: 2_592_000,
    deviceSizes: [640, 828, 1200, 1920],
    imageSizes: [64, 128, 256, 384],
    remotePatterns: storage ? [new URL("/storage/v1/object/public/freelancers/**", storage)] : [],
  },
};

export default createNextIntlPlugin("./i18n/request.ts")(withDevNoindex(nextConfig));
