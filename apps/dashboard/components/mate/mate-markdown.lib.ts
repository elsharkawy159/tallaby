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
