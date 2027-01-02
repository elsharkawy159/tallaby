import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { DocsSearchTrigger } from "@/components/docs/docs-search.client";
import { JsonLd } from "@/components/marketing/site/json-ld";
import { Container } from "@/components/marketing/site/layout-primitives";
import { docsMetadata, getDocsMenu } from "@/lib/docs/docs-page-data.server";
import { docsPath, docsUrl } from "@/lib/docs/docs-urls.lib";
import { docsWebsiteSchema } from "@/lib/marketing/structured-data.lib";

type Props = { params: Promise<{ locale: string }> };

/** Pages shown per section; the rest are on the section's own page. */
const MAIN_PAGES = 5;

// Static HTML; the build fails if this page would render per request.
export const ensureStatic = "navigation";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "docs.meta" });
  return docsMetadata({ locale, path: "/", title: t("title"), description: t("description") });
}

/** The docs home: one line, the search, then the contents by area, the way a manual opens. */
export default async function DocsHomePage({ params }: Props) {
  const { locale } = await params;
  const [t, tSections, tMeta, menu] = await Promise.all([getTranslations("docs.home"), getTranslations("docs.sections"), getTranslations("docs.meta"), getDocsMenu(locale)]);
  return (
    <main id="main">
      <JsonLd data={docsWebsiteSchema({ url: docsUrl(locale, "/"), name: tMeta("siteName"), description: tMeta("description"), inLanguage: locale })} />
      <Container className="max-w-[1120px] pt-10 pb-20 md:pt-16">
        <h1 className="text-[30px] leading-[1.35] font-bold text-ink-900 md:text-[38px]">{t("title")}</h1>
        <p className="mt-2 text-[17px] text-ink-600">{t("intro")}</p>
        <DocsSearchTrigger variant="bar" className="mt-6 h-12 w-full max-w-[560px] text-base" />
        <div className="mt-10 border-b border-line md:mt-14">
          {menu.map((area) => (
            <section
              key={area.id}
              aria-labelledby={`area-${area.id}`}
              className="grid gap-x-10 gap-y-6 border-t border-line py-8 lg:grid-cols-[190px_minmax(0,1fr)]"
            >
              <h2 id={`area-${area.id}`} className="text-[15px] leading-[1.8] font-semibold text-ink-500">
                {area.title}
              </h2>
              <div className="grid gap-x-12 gap-y-9 sm:grid-cols-2">
                {area.sections.map((section) => {
                  const pages = section.groups.flatMap((group) => group.pages);
                  // "All 6 pages" in place of the sixth would save nothing.
                  const shown = pages.length > MAIN_PAGES + 1 ? pages.slice(0, MAIN_PAGES) : pages;
                  return (
                    <div key={section.id}>
                      <h3 className="text-lg leading-[1.5] font-bold">
                        <Link href={docsPath(locale, `/${section.id}`)} prefetch={false} className="text-ink-900 underline-offset-4 hover:underline">
                          {section.title}
                        </Link>
                      </h3>
                      <p className="mt-0.5 text-[14.5px] text-pretty text-ink-500">{tSections(`${section.id}.description`)}</p>
                      <ul className="mt-2">
                        {shown.map((page) => (
                          <li key={page.path}>
                            <Link
                              href={docsPath(locale, page.path)}
                              prefetch={false}
                              className="block py-1.5 text-[15.5px] leading-[1.6] text-ink-brand underline-offset-4 hover:underline md:py-1"
                            >
                              {page.title}
                            </Link>
                          </li>
                        ))}
                      </ul>
                      {shown.length < pages.length ? (
                        <Link
                          href={docsPath(locale, `/${section.id}`)}
                          prefetch={false}
                          className="block py-1.5 text-[14.5px] font-semibold text-ink-600 underline-offset-4 hover:text-ink-900 hover:underline md:py-1"
                        >
                          {t("all", { count: String(pages.length) })}
                        </Link>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </Container>
    </main>
  );
}
