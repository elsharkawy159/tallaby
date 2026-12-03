import { Marked, type Token, type Tokens } from "marked";
import { createCssVariablesTheme, createHighlighterCoreSync } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import bash from "shiki/langs/bash.mjs";
import css from "shiki/langs/css.mjs";
import html from "shiki/langs/html.mjs";
import js from "shiki/langs/javascript.mjs";
import json from "shiki/langs/json.mjs";
import liquid from "shiki/langs/liquid.mjs";
import php from "shiki/langs/php.mjs";
import { docsPath } from "./docs-urls.lib";

/**
 * Docs Markdown to HTML, on the server only. GitHub Markdown plus callouts
 * (`> [!NOTE]`, `> [!TIP]`, `> [!WARNING]`). Raw HTML is never passed through:
 * it is shown as text (and docs-check.lib.ts fails on it).
 */

export const DOCS_CODE_LANGUAGES: readonly string[] = ["liquid", "html", "css", "json", "bash", "js", "php", "text"];

/** Inline code up to this many letters fits a phone's line, so it isn't broken (docs.css). */
const SHORT_CODE = 28;

type Callout = "note" | "tip" | "warning";

/** Words the HTML carries, from the `docs.page` messages. */
export type DocsMarkdownLabels = Record<Callout, string> & { copyCode: string; table: string; external: string };
export type DocsHeading = { id: string; text: string; level: number };

const CALLOUT_RE = /^\[!(NOTE|TIP|WARNING)\][ \t]*(?:\n|$)/;

const marked = new Marked({ gfm: true });

