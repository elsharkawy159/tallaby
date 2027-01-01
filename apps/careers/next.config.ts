import path from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { withDevNoindex } from "@workspace/lib/env/noindex";

// Set only by the Dockerfile: `.next/standalone`, traced from the monorepo root so workspace packages are included.
const standalone = process.env.NEXT_OUTPUT === "standalone";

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
};

export default createNextIntlPlugin("./i18n/request.ts")(withDevNoindex(nextConfig));
