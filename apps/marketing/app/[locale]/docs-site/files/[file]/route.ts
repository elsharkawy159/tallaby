import { getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { getDocsPages } from "@/lib/docs/docs-content.server";
import { docsLlmsFullTxt, docsLlmsTxt, docsRobots, docsSearchIndex, docsSitemap, type DocsSectionTitle } from "@/lib/docs/docs-files.server";

/**
 * The docs host's machine-readable files; docs-routing.ts maps their public
 * names here. Only the search index differs by language.
 */

const TEXT = "text/plain; charset=utf-8";
const FILES: Record<string, { type: string; build: (locale: string, title: DocsSectionTitle) => string }> = {
  robots: { type: TEXT, build: docsRobots },
  sitemap: { type: "application/xml", build: () => docsSitemap(getDocsPages("en")) },
  llms: { type: TEXT, build: (_, title) => docsLlmsTxt(getDocsPages("en"), title) },
  "llms-ar": { type: TEXT, build: (_, title) => docsLlmsTxt(getDocsPages("ar"), title, "ar") },
  "llms-full": { type: TEXT, build: () => docsLlmsFullTxt(getDocsPages("en"), "en") },
  "llms-full-ar": { type: TEXT, build: () => docsLlmsFullTxt(getDocsPages("ar"), "ar") },
  search: { type: "application/json", build: (locale, title) => JSON.stringify(docsSearchIndex(getDocsPages(locale), title)) },
};

export function generateStaticParams() {
  return routing.locales.flatMap((locale) => Object.keys(FILES).map((file) => ({ locale, file })));
}

export async function GET(_request: Request, { params }: { params: Promise<{ locale: string; file: string }> }) {
  const { locale, file } = await params;
  const entry = FILES[file];
  if (!entry) return new Response(null, { status: 404 });
  const t = await getTranslations({ locale: file === "search" ? locale : file === "llms-ar" ? "ar" : "en", namespace: "docs.sections" });
  return new Response(entry.build(locale, (id) => t(`${id}.title`)), { headers: { "Content-Type": entry.type } });
}