// The theme only names CSS variables (docs.css), so one HTML works in light and dark.
const highlighter = createHighlighterCoreSync({
  themes: [createCssVariablesTheme({ name: "docs", variablePrefix: "--code-" })],
  langs: [liquid, html, css, json, bash, js, php],
  engine: createJavaScriptRegexEngine({ forgiving: true }),
});

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" };
const unescapeEntities = (value: string) => value.replace(/&(?:amp|lt|gt|quot|#39);/g, (entity) => ENTITIES[entity]!);

export function parseDocsMarkdown(body: string): Token[] {
  return marked.lexer(body);
}

/** Visits every token in order, list items and table cells included. */
export function walkDocsTokens(tokens: Token[], visit: (token: Token) => void): void {
  marked.walkTokens(tokens, visit);
}

/** The words of inline tokens: no marks, no link addresses. */
function inlineText(tokens: Token[] | undefined): string {
  return (tokens ?? [])
    .map((token) => {
      if (token.type === "br") return " ";
      if ("tokens" in token && token.tokens) return inlineText(token.tokens);
      return "text" in token ? unescapeEntities(String(token.text)) : "";
    })
    .join("");
}

/** GitHub's rule, which keeps Arabic letters: lowercase, punctuation out, spaces to hyphens. */
export function docsHeadingSlug(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, "")
    .replace(/ /g, "-");
}

/**
 * The headings of a page with their unique ids ("-1", "-2" on repeats).
 * `ids`: the ids of the same page in the language that names them, by position.
 */
export function docsHeadings(tokens: Token[], ids: readonly string[] = []): DocsHeading[] {
  const seen = new Map<string, number>();
  const headings: DocsHeading[] = [];
  walkDocsTokens(tokens, (token) => {
    if (token.type !== "heading") return;
    const heading = token as Tokens.Heading;
    const text = inlineText(heading.tokens);
    const slug = docsHeadingSlug(text) || "section";
    const count = seen.get(slug) ?? 0;
    seen.set(slug, count + 1);
    headings.push({ id: ids[headings.length] ?? (count ? `${slug}-${count}` : slug), text, level: heading.depth });
  });
  return headings;
}

function codeBlock(code: string, rawLang: string | undefined, labels: DocsMarkdownLabels): string {
  const lang = (rawLang ?? "").split(/\s/)[0]!.toLowerCase();
  const known = DOCS_CODE_LANGUAGES.includes(lang) ? lang : "text";
  const pre = highlighter.codeToHtml(code, { lang: known, theme: "docs" });
  return (
    `<div class="docs-code" dir="ltr"><div class="docs-code-bar"><span>${known === "text" ? "" : known}</span>` +
    `<button type="button" data-copy-code>${escapeHtml(labels.copyCode)}</button></div>${pre}</div>\n`
  );
}

/** A page's HTML. Links to other docs pages get the page's own language. */
export function renderDocsMarkdown({ body, headings }: { body: string; headings: DocsHeading[] }, { locale, labels }: { locale: string; labels: DocsMarkdownLabels }): string {
  const tokens = parseDocsMarkdown(body);
  let nextHeading = 0;

  const instance = new Marked({
    gfm: true,
    renderer: {
      html: ({ text }) => escapeHtml(text),
      heading({ tokens: inline, depth }) {
        const id = escapeHtml(headings[nextHeading++]?.id ?? "");
        const content = this.parser.parseInline(inline);
        // The heading links to itself, unless it already holds a link.
        const linked = inline.some((token) => token.type === "link") ? content : `<a href="#${id}">${content}</a>`;
        return `<h${depth} id="${id}">${linked}</h${depth}>\n`;
      },
      link({ href, title, tokens: inline }) {
        const content = this.parser.parseInline(inline);
        const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
        if (/^https?:/i.test(href)) {
          return `<a href="${escapeHtml(href)}"${titleAttr} class="docs-external" rel="noopener">${content}<span class="sr-only"> (${escapeHtml(labels.external)})</span></a>`;
        }
        if (/^(?:mailto|tel):/i.test(href)) return `<a href="${escapeHtml(href)}"${titleAttr}>${content}</a>`;
        // "#heading" or "/section/slug". Anything else (another scheme) is shown as plain text.
        if (!/^(?:#|\/(?!\/))/.test(href)) return content;
        return `<a href="${escapeHtml(href.startsWith("/") ? docsPath(locale, href) : href)}"${titleAttr}>${content}</a>`;
      },
      code: ({ text, lang }) => codeBlock(text, lang, labels),
      // Code reads left to right inside Arabic text, wherever it is.
      codespan: ({ text }) => `<code dir="ltr"${text.length <= SHORT_CODE ? ' class="docs-code-short"' : ""}>${escapeHtml(text)}</code>`,
      table(token) {
        const row = (cells: Tokens.TableCell[], tag: "th" | "td") =>
          `<tr>${cells.map((cell) => `<${tag}${tag === "th" ? ' scope="col"' : ""}>${this.parser.parseInline(cell.tokens)}</${tag}>`).join("")}</tr>`;
        // Focusable so a keyboard can scroll a wide table.
        return (
          `<div class="docs-table" role="region" tabindex="0" aria-label="${escapeHtml(labels.table)}"><table>` +
          `<thead>${row(token.header, "th")}</thead><tbody>${token.rows.map((cells) => row(cells, "td")).join("")}</tbody></table></div>\n`
        );
      },
      blockquote(token) {
        const match = CALLOUT_RE.exec(token.text);
        if (!match) return `<blockquote>${this.parser.parse(token.tokens)}</blockquote>\n`;
        const kind = match[1]!.toLowerCase() as Callout;
        const content = marked.lexer(token.text.slice(match[0].length));
        return `<div class="docs-callout" data-kind="${kind}" role="note"><p class="docs-callout-title">${escapeHtml(labels[kind])}</p>${this.parser.parse(content)}</div>\n`;
      },
      image: ({ href, text }) => `<img src="${escapeHtml(href)}" alt="${escapeHtml(text)}" loading="lazy" decoding="async">`,
    },
  });
  return instance.parser(tokens);
}

/** The text and the inline code of a page, for search. Code blocks are in neither. */
export function docsPlainText(body: string): { text: string; code: string[] } {
  const parts: string[] = [];
  const code = new Set<string>();
  walkDocsTokens(parseDocsMarkdown(body), (token) => {
    if (token.type === "codespan") code.add(unescapeEntities((token as Tokens.Codespan).text));
    // A list item's words are in its own "text" token, which has inline children.
    if (token.type === "paragraph" || (token.type === "text" && "tokens" in token && token.tokens)) parts.push(inlineText(token.tokens));
    if (token.type === "table") {
      const table = token as Tokens.Table;
      for (const cells of [table.header, ...table.rows]) parts.push(cells.map((cell) => inlineText(cell.tokens)).join(" "));
    }
  });
  const text = parts.join(" ").replace(/\[!(?:NOTE|TIP|WARNING)\]/g, " ").replace(/\s+/g, " ").trim();
  return { text, code: [...code] };
}

/** Rewrites the link addresses in Markdown source; code blocks and inline code stay as written. */
export function mapDocsLinks(body: string, map: (href: string) => string): string {
  let fence: string | null = null;
  return body
    .split("\n")
    .map((line) => {
      const marker = /^[\s>]*(`{3,}|~{3,})/.exec(line)?.[1];
      if (fence) {
        if (marker && marker[0] === fence[0] && marker.length >= fence.length) fence = null;
        return line;
      }
      if (marker) {
        fence = marker;
        return line;
      }
      return line.replace(/(`+)(?:(?!\1).)+\1|(\]\()([^)\s]+)/g, (whole, tick: string | undefined, open: string, href: string) =>
        tick ? whole : `${open}${map(href)}`,
      );
    })
    .join("\n");
}
