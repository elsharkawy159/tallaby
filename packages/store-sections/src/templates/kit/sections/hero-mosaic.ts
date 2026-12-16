/**
 * Hero, mosaic: several photos, or the featured product, with the message.
 * The `layout` setting picks one of four compositions:
 *
 * - `ticket`: a big photo with a paper ticket (number, eyebrow, heading,
 *   button) on its bottom start corner, and up to two `tile` campaigns beside
 *   it (in a row under it on a phone).
 * - `collage`: the words in the first column with the third photo under them,
 *   the main photo in the middle and the second photo, lower, at the end;
 *   every photo with a numbered caption (`numbered`).
 * - `bento`: tiles: the message, a tall photo, the featured product
 *   (`product`) and a note on the brand colour (`note_value`, `note_line`).
 * - `word`: a giant faint word stacked above the featured product's photo,
 *   then its name (the page's `h1`), price and buy button.
 *   Nothing at all without a product.
 *
 * The main photo is `image`; `tile` blocks (up to 3) are the other photos.
 * Every part hides when its setting is empty.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";
import { productCardSettings } from "../snippets/product-card";

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const RADIUS = "max(16px, calc(var(--sf-radius) * 2))";

const FLAGS = `{%- assign s = section.settings -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- assign has_msg = false -%}{%- if s.eyebrow != blank or s.heading != blank or s.line != blank or has_btn -%}{%- assign has_msg = true -%}{%- endif -%}
{%- assign n_tile = 0 -%}{%- for b in section.blocks -%}{%- if b.type == "tile" and b.settings.image != blank -%}{%- assign n_tile = n_tile | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- assign product = nil -%}{%- for p in s.product limit: 1 -%}{%- assign product = p -%}{%- endfor -%}`;

/** "01", "02"... before a caption, when `numbered`. */
const num = (n: string) => `{%- if s.numbered -%}<span class="hm__no">{% if ${n} < 10 %}0{% endif %}{{ ${n} }}</span>{%- endif -%}`;

const MAIN_IMG = (sizes: string) => `<img class="hm__img" data-setting="image" src="{{ s.image | image_url }}" alt="{{ s.image_alt }}" loading="eager" decoding="async" sizes="${sizes}">`;

/** The message: eyebrow, heading (the `h1`), line and button, each only when set. */
const MESSAGE = (eyebrowClass: string) => `{%- if s.eyebrow != blank -%}<p class="${eyebrowClass}" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h1 class="hm__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>{%- endif -%}
{%- if s.line != blank -%}<p class="hm__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if has_btn -%}<a class="button hm__btn" href="{{ s.link }}" data-setting="button"${MO.text}>{{ s.button }}</a>{%- endif -%}`;

/** One tile photo with its caption; `cls` adds a class, `sizes` its width. `k` counts the tiles drawn (from 2: the main photo is 1). */
const TILE = (cls: string, sizes: string) => `{%- assign k = k | plus: 1 -%}
{%- if b.settings.link != blank -%}<a class="hm__tile ${cls} hm__tile--{{ k }}" href="{{ b.settings.link }}"${MO.item}>{%- else -%}<figure class="hm__tile ${cls} hm__tile--{{ k }}"${MO.item}>{%- endif -%}
<span class="hm__pic"><img class="hm__img" data-setting="{{ b.id }}.image" src="{{ b.settings.image | image_url }}" alt="{{ b.settings.image_alt }}" loading="lazy" decoding="async" sizes="${sizes}"></span>
{%- if b.settings.caption != blank or s.numbered -%}<span class="hm__cap">${num("k")}{%- if b.settings.caption != blank -%}<span data-setting="{{ b.id }}.caption">{{ b.settings.caption }}</span>{%- endif -%}</span>{%- endif -%}
{%- if b.settings.link != blank -%}</a>{%- else -%}</figure>{%- endif -%}`;

const TILES = (cls: string, sizes: string) => `{%- assign k = 1 -%}{%- for b in section.blocks -%}{%- if b.type == "tile" and b.settings.image != blank -%}${TILE(cls, sizes)}{%- endif -%}{%- endfor -%}`;

