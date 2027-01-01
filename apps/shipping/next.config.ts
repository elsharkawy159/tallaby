import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { withDevNoindex } from "@workspace/lib/env/noindex";

const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  // Every page renders a static frame (title, labels, nav) per language and
  // streams its data inside <Suspense> (same approach as apps/admin). The
  // language is the internal `[locale]` segment the proxy rewrites to from the
  // `locale` cookie, so URLs stay unprefixed.
  cacheComponents: true,
  // A <Link> prefetches the destination's shared App Shell only.
  partialPrefetching: true,
  // Matches admin/dashboard/ecommerce: `next build` no longer runs its own
  // full tsc pass, avoiding a redundant type-check on every Vercel build.
  // Run `pnpm typecheck` locally/in CI before merging.
  typescript: { ignoreBuildErrors: true },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "sakwqwocbccpyrmwjowq.supabase.co",
      },
      {
        protocol: "https",
        hostname: "cxqjrwjianxskhzmrkla.supabase.co",
      },
    ],
  },
};

export default withNextIntl(withDevNoindex(nextConfig));
