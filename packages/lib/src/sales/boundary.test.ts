import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Pay is private to Admin (F-202d, spec section 5): no import, of any kind and through
 * any number of files, leads from the partner site or from the rest of `sales` to
 * `sales/private`, or names one of its tables.
 */
const REPO = path.resolve(__dirname, "../../../..");
const SALES = path.join(REPO, "packages/lib/src/sales");
const PRIVATE = path.join(SALES, "private");
const PARTNERS = path.join(REPO, "apps/partners");
const PRIVATE_TABLES = /\b(?:salesPlanPrivate|salesTemplatePrivate|salesPlanHistory|sales_plan_private|sales_template_private|sales_plan_history)\b/;

const EXTENSIONS = ["", ".ts", ".tsx", ".mts", ".js", ".jsx", ".mjs", ".cjs", ".d.ts", "/index.ts", "/index.tsx", "/index.js"];
const isFile = (file: string) => existsSync(file) && statSync(file).isFile();
const sources = new Map<string, string>();
const read = (file: string) => {
  if (!sources.has(file)) sources.set(file, readFileSync(file, "utf8"));
  return sources.get(file)!;
};
const asFile = (base: string) => EXTENSIONS.map((extension) => base + extension).find(isFile) ?? null;

/** Every quoted path after `from`, `import`, `import(`, `require(` or in a mock: static, side-effect, dynamic, type-only and re-exports. */
const specifiers = (source: string) => [...source.matchAll(/\b(?:from|import|require)\b\s*\(?\s*(?:\/\*[\s\S]*?\*\/\s*)*(["'`])([^"'`\n]+)\1/g)].map((match) => match[2]!);

type Exports = Record<string, string | Record<string, string>>;
const packages = new Map(
  readdirSync(path.join(REPO, "packages")).flatMap((folder) => {
    const file = path.join(REPO, "packages", folder, "package.json");
    if (!isFile(file)) return [];
    const { name, exports = {} } = JSON.parse(readFileSync(file, "utf8")) as { name: string; exports?: Exports };
    return [[name, { root: path.dirname(file), exports }] as const];
  }),
);

function resolveWorkspace(specifier: string): string | null {
  const [, name, rest = ""] = /^(@workspace\/[^/]+)(?:\/(.*))?$/.exec(specifier) ?? [];
  const pkg = name && packages.get(name);
  if (!pkg) return null;
  const wanted = rest ? `./${rest}` : ".";
  for (const [key, value] of Object.entries(pkg.exports)) {
    const [start, end] = key.split("*") as [string, string?];
    const fits = end === undefined ? key === wanted : wanted.startsWith(start) && wanted.endsWith(end) && wanted.length >= key.length - 1;
    if (!fits) continue;
    const star = end === undefined ? "" : wanted.slice(start.length, wanted.length - end.length);
    for (const target of typeof value === "string" ? [value] : Object.values(value)) {
      const file = asFile(path.join(pkg.root, target.replace("*", star)));
      if (file) return file;
    }
  }
  return asFile(path.join(pkg.root, rest));
}

function resolve(specifier: string, from: string): string | null {
  if (specifier.startsWith(".")) return asFile(path.resolve(path.dirname(from), specifier));
  if (specifier.startsWith("@/")) return asFile(path.join(PARTNERS, specifier.slice(2)));
  return resolveWorkspace(specifier);
}

/** Every file reached from `starts`, with the file that first led to it. `extra` adds source to a file, for the tests of the test. */
function reach(starts: string[], extra: Record<string, string> = {}): Map<string, string | null> {
  const seen = new Map<string, string | null>(starts.map((file) => [file, null]));
  const queue = [...starts];
  for (let file = queue.pop(); file; file = queue.pop()) {
    if (!/\.[cm]?[jt]sx?$/.test(file)) continue;
    for (const specifier of specifiers(read(file) + (extra[file] ?? ""))) {
      const next = resolve(specifier, file);
      if (!next || seen.has(next)) continue;
      seen.set(next, file);
      queue.push(next);
    }
  }
  return seen;
}

function wayToPrivate(starts: string[], extra?: Record<string, string>): string[] | null {
  const seen = reach(starts, extra);
  const hit = [...seen.keys()].find((file) => file.startsWith(PRIVATE + path.sep));
  if (!hit) return null;
  const way = [];
  for (let file: string | null | undefined = hit; file; file = seen.get(file)) way.unshift(path.relative(REPO, file).replaceAll("\\", "/"));
  return way;
}

function filesIn(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    // Source only: a built app holds the whole schema.
    if (["node_modules", "dist", ".vercel"].includes(entry.name) || entry.name.startsWith(".next")) return [];
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) return filesIn(full);
    return /\.[cm]?[jt]sx?$/.test(entry.name) ? [full] : [];
  });
}

// The suites of `private` itself live beside it and import it on purpose.
const salesFiles = filesIn(SALES).filter((file) => !file.startsWith(PRIVATE + path.sep) && !file.endsWith(".integration.test.ts") && file !== __filename);
const partnerFiles = filesIn(PARTNERS);
const server = path.join(SALES, "server.ts");

describe("the border around pay", () => {
  it("is never crossed from the partner site", () => {
    expect(partnerFiles.length).toBeGreaterThan(50);
    expect(reach(partnerFiles).has(path.join(REPO, "packages/lib/src/partners/partners.server.ts")), "the walk follows @workspace imports").toBe(true);
    expect(wayToPrivate(partnerFiles)).toBeNull();
  });

  it("is never crossed from ./sales or ./sales/server", () => {
    expect(resolveWorkspace("@workspace/lib/sales")).toBe(path.join(SALES, "index.ts"));
    expect(resolveWorkspace("@workspace/lib/sales/server")).toBe(server);
    expect(resolveWorkspace("@workspace/lib/sales/leads")).toBe(path.join(SALES, "leads/index.ts"));
    expect(wayToPrivate([path.join(SALES, "index.ts")])).toBeNull();
    expect(wayToPrivate([server])).toBeNull();
    expect(wayToPrivate([path.join(SALES, "leads/index.ts")])).toBeNull();
  });

  it("is never crossed from the months of an employee or a team", () => {
    const months = filesIn(path.join(SALES, "performance")).filter((file) => !/\.test\.ts$/.test(file));
    expect(months.map((file) => path.basename(file))).toEqual(expect.arrayContaining(["index.ts", "merchants.server.ts", "own.server.ts", "performance.lib.ts", "team.server.ts"]));
    expect(wayToPrivate(months)).toBeNull();
  });

  it("is never crossed from any other file of sales", () => {
    expect(salesFiles.length).toBeGreaterThan(8);
    expect(wayToPrivate(salesFiles)).toBeNull();
  });

  it("is named by no other source file of the repo", () => {
    const inside = [path.join(REPO, "apps/admin"), PRIVATE, path.join(REPO, "packages/db/src/drizzle/schema.ts"), path.join(REPO, "packages/db/migrations")];
    const sourceFiles = ["apps", "packages", "scripts"].flatMap((folder) => filesIn(path.join(REPO, folder)));
    expect(sourceFiles.length).toBeGreaterThan(2000);
    const outside = sourceFiles.filter((file) => !/\.test\.tsx?$/.test(file) && !inside.some((allowed) => file === allowed || file.startsWith(allowed + path.sep)));
    const naming = outside.filter((file) => {
      const source = readFileSync(file, "utf8");
      return /sales\/private/.test(source) || PRIVATE_TABLES.test(source);
    });
    expect(naming.map((file) => path.relative(REPO, file).replaceAll("\\", "/"))).toEqual([]);
  });

  it("keeps the names of the private tables inside", () => {
    const outside = [...new Set([...partnerFiles, ...salesFiles, ...reach([...partnerFiles, ...salesFiles]).keys()])].filter(
      // The tables themselves, and the package that exports the whole schema.
      (file) => !file.startsWith(path.join(REPO, "packages/db/src/drizzle")),
    );
    expect(outside.filter((file) => PRIVATE_TABLES.test(read(file)))).toEqual([]);
  });

  it.each([
    ["an import", 'import { getPay } from "./private";'],
    ["a type-only import", 'import type { PayInput } from "./private/pay.server";'],
    ["a re-export", 'export * from "./private/index";'],
    ["a dynamic import", 'const pay = await import("./private");'],
    ["a type of an import", 'type Pay = typeof import("./private");'],
    ["the package's name", 'export { getPay } from "@workspace/lib/sales/private";'],
  ])("would catch %s", (_, line) => {
    const plans = path.join(SALES, "plans.server.ts");
    expect(wayToPrivate([server], { [plans]: `\n${line}\n` })).not.toBeNull();
    // From a page of the partner site, through a file it already uses.
    const partners = path.join(REPO, "packages/lib/src/partners/partners.server.ts");
    expect(wayToPrivate(partnerFiles, { [partners]: `\n${line.replace("./private", "../sales/private")}\n` })).not.toBeNull();
  });
});

/** A partner may not learn that an employee had a claim to their merchant (spec, section 8). */
describe("the border around conflicts", () => {
  it("nothing of the partner site names them, nor the code it shares with partners", () => {
    const CONFLICTS = /conflict_?(?:member|source|decided|decision)|double_?reward|merchant_?acquisitions?\b/i;
    for (const name of ["conflict_decision_reason", "conflictDecisionReason", "conflict_decided_by", "conflictMemberId"]) expect(name).toMatch(CONFLICTS);
    const shared = ["partners", "referrals"].flatMap((folder) => filesIn(path.join(REPO, "packages/lib/src", folder)));
    expect(shared.length).toBeGreaterThan(8);
    const naming = [...partnerFiles, ...shared].filter((file) => CONFLICTS.test(read(file)));
    expect(naming.map((file) => path.relative(REPO, file).replaceAll("\\", "/"))).toEqual([]);
  });
});

/** A manager never gets a colleague's money, not even their bonus (spec, section 5). */
describe("the border around a colleague's bonus", () => {
  it("the team's months and merchants never touch the functions that make amounts", () => {
    const AMOUNTS = /\b(?:ownMonth|OwnMonth|splitPending|calculateMonth|rulesFor)\b/;
    expect(read(path.join(SALES, "performance/own.server.ts"))).toMatch(AMOUNTS);
    for (const file of ["team.server.ts", "merchants.server.ts"]) expect(read(path.join(SALES, "performance", file))).not.toMatch(AMOUNTS);
  });
});