const TICKET = `{%- if s.image != blank or has_msg -%}
<section class="hm hm--ticket{% if n_tile > 0 %} hm--sides{% endif %}{% if s.image == blank %} hm--nophoto{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}"><div class="hm__wrap">
<div class="hm__main"${MO.media}>{%- if s.image != blank -%}<span class="hm__pic">${MAIN_IMG("(min-width: 900px) 66vw, 100vw")}</span>{%- endif -%}
{%- if has_msg -%}<div class="hm__ticket">{%- if s.numbered -%}<span class="hm__no hm__no--big">01</span>{%- endif -%}${MESSAGE("hm__badge")}</div>{%- endif -%}
</div>
{%- if n_tile > 0 -%}<div class="hm__side">${TILES("hm__tile--wide", "(min-width: 900px) 30vw, 50vw")}</div>{%- endif -%}
</div></section>
{%- endif -%}`;

const COLLAGE = `{%- if s.image != blank or has_msg -%}
<section class="hm hm--collage" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}"><div class="hm__wrap">
{%- if has_msg -%}<div class="hm__copy">${MESSAGE("hm__badge")}</div>{%- endif -%}
{%- if s.image != blank -%}<figure class="hm__tile hm__tile--1"${MO.item}><span class="hm__pic">${MAIN_IMG("(min-width: 900px) 33vw, 100vw")}</span>
{%- if s.caption != blank or s.numbered -%}<span class="hm__cap">{%- if s.numbered -%}<span class="hm__no">01</span>{%- endif -%}{%- if s.caption != blank -%}<span data-setting="caption">{{ s.caption }}</span>{%- endif -%}</span>{%- endif -%}</figure>{%- endif -%}
${TILES("", "(min-width: 900px) 33vw, 100vw")}
</div></section>
{%- endif -%}`;

const PRODUCT_TILE = `{%- if product -%}<a class="hm__cell hm__product" href="{{ product.url }}"${MO.item}>
{%- if product.featured_image -%}<span class="hm__pic"><img class="hm__img" src="{{ product.featured_image | image_url }}" alt="{{ product.featured_image.alt }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 25vw, 50vw"></span>{%- endif -%}
<span class="hm__name">{{ product.title }}</span>
<span class="hm__price">{{ product.price | money }}{%- if product.on_sale -%} <s>{{ product.compare_at_price | money }}</s>{%- endif -%}</span>
</a>{%- endif -%}`;

const BENTO = `{%- if has_msg or s.image != blank or product -%}
<section class="hm hm--bento{% if s.image == blank %} hm--nophoto{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}"><div class="hm__wrap">
{%- if has_msg -%}<div class="hm__cell hm__msg">${MESSAGE("hm__dot")}</div>{%- endif -%}
{%- if s.image != blank -%}<span class="hm__cell hm__photo hm__pic"${MO.media}>${MAIN_IMG("(min-width: 900px) 25vw, 100vw")}</span>{%- endif -%}
{%- if product or s.note_value != blank -%}<div class="hm__aside">${PRODUCT_TILE}
{%- if s.note_value != blank -%}<div class="hm__cell hm__note"${MO.item}><b data-setting="note_value">{{ s.note_value }}</b>{%- if s.note_line != blank -%}<span data-setting="note_line">{{ s.note_line }}</span>{%- endif -%}</div>{%- endif -%}
</div>{%- endif -%}
</div></section>
{%- endif -%}`;

const WORD = `{%- if product -%}
<section class="hm hm--word" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}"><div class="hm__wrap">
<div class="hm__stage"${MO.media}>{%- if s.word != blank -%}<span class="hm__word" aria-hidden="true" data-setting="word">{{ s.word }}</span>{%- endif -%}
{%- if product.featured_image -%}<a class="hm__frame" href="{{ product.url }}"><img class="hm__img" src="{{ product.featured_image | image_url }}" alt="{{ product.featured_image.alt }}" loading="eager" decoding="async" sizes="(min-width: 1180px) 1080px, 100vw"></a>{%- endif -%}
</div>
<div class="hm__buy"${MO.text}><h1 class="hm__name"><a href="{{ product.url }}">{{ product.title }}</a></h1>
<p class="hm__price">{{ product.price | money }}{%- if product.on_sale -%} <s>{{ product.compare_at_price | money }}</s>{%- endif -%}</p>
{%- if product.available == false -%}{%- if s.sold != blank -%}<span class="hm__sold" data-setting="sold">{{ s.sold }}</span>{%- endif -%}
{%- elsif product.has_options -%}{%- if s.choose != blank -%}<a class="button hm__btn" href="{{ product.url }}" data-setting="choose">{{ s.choose }}</a>{%- endif -%}
{%- elsif s.add != blank -%}<a class="button hm__btn" href="{{ product.url }}" data-tl-action="add-to-cart" data-tl-product="{{ product.id }}" data-setting="add">{{ s.add }}</a>{%- endif -%}
</div>
</div></section>
{%- endif -%}`;

