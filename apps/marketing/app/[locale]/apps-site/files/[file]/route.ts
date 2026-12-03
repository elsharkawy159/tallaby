import { routing } from "@/i18n/routing";
import { appsRobots, appsSitemap } from "@/lib/apps-site/apps-seo.lib";

/** The apps host's robots.txt and sitemap.xml; apps-routing.ts maps their public names here. */
export const dynamic = "force-static";
export const dynamicParams = false;

const FILES: Record<string, { type: string; build: () => string }> = {
  robots: { type: "text/plain; charset=utf-8", build: appsRobots },
  sitemap: { type: "application/xml", build: appsSitemap },
};

// One address whatever the language, so one copy of each.
export function generateStaticParams() {
  return Object.keys(FILES).map((file) => ({ locale: routing.defaultLocale, file }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ locale: string; file: string }> }) {
  const entry = FILES[(await params).file];
  if (!entry) return new Response(null, { status: 404 });
  return new Response(entry.build(), { headers: { "Content-Type": entry.type } });
}
