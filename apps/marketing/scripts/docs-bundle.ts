/**
 * Writes packages/lib/src/docs/docs-bundle.generated.json: the live docs pages
 * in both languages, read with this app's own rules (front matter, live
 * sections, heading ids), for Tallaby Mate (docs/plans/tallaby-mate.md §5.1).
 *
 * Run: pnpm --filter @workspace/lib docs:bundle (after any change in content/docs;
 * a test in packages/lib fails while the bundle is stale).
 */
import { writeFileSync } from "node:fs";
import {
  DOCS_BUNDLE_FILE,
  DOCS_BUNDLE_LOCALES,
  DOCS_CONTENT_ROOT,
  docsBundleBody,
  docsBundleHash,
  docsBundleSourceFiles,
} from "@workspace/lib/docs/docs-bundle-source/server";
import type { DocsBundle, DocsBundleLocale, DocsBundlePage } from "@workspace/lib/docs/docs-bundle-types";
import { readDocsPages } from "../lib/docs/docs-content.server";

const pages = Object.fromEntries(
  DOCS_BUNDLE_LOCALES.map((locale): [DocsBundleLocale, DocsBundlePage[]] => [
    locale,
    readDocsPages(locale, { dir: DOCS_CONTENT_ROOT, includeDrafts: false }).map((page) => ({
      path: page.path,
      section: page.section,
      title: page.title,
      description: page.description,
      ...(page.keywords && { keywords: page.keywords }),
      headings: page.headings.map(({ id, text }) => ({ id, text })),
      body: docsBundleBody(page.body),
    })),
  ]),
) as DocsBundle["pages"];

// The hash covers exactly the files read above.
const read = DOCS_BUNDLE_LOCALES.reduce((sum, locale) => sum + pages[locale].length, 0);
const files = docsBundleSourceFiles().length;
if (read !== files) throw new Error(`docs bundle: read ${read} pages but hashed ${files} files`);

const bundle: DocsBundle = { version: docsBundleHash(), pages };
const json = `${JSON.stringify(bundle, null, 1)}\n`;
writeFileSync(DOCS_BUNDLE_FILE, json);
console.log(`docs bundle: ${pages.ar.length} ar + ${pages.en.length} en pages, ${(Buffer.byteLength(json) / 1024).toFixed(0)} KB, ${bundle.version.slice(0, 12)}`);
