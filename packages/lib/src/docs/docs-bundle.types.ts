/**
 * The docs.tallaby.com pages as one JSON file (docs-bundle.generated.json),
 * for Tallaby Mate on the dashboard server (docs/plans/tallaby-mate.md §5.1).
 * Written by `pnpm --filter @workspace/lib docs:bundle`; never edit it by hand.
 */

export type DocsBundleLocale = "ar" | "en";

export type DocsBundlePage = {
  /** "/section/slug", without a language. */
  path: string;
  /** The section id, e.g. "orders". */
  section: string;
  title: string;
  description: string;
  /** Searches the page answers best ("pricing", «بكام»), from its front matter. */
  keywords?: string[];
  /** Ids are the English page's, so "/section/slug#id" works in both languages. */
  headings: { id: string; text: string }[];
  /** The Markdown without front matter or HTML comments. */
  body: string;
};

export type DocsBundle = {
  /** sha256 of the source files (docsBundleHash), so a test can tell when the bundle is stale. */
  version: string;
  pages: Record<DocsBundleLocale, DocsBundlePage[]>;
};
