/**
 * One store for both drawings that "Convert to code" is checked with (ROADMAP
 * F-121): the renderer's and the converted code's. Tests only.
 *
 * `full` has a logo, contact details, social links, payment methods and two
 * languages; `bare` has none of it. The host's components (search, account,
 * language switch…) are still copies with the storefront's own classes.
 */
import { User } from "lucide-react";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { ComponentNode } from "../../config/schema";
import type { RenderContext } from "../../core/types";
import type { CodeNodeProps } from "../code-node";
import { nodeCodeCatalogQueries, nodeCodeContentQueries } from "../../elements/data";
import { sampleCatalog, sampleContent } from "../import/sample-store.test-lib";
import { renderCodeNode } from "../render-code.server";
import { scopeCss } from "../scope-css";
import { formHost } from "./interactive.test-lib";

export type TestStore = "full" | "bare";
export const CART_COUNT = 3;

const TOOL = "inline-flex h-10 items-center gap-1.5 rounded-full px-2.5 text-sm font-medium";
const INPUT = "min-w-0 flex-1 appearance-none bg-transparent text-inherit [text-align:inherit] outline-none placeholder:text-(--sf-muted) [&::-webkit-search-cancel-button]:hidden";

/** What the storefront's `StoreCartBadge` draws, without its words for screen readers. */
const badge = (
  <span className="pointer-events-none absolute -end-1 -top-1 z-10 inline-grid h-5 min-w-5 place-items-center rounded-full bg-(--sf-brand) px-1 text-[11px] font-bold leading-none text-(--sf-brand-ink,#fff) tabular-nums ring-2 ring-(--sf-paper,#fff)">
    {CART_COUNT}
  </span>
);

const search: NonNullable<RenderContext["renderSearch"]> = ({ placeholder, icon, iconFirst }) => {
  if (!placeholder) {
    return (
      <button type="button" className="flex w-full cursor-pointer items-center justify-center before:absolute before:inset-0" aria-label="search">
        {icon}
      </button>
    );
  }
  const submit = (
    <button type="submit" className="inline-flex shrink-0 cursor-pointer" aria-label="search">
      {icon}
    </button>
  );
  return (
    <form role="search">
      <div className="flex items-center gap-3">
        {iconFirst && submit}
        <input type="search" placeholder={placeholder} aria-label={placeholder} className={INPUT} />
        {!iconFirst && submit}
      </div>
    </form>
  );
};

export function storeContext(locale: "ar" | "en", kind: TestStore = "full"): RenderContext {
  const full = kind === "full";
  const ctx: Partial<RenderContext> = {
    mode: "public",
    locale,
    dir: locale === "ar" ? "rtl" : "ltr",
    imageUrl: (src) => src ?? null,
    store: {
      name: "Glow",
      url: "https://glow.tallaby.com",
      logoUrl: full ? "https://cdn.example.com/logo.png" : null,
      contact: full ? { phone: "01012345670", email: "care@glow.example", whatsapp: "01112345670" } : {},
      social: full
        ? [
            { platform: "instagram", url: "https://www.instagram.com/glow" },
            { platform: "facebook", url: "https://www.facebook.com/glow" },
            { platform: "tiktok", url: "https://www.tiktok.com/@glow" },
          ]
        : [],
      paymentMethods: full ? ["cash_on_delivery", "visa", "mastercard", "mobile_wallets", "instapay"].map((key) => ({ key })) : [],
    },
    pages: [
      { name: locale === "ar" ? "الرئيسية" : "Home", href: "/", isHome: true },
      { name: locale === "ar" ? "من نحن" : "About", href: "/about", isHome: false },
    ],
    catalog: { categories: [], products: {} },
    Link: ({ href, children, ...rest }: { href: string; children?: ReactNode }) => (
      <a href={href} {...rest}>
        {children}
      </a>
    ),
    ...formHost,
    renderSearch: search,
    renderCartBadge: () => badge,
    // As the renderer's own phone menu ends.
    renderAccountButton: () => (
      <a href="/profile" className="flex min-h-11 items-center gap-2 text-base font-medium">
        <User className="size-5" aria-hidden />
        {locale === "ar" ? "تسجيل الدخول" : "Sign in"}
      </a>
    ),
    renderThemeToggle: () => <span className="inline-grid size-10 place-items-center rounded-full">*</span>,
    renderAppInstall: () => <span className={TOOL}>App</span>,
    ...(full && { renderLanguageSwitcher: () => <span className={TOOL}>{locale === "ar" ? "English" : "عربي"}</span> }),
    codeSections: { enabled: true, storeId: "s", preview: true, pageType: "page", passThrough: false, currency: "EGP", currencyLabel: "EGP", designSystem: null, defaultLocale: "ar" },
  };
  return ctx as RenderContext;
}

/** The converted code as the storefront draws it: engine, cleaner, store elements and CSS scoper. */
export function drawCode(props: CodeNodeProps, ctx: RenderContext, empty = false): { html: string; css: string; cssIssues: unknown[] } {
  const node: ComponentNode = { id: "n_code", type: "code", props, children: [] };
  const data = { catalog: sampleCatalog(nodeCodeCatalogQueries(node), ctx.locale, empty), content: sampleContent(nodeCodeContentQueries(node), ctx.locale, empty) };
  const draw = () => renderToStaticMarkup(<>{renderCodeNode(node, { ...ctx, ...data }, undefined)}</>);
  // Nothing drawn: often the 50 ms time limit on a busy computer, so once more.
  const html = draw() || draw();
  const css = scopeCss(props.css ?? "", { scope: `.site-root [data-node-id="${node.id}"]`, keyframePrefix: "cn-" });
  // The storefront's runtime writes the count after the page has loaded.
  return { html: html.replaceAll(/(data-tl-cart-count(?:="")?)><\/span>/g, `$1>${CART_COUNT}</span>`), css: css.css, cssIssues: css.issues };
}
