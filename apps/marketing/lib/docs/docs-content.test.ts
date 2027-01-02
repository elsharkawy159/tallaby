import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ar from "@/messages/marketing/docs.ar.json";
import en from "@/messages/marketing/docs.en.json";
import { DOCS_LINKS } from "../../../../packages/lib/src/docs/docs-links";
import { checkDocsContent, checkDocsPaths } from "./docs-check.server";
import { DOCS_CONTENT_DIR, docsNavigation, docsNeighbours, readDocsPages } from "./docs-content.server";
import { docsLlmsFullTxt, docsLlmsTxt, docsPageMarkdown, docsRobots, docsSearchIndex, docsSectionMarkdown, docsSitemap } from "./docs-files.server";
import { parseDocsFile } from "./docs-front-matter.lib";
import { DOCS_SECTIONS } from "./docs-sections";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "docs-"));
  vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com");
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
  vi.unstubAllEnvs();
});

type Extra = { order?: number; group?: string; title?: string };
const file = (body: string, { order = 1, group, title = "A page" }: Extra = {}) =>
  `---\ntitle: ${title}\ndescription: What it answers.\norder: ${order}\nupdated: 2026-12-03\n${group ? `group: ${group}\n` : ""}sources:\n  - apps/x.ts\n---\n\n${body}\n`;

/** Writes the page in both languages (or the ones given). */
function page(name: string, content: string, locales = ["ar", "en"]) {
  for (const locale of locales) {
    const target = path.join(dir, locale, `${name}.md`);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, content);
  }
}

/** Every real section is live now, so the tests about hidden ones hide `code` themselves. */
function hideCodeSection() {
  const code = DOCS_SECTIONS.find((section) => section.id === "code") as { live: boolean };
  const { live } = code;
  beforeEach(() => {
    code.live = false;
  });
  afterEach(() => {
    code.live = live;
  });
}

describe("the real docs content", () => {
  it("has both languages, good front matter, working links and no raw HTML", () => {
    expect(checkDocsContent(DOCS_CONTENT_DIR)).toEqual([]);
  });

  it("has pages to show in every live section", () => {
    for (const locale of ["ar", "en"]) {
      const sections = docsNavigation(readDocsPages(locale, { includeDrafts: false })).map((section) => section.id);
      expect(sections, locale).toEqual(DOCS_SECTIONS.filter((section) => section.live).map((section) => section.id));
    }
  });

  it("gives every page and section its own title in each language", () => {
    for (const [locale, messages] of [["ar", ar], ["en", en]] as const) {
      const titles = [
        messages.docs.meta.title,
        ...DOCS_SECTIONS.filter((section) => section.live).map(({ id }) => messages.docs.sections[id].title),
        ...readDocsPages(locale, { includeDrafts: false }).map((entry) => entry.title),
      ].map((title) => title.trim().toLowerCase());
      const repeated = [...new Set(titles.filter((title, index) => titles.indexOf(title) !== index))];
      expect(repeated, locale).toEqual([]);
    }
  });
});

describe("the dashboard's links to the docs", () => {
  it("all open a real page and heading in both languages", () => {
    const paths = Object.values(DOCS_LINKS);
    expect(paths.length).toBeGreaterThan(0);
    expect(checkDocsPaths(DOCS_CONTENT_DIR, paths)).toEqual([]);
  });
});

describe("docs messages", () => {
  const keys = (value: unknown, prefix = ""): string[] =>
    typeof value === "object" && value !== null ? Object.entries(value).flatMap(([key, child]) => keys(child, `${prefix}.${key}`)) : [prefix];

  it("have the same keys in both languages, an area title, and a title and description per section", () => {
    expect(keys(ar).sort()).toEqual(keys(en).sort());
    for (const { id, area } of DOCS_SECTIONS) {
      expect(en.docs.areas[area] && ar.docs.areas[area], area).toBeTruthy();
      expect(en.docs.sections[id].title && en.docs.sections[id].description && ar.docs.sections[id].title && ar.docs.sections[id].description, id).toBeTruthy();
    }
  });
});

