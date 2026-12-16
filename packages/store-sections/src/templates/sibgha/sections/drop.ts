/**
 * Sibgha's drop (bespoke section, spec §3.2): the newest pieces of a basics
 * shop as one sideways row of oversized flat-lays, under a heading set as
 * large as the clothes are cut, ending in a tile that opens everything new.
 * Placed as the theme's `products` section, so the journey sets its `items`
 * and `link` like the kit grid's (`kit/theme.ts`).
 *
 * - The row scrolls sideways on every screen and snaps (no script, `CLAUDE.md`
 *   rule 9); the next card peeks, and a thin scrollbar in the text colour
 *   shows how far it goes on a computer. It starts in line with the page's
 *   container and runs to the screen edge.
 * - Each card: the product on the site's product stage (`--sf-stage-*`, so
 *   white packshots show whole), its name and price on one line, and the kit
 *   card's cart action (`productAction`): "Choose options" for a product with
 *   options, else "Add to cart"; `actions: hide` removes it.
 * - `tone`: the page colour, the soft `shelf` colour or the `brand` band (the
 *   theme's: white words, white cards and an inverted button on it).
 * - `size`: `large` (about three cards in view on a computer) or `medium`
 *   (about four).
 * - The end tile shows `button` and opens `link`; it hides while either is
 *   empty. No products draws nothing (no empty heading).
 * Everything comes from settings; the words are the store's own (bound by the
 * theme). RTL-safe: logical properties, and the arrow is mirrored on a
 * right-to-left page.
 */
import type { KitSection } from "../../kit/compose";
import { choice } from "../../kit/snippets/hero-parts";
import { bi } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { productAction, productCardSettings } from "../../kit/snippets/product-card";
import { eyebrowSetting, productSettings } from "../../kit/snippets/product-parts";
import { BASE_CSS } from "../../kit/styles/base";

const PAD = "clamp(20px, 4vw, 64px)";
/** The row's start lines up with the page container; it runs to the screen edge at its end. */
const EDGE = `max(${PAD}, calc((100% - var(--sf-max-width)) / 2 + ${PAD}))`;
const GAP = "clamp(14px, 2vw, 28px)";

const ARROW = `<svg class="dp__arrow" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>`;

