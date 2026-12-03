import { describe, expect, it } from "vitest";
import { docsHeadings, docsPlainText, parseDocsMarkdown, renderDocsMarkdown } from "./docs-markdown.server";

const labels = { note: "Note", tip: "Tip", warning: "Warning", copyCode: "Copy", table: "Table", external: "another site" };
const render = (body: string, locale = "en", ids: string[] = []) => {
  const headings = docsHeadings(parseDocsMarkdown(body), ids);
  return { headings, html: renderDocsMarkdown({ body, headings }, { locale, labels }) };
};

describe("docs Markdown", () => {
  it("gives links to docs pages the language of the page", () => {
    const body = "[a](/sell/shipping#zones) [b](#here) [c](/)";
    expect(render(body).html).toContain('href="/en/sell/shipping#zones"');
    expect(render(body).html).toContain('<a href="/en">c</a>');
    expect(render(body, "ar").html).toContain('href="/sell/shipping#zones"');
    expect(render(body, "ar").html).toContain('<a href="#here">b</a>');
  });

  it("marks links to other sites and drops other schemes", () => {
    expect(render("[Bosta](https://bosta.co)").html).toContain('<a href="https://bosta.co" class="docs-external" rel="noopener">Bosta<span class="sr-only"> (another site)</span></a>');
    expect(render("[x](javascript:alert(1)) [y](//evil.com)").html).not.toContain("href");
  });

  it("makes heading ids from Arabic and Latin words, unique on the page", () => {
    const { headings, html } = render("## إضافة منتج جديد؟\n\n### The `price` field\n\n## إضافة منتج جديد؟", "ar");
    expect(headings).toEqual([
      { id: "إضافة-منتج-جديد", text: "إضافة منتج جديد؟", level: 2 },
      { id: "the-price-field", text: "The price field", level: 3 },
      { id: "إضافة-منتج-جديد-1", text: "إضافة منتج جديد؟", level: 2 },
    ]);
    expect(html).toContain('<h2 id="إضافة-منتج-جديد-1"><a href="#إضافة-منتج-جديد-1">');
  });

  it("takes the ids of the other language by position", () => {
    const { headings, html } = render("## المناطق\n\n### السعر", "ar", ["zones", "price"]);
    expect(headings.map(({ id, text }) => [id, text])).toEqual([["zones", "المناطق"], ["price", "السعر"]]);
    expect(html).toContain('<h3 id="price"><a href="#price">السعر</a></h3>');
  });

  it("keeps code left to right, in text and in tables", () => {
    const { html } = render("الحقل `{{ product.price }}`\n\n| الاسم | المعنى |\n| --- | --- |\n| `a \\| b` | نص |", "ar");
    expect(html).toContain('<code dir="ltr" class="docs-code-short">{{ product.price }}</code>');
    expect(html).toContain('<td><code dir="ltr" class="docs-code-short">a | b</code></td>');
    expect(html).toContain('<div class="docs-table" role="region" tabindex="0" aria-label="Table">');
  });

  it("highlights code on the server and escapes it", () => {
    const { html } = render("```liquid\n{% if product.available %}<b>{{ product.title | escape }}</b>{% endif %}\n```");
    expect(html).toContain('<div class="docs-code" dir="ltr">');
    expect(html).toContain("data-copy-code");
    expect(html).toContain("var(--code-token-");
    expect(html).not.toContain("<b>");
    expect(render("```text\n<a> & b\n```").html).toContain("&#x3C;a> &#x26; b");
  });

  it("draws callouts and leaves other quotes alone", () => {
    const { html } = render("> [!WARNING]\n> Back up **first**.\n>\n> - one\n\n> Just a quote");
    expect(html).toContain('<div class="docs-callout" data-kind="warning" role="note"><p class="docs-callout-title">Warning</p><p>Back up <strong>first</strong>.</p>');
    expect(html).toContain("<li>one</li>");
    expect(html).toContain("<blockquote><p>Just a quote</p>");
  });

  it.each([
    ["js", 'const secret = "a";'],
    ["php", "<?php $secret = 'a';"],
  ])("colors %s", (lang, code) => {
    const colors = (fence: string) => new Set(render(["```" + fence, code, "```"].join("\n")).html.match(/--code-token-[\w-]+/g)).size;
    expect(colors(lang)).toBeGreaterThan(1);
    expect(colors("text")).toBe(0);
  });

  it("never lets raw HTML out", () => {
    const { html } = render("<script>alert(1)</script>\n\nText <img src=x onerror=alert(1)>");
    expect(html).not.toMatch(/<script|<img/);
  });

  it("gives search the words and the inline code, not the code blocks", () => {
    const { text, code } = docsPlainText("## Title\n\nUse [the link](/a/b) and `price & cost`.\n\n- one\n  - two\n\n> [!TIP]\n> Tip text\n\n| a | b |\n| - | - |\n| c | `d` |\n\n```text\nhidden\n```");
    expect(text).toBe("Use the link and price & cost. one two Tip text a b c d");
    expect(code).toEqual(["price & cost", "d"]);
  });
});
