import { load } from "cheerio";

/** What every reader of a web page needs, whoever uses it (moved from the dashboard's fetch-product route, F-206f). */

export type Page = ReturnType<typeof load>;

export const toAbsoluteUrl = (baseUrl: string, maybeRelativeUrl: string) => {
  try {
    return new URL(maybeRelativeUrl, baseUrl).toString();
  } catch {
    return undefined;
  }
};

export const normalizeText = (value: string) =>
  value
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export const getFirstMetaContent = ($: Page, selectors: string[]) => {
  for (const selector of selectors) {
    const value = $(selector).attr("content");
    const normalized = typeof value === "string" ? normalizeText(value) : "";
    if (normalized) return normalized;
  }
  return undefined;
};

export const getFirstText = ($: Page, selectors: string[]) => {
  for (const selector of selectors) {
    const value = $(selector).first().text();
    const normalized = normalizeText(value);
    if (normalized) return normalized;
  }
  return undefined;
};

/** The text of every JSON-LD script. */
export const jsonLdScripts = ($: Page): string[] =>
  $('script[type="application/ld+json"]')
    .map((_, el) => $(el).text())
    .get()
    .map((text) => (typeof text === "string" ? text.trim() : ""))
    .filter(Boolean);

/** The things one JSON-LD script describes, its graph opened. Throws on broken JSON. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- anyone's JSON: every reader checks what it takes
export function jsonLdNodes(text: string): any[] {
  const json = JSON.parse(text);
  const nodes = Array.isArray(json) ? json : [json];
  return nodes.flatMap((node) => (Array.isArray(node?.["@graph"]) ? node["@graph"] : [node]));
}

export const isProductType = (type: unknown) => {
  if (typeof type === "string") return type.toLowerCase().includes("product");
  if (Array.isArray(type)) return type.some((t) => typeof t === "string" && t.toLowerCase().includes("product"));
  return false;
};

/**
 * Drops markup the parser never reads (scripts other than JSON-LD, styles,
 * SVG, comments) so cheerio parses far less. One pass: a closing tag is only
 * searched forward, and one that isn't there is never searched for again, so
 * a broken page can't make it slow.
 */
export function stripUnusedMarkup(html: string): string {
  // ASCII only, so every offset stays the same as in `html`.
  const lower = html.replace(/[A-Z]+/g, (letters) => letters.toLowerCase());
  const open = /<!--|<(script|style|svg|noscript|template)\b[^<>]*>/g;
  const unclosed = new Set<string>();
  let out = "";
  let at = 0;
  for (let match = open.exec(lower); match; match = open.exec(lower)) {
    const tag = match[1];
    const close = tag ? `</${tag}>` : "-->";
    if (unclosed.has(close)) continue;
    const end = lower.indexOf(close, open.lastIndex);
    if (end === -1) {
      unclosed.add(close);
      continue;
    }
    const after = end + close.length;
    if (tag !== "script" || !match[0].includes("application/ld+json")) {
      out += html.slice(at, match.index);
      at = after;
    }
    open.lastIndex = after;
  }
  return out + html.slice(at);
}

export const openPage = (html: string): Page => load(stripUnusedMarkup(html));
