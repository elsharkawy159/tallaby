import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import bundleJson from "./docs-bundle.generated.json";
import { docsBundleBody, docsBundleHash, docsBundleSourceFiles } from "./docs-bundle-source.server";
import type { DocsBundle } from "./docs-bundle.types";

const bundle = bundleJson as DocsBundle;
const BOM = String.fromCharCode(0xfeff);

describe("docs bundle", () => {
  it("is built from the current docs pages", () => {
    if (bundle.version !== docsBundleHash()) {
      throw new Error("docs bundle is stale: run pnpm --filter @workspace/lib docs:bundle (pnpm docs:bundle in packages/lib)");
    }
  });

  it("has every live page in both languages, under the same paths", () => {
    const files = docsBundleSourceFiles();
    expect(bundle.pages.ar.length + bundle.pages.en.length).toBe(files.length);
    expect(bundle.pages.ar.map((page) => page.path).sort()).toEqual(bundle.pages.en.map((page) => page.path).sort());
    for (const page of [...bundle.pages.ar, ...bundle.pages.en]) {
      expect(page.path).toMatch(/^\/[a-z-]+\/[a-z0-9-]+$/);
      expect(page.path.startsWith(`/${page.section}/`)).toBe(true);
      expect(page.title && page.description && page.body).toBeTruthy();
      expect(page.body).not.toMatch(/^---\n/);
    }
  });

  it("lists files with forward slashes, sorted, and only Markdown", () => {
    const files = docsBundleSourceFiles();
    expect(files.length).toBeGreaterThan(0);
    expect(files.every((file) => /^(ar|en)\/[a-z-]+\/[^/\\]+\.md$/.test(file))).toBe(true);
    expect([...files].sort()).toEqual(files);
  });

  it("hashes the same with CRLF or a BOM, and differently when a page or a file name changes", () => {
    const root = mkdtempSync(path.join(tmpdir(), "docs-bundle-"));
    try {
      const write = (file: string, text: string) => {
        mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
        writeFileSync(path.join(root, file), text);
      };
      const page = "---\ntitle: A\n---\nBody\n";
      write("en/start/a.md", page);
      const base = docsBundleHash(root);
      write("en/start/a.md", `${BOM}${page.replace(/\n/g, "\r\n")}`);
      expect(docsBundleHash(root)).toBe(base);
      write("en/start/a.md", "---\ntitle: A\n---\nBody changed\n");
      expect(docsBundleHash(root)).not.toBe(base);
      write("en/start/a.md", page);
      write("en/start/notes.txt", "not a page");
      expect(docsBundleHash(root)).toBe(base);
      write("en/start/b.md", "");
      expect(docsBundleHash(root)).not.toBe(base);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("cleans a body: no HTML comments, no CRLF, no runs of empty lines", () => {
    expect(docsBundleBody(BOM + "A  \r\n<!-- note\r\nmore -->\r\n\r\n\r\n\r\nB\r\n```\n  code\n```\n")).toBe("A\n\nB\n```\n  code\n```");
  });
});
