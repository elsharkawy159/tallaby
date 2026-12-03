import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Token, Tokens } from "marked";
import { routing } from "@/i18n/routing";
import { DOCS_ID_LOCALE } from "./docs-content.server";
import { parseDocsFile } from "./docs-front-matter.lib";
import { DOCS_CODE_LANGUAGES, docsHeadings, parseDocsMarkdown, walkDocsTokens, type DocsHeading } from "./docs-markdown.server";
import { DOCS_SECTIONS, isDocsSectionId } from "./docs-sections";

type Sections = readonly { id: string; live: boolean }[];
type Folder = {
  problems: string[];
  /** Per language: "orders/shipping" → its headings (with ids from its own words). */
  pages: Record<string, Map<string, DocsHeading[]>>;
  links: { locale: string; page: string; href: string }[];
};

/**
 * What is wrong with a docs folder, one line per problem (docs-content.test.ts
 * fails on any): a page in one language only, headings that differ between the
 * languages, bad front matter, a broken link or anchor, a link from a live
 * section to one that isn't, raw HTML, an `h1`, a code block without a known
 * language, or a table row that loses a cell. Drafts are checked too.
 */
export function checkDocsContent(dir: string, sections: Sections = DOCS_SECTIONS): string[] {
  const folder = readFolder(dir);
  const { problems, pages, links } = folder;

  for (const locale of routing.locales) {
    for (const other of routing.locales) {
      for (const page of pages[other]!.keys()) {
        if (!pages[locale]!.has(page)) problems.push(`${other}/${page}.md: no ${locale}/${page}.md`);
      }
    }
    if (locale === DOCS_ID_LOCALE) continue;
    for (const [page, headings] of pages[locale]!) {
      const named = pages[DOCS_ID_LOCALE]!.get(page);
      const shape = (list: DocsHeading[]) => list.map((heading) => "#".repeat(heading.level)).join(" ") || "none";
      if (named && shape(named) !== shape(headings)) {
        problems.push(`${locale}/${page}.md: its headings (${shape(headings)}) differ from ${DOCS_ID_LOCALE}/${page}.md (${shape(named)}); they share ids by position`);
      }
    }
  }

  const isLive = (section: string) => sections.some(({ id, live }) => id === section && live);
  for (const { locale, page, href } of links) {
    if (/^(?:https?:|mailto:|tel:)/i.test(href)) continue;
    const target = href.startsWith("#") ? `/${page}${href}` : href;
    const problem =
      targetProblem(target, folder, locale) ??
      (isLive(page.split("/")[0]!) && target !== "/" && !isLive(target.split(/[/#]/)[1]!) ? "goes from a live section to one that isn't live" : null);
    if (problem) problems.push(`${locale}/${page}.md: link "${href}" ${problem}`);
  }
  return problems;
}

/** The docs paths (the dashboard's "Learn more" links) that lead to no page or heading in one of the languages. */
export function checkDocsPaths(dir: string, paths: readonly string[]): string[] {
  const folder = readFolder(dir);
  return paths.flatMap((target) =>
    routing.locales.flatMap((locale) => {
      const problem = targetProblem(target, folder, locale);
      return problem ? [`${locale} "${target}" ${problem}`] : [];
    }),
  );
}

/** Why "/", "/section", "/section/slug" or "/section/slug#heading" doesn't open, or null. */
function targetProblem(target: string, { pages }: Folder, locale: string): string | null {
  if (target === "/") return null;
  const match = /^\/([a-z]+)(?:\/([a-z0-9-]+)(?:#(.+))?)?$/.exec(target);
  if (!match) return 'must be "/section", "/section/slug", "/section/slug#heading", "#heading" or a full address';
  const [, section, slug, hash] = match;
  if (!slug) return [...pages[locale]!.keys()].some((page) => page.startsWith(`${section}/`)) ? null : "points at no section";
  const page = `${section}/${slug}`;
  if (!pages[locale]!.has(page)) return "points at no page";
  // Both languages use the ids of one.
  if (hash !== undefined && !pages[DOCS_ID_LOCALE]!.get(page)?.some((heading) => heading.id === hash)) return `points at no heading (ids come from the ${DOCS_ID_LOCALE} page)`;
  return null;
}

function readFolder(dir: string): Folder {
  const folder: Folder = { problems: [], links: [], pages: Object.fromEntries(routing.locales.map((locale) => [locale, new Map()])) };
  const { problems, pages, links } = folder;
  for (const locale of existsSync(dir) ? readdirSync(dir) : []) {
    if (!pages[locale]) {
      problems.push(`${locale}: not a language of the docs`);
      continue;
    }
    for (const section of readdirSync(path.join(dir, locale))) {
      if (!isDocsSectionId(section)) {
        problems.push(`${locale}/${section}: not a section in docs-sections.ts`);
        continue;
      }
      for (const name of readdirSync(path.join(dir, locale, section))) {
        const file = `${locale}/${section}/${name}`;
        const slug = /^([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/.exec(name)?.[1];
        if (!slug || slug === "md") {
          problems.push(`${file}: the file name must be lowercase-words.md`);
          continue;
        }
        const page = `${section}/${slug}`;
        pages[locale].set(page, []);
        try {
          const tokens = parseDocsMarkdown(parseDocsFile(readFileSync(path.join(dir, locale, section, name), "utf8")).body);
          pages[locale].set(page, docsHeadings(tokens));
          walkDocsTokens(tokens, (token) => {
            const problem = tokenProblem(token);
            if (problem) problems.push(`${file}: ${problem}`);
            if (token.type === "link") links.push({ locale, page, href: (token as Tokens.Link).href });
          });
        } catch (error) {
          problems.push(`${file}: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
    }
  }
  return folder;
}

function tokenProblem(token: Token): string | null {
  if (token.type === "html") return `raw HTML "${token.raw.trim().slice(0, 60)}" (put it in backticks)`;
  if (token.type === "heading" && (token as Tokens.Heading).depth === 1) return `"# ${(token as Tokens.Heading).text}" (the title is the h1; start at ##)`;
  if (token.type === "code") {
    const lang = (token as Tokens.Code).lang ?? "";
    return DOCS_CODE_LANGUAGES.includes(lang) ? null : `a code block with language "${lang}" (use ${DOCS_CODE_LANGUAGES.join(", ")})`;
  }
  if (token.type === "table" && hasUnevenRow(token as Tokens.Table)) {
    return `a table row with more cells than its header (write a | inside code as \\|): ${(token as Tokens.Table).header.map((cell) => cell.text).join(", ")}`;
  }
  return null;
}

/** GitHub Markdown silently drops the cells past the header, as an unescaped `{{ price | money }}` makes. */
function hasUnevenRow(table: Tokens.Table): boolean {
  const rows = table.raw.trim().split("\n");
  return rows.some((row) => row.trim().replace(/^\||(?<!\\)\|$/g, "").split(/(?<!\\)\|/).length > table.header.length);
}
