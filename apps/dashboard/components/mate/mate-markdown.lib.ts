/**
 * The only formatting a Tallaby Mate answer gets (docs/plans/tallaby-mate.md
 * §2): paragraphs, numbered and bulleted lists, and **bold**. Everything else,
 * HTML, links, images and code included, stays plain text: React escapes it
 * when it renders the parts. Never `dangerouslySetInnerHTML`. Pure.
 */

export type MateInline = { text: string; bold: boolean };
/** One line of text, as runs of plain and bold text. */
export type MateLine = MateInline[];

export type MateBlock =
  | { kind: "p"; lines: MateLine[] }
  | { kind: "ol"; start: number; items: MateLine[] }
  | { kind: "ul"; items: MateLine[] };

/** Answers are ≤ 1,200 characters; ready answers are shorter. Anything longer is cut. */
export const MATE_MARKDOWN_MAX = 4000;

const ORDERED = /^\s*(\d{1,3})[.)]\s+(.*)$/;
const BULLET = /^\s*[-*•]\s+(.*)$/;
const HEADING = /^\s*#{1,6}\s+(.*)$/;

/** "a **b** c" → plain "a ", bold "b", plain " c". An unclosed "**" stays as text. */
export function parseMateInline(text: string): MateLine {
  const parts: MateLine = [];
  const push = (value: string, bold: boolean) => {
    if (!value) return;
    const last = parts[parts.length - 1];
    if (last && last.bold === bold) last.text += value;
    else parts.push({ text: value, bold });
  };
  let rest = text;
  while (rest) {
    const open = rest.indexOf("**");
    const close = open === -1 ? -1 : rest.indexOf("**", open + 2);
    if (open === -1 || close === -1) {
      push(rest, false);
      break;
    }
    push(rest.slice(0, open), false);
    const inner = rest.slice(open + 2, close);
    // "****" or "** **" is not bold text.
    if (inner.trim()) push(inner, true);
    else push(rest.slice(open, close + 2), false);
    rest = rest.slice(close + 2);
  }
  return parts;
}

export function parseMateMarkdown(source: string): MateBlock[] {
  const text = (source ?? "").slice(0, MATE_MARKDOWN_MAX).replace(/\r\n?/g, "\n");
  const blocks: MateBlock[] = [];
  let current: MateBlock | null = null;
  const close = () => {
    if (current) blocks.push(current);
    current = null;
  };

  for (const raw of text.split("\n")) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      close();
      continue;
    }
    const ordered = ORDERED.exec(line);
    if (ordered) {
      if (current?.kind !== "ol") {
        close();
        current = { kind: "ol", start: Number(ordered[1]) || 1, items: [] };
      }
      current.items.push(parseMateInline(ordered[2]!.trim()));
      continue;
    }
    const bullet = BULLET.exec(line);
    if (bullet) {
      if (current?.kind !== "ul") {
        close();
        current = { kind: "ul", items: [] };
      }
      current.items.push(parseMateInline(bullet[1]!.trim()));
      continue;
    }
    // A heading is a bold line of its own.
    const heading = HEADING.exec(line);
    const parsed = heading ? [{ text: heading[1]!.replace(/\*\*/g, "").trim(), bold: true }] : parseMateInline(line.trim());
    if (current?.kind === "ol" || current?.kind === "ul") {
      // An indented line under a list item continues it.
      if (/^\s{2,}/.test(raw) && current.items.length) {
        current.items[current.items.length - 1]!.push({ text: " ", bold: false }, ...parsed);
        continue;
      }
      close();
    }
    if (heading) {
      close();
      blocks.push({ kind: "p", lines: [parsed] });
      continue;
    }
    if (!current) current = { kind: "p", lines: [] };
    (current as Extract<MateBlock, { kind: "p" }>).lines.push(parsed);
  }
  close();
  return blocks;
}

/*
 * The smooth reveal of a new answer (docs/plans/tallaby-mate.md §2): the
 * panel shows the parsed blocks word by word, so lists and bold are right
 * from the first word (never half-written Markdown).
 */

const WORD = /\S+/g;
const WORD_TOKEN = /\s*\S+\s*/g;

const wordsIn = (text: string) => text.match(WORD)?.length ?? 0;

/** The words in parsed blocks. */
export function countMateWords(blocks: readonly MateBlock[]): number {
  let total = 0;
  for (const block of blocks) {
    for (const line of block.kind === "p" ? block.lines : block.items) for (const part of line) total += wordsIn(part.text);
  }
  return total;
}

/** The first `budget` words of a line, and how many it used. */
function sliceLine(line: MateLine, budget: number): { line: MateLine; used: number } {
  const out: MateLine = [];
  let used = 0;
  for (const part of line) {
    if (used >= budget) break;
    const count = wordsIn(part.text);
    if (used + count <= budget) {
      out.push(part);
      used += count;
      continue;
    }
    const tokens = (part.text.match(WORD_TOKEN) ?? []).slice(0, budget - used);
    out.push({ text: tokens.join("").trimEnd(), bold: part.bold });
    used = budget;
  }
  return { line: out, used };
}

/** The blocks cut to their first `words` words, in order: whole blocks first, then part of the next. */
export function sliceMateBlocks(blocks: readonly MateBlock[], words: number): MateBlock[] {
  const out: MateBlock[] = [];
  let left = Math.max(0, Math.floor(words));
  for (const block of blocks) {
    if (left <= 0) break;
    const lines: MateLine[] = [];
    for (const line of block.kind === "p" ? block.lines : block.items) {
      if (left <= 0) break;
      const cut = sliceLine(line, left);
      lines.push(cut.line);
      left -= cut.used;
    }
    out.push(block.kind === "p" ? { kind: "p", lines } : block.kind === "ol" ? { kind: "ol", start: block.start, items: lines } : { kind: "ul", items: lines });
  }
  return out;
}
