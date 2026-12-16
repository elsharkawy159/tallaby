/**
 * Siyyan's "the set" (bespoke section, spec §3.2): a matching set and its two
 * pieces. A boutique of co-ords sells the set whole and, often, each piece on
 * its own; this section shows that in one look: the set laid flat in a large
 * photo, then its top and its bottom as two product cards joined by a "+" on
 * the seam between them, then the set's own name, price and button.
 *
 * - `image`: the photo of the whole set (a flat lay or a set on hangers).
 * - `top` and `bottom`: one product each (`product_list`, limit 1; the store
 *   picks them, or a source: by default the newest of the 3rd and the 4th
 *   category). Each card: the product on the site's product stage
 *   (`--sf-stage-*`, so white packshots show whole), a small label on the
 *   photo (`top_label`, `bottom_label`; hidden while empty), the name and the
 *   price. No cart button: the cards open the products (the home's cart
 *   actions belong to its products grid).
 * - `set`: the set itself (one product; by default the newest of the 1st
 *   category): its name and price over the button, which opens it. Without a
 *   set product the button opens `link`; with neither, or an empty `button`,
 *   it hides.
 * - `tone`: the page colour, the soft `shelf` colour or the `brand` band;
 *   `media_side`: the photo at the start or the end on a computer (on a phone
 *   the heading comes first, then the photo, the pieces and the button).
 * Nothing at all without a photo, a piece and a heading. Everything comes
 * from settings; RTL-safe (logical properties, grid areas follow the page's
 * direction), no script.
 */
import type { KitSection } from "../../kit/compose";
import { choice } from "../../kit/snippets/hero-parts";
import { bi } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";

const PRICE = (p: string) => `{{ ${p}.price | money }}{%- if ${p}.on_sale -%} <s>{{ ${p}.compare_at_price | money }}</s>{%- endif -%}`;

/** One piece's card; `join` draws the "+" on its inline-end edge (the seam to the next card). */
const PIECE = (p: "top" | "bottom", join: string) => `{%- if ${p} -%}<a class="cs__piece" href="{{ ${p}.url }}"${MO.item}>
<span class="cs__pic"><span class="cs__frame">{%- if ${p}.featured_image -%}<img src="{{ ${p}.featured_image | image_url }}" alt="{{ ${p}.featured_image.alt }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 22vw, 44vw">{%- endif -%}</span>
{%- if s.${p}_label != blank -%}<span class="cs__label" data-setting="${p}_label">{{ s.${p}_label }}</span>{%- endif -%}${join}</span>
<span class="cs__name">{{ ${p}.title }}</span>
<span class="cs__price">${PRICE(p)}</span>
</a>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign top = nil -%}{%- for p in s.top limit: 1 -%}{%- assign top = p -%}{%- endfor -%}
{%- assign bottom = nil -%}{%- for p in s.bottom limit: 1 -%}{%- assign bottom = p -%}{%- endfor -%}
{%- assign set = nil -%}{%- for p in s.set limit: 1 -%}{%- assign set = p -%}{%- endfor -%}
{%- assign href = s.link -%}{%- if set -%}{%- assign href = set.url -%}{%- endif -%}
{%- assign has_btn = false -%}{%- if s.button != blank and href != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- if s.image != blank or top or bottom or s.heading != blank -%}
<section class="cs cs--tone-{{ s.tone }} cs--media-{{ s.media_side }}{% if s.image == blank %} cs--noimg{% endif %}" dir="{{ shop.dir }}">
<div class="wrap cs__wrap">
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}<div class="cs__head">
{%- if s.eyebrow != blank -%}<p class="cs__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="cs__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="cs__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>{%- endif -%}
{%- if s.image != blank -%}<figure class="cs__photo"${MO.media}${MO.frame}><img data-setting="image" src="{{ s.image | image_url }}" alt="{{ s.image_alt }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 44vw, 100vw"${MO.scroll}></figure>{%- endif -%}
{%- if top or bottom -%}<div class="cs__pieces">
${PIECE("top", `{%- if bottom -%}<span class="cs__join" aria-hidden="true"></span>{%- endif -%}`)}
${PIECE("bottom", "")}
</div>{%- endif -%}
{%- if set or has_btn -%}<div class="cs__foot"${MO.text}>
{%- if set -%}<p class="cs__set"><span class="cs__set-name">{{ set.title }}</span><span class="cs__set-price">${PRICE("set")}</span></p>{%- endif -%}
{%- if has_btn -%}<a class="button cs__btn" href="{{ href }}" data-setting="button">{{ s.button }}</a>{%- endif -%}
</div>{%- endif -%}
</div>
</section>
{%- endif -%}`;

