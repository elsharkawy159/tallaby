/** Draws converted sections the way the storefront does (Liquid, cleaner, CSS scoper). Tests only. */
import { buildCodeScope, type CodeScopeContext } from "../render-code.server";
import { readCodeProps } from "../code-props";
import { codeProductsKey } from "../../elements/data";
import { renderAsLive } from "../render-liquid.test-lib";
import { sanitizeCodeHtml } from "../sanitize-code";
import { scopeCss } from "../scope-css";
import type { ImportedSection } from "./types";

export const PRODUCTS = [1, 2, 3, 4, 5, 6].map((n) => ({
  id: `prod-${n}`,
  title: `Store product ${n}`,
  href: `/products/store-product-${n}`,
  price: 100 * n,
  compareAtPrice: n % 2 ? 150 * n : null,
  image: `https://cdn.example.com/p${n}.jpg`,
  inStock: true,
}));

export type Drawn = { html: string; css: string; cssIssues: number; nodeId: string };

export function drawSection(section: ImportedSection, locale: "ar" | "en" = "en"): Drawn {
  const nodeId = `n_${section.key}`;
  const code = readCodeProps(section.props);
  if (!code) throw new Error(`${section.key}: can't be drawn`);
  const ctx = {
    locale,
    dir: locale === "ar" ? "rtl" : "ltr",
    imageUrl: (src: string) => src,
    store: { name: "Glow", url: "https://glow.tallaby.com", logoUrl: null },
    pages: [],
    catalog: { categories: [], products: { [codeProductsKey(nodeId)]: PRODUCTS } },
  } as unknown as CodeScopeContext;
  const scope = buildCodeScope({ id: nodeId }, code, ctx, { pageType: "page", currency: "EGP", designSystem: null, defaultLocale: "ar" } as Parameters<typeof buildCodeScope>[3], undefined);
  const result = renderAsLive(code.source, scope, { locale, currency: "EGP", currencyLabel: "EGP" });
  if (result.error) throw new Error(`${section.key}: ${result.error.message}`);
  const html = sanitizeCodeHtml(result.html, { nodeId });
  const css = scopeCss(code.css, { scope: `.site-root [data-node-id="${nodeId}"]`, keyframePrefix: `c${nodeId}-` });
  return { html, css: css.css, cssIssues: css.issues.length, nodeId };
}
