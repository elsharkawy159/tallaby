/** Writes the before/after pages of `compare-code.mjs`: each library section as the renderer draws it and as its converted code. */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { compile } from "tailwindcss";
import { it, vi } from "vitest";
import { codeNodeFromFile } from "../src/code/code-node.server";
import { chromeToCode, treeToCode } from "../src/code/from-tree";
import { withContent } from "../src/code/from-tree/interactive.test-lib";
import { drawCode, storeContext, type TestStore } from "../src/code/from-tree/store.test-lib";
import { cardButtons, formatDate, formatPrice, sampleCatalog, sampleContent } from "../src/code/import/sample-store.test-lib";
import { joinSectionFile } from "../src/code/section-file";
import { drawChrome, flushHeaderOnMobile } from "../src/config/header";
import { resolveSectionForLocale } from "../src/core/locale";
import { collectCatalogQueries, collectContentQueries } from "../src/core/registry";
import type { SectionInstance } from "../src/config/schema";
import { CLASSIC_TOKENS, SITE_ROOT_CLASS } from "../src/core/theme";
import { DESIGNS, instantiateDesign } from "../src/designs";
import { MOTION_CSS } from "../src/elements/motion";
import { renderElementTree } from "../src/elements/render";
import { collectPageCss } from "../src/elements/style";
import { storeSectionRegistry } from "../src/render";
import { CODE_TEMPLATES, templateEssentials } from "../src/templates";

const OUT = process.env.COMPARE_OUT!;
const list = (value: string | undefined) => (value ? value.split(",").map((v) => v.trim()) : null);

/** The whole of Tailwind with its preflight, as the storefront has it, for the classes the page uses. */
async function tailwind() {
  const dir = path.dirname(createRequire(import.meta.url).resolve("tailwindcss/package.json"));
  return compile('@import "tailwindcss";', {
    base: dir,
    loadStylesheet: async (id: string, base: string) => {
      const file = id === "tailwindcss" ? path.join(dir, "index.css") : path.resolve(base, id);
      return { path: file, base: path.dirname(file), content: readFileSync(file, "utf8") };
    },
  });
}

/** The store of a comparison: with everything, or (`bare`) with no logo, contact details, social links, payment methods or second language. */
const STORES: TestStore[] = ["full", "bare"];

type Item = { id: string; category: string; instance: SectionInstance };
const library = (): Item[] => DESIGNS.map((design) => ({ id: design.id, category: design.category, instance: instantiateDesign(design, { id: "s1", defaultLocale: "ar" }) }));

/** What a new store gets from every template: its header, footer and page sections (not the product page), each design once. */
function templateParts(): Item[] {
  const seen = new Set<string>();
  return CODE_TEMPLATES.flatMap((template) => {
    const site = templateEssentials(template.config());
    const sections = site.pages.filter((page) => page.kind !== "product").flatMap((page) => page.content.sections);
    const parts = [...(["header", "footer"] as const).map((part) => ({ part, instance: site[part] })), ...sections.map((instance) => ({ part: "section", instance }))];
    return parts.flatMap(({ part, instance }): Item[] => {
      const same = JSON.stringify(instance?.componentTree, (key, value) => (key === "id" ? undefined : value));
      if (!instance || seen.has(same)) return [];
      seen.add(same);
      return [{ id: part === "section" ? `${template.key}-${instance.id}` : `${template.key}-${part}`, category: `${part}s`, instance }];
    });
  });
}

/** The section as visitors see it, and converted. A header or footer is drawn with the seller's options. */
function convert(design: Item, store: TestStore) {
  const instance = withContent(design.instance);
  const part = design.category === "headers" ? "header" : design.category === "footers" ? "footer" : null;
  if (!part) return { seen: () => instance, result: treeToCode(instance, { defaultLocale: "ar", first: true }) };
  const tools = { ...instance, props: { ...instance.props, themeToggle: true, account: true, ...(part === "footer" && { languageSwitcher: true }) } };
  const opts = { translated: store === "full", hasLogo: store === "full", appInstall: true };
  const drawn = (locale: string) => drawChrome(part === "header" ? flushHeaderOnMobile(tools) : tools, part, { ...opts, locale, hideTallabyCredit: true })!;
  return { seen: drawn, result: chromeToCode(part, tools, { defaultLocale: "ar", ...opts }) };
}