/** The pieces' gap: the "+" sits in its middle. */
const GAP = "clamp(28px, 4vw, 56px)";
const JOIN = 40;

const CSS = `${BASE_CSS}
.cs { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.cs *, .cs *::before, .cs *::after { box-sizing: border-box; }
.cs--tone-shelf { background: var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff))); }
.cs--tone-brand { background: var(--sf-brand); color: var(--sf-brand-ink); }
.cs--tone-brand .cs__title { color: inherit; }
.cs__wrap { display: grid; grid-template-columns: minmax(0, 1fr); grid-template-areas: "head" "photo" "pieces" "foot"; gap: clamp(22px, 3vw, 36px); }
.cs__head { grid-area: head; display: grid; gap: 10px; justify-items: start; }
.cs__eyebrow { font-size: 15px; font-weight: 600; color: var(--sf-muted); }
.cs__title { max-inline-size: 16ch; font-size: clamp(30px, 4vw, 60px); font-weight: 700; line-height: 1.15; }
.cs__line { max-inline-size: 34em; color: var(--sf-muted); }
.cs--tone-brand .cs__eyebrow, .cs--tone-brand .cs__line { color: inherit; opacity: 0.88; }
.cs__photo { grid-area: photo; position: relative; margin: 0; overflow: hidden; aspect-ratio: 4 / 5; border-radius: var(--sf-radius); background: color-mix(in srgb, var(--sf-ink) 7%, transparent); }
.cs__photo img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.cs__pieces { grid-area: pieces; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: ${GAP}; align-items: start; }
.cs__piece { display: flex; flex-direction: column; gap: 4px; min-inline-size: 0; color: inherit; text-decoration: none; }
.cs__pic { position: relative; display: block; margin-block-end: 10px; }
.cs__frame { display: block; overflow: hidden; aspect-ratio: var(--sf-stage-ratio, 1 / 1); border-radius: var(--sf-radius); background: var(--sf-stage-bg, #fff); box-shadow: 0 0 0 1px color-mix(in srgb, var(--sf-ink) 10%, transparent); }
.cs__frame img { inline-size: 100%; block-size: 100%; object-fit: var(--sf-stage-fit, cover); padding: var(--sf-stage-pad, 0px); transition: transform 0.5s ease; }
.cs__piece:hover .cs__frame img { transform: scale(1.03); }
.cs__label { position: absolute; inset-block-start: 10px; inset-inline-start: 10px; max-inline-size: calc(100% - 20px); padding: 3px 10px; border-radius: 999px; background: var(--sf-paper, #fff); color: var(--sf-ink); font-size: 13px; font-weight: 600; line-height: 1.5; overflow-wrap: anywhere; }
.cs__join { position: absolute; z-index: 1; inset-block-start: calc(50% - ${JOIN / 2}px); inset-inline-end: calc((${GAP}) / -2 - ${JOIN / 2}px); inline-size: ${JOIN}px; block-size: ${JOIN}px; border-radius: 50%;
  background: linear-gradient(var(--sf-brand-ink), var(--sf-brand-ink)) center / 14px 2px no-repeat, linear-gradient(var(--sf-brand-ink), var(--sf-brand-ink)) center / 2px 14px no-repeat, var(--sf-brand);
  box-shadow: 0 0 0 4px var(--sf-paper, #fff); }
.cs--tone-shelf .cs__join { box-shadow: 0 0 0 4px var(--sf-shelf, var(--sf-paper, #fff)); }
.cs--tone-brand .cs__join { background: linear-gradient(var(--sf-brand), var(--sf-brand)) center / 14px 2px no-repeat, linear-gradient(var(--sf-brand), var(--sf-brand)) center / 2px 14px no-repeat, var(--sf-brand-ink); box-shadow: 0 0 0 4px var(--sf-brand); }
.cs__name { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; font-size: clamp(15px, 1.3vw, 18px); font-weight: 600; line-height: 1.5; }
.cs__piece:hover .cs__name { text-decoration: underline; text-underline-offset: 0.22em; }
.cs__price, .cs__set-price { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; font-weight: 600; font-variant-numeric: tabular-nums; }
.cs__price s, .cs__set-price s { font-weight: 400; opacity: 0.75; }
.cs__foot { grid-area: foot; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px 24px; padding-block-start: 20px; border-block-start: 1px solid color-mix(in srgb, currentColor 22%, transparent); }
.cs__set { display: grid; gap: 2px; min-inline-size: 0; }
.cs__set-name { font-size: clamp(17px, 1.5vw, 21px); font-weight: 700; line-height: 1.4; overflow-wrap: anywhere; }
.cs__btn:hover { filter: brightness(1.08); }
.cs--tone-brand .cs__btn { background: var(--sf-brand-ink); color: var(--sf-brand); }
.cs--tone-brand a:focus-visible { outline-color: currentColor; }
@media (min-width: 900px) {
  .cs__wrap { grid-template-columns: minmax(0, 5fr) minmax(0, 6fr); grid-template-rows: auto auto 1fr; grid-template-areas: "photo head" "photo pieces" "photo foot"; column-gap: clamp(40px, 5vw, 88px); align-items: start; }
  .cs--media-end .cs__wrap { grid-template-columns: minmax(0, 6fr) minmax(0, 5fr); grid-template-areas: "head photo" "pieces photo" "foot photo"; }
  .cs--noimg .cs__wrap { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto; grid-template-areas: "head" "pieces" "foot"; }
  .cs__head { padding-block-start: clamp(8px, 2vw, 32px); }
  .cs__foot { align-self: start; }
}
@media (prefers-reduced-motion: reduce) { .cs__frame img { transition: none; } .cs__piece:hover .cs__frame img { transform: none; } }`;

