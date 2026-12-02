import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "../../..");

/** Every file of the package an entry reaches, lazy imports included. Type-only imports don't count. */
function reach(entry: string): Set<string> {
  const seen = new Set<string>();
  const visit = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    const code = readFileSync(file, "utf8").replace(/(?:import|export)\s+type\s[^;]*;/g, "");
    for (const [, spec] of code.matchAll(/(?:from|import)\s*\(?\s*["'](\.{1,2}\/[^"']+)["']/g)) {
      const base = join(dirname(file), spec!);
      const target = [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")].find((p) => existsSync(p) && statSync(p).isFile());
      if (target) visit(target);
    }
  };
  visit(entry);
  return seen;
}

// The icon shapes are only data; "Convert to code" (from-tree.ts) draws them in the browser too.
const isImporter = (path: string) => /code[\\/]import[\\/](?!(?:types|icons\.generated)\.ts$)/.test(path);

describe("the page importer stays on the server", () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { exports: Record<string, { default: string }> };

  it("is reached from its own package entries only", () => {
    const entries = Object.entries(pkg.exports).filter(([name]) => name !== "./code-import" && name !== "./code-import-worker");
    expect(entries.length).toBeGreaterThan(20);
    const offenders = entries.filter(([, e]) => [...reach(join(ROOT, e.default))].some(isImporter)).map(([name]) => name);
    expect(offenders).toEqual([]);
  });

  it("is not in the bundle of what starts its thread: there is nothing to fall back to", () => {
    const client = join(ROOT, pkg.exports["./code-import-worker"]!.default);
    expect([...reach(client)]).toEqual([client]);
    // The form the bundlers know: written otherwise, the build passes and the thread never starts.
    expect(readFileSync(client, "utf8")).toContain('new Worker(new URL("./worker.ts", import.meta.url), { workerData,');
  });

  it("has types the browser can load: nothing but constants", () => {
    expect([...reach(join(__dirname, "types.ts"))]).toEqual([join(__dirname, "types.ts")]);
  });

  it("loads Tailwind on first use, and never evaluates code", () => {
    const files = [...reach(join(__dirname, "convert.server.ts"))].filter(isImporter).map((path) => ({ path, code: readFileSync(path, "utf8") }));
    expect(files.length).toBeGreaterThan(10);
    expect(files.filter(({ code }) => /from\s+["']tailwindcss/.test(code)).map((f) => f.path)).toEqual([]);
    expect(files.filter(({ code }) => /\beval\(|new Function\(|node:fs|node:child_process|node:vm|\bfetch\(/.test(code)).map((f) => f.path)).toEqual([]);
  });
});