describe("checkDocsContent", () => {
  hideCodeSection();

  it("accepts a good folder", () => {
    page("orders/shipping", file("| a | b |\n| - | - |\n| c | `x \\| money` |\n\n## Zones\n\nSee [coupons](/orders/coupons#add-one), [zones](#zones), [home](/), [orders](/orders) and [Bosta](https://bosta.co).\n\n```liquid\n{{ x }}\n```"));
    page("orders/coupons", file("## Add one\n\nText with `<b>`.", { order: 2 }));
    expect(checkDocsContent(dir)).toEqual([]);
  });

  it("finds a page in one language only", () => {
    page("orders/shipping", file("Text."), ["en"]);
    expect(checkDocsContent(dir)).toEqual(["en/orders/shipping.md: no ar/orders/shipping.md"]);
  });

  it.each([
    ["a missing page", "[x](/orders/nope)", "points at no page"],
    ["a missing heading", "[x](#nope)", "points at no heading"],
    ["a missing heading elsewhere", "[x](/orders/other#nope)", "points at no heading"],
    ["a language in the address", "[x](/en/orders/other)", "must be"],
    ["an empty section", "[x](/apps)", "points at no section"],
    ["an empty section that isn't written", "[x](/nope)", "points at no section"],
    ["a whole section that isn't live", "[x](/code)", "isn't live"],
    ["a relative address", "[x](other.md)", "must be"],
    ["a section that isn't live", "[x](/code/liquid)", "isn't live"],
    ["raw HTML", "<div>x</div>", "raw HTML"],
    ["raw HTML in a line", "Use <b>x</b>.", "raw HTML"],
    ["an h1", "# Title", "the title is the h1"],
    ["a table row that loses a cell", "| a | b |\n| - | - |\n| c | `x | money` |", "a table row with more cells"],
    ["a code block without a language", "```\nx\n```", "a code block with language"],
  ])("finds %s", (_, body, problem) => {
    page("orders/other", file("Text.", { order: 2 }));
    page("code/liquid", file("Text."));
    page("orders/shipping", file(body));
    const problems = checkDocsContent(dir);
    expect(problems.length).toBeGreaterThan(0);
    for (const line of problems) expect(line).toMatch(new RegExp(`^(ar|en)/orders/shipping\\.md: .*${problem}`));
  });

  it("finds headings that differ between the languages", () => {
    page("orders/shipping", file("## Zones\n\n### Price\n\n## Next"), ["en"]);
    page("orders/shipping", file("## المناطق\n\n## السعر\n\n## التالي"), ["ar"]);
    expect(checkDocsContent(dir)).toEqual(["ar/orders/shipping.md: its headings (## ## ##) differ from en/orders/shipping.md (## ### ##); they share ids by position"]);
  });

  it("checks the dashboard's links in both languages, ids from the English page", () => {
    page("orders/shipping", file("## Delivery zones"), ["en"]);
    page("orders/shipping", file("## مناطق التوصيل"), ["ar"]);
    page("orders/riders", file("Text."), ["en"]);
    expect(checkDocsPaths(dir, ["/", "/orders", "/orders/shipping", "/orders/shipping#delivery-zones"])).toEqual([]);
    expect(checkDocsPaths(dir, ["/orders/riders"])).toEqual(['ar "/orders/riders" points at no page']);
    expect(checkDocsPaths(dir, ["/orders/shipping#مناطق-التوصيل", "/apps", "orders/shipping"])).toHaveLength(6);
  });

  it("lets a section that isn't live link to a live one, and both check once it is live", () => {
    page("orders/shipping", file("Text."));
    page("code/liquid", file("[x](/orders/shipping)"));
    expect(checkDocsContent(dir)).toEqual([]);
    page("orders/shipping", file("[x](/code/liquid)"));
    expect(checkDocsContent(dir)).toHaveLength(2);
    expect(checkDocsContent(dir, DOCS_SECTIONS.map(({ id }) => ({ id, live: true })))).toEqual([]);
  });

  it("finds bad front matter and unknown sections", () => {
    page("orders/shipping", "Text.");
    page("nope/page", file("Text."));
    expect(checkDocsContent(dir)).toEqual([
      "ar/nope: not a section in docs-sections.ts",
      "ar/orders/shipping.md: no front matter (the file must start with ---)",
      "en/nope: not a section in docs-sections.ts",
      "en/orders/shipping.md: no front matter (the file must start with ---)",
    ]);
  });
});

describe("parseDocsFile", () => {
  it("reads values, quotes and lists, with Windows line ends", () => {
    const source = '---\ntitle: "Pay: \\"cash\\""\ndescription: It\'s simple: one step\norder: 10\nupdated: 2026-12-03\nsources: [a.ts, b.ts]\n---\n\n## Body\n';
    const { meta, body } = parseDocsFile(source.replace(/\n/g, "\r\n"));
    expect(meta).toEqual({ title: 'Pay: "cash"', description: "It's simple: one step", order: 10, updated: "2026-12-03", sources: ["a.ts", "b.ts"] });
    expect(body).toBe("## Body");
  });

  it.each([
    ["title", "title: A page\n", ""],
    ["sources", "sources:\n  - apps/x.ts\n", ""],
    ["order", "order: 1", "order: first"],
    ["updated", "2026-12-03", "3 Dec 2026"],
    ["description", "What it answers.", "x".repeat(156)],
    ["not understood", "order: 1", "order 1"],
  ])("rejects a bad %s", (reason, from, to) => {
    expect(() => parseDocsFile(file("Text.").replace(from, to))).toThrow(reason);
  });
});

