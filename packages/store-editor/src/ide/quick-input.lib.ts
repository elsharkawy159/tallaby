/** The box behind Ctrl P and F1 (ROADMAP F-119j): what its first character asks for. Pure. */
import type { SiteFile } from "@workspace/lib/store-sites/site-files";

export const QUICK_PREFIXES = { commands: ">", text: "%", symbols: "@", line: ":", help: "?" } as const;
export type QuickMode = "files" | keyof typeof QUICK_PREFIXES;

export function parseQuick(value: string): { mode: QuickMode; query: string } {
  const found = (Object.keys(QUICK_PREFIXES) as (keyof typeof QUICK_PREFIXES)[]).find((mode) => value.startsWith(QUICK_PREFIXES[mode]));
  return found ? { mode: found, query: value.slice(1).trim() } : { mode: "files", query: value.trim() };
}

/** ":12" or ":12:4"; null while it isn't a number. */
export function parseLine(query: string): { line: number; column: number } | null {
  const found = /^(\d{1,7})(?:[:,](\d{1,7}))?$/.exec(query);
  return found ? { line: Math.max(1, Number(found[1])), column: Math.max(1, Number(found[2] ?? 1)) } : null;
}

/** Every word of the query, in any of a command's names. */
export function matchesWords(query: string, names: readonly string[]): boolean {
  const text = names.join(" ").toLowerCase();
  return query.toLowerCase().split(/\s+/).every((word) => text.includes(word));
}

// ---- Recently opened ---------------------------------------------------------

const MAX_RECENT = 10;
export const recentStorageKey = (storeId: string) => `tallaby:code-editor:${storeId}:recent`;
export const pushRecent = (recent: readonly string[], id: string): string[] => [id, ...recent.filter((other) => other !== id)].slice(0, MAX_RECENT);

export function readRecent(stored: string | null): string[] {
  try {
    const value: unknown = stored ? JSON.parse(stored) : [];
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string").slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}

// ---- Symbols -----------------------------------------------------------------

export type FileSymbol = { name: string; kind: "element" | "style" | "setting" | "part"; line: number; column: number };
const MAX_SYMBOLS = 500;

/** The places worth jumping to: elements with a class or an id, CSS rules, settings, and a JSON file's top keys. */
export function fileSymbols(text: string, kind: SiteFile["kind"]): FileSymbol[] {
  const out: FileSymbol[] = [];
  let region: "markup" | "style" | "schema" = kind === "css" ? "style" : "markup";
  for (const [index, line] of text.split("\n").entries()) {
    if (out.length >= MAX_SYMBOLS) break;
    const add = (name: string, symbol: FileSymbol["kind"], at: number) => out.push({ name, kind: symbol, line: index + 1, column: at + 1 });
    if (kind === "json") {
      const key = /^ {2}"([^"]+)"\s*:/.exec(line);
      if (key) add(key[1]!, "setting", 2);
      continue;
    }
    const tag = /\{%-?\s*(end)?(schema|stylesheet)\s*-?%\}|<(\/)?style\b/.exec(line);
    if (tag) {
      const closes = Boolean(tag[1] ?? tag[3]);
      region = closes ? "markup" : tag[2] === "schema" ? "schema" : "style";
      if (!closes) add(tag[2] ?? "style", "part", tag.index);
      continue;
    }
    if (region === "schema") {
      const id = /"id"\s*:\s*"([^"]+)"/.exec(line);
      if (id) add(id[1]!, "setting", id.index);
    } else if (region === "style") {
      const rule = /^(\s*)([^\s{}/@][^{}]*?)\s*\{/.exec(line);
      if (rule) add(rule[2]!, "style", rule[1]!.length);
    } else {
      for (const element of line.matchAll(/<([a-z][\w-]*)\b[^>]*?\s(id|class)="\s*([^\s"{]+)/gi)) add(`${element[1]}${element[2]!.toLowerCase() === "id" ? "#" : "."}${element[3]}`, "element", element.index);
    }
  }
  return out;
}
