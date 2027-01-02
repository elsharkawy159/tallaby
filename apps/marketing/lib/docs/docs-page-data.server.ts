import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SITE_URL, SOCIAL_LINKS } from "@/lib/marketing/site.lib";
import { docsNavigation, getDocsPages } from "./docs-content.server";
import { DOCS_SECTIONS, type DocsAreaId, type DocsSectionId } from "./docs-sections";
import { docsHreflang, docsMarkdownUrl, docsUrl } from "./docs-urls.lib";

/** The menu as the browser gets it: titles and paths only. */
export type DocsMenuSection = {
  id: DocsSectionId;
  title: string;
  groups: { title: string | null; pages: { path: string; title: string }[] }[];
};
export type DocsMenuArea = { id: DocsAreaId; title: string; sections: DocsMenuSection[] };

/** The sections that have pages, under the headings they share. */
export async function getDocsMenu(locale: string): Promise<DocsMenuArea[]> {
  const t = await getTranslations({ locale, namespace: "docs" });
  const areas: DocsMenuArea[] = [];
  for (const section of docsNavigation(getDocsPages(locale))) {
    const id = DOCS_SECTIONS.find((entry) => entry.id === section.id)!.area;
    if (areas.at(-1)?.id !== id) areas.push({ id, title: t(`areas.${id}`), sections: [] });
    areas.at(-1)!.sections.push({
      id: section.id,
      title: t(`sections.${section.id}.title`),
      groups: section.groups.map((group) => ({ title: group.title, pages: group.pages.map(({ path, title }) => ({ path, title })) })),
    });
  }
  return areas;
}

/**
 * Title, description, canonical, hreflang, the Markdown twin and share data on
 * the docs origin. `updated` marks an article; the home page ("/") has its own
 * full title and its language's llms.txt as its Markdown.
 */
export async function docsMetadata({
  locale,
  path,
  title,
  description,
  updated,
}: {
  locale: string;
  path: string;
  title: string;
  description: string;
  updated?: string;
}): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: "docs.meta" });
  const url = docsUrl(locale, path);
  const home = path === "/";
  const images = [{ url: `${SITE_URL}/og-image.jpg`, width: 1200, height: 630, alt: t("siteName") }];
  return {
    title: home ? { absolute: title } : title,
    description,
    alternates: {
      canonical: url,
      languages: docsHreflang(path),
      types: { "text/markdown": docsMarkdownUrl(locale, path) },
    },
    openGraph: {
      ...(updated ? { type: "article", modifiedTime: updated } : { type: "website" }),
      siteName: t("siteName"),
      locale: locale === "ar" ? "ar_EG" : "en_US",
      alternateLocale: locale === "ar" ? "en_US" : "ar_EG",
      url,
      title,
      description,
      images,
    },
    twitter: { card: "summary_large_image", site: SOCIAL_LINKS.x.handle, title, description, images },
  };
}
