import { getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { buildChangelogRss } from "@/lib/changelog/changelog.lib";
import { getChangelogEntries } from "@/lib/changelog/changelog.server";
import { localizedUrl } from "@/lib/marketing/seo.lib";

/** /changelog/rss.xml and /en/changelog/rss.xml: RSS 2.0, built with the pages. */
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  const xml = buildChangelogRss({
    locale,
    title: t("changelog.title"),
    description: t("changelog.description"),
    entries: getChangelogEntries(locale),
    url: (path) => localizedUrl(locale, path),
  });
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
