import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Every server action is authorized (ROADMAP.md F-09e; staff design note §8
 * T2; CLAUDE.md rule 5). A `"use server"` file's exports are endpoints anyone
 * can POST to, so each exported function must reach a guard: the session and
 * seller helpers of `require-seller.server.ts`, the staff helpers
 * (`requireStoreAccess`, `requireStoreOrStaff`, `resolveStaffStore`, …), a
 * store page loader, or the session itself (auth actions). Reaching counts
 * through a function of the same file (e.g. its own `withStore(storeId, …)`
 * wrapper) or a function imported from another dashboard module that itself
 * reaches a guard (e.g. `runEditorAgentSurface`, `answerProductQuestion`).
 * Anything else must be listed in ALLOWED below with the reason. A static
 * scan, so it can be fooled by a guard that is called but ignored: reviews
 * still read the code.
 */

const APP_ROOT = join(__dirname, "..", "..");
const SKIP_DIRS = new Set(["node_modules", ".next", ".turbo", "coverage", "public"]);

/** A call to one of these names authorizes the function that makes it. Type arguments (`withStore<T>(`) are allowed. */
const GUARD_CALL =
  /\b(?:require(?:Seller|Store|Owner|Order|Orders|Product|StoreProduct|Media|Website|Taxonomy)\w*|resolve(?:StaffStore|SharedStore|SharedOrders)|load(?:StorePage|ProductStorePage|WebsiteStorePage|StoreSettingsPage)\w*|getUser|getSessionUser|getVerifiedSessionUser|getAuthResult|getSellerId)\s*(?:<[^()]*?>)?\s*\(/;

/**
 * Exports with no guard on purpose: `<file from apps/dashboard>::<export>`.
 * Keep it short; every entry says why it needs no seller or staff check.
 */
const ALLOWED: Record<string, string> = {
  // Auth: these run before there is a session, or end the caller's own one.
  "actions/auth.ts::login": "signs the user in; no session yet",
  "actions/auth.ts::resetPassword": "sends a reset email; no session yet",
  "actions/auth.ts::resendConfirmation": "re-sends the confirmation email; no session yet",
  "actions/auth.ts::logout": "ends the caller's own session",
  // The UI language cookie of the caller's own browser.
  "actions/locale.ts::setLocale": "sets the caller's own locale cookie",
  // Public Tallaby catalog data: the category and brand lists every store picks from.
  "actions/categories.ts::getAllCategories": "public Tallaby category list",
  "actions/categories.ts::getCategoryBySlug": "public Tallaby category list",
  "actions/categories.ts::getTopCategories": "public Tallaby category list",
  "actions/categories.ts::getCategoriesWithProducts": "public Tallaby category list",
  "actions/brands.ts::getBrandBySlug": "public Tallaby brand list",
  "actions/brands.ts::getPopularBrands": "public Tallaby brand list",
  "actions/brands.ts::getFeaturedBrands": "public Tallaby brand list",
  "actions/brands.ts::searchBrands": "public Tallaby brand list",
  "actions/brands.ts::getBrandsByCategory": "public Tallaby brand list",
  "actions/brands.ts::getAlphabeticalBrands": "public Tallaby brand list",
  // Before there is a seller: the OAuth "Deny" only redirects back to the validated client with access_denied.
  "app/[locale]/oauth/authorize/authorize.server.ts::denyAgentConsent": "redirects to the registered client with access_denied; reads and writes nothing of a seller",
  // Signup before an account exists: rate limited per client, sets the prefill cookie only.
  "app/[locale]/signup/signup.server.ts::startGoogleSignup": "pre-account step; rate limited, only sets the caller's own prefill cookie",
  // The Supabase client factory: a "use server" helper, not an action with data.
  "supabase/server.ts::createClient": "creates the caller's own session client; no data",
};

type Finding = { key: string; file: string; name: string };

function listFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) listFiles(path, out);
    else if (/\.(ts|tsx)$/.test(entry.name) && !/\.(test|spec)\.tsx?$/.test(entry.name) && !entry.name.endsWith(".d.ts")) out.push(path);
  }
  return out;
}

/** Source without comments (so a guard named in a comment never counts). */
function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}

