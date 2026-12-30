import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const STATIC_IMPORT = /^\s*(?:import|export)\s+(?!type\b)(?:[^"'`;]*?\sfrom\s+)?["']([^"']+)["']/gm;
const CODEMIRROR = /^(?:codemirror|@codemirror\/)/;
/** The computer's Code Editor (F-119j): heavier still. */
const MONACO = /^(?:monaco-editor|prettier|@shopify\/prettier)/;

function resolveLocal(from: string, spec: string): string | null {
  const base = resolve(dirname(from), spec);
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, resolve(base, "index.ts"), resolve(base, "index.tsx")]) {
    if (existsSync(candidate) && /\.tsx?$/.test(candidate)) return candidate;
  }
  return null;
}

/** Every package imported statically from `entry`, following this package's own files. */
function staticImports(entry: string): { packages: Set<string>; files: Set<string> } {
  const files = new Set<string>();
  const packages = new Set<string>();
  const visit = (file: string) => {
    if (files.has(file)) return;
    files.add(file);
    const text = readFileSync(file, "utf8");
    for (const match of text.matchAll(STATIC_IMPORT)) {
      const spec = match[1]!;
      if (spec.startsWith(".")) {
        const next = resolveLocal(file, spec);
        if (next) visit(next);
      } else packages.add(spec);
    }
  };
  visit(entry);
  return { packages, files };
}

describe("CodeMirror is lazy-loaded", () => {
  it("is not in the editor's static import graph", () => {
    const { packages, files } = staticImports(resolve(SRC, "editor.client.tsx"));
    expect(files.has(resolve(SRC, "code/code-inspector.client.tsx"))).toBe(true);
    expect(files.has(resolve(SRC, "code/code-editor.client.tsx"))).toBe(false);
    expect([...packages].filter((p) => CODEMIRROR.test(p))).toEqual([]);
  });

  it("leaves the Paste code dialog out too (F-119e)", () => {
    const { files } = staticImports(resolve(SRC, "editor.client.tsx"));
    expect(files.has(resolve(SRC, "blocks/code-blocks.client.tsx"))).toBe(true);
    expect(files.has(resolve(SRC, "blocks/paste-code-dialog.client.tsx"))).toBe(false);
    expect(files.has(resolve(SRC, "blocks/import-preview.client.tsx"))).toBe(false);
  });

  it("is not in the Code Editor's first bundle either (F-119f)", () => {
    const { packages, files } = staticImports(resolve(SRC, "ide/ide.client.tsx"));
    expect(files.has(resolve(SRC, "ide/ide-preview.client.tsx"))).toBe(true);
    expect(files.has(resolve(SRC, "ide/ide-workbench.client.tsx"))).toBe(true);
    expect([...packages].filter((p) => CODEMIRROR.test(p) || MONACO.test(p))).toEqual([]);
  });

  it("starts Monaco's worker as a plain one: a module worker can't run the production build's file (F-119j)", () => {
    const setup = readFileSync(resolve(SRC, "ide/monaco/monaco-setup.client.ts"), "utf8");
    expect(setup).toContain('new Worker(new URL("./monaco.worker.ts", import.meta.url))');
  });

  it("loads Prettier only when a file is formatted (F-119j)", () => {
    const { packages } = staticImports(resolve(SRC, "ide/monaco/ide-monaco.client.tsx"));
    expect([...packages].some((p) => p.startsWith("monaco-editor"))).toBe(true);
    expect([...packages].filter((p) => /prettier/.test(p))).toEqual([]);
  });

  it("is not in UI Blocks' first bundle, nor are the paste dialog and the fields (F-119g)", () => {
    const { packages, files } = staticImports(resolve(SRC, "ui-blocks/ui-blocks.client.tsx"));
    expect(files.has(resolve(SRC, "ui-blocks/page-preview.client.tsx"))).toBe(true);
    for (const lazy of ["blocks/paste-code-dialog.client.tsx", "ui-blocks/edit-panel.client.tsx", "inspector/editor-inspector.client.tsx", "editor.client.tsx", "ide/ide.client.tsx"]) {
      expect(files.has(resolve(SRC, lazy)), lazy).toBe(false);
    }
    expect([...packages].filter((p) => CODEMIRROR.test(p))).toEqual([]);
  });

  it("is imported only by the lazy Code tab editor", () => {
    const inspector = readFileSync(resolve(SRC, "code/code-inspector.client.tsx"), "utf8");
    expect(inspector).toMatch(/lazy\(\(\) => import\("\.\/code-editor\.client"\)\)/);
    const { packages } = staticImports(resolve(SRC, "code/code-editor.client.tsx"));
    expect([...packages].filter((p) => CODEMIRROR.test(p)).sort()).toEqual(["@codemirror/lang-liquid", "@codemirror/lint", "@codemirror/state", "@codemirror/view", "codemirror"]);
  });
});
