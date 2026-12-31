import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Every server action is authorized (ROADMAP.md F-09e; staff design note §8
 * T2; CLAUDE.md rule 5). A `"use server"` file's exports are endpoints anyone
 * can POST to, so each exported function must reach a guard: the seller
 * helpers of `require-seller.server.ts`, the staff helpers
 * (`requireStoreAccess`, `requireStoreOrStaff`, `resolveStaffStore`, …) or a
 * store page loader. Reaching counts through a function of the same file
 * (e.g. its own `withStore(storeId, …)` wrapper) or a function imported from
 * another dashboard module that itself reaches a guard (e.g.
 * `runEditorAgentSurface`, `answerProductQuestion`). Reading only the session
 * (`getUser`, `getSessionUser`, …) is not a seller or store check: such an
 * export, like anything else, must be listed in ALLOWED below with the reason.
 *
 * The file is split into top-level statements (a statement starts at column
 * 0), so a function's body ends where the next statement starts. Every
 * `export` must be a function declaration or a `const` holding a function (an
 * arrow, `function`, or a wrapper call such as `cache(async …)`), with or
 * without a type annotation; type exports are ignored. Any other export form
 * (`export { x }`, `export default`, a non-function const, …) fails the test,
 * so nothing is skipped unseen. A static scan, so it can be fooled by a guard
 * that is called but ignored: reviews still read the code.
 */

const APP_ROOT = join(__dirname, "..", "..");
const SKIP_DIRS = new Set(["node_modules", ".next", ".turbo", "coverage", "public"]);

/**
 * A call to one of these names authorizes the function that makes it. Type
 * arguments (`withStore<T>(`) are allowed; a member call (`x.requireSeller(`)
 * is not ours, so it never counts. Session readers are not guards (see above).
 */
