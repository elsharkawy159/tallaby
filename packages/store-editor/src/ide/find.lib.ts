/** Finding files by name, and text in them (ROADMAP F-119f). Pure. */
import type { SiteFile } from "@workspace/lib/store-sites/site-files";

type Named = Pick<SiteFile, "id" | "path" | "title">;

/** Every letter of `query` in order; a lower score is a better match. Null when one is missing. */
function looseScore(query: string, text: string): number | null {
  let score = 0;
  let from = 0;
  for (const ch of query) {
    const at = text.indexOf(ch, from);
    if (at < 0) return null;
    score += at - from;
    from = at + 1;
  }
  return score;
}

const squash = (text: string) => text.toLowerCase().replace(/\s+/g, "");

/** Files for "Go to file": the file name first, then the section's name in either language, then letters in order. */
export function quickOpen<T extends Named>(files: readonly T[], query: string, limit = 50): T[] {
  const q = squash(query);
  if (!q) return files.slice(0, limit);
  return files
    .flatMap((file, index) => {
      const path = file.path.toLowerCase();
      const inName = path.slice(path.lastIndexOf("/") + 1).indexOf(q);
      if (inName >= 0) return [{ file, index, score: inName }];
      if (file.title && [file.title.ar, file.title.en].some((title) => squash(title).includes(q))) return [{ file, index, score: 100 }];
      const loose = looseScore(q, path);
      return loose === null ? [] : [{ file, index, score: 200 + loose }];
    })
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .slice(0, limit)
    .map(({ file }) => file);
}

export type TextMatch = {
  /** 1-based. */
  line: number;
  column: number;
  /** The line, cut around the match. */
  before: string;
  match: string;
  after: string;
};
export type FileMatches = { id: string; path: string; matches: TextMatch[] };
export type SearchResult = { files: FileMatches[]; total: number; capped: boolean };

export const MAX_SEARCH_MATCHES = 500;
const CONTEXT = 28;

const matcher = (query: string, matchCase: boolean) => new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), matchCase ? "gu" : "giu");

/** `query` as plain text in every file, at most `MAX_SEARCH_MATCHES` matches. `texts`: the files as they are in the editor. */
export function searchFiles(texts: readonly { id: string; path: string; text: string }[], query: string, matchCase = false): SearchResult {
  const out: SearchResult = { files: [], total: 0, capped: false };
  if (!query) return out;
  // `matchAll` works on a copy of it.
  const pattern = matcher(query, matchCase);
  for (const { id, path, text } of texts) {
    const matches: TextMatch[] = [];
    for (const [index, line] of text.split("\n").entries()) {
      for (const found of line.matchAll(pattern)) {
        if (out.total === MAX_SEARCH_MATCHES) {
          out.capped = true;
          break;
        }
        const end = found.index + found[0].length;
        matches.push({
          line: index + 1,
          column: found.index + 1,
          before: line.slice(Math.max(0, found.index - CONTEXT), found.index).trimStart(),
          match: found[0],
          after: line.slice(end, end + CONTEXT * 3),
        });
        out.total += 1;
      }
      if (out.capped) break;
    }
    if (matches.length) out.files.push({ id, path, matches });
    if (out.capped) break;
  }
  return out;
}

/** Every match replaced, and how many; the replacement is plain text too. */
export function replaceInText(text: string, query: string, replacement: string, matchCase = false): { text: string; count: number } {
  let count = 0;
  if (!query) return { text, count };
  const next = text.replace(matcher(query, matchCase), () => {
    count += 1;
    return replacement;
  });
  return { text: next, count };
}