const pieceList = (id: string, ar: string, en: string, index: number) => ({
  id,
  type: "product_list",
  label: bi(ar, en),
  limit: 1,
  default: { source: "category", category_index: index, limit: 1 },
});

export function theSet(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    motion: { scroll: ["parallax"] },
    schema: {
      name: bi("الطقم وقطعه", "The set and its pieces"),
      settings: [
        { id: "eyebrow", type: "text", label: bi("سطر صغير فوق العنوان", "Small line over the heading"), default: bi("", "") },
        { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("الطقم وقطعه", "The set and its pieces") },
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        { id: "image", type: "image_picker", label: bi("صورة الطقم كاملًا", "Photo of the whole set") },
        { id: "image_alt", type: "text", label: bi("وصف الصورة", "Image description"), default: bi("", "") },
        pieceList("top", "القطعة العلوية (منتج)", "The top (a product)", 3),
        { id: "top_label", type: "text", label: bi("كلمة على صورة القطعة العلوية", "Label on the top's photo"), default: bi("القطعة العلوية", "The top") },
        pieceList("bottom", "القطعة السفلية (منتج)", "The bottom (a product)", 4),
        { id: "bottom_label", type: "text", label: bi("كلمة على صورة القطعة السفلية", "Label on the bottom's photo"), default: bi("القطعة السفلية", "The bottom") },
        pieceList("set", "الطقم (منتج)", "The set (a product)", 1),
        { id: "button", type: "text", label: bi("نص الزر", "Button text"), default: bi("تسوّق الطقم", "Shop the set") },
        { id: "link", type: "url", label: bi("رابط الزر بدون منتج للطقم", "Button link when no set product is chosen") },
        choice("tone", ["اللون", "Colour"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"], ["brand", "لون المتجر", "Brand colour"]]),
        choice("media_side", ["مكان الصورة على الكمبيوتر", "Photo side on a computer"], [["start", "في البداية", "At the start"], ["end", "في النهاية", "At the end"]]),
      ],
    },
  };
}
