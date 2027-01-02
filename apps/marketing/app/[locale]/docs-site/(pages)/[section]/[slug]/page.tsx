import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { CodeCopyListener, CopyMarkdownButton } from "@/components/docs/docs-article-tools.client";
import { DocsToc } from "@/components/docs/docs-toc.client";
import { BackArrow, ForwardArrow, ForwardChevron } from "@/components/marketing/site/direction-icons";
import { JsonLd } from "@/components/marketing/site/json-ld";
import { docsNeighbours, getDocsPage, getDocsPages } from "@/lib/docs/docs-content.server";
import { type DocsMarkdownLabels, renderDocsMarkdown } from "@/lib/docs/docs-markdown.server";
import { docsMetadata } from "@/lib/docs/docs-page-data.server";
import { docsPath, docsUrl } from "@/lib/docs/docs-urls.lib";
import { formatLongDate } from "@/lib/marketing/format.lib";
import { breadcrumbSchema, techArticleSchema } from "@/lib/marketing/structured-data.lib";

type Props = { params: Promise<{ locale: string; section: string; slug: string }> };

export function generateStaticParams({ params }: { params: { locale: string } }) {
  return getDocsPages(params.locale).map(({ section, slug }) => ({ section, slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, section, slug } = await params;
  const page = getDocsPage(locale, section, slug);
  return page ? docsMetadata({ locale, path: page.path, title: page.title, description: page.description, updated: page.updated }) : {};
}

/**
 * The article's HTML, cached for good (`max`): docs change only with a deploy, and a
 * "use cache" entry never outlives it. Shiki reads the clock while it highlights code,
 * which a static page may only do inside a cache.
 */
async function articleHtml(locale: string, section: string, slug: string, labels: DocsMarkdownLabels): Promise<string> {
  "use cache";
  cacheLife("max");
  const page = getDocsPage(locale, section, slug);
  return page ? renderDocsMarkdown(page, { locale, labels }) : "";
}

export default async function DocsArticlePage({ params }: Props) {
  const { locale, section, slug } = await params;
  const page = getDocsPage(locale, section, slug);
  if (!page) notFound();

  const [t, tSections, tMeta] = await Promise.all([getTranslations("docs.page"), getTranslations("docs.sections"), getTranslations("docs.meta")]);
  const html = await articleHtml(locale, section, slug, {
    note: t("note"),
    tip: t("tip"),
    warning: t("warning"),
    copyCode: t("copyCode"),
    table: t("table"),
    external: t("external"),
  });
  const toc = page.headings.filter((heading) => heading.level <= 3);
  const { previous, next } = docsNeighbours(getDocsPages(locale), page.path);
  const sectionTitle = tSections(`${page.section}.title`);
  const sectionPath = `/${page.section}`;
  const markdownHref = `${docsPath(locale, page.path)}.md`;
  const url = docsUrl(locale, page.path);

  return (
    <div className="min-w-0 xl:grid xl:grid-cols-[minmax(0,1fr)_208px] xl:gap-12">
      <JsonLd data={techArticleSchema({ url, headline: page.title, description: page.description, inLanguage: locale, dateModified: page.updated, section: sectionTitle, keywords: page.keywords })} />
      <JsonLd
        data={breadcrumbSchema([
          { name: tMeta("siteName"), url: docsUrl(locale, "/") },
          { name: sectionTitle, url: docsUrl(locale, sectionPath) },
          { name: page.title, url },
        ])}
      />
      <main id="main" className="mx-auto w-full max-w-[760px] min-w-0 pt-7 pb-16 md:pt-9">
        <nav aria-label={t("breadcrumb")} className="text-[13px] text-ink-500">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link href={docsPath(locale, "/")} className="hover:text-ink-900">
                {tMeta("siteName")}
              </Link>
            </li>
            <li className="flex items-center gap-1.5">
              <ForwardChevron />
              <Link href={docsPath(locale, sectionPath)} className="hover:text-ink-900">
                {sectionTitle}
              </Link>
            </li>
          </ol>
        </nav>
        <h1 className="mt-3 text-[28px] leading-[1.4] font-bold text-balance text-ink-900 md:text-[34px]">{page.title}</h1>
        <p className="mt-2 text-[17px] leading-[1.75] text-pretty text-ink-600">{page.description}</p>
        <div data-print="hide" className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-line pb-4 text-[13px] font-medium text-ink-500">
          <CopyMarkdownButton href={markdownHref} />
          <a href={markdownHref} className="py-1 hover:text-ink-900">
            {t("viewMarkdown")}
          </a>
        </div>
        {/* The repo's own content, through docs-markdown.server.ts, which lets no raw HTML out. */}
        <article className="docs-prose" dangerouslySetInnerHTML={{ __html: html }} />
        <CodeCopyListener />
        <p className="mt-12 text-[13px] text-ink-500">
          <time dateTime={page.updated}>{t("updated", { date: formatLongDate(page.updated, locale) })}</time>
        </p>
        <nav aria-label={t("pager")} data-print="hide" className="mt-4 flex flex-col justify-between gap-5 border-t border-line pt-5 sm:flex-row">
          {previous ? (
            <Link href={docsPath(locale, previous.path)} rel="prev" className="group">
              <span className="flex items-center gap-1.5 text-[13px] text-ink-500">
                <BackArrow className="size-3.5" />
                {t("previous")}
              </span>
              <span className="font-semibold text-ink-brand underline-offset-4 group-hover:underline">{previous.title}</span>
            </Link>
          ) : null}
          {next ? (
            <Link href={docsPath(locale, next.path)} rel="next" className="group text-end sm:ms-auto">
              <span className="flex items-center justify-end gap-1.5 text-[13px] text-ink-500">
                {t("next")}
                <ForwardArrow className="size-3.5" />
              </span>
              <span className="font-semibold text-ink-brand underline-offset-4 group-hover:underline">{next.title}</span>
            </Link>
          ) : null}
        </nav>
      </main>
      <aside data-print="hide" className="hidden xl:block">
        {toc.length > 1 ? (
          <div className="sticky top-[60px] max-h-[calc(100dvh-60px)] overflow-y-auto py-9 docs-scroll">
            <DocsToc title={t("onThisPage")} headings={toc} />
          </div>
        ) : null}
      </aside>
    </div>
  );
}
