/** Writes the before/after pages of `compare-code.mjs`: each library section as the renderer draws it and as its converted code. */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { compile } from "tailwindcss";
import { it } from "vitest";
import { codeNodeFromFile } from "../src/code/code-node.server";
import { treeToCode } from "../src/code/from-tree";
import { drawSection } from "../src/code/import/render-import.test-lib";
import { joinSectionFile } from "../src/code/section-file";
import { resolveSectionForLocale } from "../src/core/locale";
import { CLASSIC_TOKENS, SITE_ROOT_CLASS } from "../src/core/theme";
import type { RenderContext } from "../src/core/types";
import { DESIGNS, instantiateDesign } from "../src/designs";
import { renderElementTree } from "../src/elements/render";
import { collectPageCss } from "../src/elements/style";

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

const context = (locale: "ar" | "en") =>
  ({
    mode: "public",
    locale,
    dir: locale === "ar" ? "rtl" : "ltr",
    imageUrl: (src: string) => src,
    store: { name: "Glow", contact: {} },
    pages: [],
    catalog: { categories: [], products: {} },
    Link: ({ href, children, ...rest }: { href: string; children?: React.ReactNode }) => (
      <a href={href} {...rest}>
        {children}
      </a>
    ),
  }) as unknown as RenderContext;

it("writes the pages", async () => {
  const categories = list(process.env.COMPARE_CATEGORIES);
  const ids = list(process.env.COMPARE_IDS);
  const compiler = await tailwind();
  const tokens = Object.entries(CLASSIC_TOKENS).map(([key, value]) => `${key}:${value}`).join(";");
  const names: string[] = [];
  const refused: string[] = [];
  for (const design of DESIGNS) {
    if ((categories && !categories.includes(design.category)) || (ids && !ids.includes(design.id))) continue;
    const instance = instantiateDesign(design, { id: "s1", defaultLocale: "ar" });
    const result = treeToCode(instance, { defaultLocale: "ar", first: true });
    if (!result.ok) {
      refused.push(`${design.id}: ${result.blockers.join("+")}`);
      continue;
    }
    const { source, css = "", schema, settings, blocks } = result.props;
    const saved = codeNodeFromFile(joinSectionFile({ source, css, schema }), { settings, blocks });
    if (saved.issues.length) throw new Error(`${design.id}: ${JSON.stringify(saved.issues)}`);
    for (const locale of ["ar", "en"] as const) {
      const ctx = context(locale);
      const before = renderToStaticMarkup(<div data-section-id="s1">{renderElementTree(resolveSectionForLocale(instance, locale, "ar").componentTree, ctx)}</div>);
      const drawn = drawSection({ key: "c", kind: "section", props: saved.props } as never, locale);
      if (drawn.cssIssues) throw new Error(`${design.id}: the CSS scoper removed something`);
      const after = `<div data-section-id="s2"><section class="relative isolate overflow-x-clip"><div data-node-id="${drawn.nodeId}" class="code-node">${drawn.html}</div></section></div>`;
      const classes = [...`${before} ${after}`.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1]!.replaceAll("&amp;", "&").replaceAll("&gt;", ">").split(/\s+/));
      const styles = compiler.build(classes);
      const page = (body: string, own: string) =>
        `<!doctype html><html lang="${locale}" dir="${ctx.dir}"><meta charset="utf-8"><style>${styles}</style><style>body{margin:0;font-family:Arial}.${SITE_ROOT_CLASS}{${tokens};background:var(--sf-paper);color:var(--sf-ink)}</style><style>${own}</style><body><div class="${SITE_ROOT_CLASS} site-root">${body}</div>`;
      const name = `${design.id}.${locale}`;
      writeFileSync(path.join(OUT, `${name}.before.html`), page(before, collectPageCss([instance])));
      writeFileSync(path.join(OUT, `${name}.after.html`), page(after, drawn.css));
      names.push(name);
    }
  }
  writeFileSync(path.join(OUT, "list.json"), JSON.stringify({ names, refused }));
});
