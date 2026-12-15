import { existsSync, mkdtempSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildChangelogRss,
  CHANGELOG_SLUG_RE,
  CHANGELOG_SUMMARY_MAX,
  changelogLastModified,
  changelogMonths,
  changelogNeighbours,
  formatChangelogMonth,
  parseChangelogFile,
  sortChangelog,
} from "./changelog.lib";
import { CHANGELOG_CONTENT_DIR, readChangelogEntries, renderChangelogMarkdown } from "./changelog.server";
import { CHANGELOG_LOCALES } from "./changelog.types";

const DOCS_DIR = path.join(process.cwd(), "content", "docs");
const slugsOf = (locale: string) =>
  readdirSync(path.join(CHANGELOG_CONTENT_DIR, locale))
    .filter((file) => file.endsWith(".md"))
    .map((file) => file.slice(0, -".md".length))
    .sort();

describe("changelog content", () => {
  const byLocale = Object.fromEntries(CHANGELOG_LOCALES.map((locale) => [locale, readChangelogEntries(locale)]));

  it("has every entry in both languages, with the same date, kind and links", () => {
    expect(slugsOf("ar").length).toBeGreaterThan(0);
    expect(slugsOf("en")).toEqual(slugsOf("ar"));
    for (const ar of byLocale.ar!) {
      const en = byLocale.en!.find((entry) => entry.slug === ar.slug)!;
      expect({ date: en.date, kind: en.kind, docs: en.docs, roadmap: en.roadmap, icon: en.icon }, ar.slug).toEqual({
        date: ar.date,
        kind: ar.kind,
        docs: ar.docs,
        roadmap: ar.roadmap,
        icon: ar.icon,
      });
    }
  });

  it("uses kebab-case slugs, short summaries and both body sections", () => {
    for (const locale of CHANGELOG_LOCALES) {
      for (const entry of byLocale[locale]!) {
        expect(entry.slug, entry.slug).toMatch(CHANGELOG_SLUG_RE);
        expect([...entry.summary].length, entry.slug).toBeLessThanOrEqual(CHANGELOG_SUMMARY_MAX);
        expect(entry.body.match(/^## /gm)?.length ?? 0, `${locale}/${entry.slug}`).toBeGreaterThanOrEqual(2);
        // `date` is the Cairo day it went live, so compare with today in Cairo, not UTC.
        const todayCairo = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());
        expect(entry.date <= todayCairo, `${entry.slug} is dated in the future`).toBe(true);
      }
    }
  });

  it("links only to docs pages that exist in that language", () => {
    for (const locale of CHANGELOG_LOCALES) {
      for (const entry of byLocale[locale]!) {
        if (!entry.docs || entry.docs === "/") continue;
        const page = entry.docs.split("#")[0]!;
        expect(existsSync(path.join(DOCS_DIR, locale, `${page}.md`)), `${locale}/${entry.slug}: ${entry.docs}`).toBe(true);
      }
    }
  });

  it("names an icon or has a card image, so the card never falls back blind", () => {
    for (const locale of CHANGELOG_LOCALES) {
      for (const entry of byLocale[locale]!) {
        // A missing image is allowed (the page shows the icon card); when one is set it is the expected file.
        if (entry.image) expect(entry.image).toBe(`/changelog/${entry.slug}.${locale}.webp`);
        else expect(entry.icon, `${locale}/${entry.slug} has no image and no icon`).toBeTruthy();
      }
    }
  });
});

describe("parseChangelogFile", () => {
  const file = (front: string, body = "## A\n\nx\n\n## B\n\ny") => `---\n${front}\n---\n${body}`;
  const valid = "title: T\nsummary: S\ndate: 2026-12-03\nkind: new # new | improved\nicon: tag";

  it("reads the front matter and body, ignoring trailing comments", () => {
    const { meta, body } = parseChangelogFile(file(valid));
    expect(meta).toEqual({ title: "T", summary: "S", date: "2026-12-03", kind: "new", icon: "tag" });
    expect(body.startsWith("## A")).toBe(true);
  });

  it("refuses unknown keys, kinds, icons, long summaries and bad docs paths", () => {
    expect(() => parseChangelogFile(file(`${valid}\nauthor: x`))).toThrow(/author/);
    expect(() => parseChangelogFile(file(valid.replace("kind: new", "kind: fixed")))).toThrow(/kind/);
    expect(() => parseChangelogFile(file(valid.replace("icon: tag", "icon: unicorn")))).toThrow(/icon/);
    expect(() => parseChangelogFile(file(valid.replace("summary: S", `summary: ${"x".repeat(161)}`)))).toThrow(/summary/);
    expect(() => parseChangelogFile(file(`${valid}\ndocs: https://docs.tallaby.com/x`))).toThrow(/docs/);
    expect(() => parseChangelogFile("title: T")).toThrow(/front matter/);
  });
});

describe("readChangelogEntries", () => {
  it("returns an empty list for a missing folder and finds an image only when the file exists", () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "changelog-"));
    expect(readChangelogEntries("ar", { dir, publicDir: dir })).toEqual([]);
    mkdirSync(path.join(dir, "ar"));
    mkdirSync(path.join(dir, "changelog"));
    const md = (date: string) => `---\ntitle: T\nsummary: S\ndate: ${date}\nkind: improved\n---\n## A\n`;
    writeFileSync(path.join(dir, "ar", "old-one.md"), md("2026-11-01"));
    writeFileSync(path.join(dir, "ar", "new-one.md"), md("2026-12-01"));
    writeFileSync(path.join(dir, "changelog", "new-one.ar.webp"), "");
    const entries = readChangelogEntries("ar", { dir, publicDir: dir });
    expect(entries.map((entry) => [entry.slug, entry.image])).toEqual([
      ["new-one", "/changelog/new-one.ar.webp"],
      ["old-one", null],
    ]);
  });
});