const MARKUP = `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
{%- assign has_all = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_all = true -%}{%- endif -%}
<section class="dp dp--tone-{{ s.tone }} dp--{{ s.size }}" dir="{{ shop.dir }}">
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}<div class="dp__head">
{%- if s.eyebrow != blank -%}<p class="dp__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="dp__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="dp__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>{%- endif -%}
<ul class="dp__list">
{%- for product in s.items -%}
<li class="dp__item"${MO.item}><article class="dp__card{% unless product.available %} dp__card--sold{% endunless %}">
<a class="dp__link" href="{{ product.url }}">
<span class="dp__frame">{%- if product.featured_image -%}<img src="{{ product.featured_image | image_url }}" alt="{{ product.featured_image.alt }}" loading="lazy" decoding="async" sizes="(min-width: 1100px) 34vw, (min-width: 700px) 46vw, 80vw">{%- endif -%}{%- if product.available == false and s.sold != blank -%}<span class="dp__badge" data-setting="sold">{{ s.sold }}</span>{%- endif -%}</span>
<span class="dp__meta"><span class="dp__name">{{ product.title }}</span><span class="dp__price">{{ product.price | money }}{%- if product.on_sale -%} <s>{{ product.compare_at_price | money }}</s>{%- endif -%}</span></span>
</a>
${productAction("button dp__add")}
</article></li>
{%- endfor -%}
{%- if has_all -%}<li class="dp__item dp__item--end"${MO.item}><a class="dp__end" href="{{ s.link }}"><span data-setting="button">{{ s.button }}</span>${ARROW}</a></li>{%- endif -%}
</ul>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.dp { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.dp *, .dp *::before, .dp *::after { box-sizing: border-box; }
.dp--tone-shelf { background: var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff))); }
.dp--tone-brand { background: var(--sf-brand); color: var(--sf-brand-ink); }
.dp__head { display: grid; gap: 10px; max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: ${PAD}; padding-block: clamp(40px, 6vw, 96px) clamp(20px, 2.6vw, 36px); }
.dp__eyebrow { font-size: 15px; font-weight: 600; color: var(--sf-muted); }
.dp__title { max-inline-size: 14ch; color: inherit; font-size: clamp(40px, 8.4vw, 128px); font-weight: 800; line-height: 1.02; text-wrap: balance; }
.dp__line { max-inline-size: 34em; color: var(--sf-muted); }
.dp--tone-brand .dp__eyebrow, .dp--tone-brand .dp__line { color: inherit; opacity: 0.88; }
.dp__list { display: flex; gap: ${GAP}; margin: 0; padding-block: 0 clamp(40px, 6vw, 96px); padding-inline: ${EDGE}; list-style: none; overflow-x: auto; overscroll-behavior-x: contain; scroll-snap-type: x mandatory; scroll-padding-inline: ${EDGE}; scrollbar-width: thin; scrollbar-color: currentColor transparent; }
.dp__item { flex: 0 0 auto; inline-size: min(80vw, 420px); min-inline-size: 0; scroll-snap-align: start; }
@media (min-width: 700px) { .dp__item { inline-size: clamp(300px, 44vw, 460px); } }
@media (min-width: 1100px) { .dp__item { inline-size: clamp(340px, 30vw, 520px); } .dp--medium .dp__item { inline-size: clamp(260px, 22vw, 380px); } }
.dp__card { display: flex; flex-direction: column; block-size: 100%; }
.dp__link { display: flex; flex-direction: column; flex: 1; min-inline-size: 0; color: inherit; text-decoration: none; }
.dp__frame { position: relative; display: block; overflow: hidden; aspect-ratio: var(--sf-stage-ratio, 4 / 5); border-radius: var(--sf-radius); background: var(--sf-stage-bg, var(--sf-paper, #fff)); }
.dp__frame img { inline-size: 100%; block-size: 100%; object-fit: var(--sf-stage-fit, cover); padding: var(--sf-stage-pad, 0px); transition: transform 0.6s ease; }
.dp__link:hover .dp__frame img { transform: scale(1.04); }
.dp__card--sold .dp__frame img { opacity: 0.5; filter: grayscale(0.6); }
.dp__badge { position: absolute; inset-block-start: 12px; inset-inline-start: 12px; padding: 4px 12px; border-radius: var(--sf-radius); background: var(--sf-ink); color: var(--sf-paper, #fff); font-size: 13px; font-weight: 600; }
.dp__meta { display: flex; align-items: baseline; justify-content: space-between; gap: 6px 16px; padding-block-start: 14px; }
.dp__name { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; min-inline-size: 0; overflow-wrap: anywhere; font-family: var(--sf-font-heading); font-size: clamp(17px, 1.5vw, 22px); font-weight: 700; line-height: 1.4; }
.dp__link:hover .dp__name { text-decoration: underline; text-underline-offset: 0.22em; }
.dp__price { flex: none; font-weight: 700; font-size: clamp(16px, 1.3vw, 19px); font-variant-numeric: tabular-nums; }
.dp__price s { font-weight: 400; opacity: 0.75; }
.dp__add { align-self: flex-start; margin-block-start: 12px; min-block-size: 44px; padding-inline: 22px; border-radius: 999px; font-size: 15px; }
.dp--tone-brand .dp__add { background: var(--sf-brand-ink); color: var(--sf-brand); }
.dp__item--end { display: flex; inline-size: min(64vw, 300px); }
@media (min-width: 1100px) { .dp__item--end { inline-size: clamp(240px, 18vw, 320px); } }
.dp__end { display: flex; flex-direction: column; justify-content: space-between; gap: 24px; inline-size: 100%; aspect-ratio: var(--sf-stage-ratio, 4 / 5); align-self: flex-start; padding: clamp(20px, 2.4vw, 32px); border-radius: var(--sf-radius); background: var(--sf-ink); color: var(--sf-paper, #fff); font-family: var(--sf-font-heading); font-size: clamp(24px, 2.6vw, 40px); font-weight: 800; line-height: 1.15; text-decoration: none; overflow-wrap: anywhere; }
.dp--tone-brand .dp__end { background: var(--sf-brand-ink); color: var(--sf-brand); }
.dp__arrow { align-self: flex-end; inline-size: clamp(28px, 3vw, 44px); block-size: auto; transition: translate 0.3s ease; }
.dp[dir="rtl"] .dp__arrow { scale: -1 1; }
.dp__end:hover .dp__arrow { translate: 6px 0; }
.dp[dir="rtl"] .dp__end:hover .dp__arrow { translate: -6px 0; }
.dp a:focus-visible { outline-color: currentColor; }
@media (prefers-reduced-motion: reduce) { .dp__frame img, .dp__arrow { transition: none; } .dp__link:hover .dp__frame img { transform: none; } .dp__end:hover .dp__arrow { translate: none; } }`;

/** The card settings the drop reads (its look is its own): the action texts and whether to show it. */
const CARD_SETTINGS = productCardSettings().filter((def) => ["add", "choose", "sold", "actions"].includes(def.id));

export function drop(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    // The heading lives in `.dp__head`, the row in `.dp__list`: the shared space and width act on them.
    style: { space: { start: ".dp__head", end: ".dp__list" }, width: ".dp__head" },
    schema: {
      name: bi("أحدث القطع في شريط", "The drop: newest in a row"),
      settings: [
        eyebrowSetting(),
        ...productSettings(4),
        choice("tone", ["اللون", "Colour"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"], ["brand", "لون المتجر", "Brand colour"]]),
        choice("size", ["حجم البطاقات", "Card size"], [["large", "كبيرة", "Large"], ["medium", "متوسطة", "Medium"]]),
        ...CARD_SETTINGS,
      ],
    },
  };
}