describe("sections that aren't live", () => {
  hideCodeSection();

  beforeEach(() => {
    page("orders/shipping", file("## Zones\n\nGo to [coupons](/orders/coupons#zones).", { title: "Shipping" }));
    page("orders/coupons", file("## Zones\n\n`/orders/shipping` and `[a](/b/c)`\n\n```text\n[a](/orders/shipping)\n```", { order: 2, title: "Coupons" }));
    page("code/liquid", file("Secret text.", { title: "Liquid" }));
    page("connect/mcp", file("Text.", { title: "Assistants" }));
  });

  it("are hidden in production and shown in development", () => {
    const shown = () => readDocsPages("en", { dir }).map((entry) => entry.path);
    vi.stubEnv("NODE_ENV", "production");
    expect(shown()).toEqual(["/orders/shipping", "/orders/coupons", "/connect/mcp"]);
    vi.stubEnv("NODE_ENV", "development");
    expect(shown()).toEqual(["/orders/shipping", "/orders/coupons", "/connect/mcp", "/code/liquid"]);
  });

  it("are in no file for machines", () => {
    const pages = readDocsPages("en", { dir, includeDrafts: false });
    const title = (id: string) => `Section ${id}`;
    const files = [docsLlmsTxt(pages, title), docsLlmsFullTxt(pages, "en"), docsSitemap(pages), JSON.stringify(docsSearchIndex(pages, title))];
    for (const text of files) {
      expect(text).toContain("/orders/shipping");
      expect(text).not.toMatch(/liquid|Secret|Section code/i);
    }
    expect(files[0]).toContain("- [Shipping](https://docs.tallaby.com/orders/shipping.md): What it answers.");
    expect(files[2]).toContain('hreflang="x-default" href="https://docs.tallaby.com/orders/shipping"');
    expect(files[2]).toContain("<loc>https://docs.tallaby.com/orders</loc>");
    expect(files[2]).not.toContain("https://docs.tallaby.com/apps<");
  });

  it("llms-full-ar.txt is the Arabic pages", () => {
    const text = docsLlmsFullTxt(readDocsPages("ar", { dir, includeDrafts: false }), "ar");
    expect(text).toMatch(/^# دليل طلبي\n/);
    expect(text).toContain("Source: https://docs.tallaby.com/ar/orders/shipping\n");
  });

  it("llms-ar.txt lists the Arabic pages", () => {
    const text = docsLlmsTxt(readDocsPages("ar", { dir, includeDrafts: false }), (id) => `Section ${id}`, "ar");
    expect(text).toMatch(/^# دليل طلبي\n/);
    expect(text).toContain("- [Shipping](https://docs.tallaby.com/ar/orders/shipping.md): What it answers.");
  });

  it("robots.txt lets every crawler in, the AI ones by name", () => {
    const text = docsRobots();
    for (const agent of ["*", "GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Google-Extended"]) {
      expect(text.split("\n"), agent).toContain(`User-Agent: ${agent}`);
    }
    expect(text.match(/^Allow: \/$/gm)).toHaveLength(2);
    expect(text).not.toMatch(/^Disallow: \/$/m);
    expect(text).toContain("Sitemap: https://docs.tallaby.com/sitemap.xml");
  });

  it("a section's Markdown lists its pages", () => {
    const [orders] = docsNavigation(readDocsPages("en", { dir, includeDrafts: false }));
    expect(docsSectionMarkdown(orders!, { title: "Orders", description: "All of it." }, "en")).toBe(
      "# Orders\n\n> All of it.\n\nSource: https://docs.tallaby.com/orders\n\n- [Shipping](https://docs.tallaby.com/orders/shipping.md): What it answers.\n- [Coupons](https://docs.tallaby.com/orders/coupons.md): What it answers.\n",
    );
  });

  it("the Markdown twin has the title, address and absolute links, but no front matter", () => {
    const [shipping, coupons] = readDocsPages("ar", { dir, includeDrafts: false });
    const text = docsPageMarkdown(shipping!, "ar");
    expect(text).toMatch(/^# Shipping\n\n> What it answers\.\n\nSource: https:\/\/docs\.tallaby\.com\/ar\/orders\/shipping\n/);
    expect(text).toContain("[coupons](https://docs.tallaby.com/ar/orders/coupons.md#zones)");
    expect(text).not.toContain("apps/x.ts");
    // Code stays as written.
    expect(docsPageMarkdown(coupons!, "ar")).toContain("`[a](/b/c)`\n\n```text\n[a](/orders/shipping)\n```");
  });

  it("orders pages by `order` with groups together, and steps across sections", () => {
    page("orders/late", file("Text.", { order: 3, group: "More", title: "Late" }));
    page("orders/early", file("Text.", { order: 1.5, group: "More", title: "Early" }));
    const pages = readDocsPages("en", { dir, includeDrafts: false });
    expect(docsNavigation(pages)[0]!.groups.map((group) => [group.title, group.pages.map((entry) => entry.slug)])).toEqual([
      [null, ["shipping", "coupons"]],
      ["More", ["early", "late"]],
    ]);
    expect(docsNeighbours(pages, "/orders/shipping").previous).toBeNull();
    expect(docsNeighbours(pages, "/orders/late").next?.path).toBe("/connect/mcp");
    expect(docsNeighbours(pages, "/connect/mcp").next).toBeNull();
  });
});
