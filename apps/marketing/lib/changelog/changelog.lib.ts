import { z } from "zod";
import { escapeXml } from "@/lib/sitemap/sitemap.lib";
import { CHANGELOG_ICONS, CHANGELOG_KINDS, type ChangelogEntry, type ChangelogFrontMatter } from "./changelog.types";

/**
 * Pure rules of tallaby.com/changelog (ROADMAP.md F-137): the entry files'
 * front matter, order, months, neighbours, image paths and the RSS feed.
 * Reading the files is changelog.server.ts.
 */

/** Search engines cut a description around here; the spec caps it at 160. */
export const CHANGELOG_SUMMARY_MAX = 160;

/** kebab-case English: the URL, never renamed. */
export const CHANGELOG_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A docs.tallaby.com path with no language: "/" or "/section/page", with an optional "#heading". */
const DOCS_PATH_RE = /^\/(?:[a-z0-9-]+\/[a-z0-9-]+(?:#[a-z0-9-]+)?)?$/;

export const changelogFrontMatterSchema = z.strictObject({
  title: z.string().min(1).max(100),
  summary: z.string().min(1).max(CHANGELOG_SUMMARY_MAX),
  date: z.iso.date(),
  kind: z.enum(CHANGELOG_KINDS),
  roadmap: z.string().regex(/^F-\d+[a-z]?$/, "not a roadmap id (F-127)").optional(),
  docs: z.string().regex(DOCS_PATH_RE, "not a docs path (/section/page)").optional(),
  icon: z.enum(CHANGELOG_ICONS).optional(),
}) satisfies z.ZodType<ChangelogFrontMatter>;

function unquote(raw: string): string {
  const value = raw.trim();
  if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) return value.slice(1, -1).replace(/\\(["\\])/g, "$1");
  if (value.length >= 2 && value.startsWith("'") && value.endsWith("'")) return value.slice(1, -1).replace(/''/g, "'");
  // An unquoted value may end with a "  # comment".
  return value.replace(/\s+#.*$/, "");
}

/** Splits an entry file into its front matter (`key: value` lines) and Markdown body. Throws with a readable reason. */
export function parseChangelogFile(source: string): { meta: ChangelogFrontMatter; body: string } {
  const text = source.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const match = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(text);
  if (!match) throw new Error("no front matter (the file must start with ---)");

  const data: Record<string, string> = {};
  for (const line of match[1]!.split("\n")) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const pair = /^([a-z]+):\s+(.+)$/.exec(line);
    if (!pair) throw new Error(`front matter line not understood: "${line}"`);
    const key = pair[1]!;
    if (key in data) throw new Error(`front matter repeats "${key}"`);
    data[key] = unquote(pair[2]!);
  }

  const parsed = changelogFrontMatterSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error(`front matter: ${parsed.error.issues.map((issue) => `${issue.path.join(".") || "keys"}: ${issue.message}`).join("; ")}`);
  }
  return { meta: parsed.data, body: text.slice(match[0].length).trim() };
}

/** Newest first; on one day, by slug so the order never changes between builds. */
export function sortChangelog<T extends Pick<ChangelogEntry, "date" | "slug">>(entries: readonly T[]): T[] {
  return [...entries].sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug, "en"));
}

/** The entries before and after one in the list: `newer` above it, `older` below. */
export function changelogNeighbours<T extends Pick<ChangelogEntry, "slug">>(sorted: readonly T[], slug: string): { newer: T | null; older: T | null } {
  const index = sorted.findIndex((entry) => entry.slug === slug);
  if (index < 0) return { newer: null, older: null };
  return { newer: sorted[index - 1] ?? null, older: sorted[index + 1] ?? null };
}

/** Sorted entries grouped by month ("2026-12"), in the same order. */
export function changelogMonths<T extends Pick<ChangelogEntry, "date">>(sorted: readonly T[]): { month: string; entries: T[] }[] {
  const months: { month: string; entries: T[] }[] = [];
  for (const entry of sorted) {
    const month = entry.date.slice(0, 7);
    const last = months.at(-1);
    if (last?.month === month) last.entries.push(entry);
    else months.push({ month, entries: [entry] });
  }
  return months;
}

/** "December 2026" / "ديسمبر ٢٠٢٦" for "2026-12", in the site's date style (format.lib.ts). */
export function formatChangelogMonth(month: string, locale: string): string {
  const value = new Date(`${month}-01T00:00:00Z`);
  if (Number.isNaN(value.getTime())) return "";
  return value.toLocaleDateString(locale === "en" ? "en-GB" : "ar-EG", { month: "long", year: "numeric", timeZone: "UTC" });
}

/** The card image of an entry in a language, under public/. */
export function changelogImagePath(slug: string, locale: string): string {
  return `/changelog/${slug}.${locale}.webp`;
}

/** The newest entry's date: the list page's sitemap date. */
export function changelogLastModified(entries: readonly Pick<ChangelogEntry, "date">[]): string | undefined {
  return entries.reduce<string | undefined>((latest, entry) => (!latest || entry.date > latest ? entry.date : latest), undefined);
}

/** RFC 822 date for RSS: the entry's day at noon Cairo (10:00 UTC), so no reader shows the day before. */
export function rssDate(date: string): string {
  return new Date(`${date}T10:00:00Z`).toUTCString();
}

/**
 * The RSS 2.0 feed of one language. `url(path)` gives the absolute address of
 * a tallaby.com path in that language.
 */
export function buildChangelogRss({
  locale,
  title,
  description,
  entries,
  url,
}: {
  locale: string;
  title: string;
  description: string;
  entries: readonly Pick<ChangelogEntry, "slug" | "title" | "summary" | "date">[];
  url: (path: string) => string;
}): string {
  const feedUrl = url("/changelog/rss.xml");
  const items = entries.map((entry) => {
    const link = url(`/changelog/${entry.slug}`);
    return [
      "<item>",
      `<title>${escapeXml(entry.title)}</title>`,
      `<link>${escapeXml(link)}</link>`,
      `<guid isPermaLink="true">${escapeXml(link)}</guid>`,
      `<pubDate>${rssDate(entry.date)}</pubDate>`,
      `<description>${escapeXml(entry.summary)}</description>`,
      "</item>",
    ].join("");
  });
  const latest = changelogLastModified(entries);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "<channel>",
    `<title>${escapeXml(title)}</title>`,
    `<link>${escapeXml(url("/changelog"))}</link>`,
    `<description>${escapeXml(description)}</description>`,
    `<language>${locale === "en" ? "en" : "ar"}</language>`,
    ...(latest ? [`<lastBuildDate>${rssDate(latest)}</lastBuildDate>`] : []),
    `<atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />`,
    ...items,
    "</channel>",
    "</rss>",
    "",
  ].join("\n");
}