const MARKUP = `${FLAGS}
{%- case s.layout -%}
{%- when "collage" -%}
${COLLAGE}
{%- when "bento" -%}
${BENTO}
{%- when "word" -%}
${WORD}
{%- else -%}
${TICKET}
{%- endcase -%}`;

const CSS = `${BASE_CSS}
.hm { box-sizing: border-box; position: relative; overflow: hidden; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.hm *, .hm *::before, .hm *::after { box-sizing: border-box; }
.hm__wrap { max-inline-size: var(--sf-max-width); margin-inline: auto; padding-block: clamp(16px, 2.4vw, 32px) clamp(28px, 4vw, 56px); padding-inline: clamp(16px, 4vw, 64px); }
.hm__pic { display: block; overflow: hidden; border-radius: ${RADIUS}; background: ${SHELF}; }
.hm__img { inline-size: 100%; block-size: 100%; object-fit: cover; transition: transform 0.6s ease; }
a:hover > .hm__pic .hm__img, a.hm__frame:hover .hm__img { transform: scale(1.03); }
.hm__title { font-size: clamp(30px, 4vw, 60px); font-weight: 800; line-height: 1.2; }
.hm__line { max-inline-size: 32em; font-size: clamp(16px, 1.3vw, 19px); color: var(--sf-muted); }
.hm__btn { margin-block-start: 4px; }
.hm__btn:hover { filter: brightness(1.08); }
.hm__badge { align-self: flex-start; padding: 5px 12px; border-radius: 999px; background: color-mix(in srgb, var(--sf-brand) 12%, transparent); color: var(--sf-brand); font-size: 13px; font-weight: 600; }
.hm__dot { display: inline-flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; color: var(--sf-muted); }
.hm__dot::before { content: ""; inline-size: 8px; aspect-ratio: 1; border-radius: 50%; background: var(--sf-brand); }
.hm__no { font-weight: 800; color: var(--sf-brand); font-variant-numeric: tabular-nums; }
.hm__no--big { font-size: 18px; }
.hm__tile { display: flex; flex-direction: column; gap: 10px; min-inline-size: 0; margin: 0; color: inherit; text-decoration: none; }
.hm__cap { display: flex; align-items: baseline; gap: 8px; font-size: 15px; color: var(--sf-muted); }
a.hm__tile .hm__cap { font-weight: 600; color: var(--sf-ink); }
a.hm__tile:hover .hm__cap span:last-child { text-decoration: underline; text-underline-offset: 0.22em; }
.hm--ticket .hm__wrap { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
.hm__main { position: relative; display: flex; flex-direction: column; justify-content: flex-end; min-block-size: 360px; aspect-ratio: 4 / 5; }
.hm--nophoto .hm__main { aspect-ratio: auto; min-block-size: 0; }
.hm--ticket .hm__main > .hm__pic { position: absolute; inset: 0; }
.hm__ticket { position: relative; z-index: 1; display: flex; flex-direction: column; align-items: flex-start; gap: 10px; margin: 12px; padding: 16px; border-radius: 20px; background: var(--sf-paper, #fff); box-shadow: 0 14px 36px rgb(0 0 0 / 0.14); }
.hm__ticket .hm__title { font-size: clamp(26px, 3vw, 44px); }
.hm--nophoto .hm__ticket { margin: 0; box-shadow: none; background: ${SHELF}; }
.hm__side { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.hm__tile--wide .hm__pic { aspect-ratio: 4 / 3; }
.hm--collage .hm__wrap { display: grid; grid-template-columns: minmax(0, 1fr); gap: 24px; }
.hm__copy { display: flex; flex-direction: column; align-items: flex-start; gap: 16px; }
.hm--collage .hm__tile--1 .hm__pic { aspect-ratio: 4 / 5; }
.hm--collage .hm__tile--2 .hm__pic { aspect-ratio: 1; }
.hm--collage .hm__tile--3 .hm__pic { aspect-ratio: 4 / 3; }
.hm--collage .hm__tile--4 { display: none; }
.hm--bento .hm__wrap { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.hm__cell { min-inline-size: 0; border-radius: ${RADIUS}; }
.hm__msg { grid-column: 1 / -1; display: flex; flex-direction: column; align-items: flex-start; justify-content: flex-end; gap: 16px; padding: 28px 20px; background: ${SHELF}; }
.hm__msg .hm__title { max-inline-size: 12em; }
.hm__photo { grid-column: 1 / -1; aspect-ratio: 4 / 3; }
.hm__aside { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; }
.hm__product { display: flex; flex-direction: column; gap: 8px; padding: 14px; background: ${SHELF}; color: inherit; text-decoration: none; }
.hm__product .hm__pic { aspect-ratio: 4 / 3; border-radius: 14px; background: var(--sf-paper, #fff); }
.hm__product .hm__name { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; font-size: 15px; font-weight: 600; line-height: 1.45; }
.hm__product:hover .hm__name { text-decoration: underline; text-underline-offset: 0.22em; }
.hm__price { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; margin: 0; font-weight: 700; }
.hm__price s { font-weight: 400; color: var(--sf-muted); }
.hm__note { display: flex; flex-direction: column; justify-content: flex-end; gap: 6px; padding: 20px; background: var(--sf-brand); color: var(--sf-brand-ink); }
.hm__note b { font-family: var(--sf-font-heading); font-size: clamp(22px, 2.2vw, 30px); font-weight: 800; line-height: 1.25; }
.hm__note span { font-size: 14px; opacity: 0.86; }
.hm--word { background: ${SHELF}; }
.hm__stage { position: relative; display: grid; justify-items: center; padding-block: 24px; }
/* In the flow, stacked above the photo: placed behind it, or overlapped by a third of its height, the word was mostly covered. */
.hm__word { position: relative; z-index: 0; display: block; inline-size: 100%; margin-block-end: 0; overflow: hidden; font-family: var(--sf-font-heading); font-size: clamp(88px, 22vw, 300px); font-weight: 800; line-height: 1.1; white-space: nowrap; text-align: center; color: var(--sf-brand); opacity: 0.26; pointer-events: none; user-select: none; }
.hm[dir="ltr"] .hm__word { letter-spacing: -0.02em; }
.hm__frame { position: relative; z-index: 1; display: block; inline-size: min(100%, 1080px); aspect-ratio: 4 / 3; overflow: hidden; border-radius: ${RADIUS}; background: var(--sf-paper, #fff); box-shadow: 0 18px 48px rgb(0 0 0 / 0.12); }
.hm__buy { display: flex; flex-direction: column; align-items: stretch; gap: 14px; padding-block-start: 24px; border-block-start: 1px solid var(--sf-line, color-mix(in srgb, var(--sf-ink) 16%, transparent)); }
.hm__buy .hm__name { font-size: clamp(24px, 2.6vw, 36px); font-weight: 700; }
.hm__buy .hm__name a { text-decoration: none; }
.hm__buy .hm__price { font-size: 20px; }
.hm__sold { font-weight: 600; color: var(--sf-muted); }
@media (min-width: 640px) {
  .hm__main { aspect-ratio: 4 / 3; }
  .hm__ticket { position: absolute; inset-block-end: 24px; inset-inline-start: 24px; max-inline-size: 26rem; margin: 0; padding: 24px; }
  .hm--nophoto .hm__ticket { position: relative; inset: auto; }
}
@media (min-width: 768px) {
  .hm__stage { padding-block: 40px 24px; }
  .hm__frame { aspect-ratio: 16 / 9; }
  .hm__buy { flex-direction: row; align-items: center; justify-content: space-between; gap: 24px; }
  .hm__buy .hm__name { flex: 1; }
}
@media (min-width: 900px) {
  .hm--ticket.hm--sides .hm__wrap { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 20px; }
  .hm__main { aspect-ratio: auto; min-block-size: 460px; }
  .hm--nophoto .hm__main { min-block-size: 0; }
  .hm__side { grid-template-columns: minmax(0, 1fr); gap: 20px; align-content: start; }
  .hm--collage .hm__wrap { grid-template-columns: repeat(3, minmax(0, 1fr)); grid-template-areas: "copy one two" "three one two"; align-items: start; gap: 24px 32px; }
  .hm--collage .hm__copy { grid-area: copy; }
  .hm--collage .hm__tile--1 { grid-area: one; }
  .hm--collage .hm__tile--2 { grid-area: two; margin-block-start: 120px; }
  .hm--collage .hm__tile--3 { grid-area: three; margin-block-start: 8px; }
  .hm--bento .hm__wrap { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .hm__msg { grid-column: span 2; padding: 48px; }
  .hm__photo { grid-column: span 1; aspect-ratio: auto; min-block-size: 420px; }
  .hm__aside { grid-column: span 1; grid-template-columns: minmax(0, 1fr); }
  .hm__msg:only-child, .hm--nophoto .hm__msg { grid-column: span 3; }
}
@media (prefers-reduced-motion: reduce) { .hm__img { transition: none; } a:hover > .hm__pic .hm__img, a.hm__frame:hover .hm__img { transform: none; } }`;

