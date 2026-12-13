import { getTranslations } from "next-intl/server";
import type { AppCategory } from "@workspace/apps";
import { routing } from "@/i18n/routing";
import { appsLlmsTxt, appsRobots, appsSitemap } from "@/lib/apps-site/apps-seo.lib";

/** The apps host's robots.txt, sitemap.xml and llms.txt; apps-routing.ts maps their public names here. */

type Words = (key: string) => string;
const TEXT = "text/plain; charset=utf-8";
const FILES: Record<string, { type: string; build: (t: Words) => string }> = {
  robots: { type: TEXT, build: appsRobots },
  sitemap: { type: "application/xml", build: appsSitemap },
  // In English, as tallaby.com's and the docs' llms.txt; each app also names itself in Arabic.
  llms: { type: TEXT, build: (t) => appsLlmsTxt({ description: t("meta.description"), categoryName: (category: AppCategory) => t(`categories.${category}.name`) }) },
};

// One address whatever the language, so one copy of each.
export function generateStaticParams() {
  return Object.keys(FILES).map((file) => ({ locale: routing.defaultLocale, file }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ locale: string; file: string }> }) {
  const entry = FILES[(await params).file];
  if (!entry) return new Response(null, { status: 404 });
  const t = await getTranslations({ locale: "en", namespace: "apps" });
  return new Response(entry.build(t as Words), { headers: { "Content-Type": entry.type } });
}