/** A `"use server"` module: the directive is the first statement. */
function isServerModule(code: string): boolean {
  const first = code.split("\n").find((line) => line.trim() !== "");
  return first !== undefined && /^\s*["']use server["'];?\s*$/.test(first);
}

type Def = { name: string; exported: boolean; body: string };

/** Top-level functions (declarations and arrow consts), each with the text up to the next one. */
function topLevelFunctions(code: string): Def[] {
  const re = /^(export\s+)?(?:async\s+)?function\s*\*?\s*(\w+)|^(export\s+)?const\s+(\w+)\s*(?::[^=]+)?=\s*(?:async\b|\(|function\b|cache\s*\()/gm;
  const starts: { name: string; exported: boolean; index: number; headerEnd: number }[] = [];
  for (let m = re.exec(code); m; m = re.exec(code)) {
    starts.push({ name: (m[2] ?? m[4])!, exported: Boolean(m[1] ?? m[3]), index: m.index, headerEnd: m.index + m[0].length });
  }
  return starts.map((s, i) => ({
    name: s.name,
    exported: s.exported,
    body: code.slice(s.headerEnd, i + 1 < starts.length ? starts[i + 1]!.index : code.length),
  }));
}

const callsAny = (body: string, names: Iterable<string>) =>
  [...names].some((name) => new RegExp(`\\b${name}\\s*(?:<[^()]*?>)?\\s*\\(`).test(body));

/** Names a module imports from other dashboard modules: local name → [file, imported name]. */
function dashboardImports(code: string, file: string): Map<string, [string, string]> {
  const out = new Map<string, [string, string]>();
  for (const m of code.matchAll(/import\s*\{([^}]*)\}\s*from\s*["']([^"']+)["']/g)) {
    const spec = m[2]!;
    const base = spec.startsWith("@/") ? join(APP_ROOT, spec.slice(2)) : spec.startsWith(".") ? resolve(dirname(file), spec) : null;
    if (!base) continue;
    const target = [`${base}.ts`, `${base}.tsx`, join(base, "index.ts")].find((path) => existsSync(path));
    if (!target) continue;
    for (const part of m[1]!.split(",")) {
      const [imported, local] = part.replace(/^\s*type\s+/, "").trim().split(/\s+as\s+/);
      if (imported) out.set((local ?? imported).trim(), [target, imported.trim()]);
    }
  }
  return out;
}

const guardedCache = new Map<string, Set<string>>();

/** Functions of a module that reach a guard (directly, through the same file, or through an imported dashboard module). */
function guardedIn(file: string, code = stripComments(readFileSync(file, "utf8")), depth = 0): Set<string> {
  const cached = guardedCache.get(file);
  if (cached) return cached;
  guardedCache.set(file, new Set()); // a cycle counts as unguarded
  const imported = new Set<string>();
  if (depth < 4) {
    for (const [local, [target, name]] of dashboardImports(code, file)) {
      if (guardedIn(target, undefined, depth + 1).has(name)) imported.add(local);
    }
  }
  const defs = topLevelFunctions(code);
  const guarded = new Set<string>();
  for (let changed = true; changed; ) {
    changed = false;
    for (const def of defs) {
      if (guarded.has(def.name)) continue;
      if (GUARD_CALL.test(def.body) || callsAny(def.body, guarded) || callsAny(def.body, imported)) {
        guarded.add(def.name);
        changed = true;
      }
    }
  }
  guardedCache.set(file, guarded);
  return guarded;
}

/** Exported functions of a server module's source that reach no guard (no imports: the same-file rules only). */
export function unguardedExports(code: string, file = join(APP_ROOT, "__inline__.ts")): string[] {
  guardedCache.delete(file);
  const guarded = guardedIn(file, code);
  guardedCache.delete(file);
  return topLevelFunctions(code)
    .filter((def) => def.exported && !guarded.has(def.name))
    .map((def) => def.name);
}

function scan(): { modules: number; findings: Finding[] } {
  const findings: Finding[] = [];
  let modules = 0;
  for (const path of listFiles(APP_ROOT)) {
    const code = stripComments(readFileSync(path, "utf8"));
    if (!isServerModule(code)) continue;
    modules += 1;
    const file = relative(APP_ROOT, path).split(sep).join("/");
    const guarded = guardedIn(path, code);
    for (const def of topLevelFunctions(code)) {
      if (def.exported && !guarded.has(def.name)) findings.push({ key: `${file}::${def.name}`, file, name: def.name });
    }
  }
  return { modules, findings };
}

describe("server actions are guarded (F-09e)", () => {
  const { modules, findings } = scan();

  it("finds the server modules", () => {
    // A broken scan (wrong root, directive missed) would pass the next test vacuously.
    expect(modules).toBeGreaterThan(50);
  });

  it("every exported server action reaches a guard or is allowlisted with a reason", () => {
    const unguarded = findings.filter((f) => !(f.key in ALLOWED)).map((f) => f.key);
    expect(unguarded, "add a guard (requireSeller / requireStoreAccess / requireStoreOrStaff / …) or an ALLOWED entry with a reason").toEqual([]);
  });

  it("keeps no stale allowlist entry", () => {
    const keys = new Set(findings.map((f) => f.key));
    expect(Object.keys(ALLOWED).filter((key) => !keys.has(key))).toEqual([]);
  });

  it("detects a missing guard, a direct guard and a same-file wrapper", () => {
    const code = [
      `"use server";`,
      `async function run<T>(id) { const { seller } = await requireStore(id); return seller; }`,
      `export async function viaWrapper(id) { return run<{ a: string; b: number }>(id); }`,
      `export async function direct(id) { await requireStoreOrStaff(id, "store.settings"); }`,
      `export async function open(id) { return db.select().from(x); }`,
      `export const arrow = async (id) => { /* requireSeller() */ return id; };`,
    ].join("\n");
    expect(unguardedExports(stripComments(code))).toEqual(["open", "arrow"]);
  });
});
