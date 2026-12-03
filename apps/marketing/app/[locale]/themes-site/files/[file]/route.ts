import { routing } from "@/i18n/routing";
import { themesRobots, themesSitemap } from "@/lib/themes/themes-seo.lib";
import { getThemes } from "@/lib/themes/themes.server";

/** The themes host's robots.txt and sitemap.xml; themes-routing.ts maps their public names here. */
export const dynamic = "force-static";
export const dynamicParams = false;

const FILES: Record<string, { type: string; build: () => string | Promise<string> }> = {
  robots: { type: "text/plain; charset=utf-8", build: themesRobots },
  sitemap: { type: "application/xml", build: async () => themesSitemap(await getThemes(routing.defaultLocale)) },
};

// One address whatever the language, so one copy of each.
export function generateStaticParams() {
  return Object.keys(FILES).map((file) => ({ locale: routing.defaultLocale, file }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ locale: string; file: string }> }) {
  const entry = FILES[(await params).file];
  if (!entry) return new Response(null, { status: 404 });
  return new Response(await entry.build(), { headers: { "Content-Type": entry.type } });
}