describe("list helpers", () => {
  const entries = sortChangelog([
    { slug: "b", date: "2026-11-27" },
    { slug: "c", date: "2026-12-03" },
    { slug: "a", date: "2026-12-03" },
  ]);

  it("sorts newest first, then by slug", () => {
    expect(entries.map((entry) => entry.slug)).toEqual(["a", "c", "b"]);
  });

  it("groups by month and finds neighbours", () => {
    expect(changelogMonths(entries).map(({ month, entries: inMonth }) => [month, inMonth.length])).toEqual([
      ["2026-12", 2],
      ["2026-11", 1],
    ]);
    expect(changelogNeighbours(entries, "c")).toEqual({ newer: entries[0], older: entries[2] });
    expect(changelogNeighbours(entries, "missing")).toEqual({ newer: null, older: null });
    expect(changelogLastModified(entries)).toBe("2026-12-03");
    expect(formatChangelogMonth("2026-12", "en")).toBe("December 2026");
  });
});

describe("buildChangelogRss", () => {
  it("writes an RSS 2.0 feed with absolute links and escaped text", () => {
    const xml = buildChangelogRss({
      locale: "en",
      title: "What's new",
      description: "Updates",
      entries: [{ slug: "a", title: "A & B", summary: "<b>x</b>", date: "2026-12-03" }],
      url: (p) => `https://tallaby.com/en${p}`,
    });
    expect(xml).toContain('<rss version="2.0"');
    expect(xml).toContain("<link>https://tallaby.com/en/changelog/a</link>");
    expect(xml).toContain("<title>A &amp; B</title>");
    expect(xml).toContain("<description>&lt;b&gt;x&lt;/b&gt;</description>");
    expect(xml).toContain("<pubDate>Thu, 03 Dec 2026 10:00:00 GMT</pubDate>");
    expect(xml).toContain('href="https://tallaby.com/en/changelog/rss.xml" rel="self"');
  });
});

describe("renderChangelogMarkdown", () => {
  it("escapes raw HTML and drops unsafe links", () => {
    const html = renderChangelogMarkdown('## Hi\n\n<script>x</script>\n\n[bad](javascript:alert(1)) [ok](https://tallaby.com)');
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("javascript:");
    expect(html).toContain('<a href="https://tallaby.com" rel="noopener">ok</a>');
  });
});
