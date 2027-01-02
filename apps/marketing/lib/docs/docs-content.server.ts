import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseDocsFile, type DocsFrontMatter } from "./docs-front-matter.lib";
import { docsHeadings, parseDocsMarkdown, type DocsHeading } from "./docs-markdown.server";
import { docsDraftsVisible, isDocsSectionId, visibleDocsSections, type DocsSectionId } from "./docs-sections";

/**
 * The docs pages, read from content/docs/<locale>/<section>/<slug>.md. Pages
 * are static, so this runs at build time; only the docs 404 reads the folder
 * at run time (its menu), so next.config.mjs traces it into the image.
 */
export const DOCS_CONTENT_DIR = path.join(/* turbopackIgnore: true */ process.cwd(), "content", "docs");

export type DocsPage = Omit<DocsFrontMatter, "sources"> & {
  section: DocsSectionId;
  slug: string;
  /** "/section/slug", without a language. */
  path: string;
  body: string;
  /** Their ids come from the English page, so one address works in both languages. */
  headings: DocsHeading[];
};

/** The language whose headings name the ids. */
export const DOCS_ID_LOCALE = "en";

export type DocsNavGroup = { title: string | null; pages: DocsPage[] };
export type DocsNavSection = { id: DocsSectionId; groups: DocsNavGroup[] };

/** The pages of one language in reading order: by section, then `order`, with a group's pages together. */
export function readDocsPages(locale: string, { dir = DOCS_CONTENT_DIR, includeDrafts = docsDraftsVisible() } = {}): DocsPage[] {
  return visibleDocsSections(includeDrafts).flatMap((section) => {
    const folder = path.join(dir, locale, section);
    if (!existsSync(folder)) return [];
    const pages = readdirSync(folder)
      .filter((file) => file.endsWith(".md"))
      .map((file): DocsPage => {
        const slug = file.slice(0, -".md".length);
        try {
          const { meta, body } = parseDocsFile(readFileSync(path.join(folder, file), "utf8"));
          const { title, description, order, updated, group, keywords } = meta;
          const named = locale === DOCS_ID_LOCALE ? null : path.join(dir, DOCS_ID_LOCALE, section, file);
          const headings = docsHeadings(parseDocsMarkdown(body), named && existsSync(named) ? headingIds(named) : []);
          return { title, description, order, updated, group, keywords, section, slug, path: `/${section}/${slug}`, body, headings };
        } catch (error) {
          throw new Error(`content/docs/${locale}/${section}/${file}: ${error instanceof Error ? error.message : String(error)}`);
        }
      })
      .sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug, "en"));
    return groupPages(pages).flatMap((group) => group.pages);
  });
}

const headingIds = (file: string) => docsHeadings(parseDocsMarkdown(parseDocsFile(readFileSync(file, "utf8")).body)).map((heading) => heading.id);

/** Groups in the order their first page appears. */
function groupPages(pages: DocsPage[]): DocsNavGroup[] {
  const groups: DocsNavGroup[] = [];
  for (const page of pages) {
    const title = page.group ?? null;
    const group = groups.find((candidate) => candidate.title === title);
    if (group) group.pages.push(page);
    else groups.push({ title, pages: [page] });
  }
  return groups;
}

const cached = new Map<string, DocsPage[]>();

/** The pages this build shows. Read once in production; on every call in development, so an edit shows on reload. */
export function getDocsPages(locale: string): DocsPage[] {
  if (process.env.NODE_ENV !== "production") return readDocsPages(locale);
  let pages = cached.get(locale);
  if (!pages) cached.set(locale, (pages = readDocsPages(locale)));
  return pages;
}

export function getDocsPage(locale: string, section: string, slug: string): DocsPage | null {
  return getDocsPages(locale).find((page) => page.section === section && page.slug === slug) ?? null;
}

/** One section with its pages, or null when it isn't shown or has none. */
export function getDocsSection(locale: string, section: string): DocsNavSection | null {
  return isDocsSectionId(section) ? (docsNavigation(getDocsPages(locale)).find(({ id }) => id === section) ?? null) : null;
}

/** The menu and the home page: sections that have pages, their pages grouped. */
export function docsNavigation(pages: DocsPage[]): DocsNavSection[] {
  return visibleDocsSections(true)
    .map((id) => ({ id, groups: groupPages(pages.filter((page) => page.section === id)) }))
    .filter((section) => section.groups.length > 0);
}

/** The pages before and after one, across sections. */
export function docsNeighbours(pages: DocsPage[], current: string): { previous: DocsPage | null; next: DocsPage | null } {
  const index = pages.findIndex((page) => page.path === current);
  return { previous: pages[index - 1] ?? null, next: (index >= 0 && pages[index + 1]) || null };
}