const GUARD_CALL =
  /(?<![\w$.])(?:require(?:Seller|Store|Owner|Order|Orders|Product|StoreProduct|Media|Website|Taxonomy)\w*|resolve(?:StaffStore|SharedStore|SharedOrders)|load(?:StorePage|ProductStorePage|WebsiteStorePage|StoreSettingsPage)\w*|getSellerId)\s*(?:<[^()]*?>)?\s*\(/;

/**
 * Exports with no guard on purpose: `<file from apps/dashboard>::<export>`.
 * Keep it short; every entry says why it needs no seller or staff check.
 */
const ALLOWED: Record<string, string> = {
  // Auth: these run before there is a session, or end or read the caller's own one.
  "actions/auth.ts::login": "signs the user in; no session yet",
  "actions/auth.ts::resetPassword": "sends a reset email; no session yet",
  "actions/auth.ts::updatePassword": "changes only the caller's own password, from the recovery session the reset email opened",
  "actions/auth.ts::resendConfirmation": "re-sends the confirmation email; no session yet",
  "actions/auth.ts::logout": "ends the caller's own session",
  "actions/auth.ts::switchAccount": "ends the caller's own session in this browser",
  "actions/auth.ts::getUser": "returns the caller's own auth user; reads nothing of a seller or store",
  // Session only: the caller's own staff membership or account setup, never another user's.
  "app/[locale]/(main)/stores/shared-stores.server.ts::leaveSharedStore": "ends the caller's own membership; leaveStore filters by the session user id and store id in SQL",
  "app/[locale]/signup/signup.server.ts::checkSignupSubdomain": "pre-account step; rate limited, reads whether a subdomain is free",
  "app/[locale]/signup/signup.server.ts::checkSignupPartnerCode": "pre-account step; rate limited, reads whether a partner's code exists, never whose",
  "app/[locale]/signup/signup.server.ts::signUpWithEmail": "creates the account; no session yet; rate limited",
  "app/[locale]/signup/signup.server.ts::createStoreForCurrentUser": "creates the caller's own seller account and first store; refuses a user who is already a seller",
  // The product sheet preview: parses the caller's file against the public Tallaby lists, writes nothing.
  "actions/products.ts::bulkUploadProductsAction": "parses the uploaded sheet against the public category and brand lists; writes nothing (bulkInsertProductsAction, which saves, is guarded)",
  // Legacy owner reads with no caller left: each filters by the session user id (= sellers.id), so a non-seller or staff member gets nothing.
  "actions/orders.ts::getSellerOrders": "no caller; filters order items by the session user id (= sellers.id) and checks the order lock",
  "actions/orders.ts::getOrderDetails": "no caller; filters order items by the session user id (= sellers.id) and checks the order lock",
  "actions/orders.ts::getOrderStats": "no caller; filters order items by the session user id (= sellers.id) and checks the order lock",
  "actions/reviews.ts::getReviewStats": "no caller; filters by the session user id (= sellers.id)",
  "actions/reviews.ts::getUnrepliedReviews": "no caller; filters by the session user id (= sellers.id)",
  "actions/seller.ts::getSellerMetrics": "no caller; reads the session user's own sellers row",
  // The UI language cookie of the caller's own browser.
  "actions/locale.ts::setLocale": "sets the caller's own locale cookie",
  // Public Tallaby catalog data: the category and brand lists every store picks from.
  "actions/categories.ts::getAllCategories": "public Tallaby category list",
  "actions/categories.ts::getCategoryBySlug": "public Tallaby category list",
  "actions/categories.ts::getTopCategories": "public Tallaby category list",
  "actions/categories.ts::getCategoriesWithProducts": "public Tallaby category list",
  "actions/brands.ts::getAllBrands": "public Tallaby brand list",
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

/** Source without comments (so a guard named in a comment never counts), with LF line ends. */
function stripComments(source: string): string {
  return source
    .replace(/\r\n?/g, "\n")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}

/** A `"use server"` module: the directive is the first statement. */
function isServerModule(code: string): boolean {
  const first = code.split("\n").find((line) => line.trim() !== "");
  return first !== undefined && /^\s*["']use server["'];?\s*$/.test(first);
}

type Def = { name: string; exported: boolean; body: string };

/** A line at column 0 that opens with one of these always starts a new top-level statement. */
const STATEMENT_START = /^(?:export|import|async|function|const|let|var|type|interface|class|enum|declare|abstract)\b/;

/**
 * The module's top-level statements, in order. A statement starts at column
 * 0, on a line that opens with a statement keyword, or with any identifier
 * while no bracket, string or template is open (so `}`, `);` and indented
 * lines continue the statement). Strings, templates (with `${}`) and escapes
 * are skipped when counting brackets; a miscount lasts only until the next
 * keyword line.
 */
function topLevelStatements(code: string): string[] {
  const out: string[] = [];
  let start = -1;
  let depth = 0;
  let quote: "'" | '"' | "`" | null = null;
  const templates: number[] = [];
  for (let i = 0; i < code.length; i++) {
    if (i === 0 || code[i - 1] === "\n") {
      const head = code.slice(i, i + 16);
      if (STATEMENT_START.test(head) || (/^[A-Za-z_$]/.test(head) && depth === 0 && quote === null)) {
        if (start >= 0) out.push(code.slice(start, i));
        start = i;
        depth = 0;
        quote = null;
        templates.length = 0;
      }
    }
    const ch = code[i];
    if (quote === "'" || quote === '"') {
      if (ch === "\\") i++;
      else if (ch === quote || ch === "\n") quote = null;
      continue;
    }
    if (quote === "`") {
      if (ch === "\\") i++;
      else if (ch === "`") quote = null;
      else if (ch === "$" && code[i + 1] === "{") {
        templates.push(depth);
        depth++;
        quote = null;
        i++;
      }
      continue;
    }
    if (ch === "\\") i++;
    else if (ch === "'" || ch === '"' || ch === "`") quote = ch;
    else if (ch === "{" || ch === "(" || ch === "[") depth++;
    else if (ch === "}" || ch === ")" || ch === "]") {
      depth = Math.max(0, depth - 1);
      if (ch === "}" && templates.length && templates[templates.length - 1] === depth) {
        templates.pop();
        quote = "`";
      }
    }
  }
  if (start >= 0) out.push(code.slice(start));
  return out;
}

/** Index of a declaration's `=` (after the name and any type annotation, which may hold `=>` and generics); -1 if none. */
function assignmentIndex(text: string, from: number): number {
  let depth = 0;
  for (let i = from; i < text.length; i++) {
    const ch = text[i]!;
    if (ch === "'" || ch === '"') {
      const end = text.indexOf(ch, i + 1);
      if (end < 0) return -1;
      i = end;
    } else if ("([{<".includes(ch)) depth++;
    else if (")]}>".includes(ch)) depth--;
    else if (ch === "=") {
      if (text[i + 1] === ">") i++; // an arrow in a function type
      else if (depth === 0) return i;
    } else if (ch === ";" && depth === 0) return -1;
  }
  return -1;
}

/** An initializer that is a function: an arrow, `function`, or a wrapper call (`cache(async …)`, `withAuth(…)`). */
const FUNCTION_INIT = /^\s*(?:async\b|function\b|\(|[A-Za-z_$][\w$.]*\s*(?:<[^()]*?>)?\s*\()/;

/**
 * Top-level functions (declarations and consts holding a function), each
 * with its own statement as body, and every `export` that is neither such a
 * function nor a type (`unrecognised`, by its first line).
 */
function parseModule(code: string): { defs: Def[]; unrecognised: string[] } {
  const defs: Def[] = [];
  const unrecognised: string[] = [];
  for (const statement of topLevelStatements(code)) {
    const exported = /^export\b/.test(statement);
    if (/^export\s+(?:type|interface)\b/.test(statement)) continue;
    const fn = /^(?:export\s+)?(?:async\s+)?function\s*\*?\s*([\w$]+)/.exec(statement);
    if (fn) {
      defs.push({ name: fn[1]!, exported, body: statement.slice(fn[0].length) });
      continue;
    }
    const decl = /^(?:export\s+)?(?:const|let|var)\s+([\w$]+)/.exec(statement);
    if (decl) {
      const eq = assignmentIndex(statement, decl[0].length);
      const init = eq < 0 ? "" : statement.slice(eq + 1);
      if (eq >= 0 && FUNCTION_INIT.test(init)) defs.push({ name: decl[1]!, exported, body: init });
      else if (exported) unrecognised.push(statement.split("\n")[0]!.trim());
      continue;
    }
    if (exported) unrecognised.push(statement.split("\n")[0]!.trim());
  }
  return { defs, unrecognised };
}

const callsAny = (body: string, names: Iterable<string>) =>
  [...names].some((name) => new RegExp(`(?<![\\w$.])${name.replace(/\$/g, "\\$")}\\s*(?:<[^()]*?>)?\\s*\\(`).test(body));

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
  const defs = parseModule(code).defs;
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
  return parseModule(code)
    .defs.filter((def) => def.exported && !guarded.has(def.name))
    .map((def) => def.name);
}

/** Exports of a server module's source that are neither a function nor a type (see parseModule). */
export function unrecognisedExports(code: string): string[] {
  return parseModule(code).unrecognised;
}

function scan(): { modules: number; findings: Finding[]; unrecognised: string[] } {
  const findings: Finding[] = [];
  const unrecognised: string[] = [];
  let modules = 0;
  for (const path of listFiles(APP_ROOT)) {
    const code = stripComments(readFileSync(path, "utf8"));
    if (!isServerModule(code)) continue;
    modules += 1;
    const file = relative(APP_ROOT, path).split(sep).join("/");
    const guarded = guardedIn(path, code);
    const parsed = parseModule(code);
    for (const def of parsed.defs) {
      if (def.exported && !guarded.has(def.name)) findings.push({ key: `${file}::${def.name}`, file, name: def.name });
    }
    for (const line of parsed.unrecognised) unrecognised.push(`${file}: ${line}`);
  }
  return { modules, findings, unrecognised };
}

describe("server actions are guarded (F-09e)", () => {
  const { modules, findings, unrecognised } = scan();

  it("finds the server modules", () => {
    // A broken scan (wrong root, directive missed) would pass the next test vacuously.
    expect(modules).toBeGreaterThan(50);
  });

  it("reads every export of a server module (nothing is skipped)", () => {
    expect(unrecognised, 'export only functions (or types) from a "use server" file').toEqual([]);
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

  it("reads typed consts and wrapper exports, and ends a body at the next statement", () => {
    const code = [
      `"use server";`,
      `export const typed: (id: string) => Promise<void> = async (id) => { await requireSeller(); };`,
      `export const typedOpen: (id: string) => Promise<Record<string, number>> = async (id) => ({});`,
      `export const wrapped = withAuth(async (id: string) => db.select());`,
      `export const cached = cache(async (id: string) => { await requireStore(id); });`,
      `export async function first(id) {`,
      `  return id;`,
      `}`,
      `const RULES = { a: requireSeller };`,
      `const limiter = createRateLimiter({ limit: 1 });`,
      "const sql = `",
      "SELECT requireSeller()",
      "`;",
      `export async function second(id) {`,
      `  return x.requireSeller(id);`,
      `}`,
    ].join("\n");
    // `first` must not borrow RULES' or the template's text; a member call is not a guard.
    expect(unguardedExports(stripComments(code))).toEqual(["typedOpen", "wrapped", "first", "second"]);
    expect(unrecognisedExports(stripComments(code))).toEqual([]);
  });

  it("refuses an export form it can't read", () => {
    const code = [
      `"use server";`,
      `export type Shape = { a: string };`,
      `export interface Other { b: number }`,
      `async function hidden(id) { return id; }`,
      `export { hidden };`,
      `export { hidden as renamed } from "./elsewhere";`,
      `export default async function (id) { return id; }`,
      `export const LIMITS = { max: 3 };`,
      `export * from "./more";`,
    ].join("\n");
    expect(unrecognisedExports(stripComments(code))).toEqual([
      "export { hidden };",
      `export { hidden as renamed } from "./elsewhere";`,
      "export default async function (id) { return id; }",
      "export const LIMITS = { max: 3 };",
      `export * from "./more";`,
    ]);
  });
});
