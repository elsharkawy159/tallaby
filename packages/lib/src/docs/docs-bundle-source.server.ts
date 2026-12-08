import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
// The marketing app owns the docs: which sections are live is decided there only. Pure, no imports.
import { visibleDocsSections } from "../../../../apps/marketing/lib/docs/docs-sections";
import type { DocsBundleLocale } from "./docs-bundle.types";

/**
 * Where the docs bundle comes from and how fresh it is. Used by the generator
 * (apps/marketing/scripts/docs-bundle.ts) and the freshness test, so the two
 * hash the same way. Build and test time only: the dashboard reads the JSON.
 */

const here = path.dirname(fileURLToPath(import.meta.url));

export const DOCS_BUNDLE_LOCALES: readonly DocsBundleLocale[] = ["ar", "en"];
export const DOCS_CONTENT_ROOT = path.resolve(here, "../../../../apps/marketing/content/docs");
export const DOCS_BUNDLE_FILE = path.join(here, "docs-bundle.generated.json");

/** Raise when the bundle's shape or body cleaning changes, so every bundle is rebuilt. */
const DOCS_BUNDLE_FORMAT = 1;

/** One spelling of a file's text on every machine: no BOM, "\n" line endings. */
const BOM = String.fromCharCode(0xfeff);
const normalizeSource = (text: string) => (text.startsWith(BOM) ? text.slice(1) : text).replace(/\r\n?/g, "\n");

/** "ar/orders/shipping.md" for every page of a live section, sorted. Drafts (`live: false`) are left out. */
export function docsBundleSourceFiles(root: string = DOCS_CONTENT_ROOT): string[] {
  const files: string[] = [];
  for (const locale of DOCS_BUNDLE_LOCALES) {
    for (const section of visibleDocsSections(false)) {
      const folder = path.join(root, locale, section);
      if (!existsSync(folder)) continue;
      for (const file of readdirSync(folder)) if (file.endsWith(".md")) files.push(`${locale}/${section}/${file}`);
    }
  }
  return files.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/** sha256 of the live docs files (names and text), the same on Windows and Linux. */
export function docsBundleHash(root: string = DOCS_CONTENT_ROOT): string {
  const hash = createHash("sha256").update(`docs-bundle:${DOCS_BUNDLE_FORMAT}\n`);
  for (const file of docsBundleSourceFiles(root)) {
    hash.update(`${file}\0`).update(normalizeSource(readFileSync(path.join(root, file), "utf8"))).update("\0");
  }
  return hash.digest("hex");
}

/**
 * A page body as Mate reads it: no HTML comments, no trailing spaces, at most
 * one empty line in a row. Code blocks keep their indentation.
 */
export function docsBundleBody(body: string): string {
  return normalizeSource(body)
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