export function heroMosaic(): KitSection {
  return {
    // A hero keeps its own height: it takes the background only.
    style: { space: false, width: false },
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("هيرو بمربعات وصور", "Hero, mosaic"),
      settings: [
        choice("layout", ["التخطيط", "Layout"], [
          ["ticket", "صورة كبيرة وبطاقة", "Big photo with a ticket"],
          ["collage", "ثلاث صور بتعليقات", "Three captioned photos"],
          ["bento", "مربعات ومنتج", "Tiles with a product"],
          ["word", "كلمة كبيرة خلف منتج", "Big word behind a product"],
        ]),
        { id: "eyebrow", type: "text", label: bi("سطر صغير فوق العنوان", "Small line above the heading"), default: bi("", "") },
        { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("اكتشف مجموعتنا الجديدة", "Discover the new collection") },
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        { id: "button", type: "text", label: bi("نص الزر", "Button text"), default: bi("تسوّق الآن", "Shop now") },
        { id: "link", type: "url", label: bi("رابط الزر", "Button link") },
        { id: "image", type: "image_picker", label: bi("الصورة الرئيسية", "Main photo") },
        { id: "image_alt", type: "text", label: bi("وصف الصورة", "Image description"), default: bi("", "") },
        { id: "caption", type: "text", label: bi("تعليق الصورة الرئيسية", "Main photo caption"), default: bi("", "") },
        { id: "numbered", type: "checkbox", label: bi("أرقام قبل التعليقات", "Numbers before captions"), default: true },
        { id: "word", type: "text", label: bi("الكلمة الكبيرة", "Big word"), default: bi("جديد", "NEW") },
        { id: "product", type: "product_list", label: bi("المنتج المميز", "Featured product"), limit: 1, default: { source: "featured", limit: 1 } },
        ...productCardSettings().filter((def) => def.id !== "actions"),
        { id: "note_value", type: "text", label: bi("المربع الملون: العنوان", "Coloured tile: title"), default: bi("", "") },
        { id: "note_line", type: "text", label: bi("المربع الملون: السطر", "Coloured tile: line"), default: bi("", "") },
      ],
      blocks: [
        {
          type: "tile", name: bi("صورة", "Photo"),
          settings: [
            { id: "image", type: "image_picker", label: bi("الصورة", "Image") },
            { id: "image_alt", type: "text", label: bi("وصف الصورة", "Image description"), default: bi("", "") },
            { id: "caption", type: "text", label: bi("التعليق", "Caption"), default: bi("", "") },
            { id: "link", type: "url", label: bi("الرابط", "Link") },
          ],
        },
      ],
      max_blocks: 3,
    },
  };
}
