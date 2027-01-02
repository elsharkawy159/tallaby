import { docsOrigin } from "@workspace/lib/storefront/platform-hosts";
import { routing } from "@/i18n/routing";
import { serializeMarketingSitemap } from "@/lib/marketing/sitemap.lib";
import { serializeRobots } from "@/lib/sitemap/robots.lib";
import type { DocsNavSection, DocsPage } from "./docs-content.server";
import { docsPlainText, mapDocsLinks } from "./docs-markdown.server";
import type { DocsSearchEntry } from "@workspace/lib/docs/docs-search";
import { DOCS_SECTIONS, type DocsSectionId } from "./docs-sections";
import { docsHreflang, docsUrl } from "./docs-urls.lib";

/** The files of docs.tallaby.com that machines read: Markdown twins, llms files, sitemap, robots, search index. */

/** A section's title in the file's language, from the messages. */
export type DocsSectionTitle = (id: DocsSectionId) => string;

const markdownUrl = (locale: string, path: string) => `${docsUrl(locale, path)}.md`;

/** "/sell/shipping#zones" → the absolute address of that page's Markdown; "#zones" and full addresses stay. */
function absoluteLink(locale: string, href: string): string {
  if (!href.startsWith("/")) return href;
  const [path, hash] = href.split("#") as [string, string | undefined];
  const url = path === "/" ? docsUrl(locale, "/") : markdownUrl(locale, path);
  return hash === undefined ? url : `${url}#${hash}`;
}

/** `<page>.md`: the page itself with its title, summary and address, and no front matter. */
export function docsPageMarkdown(page: DocsPage, locale: string): string {
  return [
    `# ${page.title}`,
    "",
    `> ${page.description}`,
    "",
    `Source: ${docsUrl(locale, page.path)}`,
    `Last updated: ${page.updated}`,
    "",
    mapDocsLinks(page.body, (href) => absoluteLink(locale, href)),
    "",
  ].join("\n");
}

/** A Markdown twin's response. Search engines keep the page it names, not the twin. */
export function docsMarkdownResponse(text: string, locale: string, path: string): Response {
  return new Response(text, { headers: { "Content-Type": "text/markdown; charset=utf-8", Link: `<${docsUrl(locale, path)}>; rel="canonical"` } });
}

/** `/<section>.md`: what the section covers and links to its pages' Markdown. */
export function docsSectionMarkdown(section: DocsNavSection, text: { title: string; description: string }, locale: string): string {
  return [
    `# ${text.title}`,
    "",
    `> ${text.description}`,
    "",
    `Source: ${docsUrl(locale, `/${section.id}`)}`,
    "",
    ...section.groups.flatMap((group) => [...(group.title ? [`## ${group.title}`, ""] : []), ...group.pages.map((page) => pageLine(page, locale)), ""]),
  ].join("\n");
}

const pageLine = (page: DocsPage, locale: string) => `- [${page.title}](${markdownUrl(locale, page.path)}): ${page.description}`;

const INTRO: Record<string, string[]> = {
  en: [
    "# Tallaby docs",
    "",
    "> Guides and reference for Tallaby (طلبي), the online store builder: products, orders, payments, design, marketing, apps and connecting other tools. For sellers, their developers and AI assistants.",
    "",
  ],
  ar: [
    "# دليل طلبي",
    "",
    "> شروحات ومراجع لطلبي (Tallaby)، منصة إنشاء المتاجر الإلكترونية: المنتجات والطلبات والمدفوعات والتصميم والتسويق والتطبيقات وربط الأدوات الأخرى. للتجار والمطورين ومساعدي الذكاء الاصطناعي.",
    "",
  ],
};

const LLMS_NOTE: Record<string, () => string> = {
  en: () =>
    `Each page is also plain Markdown at its address plus \`.md\`. Everything in one file: ${docsOrigin()}/llms-full.txt (English) or ${docsOrigin()}/llms-full-ar.txt (Arabic). The same pages in Arabic are at the same path under /ar, and their index is ${docsOrigin()}/llms-ar.txt.`,
  ar: () =>
    `كل صفحة متاحة أيضًا بصيغة Markdown على عنوانها مع إضافة \`.md\`. كل الصفحات في ملف واحد: ${docsOrigin()}/llms-full-ar.txt. الفهرس بالإنجليزية: ${docsOrigin()}/llms.txt.`,
};

/** /llms.txt and /llms-ar.txt: every page of one language, as links to its Markdown. */
export function docsLlmsTxt(pages: readonly DocsPage[], sectionTitle: DocsSectionTitle, locale = "en"): string {
  return [
    ...INTRO[locale]!,
    LLMS_NOTE[locale]!(),
    "",
    ...DOCS_SECTIONS.flatMap(({ id }) => {
      const own = pages.filter((page) => page.section === id);
      if (!own.length) return [];
      return [`## ${sectionTitle(id)}`, "", ...own.map((page) => pageLine(page, locale)), ""];
    }),
  ].join("\n");
}

/** /llms-full.txt and /llms-full-ar.txt: the pages of one language, one after another. */
export function docsLlmsFullTxt(pages: readonly DocsPage[], locale: string): string {
  return [...INTRO[locale]!, ...pages.flatMap((page) => ["---", "", docsPageMarkdown(page, locale)])].join("\n");
}

/** /sitemap.xml: the home, the sections and every page, one row per language with its alternates. */
export function docsSitemap(pages: readonly DocsPage[]): string {
  const newest = (own: readonly DocsPage[]) => own.map((page) => page.updated).sort().at(-1);
  const rows = [
    { path: "/", updated: newest(pages) },
    ...DOCS_SECTIONS.flatMap(({ id }) => {
      const own = pages.filter((page) => page.section === id);
      return own.length ? [{ path: `/${id}`, updated: newest(own) }, ...own.map(({ path, updated }) => ({ path, updated }))] : [];
    }),
  ];
  return serializeMarketingSitemap(
    rows.flatMap(({ path, updated }) =>
      routing.locales.map((locale) => ({
        url: docsUrl(locale, path),
        ...(updated && { lastModified: updated }),
        alternates: { languages: docsHreflang(path) },
      })),
    ),
  );
}

/**
 * AI crawlers: training, search and "read this page for me". "*" already lets
 * them in; naming them says it is on purpose and survives a stricter "*" later.
 */
export const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "Amazonbot",
  "CCBot",
  "DuckAssistBot",
  "meta-externalagent",
  "MistralAI-User",
];

/** /robots.txt: every crawler may read the docs, the AI ones by name. */
export function docsRobots(): string {
  const origin = docsOrigin();
  const rule = { allow: "/", disallow: "/api/" };
  return serializeRobots({
    rules: [
      { userAgent: "*", ...rule },
      { userAgent: AI_CRAWLERS, ...rule },
    ],
    host: origin,
    sitemap: `${origin}/sitemap.xml`,
  });
}

const SEARCH_TEXT_MAX = 1200;
const SEARCH_CODE_MAX = 2000;

/** /search.json of one language. */
export function docsSearchIndex(pages: readonly DocsPage[], sectionTitle: DocsSectionTitle): DocsSearchEntry[] {
  return pages.map((page) => {
    const { text, code } = docsPlainText(page.body);
    return {
      path: page.path,
      title: page.title,
      description: page.description,
      section: sectionTitle(page.section),
      headings: page.headings.map((heading) => ({ id: heading.id, text: heading.text })),
      code: code.join(" ").slice(0, SEARCH_CODE_MAX),
      text: text.slice(0, SEARCH_TEXT_MAX),
      ...(page.keywords && { keywords: page.keywords }),
    };
  });
}
