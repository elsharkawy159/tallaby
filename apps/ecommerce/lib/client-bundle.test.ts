import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * What a shopper's browser must never download. One value import of a big
 * package entry in a client component once sent the database schema and the
 * whole section design library to every store visitor (2026-12-26).
 */
const APP = path.resolve(__dirname, "..");
const PACKAGES = path.resolve(APP, "../../packages");
const STOREFRONT = path.join(APP, "app", "[locale]", "(shop)");
const EXTENSIONS = ["", ".tsx", ".ts", "/index.tsx", "/index.ts"];

const FORBIDDEN: Record<string, RegExp> = {
  "the database schema (@workspace/db)": /packages\/db\/src\/drizzle\//,
  "the section design library (@workspace/store-sections/render)": /packages\/store-sections\/src\/(?:designs|templates)\//,
  "the list of every app (@workspace/lib/integrations)": /packages\/apps\/src\/manifests\//,
  "the whole UI package (@workspace/ui/components)": /packages\/ui\/src\/components\/index\.ts$/,
};

/** Money pages, left as they are: no store page loads their code. */
const MONEY_PAGES = ["/profile/wallet/", "/cart/checkout/"];

const slash = (file: string) => file.split(path.sep).join("/");

function asFile(candidate: string): string | null {
  for (const ext of EXTENSIONS) {
    const file = candidate + ext;
    if (fs.existsSync(file) && fs.statSync(file).isFile()) return file;
  }
  return null;
}

type Target = string | { default?: string; import?: string };
function resolveImport(spec: string, from: string): string | null {
  if (spec.startsWith(".")) return asFile(path.resolve(path.dirname(from), spec));
  if (spec.startsWith("@/")) return asFile(path.join(APP, spec.slice(2)));
  const pkg = spec.match(/^@workspace\/([^/]+)(\/.*)?$/);
  if (!pkg) return null;
  const dir = path.join(PACKAGES, pkg[1]!);
  const { exports = {} } = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")) as { exports?: Record<string, Target> };
  const key = `.${pkg[2] ?? ""}`;
  const target = (value: Target) => (typeof value === "string" ? value : (value.default ?? value.import ?? ""));
  if (exports[key]) return asFile(path.join(dir, target(exports[key])));
  for (const [pattern, value] of Object.entries(exports)) {
    const [start, end] = pattern.split("*");
    if (end === undefined || !key.startsWith(start!) || !key.endsWith(end)) continue;
    const file = asFile(path.join(dir, target(value).replace("*", key.slice(start!.length, key.length - end.length))));
    if (file) return file;
  }
  return null;
}

/** Static value imports only: `import type`, all-type braces and `import()` bring nothing into the page's own script. */
function valueImports(source: string): string[] {
  const out: string[] = [];
  for (const [, clause = "", spec] of source.matchAll(/^\s*(?:import|export)\s+(?!type\s)(?:([^"';]*?)\s*from\s*)?["']([^"']+)["']/gm)) {
    const names = clause.match(/^\{([\s\S]*)\}$/)?.[1]?.split(",").map((name) => name.trim()).filter(Boolean);
    if (!names?.length || names.some((name) => !name.startsWith("type "))) out.push(spec!);
  }
  return out;
}

const isCode = (file: string) => /\.tsx?$/.test(file);
const directive = (source: string) => source.match(/^(?:\s|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*["'](use client|use server)["']/)?.[1];

function routeFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return routeFiles(full);
    return /^(page|layout|not-found|error)\.tsx$/.test(entry.name) ? [full] : [];
  });
}

/** Each file the browser gets on the shop routes, with the import path that brings it. */
function clientFiles(): Map<string, string[]> {
  const server = new Set<string>();
  const client = new Map<string, string[]>();
  const queue: { file: string; trail: string[]; inClient: boolean }[] = routeFiles(STOREFRONT).map((file) => ({ file, trail: [], inClient: false }));
  while (queue.length) {
    const { file, trail, inClient } = queue.shift()!;
    if (!isCode(file) || (inClient ? client.has(file) : server.has(file))) continue;
    const source = fs.readFileSync(file, "utf8");
    const kind = directive(source);
    if (kind === "use server") continue;
    const nowClient = inClient || kind === "use client";
    const path_ = nowClient ? [...trail, slash(path.relative(path.resolve(APP, "../.."), file))] : [];
    if (nowClient) {
      if (client.has(file)) continue;
      client.set(file, path_);
    } else server.add(file);
    for (const spec of valueImports(source)) {
      const next = resolveImport(spec, file);
      if (next) queue.push({ file: next, trail: path_, inClient: nowClient });
    }
  }
  return client;
}

describe("what store pages send to the browser", () => {
  const files = clientFiles();

  it("finds the storefront's client components", () => {
    expect(files.size).toBeGreaterThan(100);
  });

  it.each(Object.entries(FORBIDDEN))("never includes %s", (_name, pattern) => {
    const found = [...files].find(([file, trail]) => pattern.test(slash(file)) && !trail.some((step) => MONEY_PAGES.some((page) => step.includes(page))));
    expect(found?.[1].join("\n  > ")).toBeUndefined();
  });
});