it("writes the pages", async () => {
  // Both drawings of a countdown say the same time.
  vi.useFakeTimers({ toFake: ["Date"] });
  const categories = list(process.env.COMPARE_CATEGORIES);
  const ids = list(process.env.COMPARE_IDS);
  const compiler = await tailwind();
  const tokens = Object.entries(CLASSIC_TOKENS).map(([key, value]) => `${key}:${value}`).join(";");
  const names: string[] = [];
  const refused: string[] = [];
  for (const design of process.env.COMPARE_TEMPLATES ? templateParts() : library()) {
    if ((categories && !categories.includes(design.category)) || (ids && !ids.includes(design.id))) continue;
    const drawnFull = new Map<string, string>();
    for (const store of STORES) for (const locale of ["ar", "en"] as const) {
      const { seen, result } = convert(design, store);
      if (!result.ok) {
        if (store === "full" && locale === "ar") refused.push(`${design.id}: ${result.blockers.join("+")}`);
        continue;
      }
      const { source, css = "", schema, settings, blocks } = result.props;
      const saved = codeNodeFromFile(joinSectionFile({ source, css, schema }), { settings, blocks });
      if (saved.issues.length) throw new Error(`${design.id}: ${JSON.stringify(saved.issues)}`);
      const instance = seen(locale);
      const ctx = {
        ...storeContext(locale, store),
        ...cardButtons(locale),
        formatPrice: formatPrice(locale),
        formatDate: formatDate(locale),
        catalog: sampleCatalog(collectCatalogQueries([instance], storeSectionRegistry), locale),
        content: sampleContent(collectContentQueries([instance], storeSectionRegistry), locale),
      };
      const before = renderToStaticMarkup(<div data-section-id={instance.id}>{renderElementTree(resolveSectionForLocale(instance, locale, "ar").componentTree, ctx)}</div>);
      // Most sections look the same in every store.
      if (drawnFull.get(locale) === before) continue;
      drawnFull.set(locale, before);
      const drawn = drawCode(saved.props, ctx);
      if (drawn.cssIssues.length) throw new Error(`${design.id}: the CSS scoper removed something: ${JSON.stringify(drawn.cssIssues)}`);
      const after = `<div data-section-id="s2"><section class="relative isolate overflow-x-clip">${drawn.html}</section></div>`;
      const classes = [...`${before} ${after}`.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1]!.replaceAll("&amp;", "&").replaceAll("&gt;", ">").split(/\s+/));
      const styles = compiler.build(classes);
      const page = (body: string, own: string) =>
        `<!doctype html><html lang="${locale}" dir="${ctx.dir}"><meta charset="utf-8"><style>${styles}</style><style>body{margin:0;font-family:Arial}.${SITE_ROOT_CLASS}{${tokens};background:var(--sf-paper);color:var(--sf-ink)}</style><style>${MOTION_CSS}</style><style>${own}</style><body><div class="${SITE_ROOT_CLASS} site-root">${body}</div>`;
      const name = `${design.id}${store === "bare" ? ".bare" : ""}.${locale}`;
      // Motion v2's hover details aren't kept (`from-tree/index.ts`).
      writeFileSync(path.join(OUT, `${name}.before.html`), page(before.replace(' data-sf-mv="2"', ""), collectPageCss([instance])));
      writeFileSync(path.join(OUT, `${name}.after.html`), page(after, drawn.css));
      names.push(name);
    }
  }
  writeFileSync(path.join(OUT, "list.json"), JSON.stringify({ names, refused, converted: new Set(names.map((name) => name.split(".")[0])).size }));
});
