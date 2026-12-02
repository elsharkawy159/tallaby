/**
 * Reads a JavaScript object literal (`tailwind.config = { … }`) without ever
 * running it: strings, numbers, booleans, nested objects and arrays, with
 * comments, unquoted keys and trailing commas. Anything else in it (calls,
 * spreads, variables, functions) is skipped and counted.
 */
export type Literal = string | number | boolean | null | Literal[] | { [key: string]: Literal };

const MAX_DEPTH = 12;
const MAX_VALUES = 5000;

export const isLiteralObject = (v: Literal | undefined): v is { [key: string]: Literal } => v != null && typeof v === "object" && !Array.isArray(v);

/** The object literal that starts at (or after white space from) `start`, or null when there is none. */
export function readObjectLiteral(text: string, start: number): { value: { [key: string]: Literal }; skipped: number } | null {
  let i = start;
  let skipped = 0;
  let values = 0;

  const space = () => {
    for (;;) {
      while (i < text.length && /\s/.test(text[i]!)) i++;
      if (text.startsWith("//", i)) {
        const end = text.indexOf("\n", i);
        i = end < 0 ? text.length : end;
      } else if (text.startsWith("/*", i)) {
        const end = text.indexOf("*/", i + 2);
        i = end < 0 ? text.length : end + 2;
      } else return;
    }
  };

  /** A quoted string at `i`; null for a template with `${}` or one that never ends (`i` moves past it either way). */
  const string = (): string | null => {
    const quote = text[i++]!;
    let out = "";
    let plain = true;
    while (i < text.length) {
      const ch = text[i++]!;
      if (ch === quote) return plain ? out : null;
      if (ch === "\\") {
        const next = text[i++] ?? "";
        out += next === "n" ? "\n" : next === "t" ? "\t" : next === "\n" ? "" : next;
      } else if (ch === "\n" && quote !== "`") return null;
      else {
        if (quote === "`" && ch === "$" && text[i] === "{") plain = false;
        out += ch;
      }
    }
    return null;
  };

  /** Moves to the `,`, `}` or `]` that ends the value at `i`. */
  const skip = () => {
    skipped++;
    let depth = 0;
    while (i < text.length) {
      space();
      const ch = text[i];
      if (ch === undefined) return;
      if (ch === '"' || ch === "'" || ch === "`") {
        string();
        continue;
      }
      if (depth === 0 && (ch === "," || ch === "}" || ch === "]")) return;
      if (ch === "(" || ch === "{" || ch === "[") depth++;
      if (ch === ")" || ch === "}" || ch === "]") depth--;
      i++;
    }
  };

  const atEnd = () => {
    space();
    return i >= text.length || text[i] === "," || text[i] === "}" || text[i] === "]";
  };

  /** The value at `i`, or undefined when it isn't a literal (`i` is then at its end). */
  const value = (depth: number): Literal | undefined => {
    space();
    if (++values > MAX_VALUES || depth > MAX_DEPTH) {
      skip();
      return undefined;
    }
    const ch = text[i];
    let out: Literal | undefined;
    if (ch === '"' || ch === "'" || ch === "`") out = string() ?? undefined;
    else if (ch === "{") out = object(depth + 1);
    else if (ch === "[") out = array(depth + 1);
    else {
      const word = /^(?:-?\d[\d_]{0,20}(?:\.\d{1,20})?|true|false|null)(?![\w$.])/.exec(text.slice(i, i + 50));
      if (word) {
        i += word[0].length;
        out = word[0] === "true" ? true : word[0] === "false" ? false : word[0] === "null" ? null : Number(word[0].replace(/_/g, ""));
      }
    }
    if (out !== undefined && atEnd()) return out;
    skip();
    return undefined;
  };

  const array = (depth: number): Literal[] => {
    const out: Literal[] = [];
    i++;
    for (;;) {
      space();
      if (i >= text.length) return out;
      if (text[i] === "]") {
        i++;
        return out;
      }
      if (text[i] === ",") {
        i++;
        continue;
      }
      if (text[i] === "}") return out;
      const item = value(depth);
      if (item !== undefined) out.push(item);
    }
  };

  const object = (depth: number): { [key: string]: Literal } => {
    const out = Object.create(null) as { [key: string]: Literal };
    i++;
    for (;;) {
      space();
      if (i >= text.length) return out;
      const ch = text[i]!;
      if (ch === "}") {
        i++;
        return out;
      }
      if (ch === ",") {
        i++;
        continue;
      }
      if (ch === "]" || ch === ")") {
        i++;
        continue;
      }
      let key: string | null = null;
      if (ch === '"' || ch === "'") key = string();
      else {
        const word = /^[\w$]{1,100}/.exec(text.slice(i, i + 101));
        if (word) {
          key = word[0];
          i += word[0].length;
        }
      }
      space();
      if (key === null || text[i] !== ":") {
        skip();
        continue;
      }
      i++;
      const item = value(depth);
      if (item !== undefined) out[key] = item;
    }
  };

  space();
  if (text[i] !== "{") return null;
  return { value: object(0), skipped };
}
