/**
 * What a seller pastes is rarely just a file: ChatGPT wraps it in a Markdown
 * fence with text around it, and sometimes answers in two or three fences
 * (HTML, CSS, JavaScript). This finds the HTML, and refuses React code.
 */
import type { ImportErrorCode } from "./types";

export type HtmlInput = { ok: true; html: string } | { ok: false; code: ImportErrorCode };

const FENCE = /^[ \t]{0,3}(?:```|~~~)[ \t]*([A-Za-z0-9+-]{0,20})[^\n]{0,200}$/;

type Block = { lang: string; text: string };

/** The fenced code blocks of a chat answer; a fence never closed (a cut answer) runs to the end. */
function fencedBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let open: { lang: string; lines: string[] } | null = null;
  for (const line of text.split("\n")) {
    const fence = line.length < 260 ? FENCE.exec(line) : null;
    if (!open) {
      if (fence) open = { lang: (fence[1] ?? "").toLowerCase(), lines: [] };
    } else if (fence && !fence[1]) {
      blocks.push({ lang: open.lang, text: open.lines.join("\n") });
      open = null;
    } else {
      open.lines.push(line);
    }
  }
  if (open) blocks.push({ lang: open.lang, text: open.lines.join("\n") });
  return blocks;
}

const hasTag = (text: string) => /<[a-z][a-z0-9-]{0,30}[\s/>]/i.test(text);

/** `text` without the content of its `<script>` elements (a linear scan). */
function withoutScripts(text: string): string {
  const lower = text.toLowerCase();
  let out = "";
  let at = 0;
  for (;;) {
    const open = lower.indexOf("<script", at);
    if (open < 0) return out + text.slice(at);
    out += text.slice(at, open);
    const close = lower.indexOf("</script", open);
    if (close < 0) return out;
    at = close + 8;
  }
}

/** JSX attributes, or a module that imports or exports a component, outside `<script>` elements. */
function isReactCode(html: string, isPage: boolean): boolean {
  const markup = withoutScripts(html);
  if (/\sclassName=["'{]/.test(markup)) return true;
  if (isPage) return false;
  return /^[ \t]{0,20}(?:export[ \t]+default\b|import[ \t][^\n]{0,200}["']react["'])/m.test(markup);
}

/** Only the markup: no chat text before the first tag or after the last one. */
function trimAround(text: string): string {
  const lower = text.toLowerCase();
  const doctype = lower.indexOf("<!doctype");
  const root = lower.search(/<html[\s>]/);
  const start = doctype >= 0 && (root < 0 || doctype < root) ? doctype : root;
  if (start >= 0) {
    const end = lower.lastIndexOf("</html>");
    return text.slice(start, end > start ? end + 7 : undefined);
  }
  const first = text.search(/<(?:!--|[a-z])/i);
  const last = text.lastIndexOf(">");
  return first >= 0 && last > first ? text.slice(first, last + 1) : text;
}

const STYLE_OR_SCRIPT = new Set(["css", "js", "javascript", "bash", "sh", "json"]);

export function readHtmlInput(raw: string): HtmlInput {
  const text = raw
    .replace(/\r\n?/g, "\n")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\ufeff]/g, "");
  if (!text.trim()) return { ok: false, code: "empty" };

  const blocks = fencedBlocks(text);
  const main = blocks.filter((b) => !STYLE_OR_SCRIPT.has(b.lang) && hasTag(b.text)).sort((a, b) => b.text.length - a.text.length)[0];
  const html = main?.text ?? text;
  if (isReactCode(html, /<html[\s>]/i.test(html))) return { ok: false, code: "react_code" };
  if (!hasTag(html)) return { ok: false, code: "not_html" };
  // CSS and JavaScript answered as separate files belong to the page.
  const css = main ? blocks.filter((b) => b.lang === "css").map((b) => `<style>\n${b.text}\n</style>`) : [];
  const js = main ? blocks.filter((b) => b.lang === "js" || b.lang === "javascript").map((b) => `<script>\n${b.text}\n</script>`) : [];
  return { ok: true, html: [...css, ...js, trimAround(html)].join("\n") };
}
