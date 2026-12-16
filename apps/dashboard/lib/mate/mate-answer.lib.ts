/**
 * Cleans a Tallaby Mate answer before the seller sees it
 * (docs/plans/tallaby-mate.md §4 step 5, §8): no HTML, no images, and links
 * only to tallaby.com, mytallaby.com and their subdomains (anything else keeps its text and
 * loses the link). The panel renders plain paragraphs, numbered steps and
 * bold only. Pure.
 */

export const MATE_ANSWER_MAX = 1200;

/** tallaby.com and mytallaby.com, the store root (`<store>.mytallaby.com`). */
const TALLABY_ROOTS = ["tallaby.com", "mytallaby.com"];

/** https only, on tallaby.com, mytallaby.com or a subdomain. */
export function isTallabyUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return url.protocol === "https:" && !url.username && !url.password && TALLABY_ROOTS.some((root) => host === root || host.endsWith(`.${root}`));
  } catch {
    return false;
  }
}

/** Cut at the last sentence or line end before `max`, else the last space. */
function capAnswer(text: string, max: number): string {
  if (text.length <= max) return text;
  const head = text.slice(0, max);
  const sentenceEnd = Math.max(...["\n", ".", "!", "?", "؟"].map((mark) => head.lastIndexOf(mark)));
  if (sentenceEnd >= max / 2) return head.slice(0, sentenceEnd + 1).trimEnd();
  const space = head.lastIndexOf(" ");
  return `${head.slice(0, space >= max / 2 ? space : max - 1).trimEnd()}…`;
}

/**
 * A self-label at the very start ("Tallaby Mate:", "**Mate:**", «Tallaby Mate:»,
 * "Mate -"): the panel shows Mate's mark, so the name is never repeated.
 * Only a label followed by ":" or a dash counts, so "Tallaby Mate can't…" stays.
 */
const SELF_LABEL = /^[\s"'«“]*(?:\*\*|__)?\s*(?:Tallaby\s+Mate|Mate|طلبي\s+ميت)\s*(?:\*\*|__)?\s*[:：\-–—]\s*(?:\*\*|__)?[\s"'»”]*/i;

export function stripMateSelfLabel(text: string): string {
  const stripped = text.replace(SELF_LABEL, "");
  return stripped.trim() ? stripped : text;
}

export function sanitizeMateAnswer(raw: string, max = MATE_ANSWER_MAX): string {
  let text = typeof raw === "string" ? raw : "";
  text = text.replace(/\r\n?/g, "\n");
  // Zero-width and bidi control characters can hide text or reorder a link.
  text = text.replace(/[​-‍⁠﻿‪-‮⁦-⁩]/g, "");
  text = stripMateSelfLabel(text);
  // Markdown images, then reference-style definitions ("[x]: https://…").
  text = text.replace(/!\[[^\]]*\]\([^)]*\)/g, "");
  text = text.replace(/^\s*\[[^\]]+\]:\s*\S+.*$/gm, "");
  // HTML: drop script/style with their content, then every tag (comments included).
  text = text.replace(/<(script|style|iframe)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "");
  text = text.replace(/<!--[\s\S]*?-->/g, "");
  text = text.replace(/<\/?[a-z][^>]*>/gi, "");
  // Markdown links: keep a tallaby.com link, otherwise only its text.
  text = text.replace(/\[([^\]]*)\]\(\s*<?([^)\s>]*)>?(?:\s+"[^"]*")?\s*\)/g, (_match, label: string, href: string) =>
    isTallabyUrl(href) ? `[${label}](${href})` : label,
  );
  // Bare URLs and autolinks outside a kept Markdown link: keep tallaby.com ones, drop the rest.
  text = text.replace(/(\]\()?<?\b((?:https?|ftp|javascript|data|vbscript):[^\s<>()\]]+)>?/gi, (match, inLink: string | undefined, url: string) => {
    if (inLink) return match;
    return isTallabyUrl(url) ? url : "";
  });
  text = text.replace(/\bwww\.[^\s<>()]+/gi, (match) => (isTallabyUrl(`https://${match}`) ? match : ""));
  // Tidy: spaces at line ends, 3+ newlines, blank start and end.
  text = text.replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").trim();
  return capAnswer(text, max);
}
