import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { compile } from "tailwindcss";
import { it } from "vitest";
import { formHost } from "../src/code/from-tree/interactive.test-lib";
import { storeContext } from "../src/code/from-tree/store.test-lib";
import { codePageCss, renderCodeNode } from "../src/code/render-code.server";
import { drawChrome, flushHeaderOnMobile } from "../src/config/header";
import { resolveSectionForLocale } from "../src/core/locale";
import { collectCatalogQueries } from "../src/core/registry";
import { CLASSIC_TOKENS, designSystemToTokens, SITE_ROOT_CLASS } from "../src/core/theme";
import { renderElementTree } from "../src/elements/render";
import { collectPageCss } from "../src/elements/style";
import { storeSectionRegistry } from "../src/render";
import { prepareTemplateForStore } from "../src/templates/prepare";
import { resolveDemoCatalog } from "../src/templates/demo-catalog";
import { templateDemoProduct } from "../src/templates/demo-product";
import { YASMIN } from "../src/templates/yasmin";
import { photo } from "../src/templates/yasmin/demo";

it("writes the standalone catalogue pages", async () => {
  // eslint-disable-next-line turbo/no-undeclared-env-vars -- scratch directory chosen by the preview CLI
  const out = process.env.LIQUID_PREVIEW_OUT!;
  const dir = path.dirname(createRequire(import.meta.url).resolve("tailwindcss/package.json"));
  const compiler = await compile('@import "tailwindcss";', {
    base: dir,
    loadStylesheet: async (id, base) => {
      const file = id === "tailwindcss" ? path.join(dir, "index.css") : path.resolve(base, id);
      return { path: file, base: path.dirname(file), content: readFileSync(file, "utf8") };
    },
  });
  // Forms are bound as "Use template" binds them; the sample form stands in for both.
  const formId = Object.keys(formHost.forms!)[0]!;
  const site = prepareTemplateForStore(YASMIN.config(), { defaultLocale: "ar", formIds: { contact: formId, newsletter: formId } });
  for (const locale of ["ar", "en"] as const) for (const page of site.pages) {
    const ctx = storeContext(locale, "bare");
    ctx.store = { ...ctx.store, name: YASMIN.name[locale], url: "/" };
    ctx.renderCartBadge = undefined;
    ctx.renderCodeNode = renderCodeNode;
    ctx.pages = site.pages.filter(p => p.showInNav).map(p => ({
      name: YASMIN.pageNames[p.slug]![locale], href: p.isHome ? "/" : `/${p.slug}`, isHome: Boolean(p.isHome),
    }));
    const opts = { translated: true, hasLogo: false, locale, hideTallabyCredit: true };
    const sections = [
      drawChrome(flushHeaderOnMobile(site.header!), "header", opts)!,
      ...page.content.sections,
      drawChrome(site.footer, "footer", opts)!,
    ];
    if (page.kind === "product") {
      // Each bouquet has exactly one photograph.
      ctx.product = templateDemoProduct({ ...YASMIN.demo, products: YASMIN.demo.products.slice(0, 1) }, { locale });
    }
    ctx.formatPrice = price => new Intl.NumberFormat(locale, { style: "currency", currency: "EGP", maximumFractionDigits: 0 }).format(price);
    ctx.catalog = resolveDemoCatalog(collectCatalogQueries(sections, storeSectionRegistry, { codeSections: true, product: ctx.product }), YASMIN.demo, locale);
    const body = sections.map(section => renderToStaticMarkup(<div data-section-id={section.id}>{
      renderElementTree(resolveSectionForLocale(section, locale, "ar").componentTree, ctx, 1, ctx.product ? { kind: "product", record: ctx.product } : undefined)
    }</div>)).join("");
    const classes = [...body.matchAll(/class="([^"]*)"/g)].flatMap(m => m[1]!.replaceAll("&amp;", "&").replaceAll("&gt;", ">").split(/\s+/));
    const tokens = Object.entries({ ...CLASSIC_TOKENS, ...designSystemToTokens(site.designSystem, { locale }) }).map(([k,v]) => `${k}:${v}`).join(";");
    const css = compiler.build(classes) + collectPageCss(sections) + codePageCss(sections, ctx.codeSections);
    const html = `<!doctype html><html lang="${locale}" dir="${ctx.dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${YASMIN.name[locale]} | ${YASMIN.pageNames[page.slug]![locale]}</title><link rel="stylesheet" href="fonts.css"><style>${css}
.${SITE_ROOT_CLASS}{${tokens};--font-sf-amiri:Amiri,serif;--font-sf-cormorant:"Cormorant Garamond",Georgia;--font-sf-plex-arabic:"IBM Plex Sans Arabic",Arial;background:var(--sf-paper);color:var(--sf-ink);font-family:var(--sf-font-body);min-height:100vh}
.${SITE_ROOT_CLASS} :is(h1,h2,h3){font-family:var(--sf-font-heading)}</style></head><body><div class="${SITE_ROOT_CLASS} site-root">${body}</div></body></html>`;
    const photoDirectory = new URL(".", photo("scene-hero-wide")).href;
    writeFileSync(path.join(out, `${page.slug}.${locale}.html`), html.replaceAll(photoDirectory, "assets/"));
  }
});
