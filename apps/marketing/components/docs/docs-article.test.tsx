import { NextIntlClientProvider, createTranslator } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DocsArticlePage from "@/app/[locale]/docs-site/(pages)/[section]/[slug]/page";
import { loadAllMessages } from "@/i18n/messages";
import { readDocsPages } from "@/lib/docs/docs-content.server";
import { parseDocsMarkdown, walkDocsTokens } from "@/lib/docs/docs-markdown.server";

const state = vi.hoisted(() => ({ locale: "en" }));
vi.mock("next-intl/server", () => ({
  getLocale: async () => state.locale,
  getTranslations: async (options: string | { namespace: string }) =>
    createTranslator({ locale: state.locale, messages: await loadAllMessages(state.locale), namespace: typeof options === "string" ? options : options.namespace }),
}));

// Drafts too: a section must be readable the day it goes live.
vi.mock("@/lib/docs/docs-sections", async (original) => {
  const sections = await original<typeof import("@/lib/docs/docs-sections")>();
  return { ...sections, docsDraftsVisible: () => true, visibleDocsSections: (includeDrafts = true) => sections.visibleDocsSections(includeDrafts) };
});

beforeEach(() => {
  // As in production, the folder is read once, not again for every page.
  vi.stubEnv("NODE_ENV", "production");
  return () => vi.unstubAllEnvs();
});

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"' };
/** What a reader with no JavaScript gets: the words, without tags. */
const words = (html: string) =>
  html
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<span class="sr-only">[^<]*<\/span>/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&#(x?[0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(Number(/^x/i.test(code) ? `0${code}` : code)))
    .replace(/&(\w+);/g, (whole, name: string) => ENTITIES[name] ?? whole)
    .replace(/\s+/g, "");

/** Every run of text in a page, code blocks included. */
function runs(body: string): string[] {
  const found: string[] = [];
  walkDocsTokens(parseDocsMarkdown(body), (token) => {
    const leaf = ["text", "codespan", "code", "escape"].includes(token.type) && !("tokens" in token && token.tokens);
    if (leaf && "text" in token) found.push(String(token.text).replace(/^\[!(?:NOTE|TIP|WARNING)\]/, "").replace(/\s+/g, ""));
  });
  return found;
}

describe.each(["ar", "en"])("a docs page with JavaScript off (%s)", (locale) => {
  it("has all of its text in the server's HTML, on every page", async () => {
    state.locale = locale;
    const messages = await loadAllMessages(locale);
    const pages = readDocsPages(locale);
    expect(pages.length).toBeGreaterThan(0);
    for (const page of pages) {
      const element = await DocsArticlePage({ params: Promise.resolve({ locale, section: page.section, slug: page.slug }) });
      const html = renderToStaticMarkup(
        <NextIntlClientProvider locale={locale} messages={messages} timeZone="Africa/Cairo">
          {element}
        </NextIntlClientProvider>,
      );
      const text = words(html);
      expect(text, page.path).toContain(words(page.title));
      for (const heading of page.headings) expect(html, page.path).toContain(`id="${heading.id}"`);
      for (const run of runs(page.body)) expect(text, page.path).toContain(run);
      expect(html, page.path).not.toContain("<details");
    }
    // Every page of the language is drawn, on a machine that may be busy with other work.
  }, 120_000);
});
