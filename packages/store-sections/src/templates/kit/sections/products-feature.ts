/**
 * One product large, with (optionally) a few small ones: the featured pick of
 * the store beside its newest, a bento of best sellers, or one deal. Every
 * product fact (name, photo, price, old price, discount, rating) is the
 * product's own; nothing is typed by the section (F-146f).
 *
 * Runtime settings:
 * - `layout`: `feature` (the big product at the start, a 2×2 of `items` at
 *   the end; on a phone the big one first), `bento` (the big product on a
 *   soft tile filling half the width, the four small ones beside it as tiles
 *   when `card_style` is `shelf`) or
 *   `deal` (one product only: photo, name, rating, price with the old price
 *   and its `-x%`, a countdown to `ends_at`, a full-width button, on a paper
 *   card; `eyebrow` is its badge; `items` is ignored).
 * - `featured` (one product) and `items` (up to four); `kicker`: a small line
 *   over the big product's name; `tone`: the page colour or a `shelf` band.
 * - the card's settings (`product-card.ts`).
 * With no featured product the small ones show alone (`feature`, `bento`);
 * `deal` draws nothing (no product on sale, nothing to sell). An empty store
 * draws nothing.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";
import { PRODUCT_RATING, PRODUCT_WISH, productAction, productCard, productCardCss, productCardSettings } from "../snippets/product-card";
import { eyebrowSetting, productsCss, SHELF_BG } from "../snippets/product-parts";

const PAD = "clamp(20px, 4vw, 64px)";

const CSS = `${BASE_CSS}
${productsCss("pf")}
.pf--tone-shelf { background: ${SHELF_BG}; }
.pf__grid, .pf__stage { max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: ${PAD}; padding-block: clamp(20px, 3vw, 36px) clamp(36px, 4.5vw, 72px); }
.pf__grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(22px, 3vw, 40px) clamp(10px, 1.6vw, 24px); }
.pf__small { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(22px, 3vw, 40px) clamp(10px, 1.6vw, 24px); margin: 0; padding: 0; list-style: none; }
.pf__item { min-inline-size: 0; }
.pf__lead { display: flex; flex-direction: column; gap: 10px; min-inline-size: 0; }
.pf__lead .pc { flex: 1; }
.pf__lead .pc__title { font-size: clamp(18px, 1.8vw, 26px); }
.pf__kicker { font-size: 14px; font-weight: 600; color: var(--sf-muted); }
.pf--bento .pf__lead { padding: clamp(14px, 2vw, 24px); border-radius: max(14px, calc(var(--sf-radius) * 1.5)); background: ${SHELF_BG}; }
.pf--bento.pf--tone-shelf .pf__lead { background: var(--sf-paper, #fff); }
@media (min-width: 900px) {
  .pf__grid { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: stretch; }
  .pf__small:only-child { grid-column: 1 / -1; grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .pf__lead .pc__frame { flex: 1; aspect-ratio: auto; min-block-size: 320px; }
  .pf__lead .pc__frame img { position: absolute; inset: 0; }
}
.pf__deal { display: grid; gap: clamp(20px, 3vw, 40px); padding: clamp(14px, 2vw, 28px); border-radius: max(16px, calc(var(--sf-radius) * 2)); background: var(--sf-paper, #fff); }
.pf--tone-page .pf__deal { border: 1px solid color-mix(in srgb, var(--sf-ink) 14%, transparent); }
@media (min-width: 768px) { .pf__deal { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: center; } }
.pf__media { position: relative; }
.pf__photo { display: block; overflow: hidden; aspect-ratio: var(--sf-stage-ratio, 1 / 1); border-radius: max(12px, calc(var(--sf-radius) * 1.5)); background: var(--sf-stage-bg, ${SHELF_BG}); }
.pf__photo img { inline-size: 100%; block-size: 100%; object-fit: var(--sf-stage-fit, contain); padding: var(--sf-stage-pad, 6%); }
.pf__body { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; min-inline-size: 0; }
.pf__badge { padding: 6px 14px; border-radius: 999px; background: var(--sf-brand); color: var(--sf-brand-ink); font-size: 14px; font-weight: 700; }
.pf__name { font-size: clamp(22px, 2.4vw, 34px); }
.pf__name a { text-decoration: none; }
.pf__name a:hover { text-decoration: underline; }
.pf__price { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px; font-size: clamp(20px, 2vw, 28px); font-weight: 700; }
.pf__price s { font-size: 0.7em; font-weight: 400; color: var(--sf-muted); }
.pf__off { padding: 2px 10px; border-radius: 999px; background: var(--sf-ink); color: var(--sf-paper, #fff); font-size: 14px; }
.pf__caption { font-size: 14px; color: var(--sf-muted); }
.pf__buy { align-self: stretch; }
${productCardCss()}`;

const HEAD = `<div class="wrap pf__wrap">
{%- if s.eyebrow != blank and s.layout != "deal" -%}<p class="pf__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank or has_all -%}<div class="pf__head">{%- if s.heading != blank -%}<h2 class="pf__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}{%- if has_all -%}<a class="link pf__all" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}</div>{%- endif -%}
{%- if s.line != blank -%}<p class="pf__line muted" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>`;

const NAME = `<a href="{{ product.url }}">{{ product.title }}</a>`;

const DEAL = `{%- for product in s.featured limit: 1 -%}
<div class="pf__stage"><article class="pf__deal">
<div class="pf__media"${MO.media}><a class="pf__photo" href="{{ product.url }}">{%- if product.featured_image -%}<img src="{{ product.featured_image | image_url }}" alt="{{ product.featured_image.alt }}" loading="lazy" decoding="async" sizes="(min-width: 768px) 50vw, 100vw">{%- endif -%}</a>${PRODUCT_WISH}</div>
<div class="pf__body">
{%- if s.eyebrow != blank -%}<p class="pf__badge" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h3 class="pf__name">${NAME}</h3>{%- else -%}<h2 class="pf__name">${NAME}</h2>{%- endif -%}
${PRODUCT_RATING}
<p class="pf__price">{{ product.price | money }}{%- if product.on_sale -%}<s>{{ product.compare_at_price | money }}</s>{%- if product.discount_percent -%}<span class="pf__off" dir="ltr">-{{ product.discount_percent | format_number }}%</span>{%- endif -%}{%- endif -%}</p>
{%- if product.available == false and s.sold != blank -%}<p class="pf__caption" data-setting="sold">{{ s.sold }}</p>{%- endif -%}
{%- if s.ends_at != blank -%}{% store_element 'countdown', ends_at: s.ends_at, caption: s.countdown_caption, class: 'pf__count' %}{%- endif -%}
${productAction("button pf__buy")}
</div>
</article></div>
{%- endfor -%}`;

const SPREAD = `<div class="pf__grid">
{%- for product in s.featured limit: 1 -%}<div class="pf__lead">{%- if s.kicker != blank -%}<p class="pf__kicker" data-setting="kicker"${MO.text}>{{ s.kicker }}</p>{%- endif -%}${productCard({ sizes: "(min-width: 900px) 50vw, 100vw" })}</div>{%- endfor -%}
{%- if s.items.size > 0 -%}<ul class="pf__small">
{%- for product in s.items limit: 4 -%}<li class="pf__item">${productCard({ sizes: "(min-width: 900px) 25vw, 50vw" })}</li>{%- endfor -%}
</ul>{%- endif -%}
</div>`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign show = false -%}
{%- if s.featured.size > 0 -%}{%- assign show = true -%}{%- elsif s.items.size > 0 and s.layout != "deal" -%}{%- assign show = true -%}{%- endif -%}
{%- if show -%}
{%- assign has_all = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_all = true -%}{%- endif -%}
<section class="pf pf--{{ s.layout }} pf--tone-{{ s.tone }}" dir="{{ shop.dir }}">
${HEAD}
{%- if s.layout == "deal" -%}
${DEAL}
{%- else -%}
${SPREAD}
{%- endif -%}
</section>
{%- endif -%}`;

export function productsFeature(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("منتج مميز", "Featured product"),
      settings: [
        eyebrowSetting(["سطر صغير (في العرض: الشارة)", "Small line (deal: the badge)"]),
        { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("اختيارنا لك", "Picked for you") },
        { id: "line", type: "text", label: bi("الوصف", "Description"), default: bi("", "") },
        { id: "button", type: "text", label: bi("نص رابط عرض الكل", "View-all text"), default: bi("", "") },
        { id: "link", type: "url", label: bi("رابط عرض الكل", "View-all link") },
        { id: "kicker", type: "text", label: bi("سطر فوق المنتج الكبير", "Line over the big product"), default: bi("", "") },
        { id: "featured", type: "product_list", label: bi("المنتج الكبير", "Big product"), limit: 1, default: { source: "featured", limit: 1 } },
        { id: "items", type: "product_list", label: bi("المنتجات الصغيرة", "Small products"), limit: 4, default: { source: "newest", limit: 4 } },
        choice("layout", ["الترتيب", "Layout"], [["feature", "منتج كبير وأربعة", "One big and four"], ["bento", "مربعات", "Tiles"], ["deal", "عرض منتج واحد", "One product deal"]]),
        choice("tone", ["اللون", "Colour"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"]]),
        { id: "ends_at", type: "datetime", label: bi("العد التنازلي حتى (العرض)", "Count down to (deal)") },
        { id: "countdown_caption", type: "text", label: bi("نص العداد", "Countdown text"), default: bi("ينتهي العرض خلال", "Ends in") },
        ...productCardSettings(),
      ],
    },
  };
}
