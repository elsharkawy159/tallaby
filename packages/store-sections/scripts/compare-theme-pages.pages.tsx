/** Writes the before/after pages of `compare-code.mjs --theme-pages <key>`: a theme's own pages, header and footer as the template draws them, and as its theme files do (F-148). With COMPARE_NO_APP=1 the footer has no app link: a Liquid footer shows it in a row of its own. */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { compile } from "tailwindcss";
import { it, vi } from "vitest";
import { starterPreviewForm } from "../../lib/src/store-forms/starter-forms.lib";
import { CART_COUNT, storeContext, type TestStore } from "../src/code/from-tree/store.test-lib";
import { cardButtons, formatPrice } from "../src/code/import/sample-store.test-lib";
import { codePageCss, renderCodeNode } from "../src/code/render-code.server";
import { drawChrome, flushHeaderOnMobile } from "../src/config/header";
import type { SiteConfig } from "../src/config/schema";
import { withThemeFiles } from "../src/config/theme-files";
import { collectCatalogQueries } from "../src/core/registry";
import { CLASSIC_TOKENS, designSystemToTokens, SITE_ROOT_CLASS } from "../src/core/theme";
import type { RenderContext } from "../src/core/types";
import { MOTION_CSS } from "../src/elements/motion";
import { collectPageCss } from "../src/elements/style";
import { SectionRenderer, storeSectionRegistry } from "../src/render";
import { resolveDemoCatalog } from "../src/templates/demo-catalog";
import { templateDemoProduct } from "../src/templates/demo-product";
import { getCodeTemplate } from "../src/templates/catalog";
import { DIGITAL_THEMES } from "../src/templates/digital";
import { FLAGSHIP_THEMES } from "../src/templates/flagship";
import { flagshipThemeConfig } from "../src/templates/flagship-files";
import { prepareTemplateForStore } from "../src/templates/prepare";

const OUT = process.env.COMPARE_OUT!;
const FORMS = { contact: "preview-contact", newsletter: "preview-newsletter" };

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

it("writes the pages", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const compiler = await tailwind();
  const names: string[] = [];
  const refused: string[] = [];
  for (const key of process.env.COMPARE_THEME_PAGES!.split(",")) {
    const template = FLAGSHIP_THEMES.find(({ theme }) => theme.key === key)?.theme ?? DIGITAL_THEMES.find((theme) => theme.key === key) ?? getCodeTemplate(key);
    if (!template) throw new Error(`No theme ${key}`);
    const base = template.config();
    const fit = (config: SiteConfig) => prepareTemplateForStore(config, { defaultLocale: "ar", formIds: FORMS });
    const before = fit(base);
    const after = fit(withThemeFiles(flagshipThemeConfig(key, base)));
    const theme = after.theme!;
    for (const page of before.pages) for (const store of ["full", "bare"] satisfies TestStore[]) for (const locale of ["ar", "en"] as const) {
      const name = `${key}-${page.slug}${store === "bare" ? ".bare" : ""}.${locale}`;
      if (process.env.COMPARE_IDS && !process.env.COMPARE_IDS.split(",").includes(page.slug)) continue;
      const draw = (site: SiteConfig, themed: boolean) => {
        const ctx: RenderContext = { ...storeContext(locale, store), ...cardButtons(locale), formatPrice: formatPrice(locale), renderCodeNode };
        ctx.forms = Object.fromEntries(Object.entries(FORMS).map(([kind, id]) => [id, starterPreviewForm(kind, locale, id)!]));
        ctx.pages = site.pages.filter((p) => p.showInNav).map((p) => ({ name: template.pageNames[p.slug]![locale], href: p.isHome ? "/" : `/${p.slug}`, isHome: Boolean(p.isHome) }));
        ctx.codeSections = { ...ctx.codeSections!, preview: false, designSystem: site.designSystem, ...(themed && { theme, snippets: new Map(Object.entries(theme.snippets)) }) };
        if (page.kind === "product") {
          // With reviews and a content of its own: every section of the page draws.
          ctx.product = { ...templateDemoProduct(template.demo, { locale }), rating: 4.5, reviewCount: 12 };
          ctx.templatePage = "product";
        }
        const opts = { translated: store === "full", hasLogo: store === "full", appInstall: !process.env.COMPARE_NO_APP, locale, defaultLocale: "ar", hideTallabyCredit: true };
        const sections = [drawChrome(flushHeaderOnMobile(site.header!), "header", opts)!, ...site.pages.find((p) => p.slug === page.slug)!.content.sections, drawChrome(site.footer, "footer", opts)!];
        ctx.catalog = resolveDemoCatalog(collectCatalogQueries(sections, storeSectionRegistry, { codeSections: true, product: ctx.product }), template.demo, locale);
        const parts = sections.map((section) => {
          const html = () => renderToStaticMarkup(<SectionRenderer instance={section} registry={storeSectionRegistry} ctx={ctx} defaultLocale="ar" />);
          // Nothing drawn: often the time limit on a busy computer, so once more.
          return html() || html();
        });
        sections.forEach((section, i) => !parts[i] && refused.push(`${name}:${section.id}:${themed ? "after" : "before"}`));
        // The storefront lifts the header over the page (`StickyStoreHeader`), so its phone menu opens on top.
        const html = [`<div style="position:relative;z-index:40">${parts[0]}</div>`, ...parts.slice(1)].join("").replaceAll(/(data-tl-cart-count(?:="")?)><\/span>/g, `$1>${CART_COUNT}</span>`);
        return { html, css: collectPageCss(sections) + codePageCss(sections, ctx.codeSections), dir: ctx.dir };
      };
      const [old, now] = [draw(before, false), draw(after, true)];
      const classes = [...`${old.html} ${now.html}`.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1]!.replaceAll("&amp;", "&").replaceAll("&gt;", ">").split(/\s+/));
      const styles = compiler.build(classes);
      const tokens = Object.entries({ ...CLASSIC_TOKENS, ...designSystemToTokens(before.designSystem, { locale }) }).map(([k, v]) => `${k}:${v}`).join(";");
      const write = (kind: string, { html, css, dir }: typeof old) =>
        writeFileSync(
          path.join(OUT, `${name}.${kind}.html`),
          `<!doctype html><html lang="${locale}" dir="${dir}"><meta charset="utf-8"><style>${styles}</style><style>body{margin:0;font-family:Arial}.${SITE_ROOT_CLASS}{${tokens};background:var(--sf-paper);color:var(--sf-ink)}</style><style>${MOTION_CSS}</style><style>${css}</style><body><div class="${SITE_ROOT_CLASS} site-root">${html}</div>`,
        );
      write("before", old);
      write("after", now);
      names.push(name);
    }
  }
  writeFileSync(path.join(OUT, "list.json"), JSON.stringify({ names, refused, converted: names.length }));
});
