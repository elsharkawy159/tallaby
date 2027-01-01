import path from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { withDevNoindex } from "@workspace/lib/env/noindex";

// Set only by the Dockerfile: `.next/standalone`, traced from the monorepo root so workspace packages are included.
const standalone = process.env.NEXT_OUTPUT === "standalone";

const nextConfig: NextConfig = {
  ...(standalone ? { output: "standalone" as const, outputFileTracingRoot: path.join(__dirname, "../..") } : {}),
  // `pnpm typecheck` covers it, as in the other apps.
  typescript: { ignoreBuildErrors: true },
  experimental: {
    // app/global-not-found.tsx: each part of the site has its own root layout.
    globalNotFound: true,
    // A product file of 2,000 rows, sent as text.
    serverActions: { bodySizeLimit: "4mb" },
  },
  // Stores keep this address in their pages, so its name never changes: a new version reaches them within minutes.
  headers: async () => [{ source: "/widget.js", headers: [{ key: "Cache-Control", value: "public, max-age=300, stale-while-revalidate=86400" }] }],
};

export default createNextIntlPlugin("./i18n/request.ts")(withDevNoindex(nextConfig));
