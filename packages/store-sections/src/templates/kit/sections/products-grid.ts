/**
 * Products as a grid: 2 across on a phone, 4 on a computer, tight rhythm with
 * a large section heading. The card look is the `cardStyle` option (plain,
 * framed, overlay or shelf). A store with no products draws nothing.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { bi } from "../snippets/i18n";
import type { CardStyle } from "../snippets/product-card";
import { productSettings, productsCss, productsMarkup } from "../snippets/product-parts";

const STYLE_NAME: Record<CardStyle, [string, string]> = { plain: ["بسيطة", "plain cards"], framed: ["بإطار", "framed cards"], overlay: ["نص فوق الصورة", "text over photo"], shelf: ["على رف", "shelf cards"] };

export function productsGrid(opts: { cardStyle?: CardStyle } = {}): KitSection {
  const style: CardStyle = opts.cardStyle === "framed" || opts.cardStyle === "overlay" || opts.cardStyle === "shelf" ? opts.cardStyle : "plain";
  const css = `${BASE_CSS}
${productsCss("pg", style)}
.pg__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(22px, 3vw, 44px) clamp(10px, 1.6vw, 24px); }
@media (min-width: 900px) { .pg__list { grid-template-columns: repeat(4, minmax(0, 1fr)); } }`;
  return {
    markup: productsMarkup("pg", `grid pg--${style}`, { sizes: "(min-width: 900px) 25vw, 50vw", style }),
    css,
    schema: { name: bi(`شبكة المنتجات (${STYLE_NAME[style][0]})`, `Product grid (${STYLE_NAME[style][1]})`), settings: productSettings(4) },
  };
}
