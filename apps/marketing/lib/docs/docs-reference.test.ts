import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as agents from "@workspace/lib/agents";
import {
  codePreviewContentQueries,
  codePreviewQueries,
  prepareCodePreview,
  renderPreparedCodePreview,
  type CodePreviewEnv,
} from "@workspace/store-sections/code-preview";
import { codeNodeFromFile } from "@workspace/store-sections/code-server";
import * as vocabulary from "@workspace/store-sections/code-vocabulary";

/**
 * The developer docs against the code they describe: every name comes from the
 * source, so a new object field, filter, tag, setting type, store element,
 * action or MCP tool fails here until both languages document it, and every
 * Liquid example runs through the real engine. No database.
 */

const DOCS = path.resolve(__dirname, "../../content/docs");
const MCP_TOOLS = path.resolve(__dirname, "../../../backend/src/mcp/tools.snapshot.json");
const MCP_PROMPTS = path.resolve(__dirname, "../../../backend/src/mcp/prompts.ts");
const LOCALES = ["ar", "en"] as const;
type Locale = (typeof LOCALES)[number];

const read = (locale: Locale, page: string) => readFileSync(path.join(DOCS, locale, `${page}.md`), "utf8").replace(/\r\n/g, "\n");
const prose = (text: string) => text.replace(/^```[\s\S]*?^```$/gm, "");

