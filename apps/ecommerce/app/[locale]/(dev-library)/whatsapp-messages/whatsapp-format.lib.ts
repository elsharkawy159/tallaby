/**
 * WhatsApp text formatting as a tree, rendered as React nodes (never as HTML):
 * `*bold*`, `_italic_`, `~strike~`, line breaks and http(s) links. Markers
 * follow WhatsApp: the opening one starts a word and is followed by a non-space,
 * the closing one ends a word, and neither crosses a line. Pure.
 */
export type WaNode =
  | { kind: "text"; text: string }
  | { kind: "link"; href: string; text: string }
  | { kind: "break" }
  | { kind: "bold" | "italic" | "strike"; children: WaNode[] };

const MARKERS = { "*": "bold", _: "italic", "~": "strike" } as const;
type Marker = keyof typeof MARKERS;

const WORD = /[\p{L}\p{N}]/u;
const URL_AT = /^https?:\/\/[^\s<>"]+/;
/** Punctuation that ends a sentence, not the link. */
const URL_TRAIL = /[.,;:!?،)\]*_~]+$/;

const isMarker = (ch: string | undefined): ch is Marker => ch !== undefined && ch in MARKERS;
const isWordChar = (ch: string | undefined) => ch !== undefined && WORD.test(ch);
const isSpace = (ch: string | undefined) => ch === undefined || /\s/.test(ch);

/** Where the marker opened at `open` closes on this line, or -1. */
function closingIndex(line: string, open: number, marker: Marker): number {
  for (let j = line.indexOf(marker, open + 2); j !== -1; j = line.indexOf(marker, j + 1)) {
    if (!isSpace(line[j - 1]) && !isWordChar(line[j + 1])) return j;
  }
  return -1;
}

function parseLine(line: string): WaNode[] {
  const out: WaNode[] = [];
  let text = "";
  const flush = () => {
    if (text) out.push({ kind: "text", text });
    text = "";
  };

  let i = 0;
  while (i < line.length) {
    const rest = line.slice(i);
    const url = (i === 0 || !isWordChar(line[i - 1])) && URL_AT.exec(rest);
    if (url) {
      const href = url[0].replace(URL_TRAIL, "");
      flush();
      out.push({ kind: "link", href, text: href });
      i += href.length;
      continue;
    }
    const ch = line[i];
    if (isMarker(ch) && !isWordChar(line[i - 1]) && !isSpace(line[i + 1]) && line[i + 1] !== ch) {
      const close = closingIndex(line, i, ch);
      if (close !== -1) {
        flush();
        out.push({ kind: MARKERS[ch], children: parseLine(line.slice(i + 1, close)) });
        i = close + 1;
        continue;
      }
    }
    text += ch;
    i += 1;
  }
  flush();
  return out;
}

/** The text as WhatsApp shows it. */
export function parseWhatsAppText(text: string): WaNode[] {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  return lines.flatMap((line, index) => (index === 0 ? parseLine(line) : [{ kind: "break" } as const, ...parseLine(line)]));
}
