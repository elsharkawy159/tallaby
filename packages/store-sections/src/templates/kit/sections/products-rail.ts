/**
 * Products on a rail: on a phone it scrolls sideways and each card snaps to the
 * start edge (the next one peeks, so it reads as scrollable); on a computer
 * four cards fit and the rest scroll. No JavaScript. A store with no products
 * draws nothing.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { bi } from "../snippets/i18n";
import type { CardStyle } from "../snippets/product-card";
import { productSettings, productsCss, productsMarkup } from "../snippets/product-parts";

const PAD = "clamp(20px, 4vw, 64px)";

const CSS = (style: CardStyle) => `${BASE_CSS}
${productsCss("pr", style)}
.pr__list { display: flex; gap: clamp(12px, 1.8vw, 24px); overflow-x: auto; scroll-snap-type: x mandatory; scroll-padding-inline: ${PAD}; scrollbar-width: none; overscroll-behavior-x: contain; }
.pr__list::-webkit-scrollbar { display: none; }
.pr__item { flex: 0 0 auto; inline-size: clamp(150px, 56vw, 248px); scroll-snap-align: start; }
@media (min-width: 900px) { .pr__item { inline-size: calc((100% - 3 * clamp(12px, 1.8vw, 24px)) / 4); } }`;

/** `cardStyle` as on the grid (default `plain`). */
export function productsRail(opts: { cardStyle?: CardStyle } = {}): KitSection {
  const style: CardStyle = opts.cardStyle ?? "plain";
  return {
    markup: productsMarkup("pr", "rail", { sizes: "(min-width: 900px) 25vw, 56vw", style }),
    css: CSS(style),
    schema: { name: bi("شريط المنتجات", "Product rail"), settings: productSettings(8) },
  };
}
