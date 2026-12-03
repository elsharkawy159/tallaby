import { routing } from "@/i18n/routing";
import { getDocsPage, getDocsPages } from "@/lib/docs/docs-content.server";
import { docsMarkdownResponse, docsPageMarkdown } from "@/lib/docs/docs-files.server";

/** A page's Markdown twin, `<page>.md` on the docs host. */
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return routing.locales.flatMap((locale) => getDocsPages(locale).map(({ section, slug }) => ({ locale, section, slug })));
}

export async function GET(_request: Request, { params }: { params: Promise<{ locale: string; section: string; slug: string }> }) {
  const { locale, section, slug } = await params;
  const page = getDocsPage(locale, section, slug);
  if (!page) return new Response(null, { status: 404 });
  return docsMarkdownResponse(docsPageMarkdown(page, locale), locale, page.path);
}
