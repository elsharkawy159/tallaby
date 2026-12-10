import { souqOrigin } from "@workspace/lib/storefront/platform-hosts";
import { serializeRobots } from "@/lib/sitemap/robots.lib";
import { souqRobotsFile } from "@/lib/souq/souq-crawl.lib";
import { routing } from "@/i18n/routing";

export async function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

/**
 * souq.tallaby.com/robots.txt (F-118g), reached only through the rewrite in
 * lib/souq-routing.ts; /souq-site paths 404 on every other host.
 */
export async function GET() {
  return new Response(serializeRobots(souqRobotsFile(souqOrigin())), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
