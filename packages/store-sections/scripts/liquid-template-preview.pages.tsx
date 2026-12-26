import { copyFileSync, existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { compile } from "tailwindcss";
import { it } from "vitest";
import { starterPreviewForm } from "../../lib/src/store-forms/starter-forms.lib";
import { storeContext } from "../src/code/from-tree/store.test-lib";
import { codePageCss, renderCodeNode } from "../src/code/render-code.server";
import { drawChrome, flushHeaderOnMobile } from "../src/config/header";
import { findStoreFont } from "../src/core/fonts";
import { resolveSectionForLocale } from "../src/core/locale";
import { collectCatalogQueries } from "../src/core/registry";
import { CLASSIC_TOKENS, designSystemToTokens, SITE_ROOT_CLASS } from "../src/core/theme";
import { normalizeShell } from "../src/elements/shell";
import { renderElementTree } from "../src/elements/render";
import { collectPageCss } from "../src/elements/style";
import { storeSectionRegistry } from "../src/render";
import { prepareTemplateForStore } from "../src/templates/prepare";
import { resolveDemoCatalog } from "../src/templates/demo-catalog";
import { templateDemoProduct } from "../src/templates/demo-product";
import type { TemplateDefinition } from "../src/templates/types";

/** Load the chosen template's exact next/font subsets from the built storefront. */
function localFonts(out: string, names: (string | null | undefined)[]) {
  const chunks = path.resolve("../../apps/ecommerce/.next/static/chunks");
  const families = new Set(names.filter((name): name is string => Boolean(name)));
  const faces = new Set<string>();
  const found = new Set<string>();
  for (const file of existsSync(chunks) ? readdirSync(chunks).filter(name => name.endsWith(".css")) : []) {
    const css = readFileSync(path.join(chunks, file), "utf8");
    for (const [face, name] of css.matchAll(/@font-face\{font-family:([^;]+);[^}]+\}/g)) {
      const family = name?.replaceAll('"', ""); // a name with a digit is quoted
      if (!family || !families.has(family)) continue;
      const src = face.match(/url\(\.\.\/media\/([\w.-]+\.woff2)\)/);
      if (!src?.[1]) continue;
      copyFileSync(path.join(chunks, "../media", src[1]), path.join(out, "assets", src[1]));
      faces.add(face.replace(src[0], `url("assets/${src[1]}")`));
      found.add(family);
    }
  }
  for (const family of families) if (!found.has(family)) console.warn("Missing compiled storefront font:", family);
  writeFileSync(path.join(out, "fonts.css"), [...faces].join("\n"));
  return [...families].map(family => `${findStoreFont(family)!.cssVar}:"${family}"`).join(";");
}

it("writes the standalone catalogue pages", async () => {
  // eslint-disable-next-line turbo/no-undeclared-env-vars -- scratch directory chosen by the preview CLI
  const out = process.env.LIQUID_PREVIEW_OUT!;
  // eslint-disable-next-line turbo/no-undeclared-env-vars -- validated by the preview CLI
  const key = process.env.LIQUID_PREVIEW_KEY ?? "yasmin";
  const template = (await import(`../src/templates/${key}/index.ts`))[key.toUpperCase()] as TemplateDefinition;
  const dir = path.dirname(createRequire(import.meta.url).resolve("tailwindcss/package.json"));
  const compiler = await compile('@import "tailwindcss";', {
    base: dir,
    loadStylesheet: async (id, base) => {
      const file = id === "tailwindcss" ? path.join(dir, "index.css") : path.resolve(base, id);
      return { path: file, base: path.dirname(file), content: readFileSync(file, "utf8") };
    },
  });
  const formIds = { contact: "preview-contact", newsletter: "preview-newsletter" };
  const site = prepareTemplateForStore(template.config(), { defaultLocale: "ar", formIds });
  const fonts = site.designSystem.typography;
  const fontVars = localFonts(out, [fonts.headingFont, fonts.bodyFont, fonts.headingFontEn, fonts.bodyFontEn]);
  const photoDirectory = new URL(".", template.demo.products[0]!.image!).href;
  const withOptions = new Set(template.demo.products.filter(product => product.variants?.length).map(product => product.id));
  for (const locale of ["ar", "en"] as const) for (const page of site.pages) {
    const ctx = storeContext(locale, "bare");
    ctx.store = { ...ctx.store, name: template.name[locale], url: "/" };
    ctx.renderForm = undefined;
    ctx.forms = Object.fromEntries(Object.entries(formIds).map(([kind, id]) => [id, starterPreviewForm(kind, locale, id)!]));
    ctx.renderCartBadge = undefined;
    ctx.renderCodeNode = renderCodeNode;
    ctx.pages = site.pages.filter(p => p.showInNav).map(p => ({
      name: template.pageNames[p.slug]![locale], href: p.isHome ? "/" : `/${p.slug}`, isHome: Boolean(p.isHome),
    }));
    const opts = { translated: true, hasLogo: false, locale, hideTallabyCredit: true };
    const sections = [
      drawChrome(flushHeaderOnMobile(site.header!), "header", opts)!,
      ...page.content.sections,
      drawChrome(site.footer, "footer", opts)!,
    ];
    if (page.kind === "product") {
      ctx.product = templateDemoProduct({ ...template.demo, products: template.demo.products.slice(0, 1) }, { locale });
    }
    ctx.formatPrice = price => new Intl.NumberFormat(locale, { style: "currency", currency: "EGP", maximumFractionDigits: 0 }).format(price);
    ctx.catalog = resolveDemoCatalog(collectCatalogQueries(sections, storeSectionRegistry, { codeSections: true, product: ctx.product }), template.demo, locale);
    for (const products of Object.values(ctx.catalog.products)) {
      for (const product of products) product.hasOptions = withOptions.has(product.id);
    }
    const body = sections.map(section => renderToStaticMarkup(<div data-section-id={section.id} id={normalizeShell(section.style?.shell)?.anchor}>{
      renderElementTree(resolveSectionForLocale(section, locale, "ar").componentTree, ctx, 1, ctx.product ? { kind: "product", record: ctx.product } : undefined)
    }</div>)).join("");
    const classes = [...body.matchAll(/class="([^"]*)"/g)].flatMap(m => m[1]!.replaceAll("&amp;", "&").replaceAll("&gt;", ">").split(/\s+/));
    const tokens = Object.entries({ ...CLASSIC_TOKENS, ...designSystemToTokens(site.designSystem, { locale }) }).map(([k,v]) => `${k}:${v}`).join(";");
    const css = compiler.build(classes) + collectPageCss(sections) + codePageCss(sections, ctx.codeSections);
    const html = `<!doctype html><html lang="${locale}" dir="${ctx.dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${template.name[locale]} | ${template.pageNames[page.slug]![locale]}</title><link rel="stylesheet" href="fonts.css"><style>${css}
.${SITE_ROOT_CLASS}{${tokens};${fontVars};background:var(--sf-paper);color:var(--sf-ink);font-family:var(--sf-font-body);min-height:100vh}
.${SITE_ROOT_CLASS} :is(h1,h2,h3){font-family:var(--sf-font-heading)}</style></head><body><div class="${SITE_ROOT_CLASS} site-root">${body}</div></body></html>`;
    writeFileSync(path.join(out, `${page.slug}.${locale}.html`), html.replaceAll(photoDirectory, "assets/"));
  }
});
