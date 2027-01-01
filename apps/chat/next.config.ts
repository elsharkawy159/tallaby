import path from "node:path";
import type { NextConfig } from "next";

// Set only by the Dockerfile: `.next/standalone`, traced from the monorepo root so workspace packages are included.
const standalone = process.env.NEXT_OUTPUT === "standalone";

const nextConfig: NextConfig = {
  ...(standalone ? { output: "standalone" as const, outputFileTracingRoot: path.join(__dirname, "../..") } : {}),
  // `pnpm typecheck` covers it, as in the other apps.
  typescript: { ignoreBuildErrors: true },
  // Stores keep this address in their pages, so its name never changes: a new version reaches them within minutes.
  headers: async () => [{ source: "/widget.js", headers: [{ key: "Cache-Control", value: "public, max-age=300, stale-while-revalidate=86400" }] }],
};

export default nextConfig;
