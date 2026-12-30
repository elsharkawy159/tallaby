/** Writes the before/after pages of `compare-code.mjs --theme`: Classic's header and footer as the store draws them, and as the theme's files do (F-148). */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { compile } from "tailwindcss";
import { it, vi } from "vitest";
import { storeContext, CART_COUNT, type TestStore } from "../src/code/from-tree/store.test-lib";
import { formatPrice, sampleCatalog } from "../src/code/import/sample-store.test-lib";
import { chromeFileDraws, codePageCss, renderCodeNode } from "../src/code/render-code.server";
import { setFooterDesign, setHeaderDesign, readFooterDesign, readHeaderDesign, type FooterDesign, type HeaderDesign } from "../src/config/chrome-design";
import { chromeFromFile } from "../src/config/chrome-file";
import { drawChrome, flushHeaderOnMobile } from "../src/config/header";
import type { SectionInstance } from "../src/config/schema";
import { collectCatalogQueries } from "../src/core/registry";
import { CLASSIC_TOKENS, SITE_ROOT_CLASS } from "../src/core/theme";
import type { RenderContext } from "../src/core/types";
import { MOTION_CSS } from "../src/elements/motion";
import { collectPageCss } from "../src/elements/style";
import { SectionRenderer, storeSectionRegistry } from "../src/render";
import { classicThemeConfig } from "../src/templates/classic/theme";

const OUT = process.env.COMPARE_OUT!;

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

const L = (ar: string, en: string) => ({ ar, en });
const link = (id: string, ar: string, en: string) => ({ id, href: `/${id}`, label: L(ar, en) });

/** What a seller can set on the Header & footer page, a few settings at a time. */
const HEADERS: Record<string, { design?: Partial<HeaderDesign>; props?: Record<string, unknown> }> = {
  default: {},
  switches: { props: { themeToggle: true, account: true, logoHeight: 64, logoHeightMobile: 50 } },
  custom: {
    design: {
      bar: { mode: "on", messages: [L("شحن لكل المحافظات", "We ship everywhere"), L("كلمنا في أي وقت", "Call us any time")], href: "/about", moving: false, background: "#113355", color: "#ffeecc" },
      menu: { mode: "custom", panel: "list", size: "md", weight: "bold", items: [{ ...link("offers", "العروض", "Offers"), type: "link", highlight: true }, { ...link("shop", "المتجر", "Shop"), type: "link", links: [link("men", "رجالي", "Men"), link("women", "حريمي", "Women")] }, { id: "cats", type: "categories" }] },
      tools: { wishlist: { mobile: true }, account: { desktop: false } },
      space: 24,
    },
  },
  colors: { design: { colors: { background: "#112233", text: "#ffeedd" }, fullWidth: true, tools: { search: { desktop: false } }, bar: { mode: "off", messages: [], moving: false } } },
  moving: { design: { bar: { mode: "on", messages: [L("أهلًا بكم", "Welcome")], moving: true, device: "mobile" }, phone: { categories: true, brands: false } } },
};
const FOOTERS: Record<string, { design?: Partial<FooterDesign>; props?: Record<string, unknown> }> = {
  default: {},
  switches: { props: { themeToggle: true, account: true, languageSwitcher: true, logoHeight: 80 } },
  custom: {
    design: {
      columns: { mode: "custom", items: [{ id: "a", type: "links", title: L("روابط", "Links"), links: [link("about", "من نحن", "About")] }, { id: "b", type: "text", title: L("عنا", "About us"), text: L("متجر صغير في القاهرة.", "A small shop in Cairo.") }] },
      about: { show: true, text: L("كلام المتجر عن نفسه.", "What the store says about itself.") },
      copyright: L("© {year} متجري", "© {year} My store"),
      social: false,
      space: "compact",
    },
  },
  colors: { design: { colors: { background: "#112233", text: "#ffeedd" }, payments: false, about: { show: false }, space: "roomy" } },
};

it("writes the pages", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const compiler = await tailwind();
  const tokens = Object.entries(CLASSIC_TOKENS).map(([key, value]) => `${key}:${value}`).join(";");
  const site = classicThemeConfig();
  const names: string[] = [];
  const refused: string[] = [];
  for (const part of ["header", "footer"] as const) {
    for (const [id, { design, props }] of Object.entries(part === "header" ? HEADERS : FOOTERS)) {
      if (process.env.COMPARE_IDS && !process.env.COMPARE_IDS.split(",").includes(`${part}-${id}`)) continue;
      const base: SectionInstance = { ...site[part]!, props: { ...site[part]!.props, ...props } };
      const stored = part === "header" ? flushHeaderOnMobile(setHeaderDesign(base, { ...readHeaderDesign(base), ...(design as Partial<HeaderDesign>) }))! : setFooterDesign(base, { ...readFooterDesign(base), ...(design as Partial<FooterDesign>) });
      for (const store of ["full", "bare"] satisfies TestStore[]) for (const locale of ["ar", "en"] as const) {
        const name = `${part}-${id}${store === "bare" ? ".bare" : ""}.${locale}`;
        // The credit is a row of its own after a file: the one intended difference.
        const opts = { translated: store === "full", hasLogo: store === "full", appInstall: true, locale, defaultLocale: "ar", hideTallabyCredit: true };
        const drawn = drawChrome(stored, part, opts)!;
        const file = drawChrome(chromeFromFile(part, stored, site.theme), part, opts)!;
        const ctx: RenderContext = {
          ...storeContext(locale, store),
          formatPrice: formatPrice(locale),
          catalog: sampleCatalog(collectCatalogQueries([drawn], storeSectionRegistry), locale),
          renderCodeNode,
        };
        ctx.codeSections = { ...ctx.codeSections!, theme: site.theme!, snippets: new Map(Object.entries(site.theme!.snippets)) };
        const themed: RenderContext = { ...ctx, chrome: { part, stored, drawn, defaultLocale: "ar" } };
        if (!chromeFileDraws(file, themed) && !chromeFileDraws(file, themed)) {
          refused.push(name);
          continue;
        }
        const draw = (instance: SectionInstance, own: RenderContext) => renderToStaticMarkup(<SectionRenderer instance={instance} registry={storeSectionRegistry} ctx={own} defaultLocale="ar" />).replaceAll(/(data-tl-cart-count(?:="")?)><\/span>/g, `$1>${CART_COUNT}</span>`);
        const before = draw(drawn, ctx);
        const after = draw(file, themed);
        const classes = [...`${before} ${after}`.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1]!.replaceAll("&amp;", "&").replaceAll("&gt;", ">").split(/\s+/));
        const styles = compiler.build(classes);
        const page = (body: string, css: string) =>
          `<!doctype html><html lang="${locale}" dir="${ctx.dir}"><meta charset="utf-8"><style>${styles}</style><style>body{margin:0;font-family:Arial}.${SITE_ROOT_CLASS}{${tokens};background:var(--sf-paper);color:var(--sf-ink)}</style><style>${MOTION_CSS}</style><style>${css}</style><body><div class="${SITE_ROOT_CLASS} site-root">${body}</div>`;
        writeFileSync(path.join(OUT, `${name}.before.html`), page(before, collectPageCss([drawn])));
        writeFileSync(path.join(OUT, `${name}.after.html`), page(after, collectPageCss([file]) + codePageCss([file], themed.codeSections)));
        names.push(name);
      }
    }
  }
  writeFileSync(path.join(OUT, "list.json"), JSON.stringify({ names, refused, converted: names.length }));
});
