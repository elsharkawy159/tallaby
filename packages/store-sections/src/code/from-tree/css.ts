/** Reads `collectPageCss`'s flat output and merges it with the renderer's own look (F-121). */
import type { Decls } from "./types";

/** Splits the flat output of `collectPageCss` into rules and one level of `@media`. */
export type Rule = { selectors: string[]; decls: string[] };
export type CssBlock = { media: string | null; rules: Rule[] };

function parseRules(css: string): Rule[] {
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selectors: splitTop(m[1]!, ","), decls: splitTop(m[2]!, ";") }));
}

function splitTop(text: string, at: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i <= text.length; i++) {
    if (text[i] === "(") depth++;
    else if (text[i] === ")") depth--;
    else if (i === text.length || (text[i] === at && depth === 0)) {
      const piece = text.slice(start, i).trim();
      if (piece) out.push(piece);
      start = i + 1;
    }
  }
  return out;
}

export function parseCss(css: string): CssBlock[] {
  const blocks: CssBlock[] = [];
  let at = 0;
  while (at < css.length) {
    const media = css.indexOf("@media", at);
    const plain = css.slice(at, media < 0 ? css.length : media);
    if (plain.trim()) blocks.push({ media: null, rules: parseRules(plain) });
    if (media < 0) break;
    const open = css.indexOf("{", media);
    let depth = 1;
    let end = open + 1;
    for (; end < css.length && depth > 0; end++) depth += css[end] === "{" ? 1 : css[end] === "}" ? -1 : 0;
    blocks.push({ media: css.slice(media, open).trim(), rules: parseRules(css.slice(open + 1, end - 1)) });
    at = end;
  }
  return blocks;
}

export const declOf = (decl: string): [string, string] => {
  const colon = decl.indexOf(":");
  return [decl.slice(0, colon).trim(), decl.slice(colon + 1).trim()];
};

/** Own declarations win over the type's: a longhand also drops the base shorthand's hover and phone value. */
export const overrides = (own: Iterable<string>, prop: string) => {
  const set = new Set(own);
  if (set.has(prop)) return true;
  if (prop === "background") return set.has("background-color") || set.has("background-image");
  return prop === "border-color" && set.has("border");
};
