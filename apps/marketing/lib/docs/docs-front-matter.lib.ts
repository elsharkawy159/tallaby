import { z } from "zod";

/**
 * The front matter of a docs page: `key: value` lines, plus lists written as
 * `- item` lines or `[a, b]`. That is all the docs need, so there is no YAML
 * library; anything else is an error instead of a silent guess.
 */

/** Search engines cut a description around here. */
export const DOCS_DESCRIPTION_MAX = 155;

export const docsFrontMatterSchema = z.strictObject({
  title: z.string().min(1),
  description: z.string().min(1).max(DOCS_DESCRIPTION_MAX),
  order: z.string().regex(/^\d+(\.\d+)?$/, "not a number").transform(Number),
  updated: z.iso.date(),
  /** Sidebar sub-heading. */
  group: z.string().min(1).optional(),
  /** Searches this page should come first for, in the words people type, Arabic and English on both pages: "pricing", «بكام». */
  keywords: z.array(z.string().min(2)).min(1).max(20).optional(),
  /** Repo paths the facts come from. Never shown. */
  sources: z.preprocess((value) => (typeof value === "string" ? [value] : value), z.array(z.string().min(1)).min(1)),
});

export type DocsFrontMatter = z.infer<typeof docsFrontMatterSchema>;

function unquote(raw: string): string {
  const value = raw.trim();
  if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) return value.slice(1, -1).replace(/\\(["\\])/g, "$1");
  if (value.length >= 2 && value.startsWith("'") && value.endsWith("'")) return value.slice(1, -1).replace(/''/g, "'");
  return value;
}

/** Splits a file into its front matter and Markdown body. Throws with a readable reason. */
export function parseDocsFile(source: string): { meta: DocsFrontMatter; body: string } {
  const text = source.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const match = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(text);
  if (!match) throw new Error("no front matter (the file must start with ---)");

  const data: Record<string, string | string[]> = {};
  let list: string[] | null = null;
  for (const line of match[1]!.split("\n")) {
    if (!line.trim()) continue;
    const item = /^\s*-\s+(.+)$/.exec(line);
    if (item && list) {
      list.push(unquote(item[1]!));
      continue;
    }
    const pair = /^([a-z]+):(?:\s+(.*))?$/.exec(line);
    if (!pair) throw new Error(`front matter line not understood: "${line}"`);
    const key = pair[1]!;
    const raw = (pair[2] ?? "").trim();
    if (key in data) throw new Error(`front matter repeats "${key}"`);
    list = null;
    const inline = /^\[(.*)\]$/.exec(raw);
    if (inline) data[key] = inline[1]!.split(",").map(unquote).filter(Boolean);
    else if (raw) data[key] = unquote(raw);
    else data[key] = list = [];
  }

  const parsed = docsFrontMatterSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error(`front matter: ${parsed.error.issues.map((issue) => `${issue.path.join(".") || "keys"}: ${issue.message}`).join("; ")}`);
  }
  return { meta: parsed.data, body: text.slice(match[0].length).trim() };
}
