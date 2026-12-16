/**
 * Featured brand: one brand on a panel, its name large (or its logo), a short
 * line and a button, beside photos of the store's own products the seller
 * picks (`items`, a product list). Every part hides on its own: no products,
 * no photos; with no name, logo, line or product nothing is drawn.
 *
 * - `tone`: the panel, `shelf`, `brand` or `page` (a hairline border).
 * - `media_side`: the products `end` (after the words) or `start`.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO } from "../snippets/motion-parts";

const MARKUP = `{%- assign s = section.settings -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- assign has_words = false -%}{%- if s.name != blank or s.logo != blank or s.line != blank or has_btn -%}{%- assign has_words = true -%}{%- endif -%}
{%- assign has_items = false -%}{%- if s.items.size > 0 -%}{%- assign has_items = true -%}{%- endif -%}
{%- if has_words or has_items -%}
<section class="bf bf--tone-{{ s.tone }} bf--media-{{ s.media_side }}{% if has_items %} bf--items{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("علامة تجارية مميزة", "Featured brand")}">
<div class="wrap bf__wrap"><div class="bf__panel">
{%- if has_words -%}<div class="bf__copy">
{%- if s.logo != blank -%}<img class="bf__logo" src="{{ s.logo | image_url }}" alt="{{ s.name }}" loading="lazy" decoding="async" sizes="240px" data-setting="logo">{%- if s.name != blank -%}<h2 class="bf__name bf__name--quiet" data-setting="name">{{ s.name }}</h2>{%- endif -%}
{%- elsif s.name != blank -%}<h2 class="bf__name" data-setting="name">{{ s.name }}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="bf__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if has_btn -%}<a class="button bf__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}
</div>{%- endif -%}
{%- if has_items -%}<ul class="bf__items">{%- for product in s.items -%}<li${MO.item}><a class="bf__item" href="{{ product.url }}">{%- if product.featured_image -%}<img src="{{ product.featured_image | image_url }}" alt="{{ product.featured_image.alt }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 18vw, 30vw">{%- endif -%}<span class="bf__title">{{ product.title }}</span></a></li>{%- endfor -%}</ul>{%- endif -%}
</div></div>
</section>
{%- endif -%}`;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const PAPER = "var(--sf-paper, #fff)";

const CSS = `${BASE_CSS}
.bf { box-sizing: border-box; background: ${PAPER}; color: var(--sf-ink); }
.bf *, .bf *::before, .bf *::after { box-sizing: border-box; }
.bf__wrap { padding-block: clamp(28px, 4vw, 64px); }
.bf__panel { --bf-ink: var(--sf-ink); --bf-muted: var(--sf-muted); display: grid; gap: clamp(20px, 3vw, 40px); align-items: center; padding: clamp(20px, 3.4vw, 44px); border-radius: calc(var(--sf-radius, 8px) + 20px); background: ${SHELF}; color: var(--bf-ink); }
.bf--tone-brand .bf__panel { --bf-ink: var(--sf-brand-ink); --bf-muted: color-mix(in srgb, var(--sf-brand-ink) 80%, transparent); background: var(--sf-brand); }
.bf--tone-page .bf__panel { border: 1px solid color-mix(in srgb, var(--sf-ink) 12%, transparent); background: ${PAPER}; }
.bf__copy { display: flex; flex-direction: column; align-items: flex-start; gap: 14px; min-inline-size: 0; }
.bf__name { color: inherit; font-size: clamp(34px, 4.4vw, 64px); font-weight: 800; line-height: 1.1; }
.bf__name--quiet { font-size: clamp(20px, 1.8vw, 26px); font-weight: 600; }
.bf__logo { max-inline-size: min(100%, 240px); max-block-size: 96px; inline-size: auto; block-size: auto; object-fit: contain; }
.bf__line { color: var(--bf-muted); font-size: clamp(16px, 1.2vw, 18px); max-inline-size: 32em; }
.bf--tone-brand .bf__btn { background: ${PAPER}; color: var(--sf-ink); }
.bf__btn { transition: filter 0.2s ease; }
.bf__btn:hover { filter: brightness(1.08); }
.bf__items { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: clamp(8px, 1vw, 12px); margin: 0; padding: 0; list-style: none; }
.bf__items li:nth-child(n + 4) { display: none; }
.bf__item { position: relative; display: block; overflow: hidden; aspect-ratio: 3 / 4; border-radius: calc(var(--sf-radius, 8px) + 10px); background: ${PAPER}; color: var(--sf-ink); text-decoration: none; }
.bf__item img { inline-size: 100%; block-size: 100%; object-fit: cover; transition: transform 0.4s ease; }
.bf__item:hover img { transform: scale(1.04); }
.bf__title { position: absolute; inset-inline: 8px; inset-block-end: 8px; padding: 6px 10px; overflow: hidden; border-radius: 999px; background: ${PAPER}; font-size: 13px; font-weight: 600; white-space: nowrap; text-overflow: ellipsis; }
@media (min-width: 900px) {
  .bf--items .bf__panel { grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); }
  .bf--items.bf--media-start .bf__panel { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); }
  .bf--media-start .bf__items { order: -1; }
}
@media (prefers-reduced-motion: reduce) {
  .bf__btn, .bf__item img { transition: none; }
  .bf__item:hover img { transform: none; }
}`;

const TEXT = (id: string, ar: string, en: string) => ({ id, type: "text", label: bi(ar, en), default: bi("", "") });

export function brandFeature(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("علامة تجارية مميزة", "Featured brand"),
      settings: [
        choice("tone", ["لون اللوحة", "Panel colour"], [["shelf", "لون هادئ", "Soft"], ["brand", "لون المتجر", "Brand colour"], ["page", "لون الصفحة بإطار", "Page with a border"]]),
        choice("media_side", ["مكان المنتجات", "Products side"], [["end", "بعد النص", "After the text"], ["start", "قبل النص", "Before the text"]]),
        TEXT("name", "اسم العلامة التجارية", "Brand name"),
        { id: "logo", type: "image_picker", label: bi("الشعار", "Logo") },
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        TEXT("button", "نص الزر", "Button text"),
        { id: "link", type: "url", label: bi("رابط الزر", "Button link") },
        { id: "items", type: "product_list", label: bi("منتجات العلامة التجارية (حتى ٣)", "The brand's products (up to 3)"), limit: 3, default: { source: "newest", limit: 3 } },
      ],
    },
  };
}