/** A part of a page without its code blocks: from the heading `title` to the next heading of its level or higher. */
function part(text: string, title: string): string {
  const lines = prose(text).split("\n");
  const from = lines.findIndex((line) => /^#{2,} /.test(line) && line.replace(/^#+ /, "") === title);
  if (from < 0) return "";
  const level = lines[from]!.indexOf(" ");
  const to = lines.findIndex((line, i) => i > from && /^#{2,} /.test(line) && line.indexOf(" ") <= level);
  return lines.slice(from, to < 0 ? undefined : to).join("\n");
}

/** The names that aren't in `text` in backticks. */
const missing = (text: string, names: readonly string[]) => names.filter((name) => !text.includes(`\`${name}\``));

const fences = (text: string, lang: string) => [...text.matchAll(new RegExp(`^\`\`\`${lang}\\n([\\s\\S]*?)^\`\`\`$`, "gm"))].map((match) => match[1]!);
const isSectionFile = (code: string) => /\{%-?\s*schema/.test(code);

// ---------------------------------------------------------------------------
// Drawing a file with the real engine and a small store
// ---------------------------------------------------------------------------

/** On sale, with options, sold out, and with no photo. */
const PRODUCTS = [1, 2, 3, 4].map((n) => ({
  id: `product-${n}`,
  title: `Product ${n}`,
  href: `/products/product-${n}`,
  image: n === 4 ? null : `https://cdn.example.com/${n}.webp`,
  price: 100 * n,
  compareAtPrice: n === 1 ? 200 : null,
  hasOptions: n === 2,
  inStock: n !== 3,
}));

const sampleStore = (locale: Locale): CodePreviewEnv => ({
  locale,
  pageType: "page",
  storeId: "store",
  store: {
    name: "Sample store",
    url: "https://sample.example.com",
    logoUrl: null,
    description: "A sample store",
    contact: { phone: "01001234567", email: "hello@example.com", whatsapp: "01001234567" },
    social: [{ platform: "instagram", url: "https://instagram.com/example" }],
  },
  pages: [],
  currency: "EGP",
  currencyLabel: locale === "ar" ? "جنيه" : "EGP",
  catalog: {
    products: {},
    categories: [{ id: "category-1", key: "shoes", name: "Shoes", href: "/products?category=shoes", image: null, productCount: 4, parentKey: null }],
  },
  imageUrl: (src) => (src.startsWith("http") ? src : `https://cdn.example.com/${src}`),
});

/** What a seller picks in the setting types that have no default. */
const PICKS: Record<string, unknown> = {
  image_picker: "https://cdn.example.com/photo.webp",
  product: "product-1",
  collection: "category-1",
  form: "form-1",
  video_url: "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
};
const picks = (defs: readonly { type: string; id?: string }[]) =>
  Object.fromEntries(defs.flatMap((def) => (def.id && def.type in PICKS ? [[def.id, PICKS[def.type]]] : [])));

/** A file as the editor draws it: with its defaults only, or `filled` in by a seller. */
function draw(file: string, locale: Locale, filled = false) {
  const { schema } = codeNodeFromFile(file).props;
  // Three blocks of every type, as a new section keeps them.
  const blocks = schema.blocks.flatMap((block) => [1, 2, 3].map((n) => ({ id: `${block.type}-${n}`, type: block.type, settings: filled ? picks(block.settings) : {} })));
  const prepared = prepareCodePreview({ nodeId: "n1", file, settings: filled ? picks(schema.settings) : {}, blocks });
  const store = sampleStore(locale);
  const products = Object.entries(codePreviewQueries(prepared)).flatMap(([key, query]) => (query.kind === "products" ? [[key, PRODUCTS] as const] : []));
  const post = { id: "post-1", title: "Post", href: "/blog/post-1", publishedAt: "2026-12-03T10:00:00Z" };
  const articles = Object.fromEntries(Object.keys(codePreviewContentQueries(prepared)).map((key) => [key, [post]]));
  return renderPreparedCodePreview(prepared, file, {
    ...store,
    catalog: { ...store.catalog, products: Object.fromEntries(products), articles },
  });
}

// ---------------------------------------------------------------------------
// The code reference
// ---------------------------------------------------------------------------

describe.each(LOCALES)("the code reference in %s", (locale) => {
  it("documents every object and field", () => {
    const page = read(locale, "code/objects");
    const gaps = Object.entries(vocabulary.LIQUID_OBJECT_FIELDS).flatMap(([name, fields]) => {
      const list = /^(\w+)\.\w+(?=\[\]$)/.exec(name);
      if (!list) return missing(part(page, name), fields.map((field) => `${name}.${field}`));
      // The table after "Each item of `product.variants`:".
      const table = part(page, list[1]!).split(`\`${list[0]}\`:`)[1]?.trim().split("\n\n")[0] ?? "";
      return missing(table, fields).map((field) => `${name}.${field}`);
    });
    expect(gaps).toEqual([]);
  });

  it("documents every filter, and every word of the t filter", () => {
    const page = prose(read(locale, "code/filters"));
    expect(missing(page, vocabulary.LIQUID_FILTER_NAMES)).toEqual([]);
    expect(missing(page, Object.keys(vocabulary.STOREFRONT_STRINGS))).toEqual([]);
  });

  it("gives the real results of the money filters", () => {
    const rows = [...read(locale, "code/filters").matchAll(/^\| `(money\w*)` \| `(\d+)` \| (.+?) \| (.+?) \|$/gm)];
    expect(rows.length).toBeGreaterThan(0);
    for (const [, filter, input, ar, en] of rows) {
      expect(draw(`{{ ${input} | ${filter} }}`, "ar").html).toBe(ar);
      expect(draw(`{{ ${input} | ${filter} }}`, "en").html).toBe(en);
    }
  });

  it("documents every tag", () => {
    const names = [...vocabulary.ALLOWED_TAGS, ...vocabulary.INNER_TAGS, ...Object.values(vocabulary.BLOCK_END_TAGS)];
    expect(missing(prose(read(locale, "code/liquid-basics")), names)).toEqual([]);
  });

  it("documents every setting type and list source", () => {
    const page = read(locale, "code/settings");
    expect(vocabulary.SETTING_TYPES.filter((type) => !page.includes(`\n| \`${type}\` |`))).toEqual([]);
    expect(missing(prose(page), [...vocabulary.PRODUCT_LIST_SOURCES, ...vocabulary.COLLECTION_LIST_SOURCES, ...vocabulary.ARTICLE_LIST_SOURCES])).toEqual([]);
    // "Every type in one file" holds every type.
    const example = fences(page, "liquid").find(isSectionFile) ?? "";
    expect(vocabulary.SETTING_TYPES.filter((type) => !example.includes(`"type": "${type}"`))).toEqual([]);
  });

  it("documents every store element, argument and choice", () => {
    const page = read(locale, "code/store-elements");
    // Before the first element: the arguments every element takes.
    const common = prose(page).split("\n## form\n")[0]!;
    const gaps = vocabulary.STORE_ELEMENT_TYPES.flatMap((type) => {
      const own = part(page, type);
      const args = Object.entries(vocabulary.storeElementArgs(type)).flatMap(([name, arg]) => {
        const values = arg.type === "choice" ? arg.values : arg.type === "blocks" ? Object.keys(arg.fields) : [];
        return missing(common.includes(`\n| \`${name}\` |`) ? common : own, [name, ...values]);
      });
      return [...(own || page.includes(`\n| \`${type}\` |`) ? [] : [type]), ...args.map((gap) => `${type}: ${gap}`)];
    });
    expect(gaps).toEqual([]);
  });

  it("documents every action attribute", () => {
    expect(missing(prose(read(locale, "code/actions")), [...vocabulary.CODE_TL_ATTRS, ...vocabulary.CODE_ACTIONS])).toEqual([]);
  });
});

const codePages = LOCALES.flatMap((locale) => readdirSync(path.join(DOCS, locale, "code")).map((file) => ({ locale, page: `code/${file.slice(0, -3)}` })));

describe.each(codePages)("the examples of $locale/$page", ({ locale, page }) => {
  const text = read(locale, page);

  it("draw without a problem when they are section files", () => {
    for (const file of fences(text, "liquid").filter(isSectionFile)) {
      expect(codeNodeFromFile(file).issues, file).toEqual([]);
      for (const visitor of LOCALES) {
        for (const filled of [false, true]) {
          const { issues, html, css } = draw(file, visitor, filled);
          expect(issues, file).toEqual([]);
          expect(html, file).not.toBe("");
          if (file.includes("{% stylesheet %}")) expect(css, file).not.toBe("");
        }
      }
    }
  });

  it("are accepted by the engine when they are snippets", () => {
    for (const snippet of fences(text, "liquid").filter((code) => !isSectionFile(code))) expect(codeNodeFromFile(snippet).issues, snippet).toEqual([]);
  });

  it("are valid JSON, whole or as keys of a schema", () => {
    for (const json of fences(text, "json")) expect(() => JSON.parse(/^\s*[{[]/.test(json) ? json : `{${json}}`), json).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// AI assistants (MCP)
// ---------------------------------------------------------------------------

/** Every tool with its inputs, written by the backend's own test (apps/backend/src/mcp/mcp.test.ts). */
const tools = JSON.parse(readFileSync(MCP_TOOLS, "utf8")) as { name: string; scope: string; write: boolean; inputs: string[] }[];
const prompts = [...readFileSync(MCP_PROMPTS, "utf8").matchAll(/^ {4}name: "([a-z_]+)",$/gm)].map((match) => match[1]!);

/** These take the fields of another tool, and their part says so. */
const SAME_INPUTS: Record<string, string> = { update_product: "create_product", update_coupon: "create_coupon" };

describe.each(LOCALES)("the AI assistant reference in %s", (locale) => {
  const page = read(locale, "connect/ai-tools");

  it("documents every tool with its permission, and no tool that is gone", () => {
    expect(tools.length).toBeGreaterThan(0);
    const headings = [...prose(page).matchAll(/^### (\w+)$/gm)].map((match) => match[1]!);
    const rows = [...prose(page).matchAll(/^\| `(\w+)` \| .+ \| `([a-z.]+)` \| \S+ \|$/gm)].map((match) => `${match[1]} ${match[2]}`);
    expect(headings.sort()).toEqual(tools.map((tool) => tool.name).sort());
    expect(rows.sort()).toEqual(tools.map((tool) => `${tool.name} ${tool.scope}`).sort());
  });

  it("says which tools change data", () => {
    const changes = [...prose(page).matchAll(/^\| `(\w+)` \| .+ \| `[a-z.]+` \| (\S+) \|$/gm)].flatMap((match) => (/^(Yes|نعم)$/.test(match[2]!) ? [match[1]!] : []));
    expect(changes.sort()).toEqual(tools.filter((tool) => tool.write).map((tool) => tool.name).sort());
  });

  it("documents every input", () => {
    for (const { name, inputs } of tools) {
      const text = part(page, name) + (SAME_INPUTS[name] ? part(page, SAME_INPUTS[name]) : "");
      // The page says once that every tool takes `storeId`.
      expect(missing(text, inputs.filter((input) => input !== "storeId")), name).toEqual([]);
    }
  });

  it("documents every ready-made task", () => {
    expect(prompts).toHaveLength(5);
    expect(missing(prose(page), prompts)).toEqual([]);
  });

  it("gives the real limits, permissions and addresses", () => {
    const numbers = page.match(/\d[\d,]*/g) ?? [];
    for (const { limit } of [agents.AGENT_RATE_LIMITS.minute, agents.AGENT_RATE_LIMITS.day, agents.AGENT_RATE_LIMITS.write_minute]) expect(numbers).toContain(limit.toLocaleString("en-US"));
    const access = read(locale, "connect/ai-access-and-security");
    expect(missing(access, agents.AGENT_SCOPES)).toEqual([]);
    const server = agents.authorizationServerMetadata(agents.normalizeIssuer(null));
    expect(access).toContain(`${server.issuer}/.well-known/oauth-authorization-server`);
    expect(access).toContain(server.registration_endpoint);
    for (const text of [access, read(locale, "connect/ai-assistants")]) expect(text).toContain(agents.DEFAULT_MCP_RESOURCE);
  });
});
