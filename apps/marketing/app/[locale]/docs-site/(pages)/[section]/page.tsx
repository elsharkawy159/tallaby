import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { JsonLd } from "@/components/marketing/site/json-ld";
import { docsNavigation, getDocsPages, getDocsSection } from "@/lib/docs/docs-content.server";
import { docsMetadata } from "@/lib/docs/docs-page-data.server";
import { docsPath, docsUrl } from "@/lib/docs/docs-urls.lib";
import { breadcrumbSchema } from "@/lib/marketing/structured-data.lib";

type Props = { params: Promise<{ locale: string; section: string }> };

export const dynamicParams = false;

export function generateStaticParams({ params }: { params: { locale: string } }) {
  return docsNavigation(getDocsPages(params.locale)).map(({ id }) => ({ section: id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, section: id } = await params;
  const section = getDocsSection(locale, id);
  if (!section) return {};
  const t = await getTranslations({ locale, namespace: "docs.sections" });
  return docsMetadata({ locale, path: `/${section.id}`, title: t(`${section.id}.title`), description: t(`${section.id}.description`) });
}

/** A section's pages, each with what it answers. */
export default async function DocsSectionPage({ params }: Props) {
  const { locale, section: id } = await params;
  const section = getDocsSection(locale, id);
  if (!section) notFound();

  const [t, tPage, tMeta] = await Promise.all([getTranslations("docs.sections"), getTranslations("docs.page"), getTranslations("docs.meta")]);
  const title = t(`${section.id}.title`);
  // Without groups the page titles come right under the h1.
  const PageHeading = section.groups.some((group) => group.title) ? "h3" : "h2";
  return (
    <main id="main" className="w-full max-w-[860px] min-w-0 pt-7 pb-20 md:pt-9">
      <JsonLd
        data={breadcrumbSchema([
          { name: tMeta("siteName"), url: docsUrl(locale, "/") },
          { name: title, url: docsUrl(locale, `/${section.id}`) },
        ])}
      />
      <nav aria-label={tPage("breadcrumb")} className="text-[13px] text-ink-500">
        <Link href={docsPath(locale, "/")} className="hover:text-ink-900">
          {tMeta("siteName")}
        </Link>
      </nav>
      <h1 className="mt-3 text-[28px] leading-[1.4] font-bold text-balance text-ink-900 md:text-[34px]">{title}</h1>
      <p className="mt-2 text-[17px] leading-[1.75] text-pretty text-ink-600">{t(`${section.id}.description`)}</p>
      {section.groups.map((group) => (
        <div key={group.title ?? ""} className="mt-9">
          {group.title ? <h2 className="mb-3 text-lg leading-[1.5] font-bold text-ink-900">{group.title}</h2> : null}
          <ul className="border-t border-line">
            {group.pages.map((page) => (
              <li key={page.path} className="border-b border-line">
                <Link href={docsPath(locale, page.path)} prefetch={false} className="group block py-3.5">
                  <PageHeading className="text-[16px] leading-[1.6] font-semibold text-ink-brand underline-offset-4 group-hover:underline">{page.title}</PageHeading>
                  <p className="mt-0.5 text-[14.5px] leading-[1.7] text-pretty text-ink-600">{page.description}</p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </main>
  );
}
