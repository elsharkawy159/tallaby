import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { cache } from "react";
import { Marked } from "marked";
import { changelogImagePath, parseChangelogFile, sortChangelog } from "./changelog.lib";
import type { ChangelogEntry } from "./changelog.types";

/**
 * The changelog entries, read from content/changelog/<locale>/<slug>.md.
 * The pages and the RSS feeds are static, so this runs at build time; the
 * sitemap is rebuilt daily at run time, so next.config.mjs traces the folder
 * into the image.
 */
export const CHANGELOG_CONTENT_DIR = path.join(/* turbopackIgnore: true */ process.cwd(), "content", "changelog");
export const CHANGELOG_PUBLIC_DIR = path.join(/* turbopackIgnore: true */ process.cwd(), "public");

/** One language's entries, newest first. A missing folder is an empty list; a bad file throws, naming it. */
export function readChangelogEntries(locale: string, { dir = CHANGELOG_CONTENT_DIR, publicDir = CHANGELOG_PUBLIC_DIR } = {}): ChangelogEntry[] {
  const folder = path.join(dir, locale);
  if (!existsSync(folder)) return [];
  const entries = readdirSync(folder)
    .filter((file) => file.endsWith(".md"))
    .map((file): ChangelogEntry => {
      const slug = file.slice(0, -".md".length);
      try {
        const { meta, body } = parseChangelogFile(readFileSync(path.join(folder, file), "utf8"));
        const image = changelogImagePath(slug, locale);
        return { ...meta, slug, body, image: existsSync(path.join(publicDir, image)) ? image : null };
      } catch (error) {
        throw new Error(`content/changelog/${locale}/${file}: ${error instanceof Error ? error.message : String(error)}`);
      }
    });
  return sortChangelog(entries);
}

const cached = new Map<string, ChangelogEntry[]>();

/** Read once in production; on every request in development, so an edit shows on reload. */
export const getChangelogEntries = cache((locale: string): ChangelogEntry[] => {
  if (process.env.NODE_ENV !== "production") return readChangelogEntries(locale);
  let entries = cached.get(locale);
  if (!entries) cached.set(locale, (entries = readChangelogEntries(locale)));
  return entries;
});

export function getChangelogEntry(locale: string, slug: string): ChangelogEntry | null {
  return getChangelogEntries(locale).find((entry) => entry.slug === slug) ?? null;
}

const escapeHtml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * An entry's body as HTML, on the server only. GitHub Markdown; raw HTML is
 * shown as text, and only http(s), mailto and same-site links are kept.
 */
const markdown = new Marked({
  gfm: true,
  renderer: {
    html: ({ text }) => escapeHtml(text),
    link({ href, title, tokens }) {
      const content = this.parser.parseInline(tokens);
      const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
      if (/^https?:/i.test(href)) return `<a href="${escapeHtml(href)}"${titleAttr} rel="noopener">${content}</a>`;
      if (/^(?:mailto:|\/(?!\/)|#)/i.test(href)) return `<a href="${escapeHtml(href)}"${titleAttr}>${content}</a>`;
      return content;
    },
    image: ({ text }) => escapeHtml(text),
  },
});

export function renderChangelogMarkdown(body: string): string {
  return markdown.parse(body, { async: false });
}
