import { getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { docsNavigation, getDocsPages, getDocsSection } from "@/lib/docs/docs-content.server";
import { docsMarkdownResponse, docsSectionMarkdown } from "@/lib/docs/docs-files.server";

/** A section's Markdown twin, `/<section>.md` on the docs host: links to its pages. */
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return routing.locales.flatMap((locale) => docsNavigation(getDocsPages(locale)).map(({ id }) => ({ locale, section: id })));
}

export async function GET(_request: Request, { params }: { params: Promise<{ locale: string; section: string }> }) {
  const { locale, section: id } = await params;
  const section = getDocsSection(locale, id);
  if (!section) return new Response(null, { status: 404 });
  const t = await getTranslations({ locale, namespace: "docs.sections" });
  const text = { title: t(`${section.id}.title`), description: t(`${section.id}.description`) };
  return docsMarkdownResponse(docsSectionMarkdown(section, text, locale), locale, `/${section.id}`);
}
