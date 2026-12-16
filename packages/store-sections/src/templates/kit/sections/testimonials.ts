/**
 * Testimonials: customer reviews the seller writes, one `review` block each
 * (Liquid has no store reviews to read). A review with no quote and no media
 * is skipped; with none left the section draws nothing. Every number it shows
 * (the average, the count, the bars) is worked out from the reviews shown,
 * never typed, and nothing is drawn for them without reviews.
 *
 * - `layout`: `grid` (cards in `columns`), `ruled` (hairline cells, no card),
 *   `wall` (the middle column set lower, every other card tinted), `quote`
 *   (the first review large and centred; `others` draws the rest as initials)
 *   or `bento` (the summary tile, the first review wide, the rest beside).
 * - `card`: `paper`, `bordered` or `tinted`. `tone`: the band, `page`,
 *   `shelf` or `brand` (cards stay paper on the brand colour).
 * - `media`: `none`, `photo` (photo on top with a rating chip), `photo-side`
 *   (photo beside the quote, the name on a dark strip), `product-chip` (the
 *   product at the top), `product-row` (the product at the foot) or `video`
 *   (a 9:16 clip; its photo is the poster). A review's product is the picked
 *   `product` (its photo, name, price and link) or else `product_title`,
 *   `image` and `link`; a price is only ever the picked product's own.
 * - `summary`: `none`, `inline` (under the heading), `column` (a start column
 *   with the average, count, five bars and the button) or `tile` (a brand tile).
 * - `verified_text` is empty by default: the store can't prove a typed quote.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const PAPER = "var(--sf-paper, #fff)";
const LINE = "color-mix(in srgb, var(--sf-ink) 12%, transparent)";
const STAR = "var(--sf-accent, var(--sf-brand))";
const RADIUS = "calc(var(--sf-radius, 8px) + 8px)";

const STAR_SVG = (cls: string) => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5Z"/></svg>`;
const CHECK_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
const QUOTE_SVG = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 30c0-8 4-14 12-17l1.6 3C17 18 15 21 15 24h5v12H8V30Zm20 0c0-8 4-14 12-17l1.6 3C37 18 35 21 35 24h5v12H28V30Z"/></svg>`;

/** Five stars for the Liquid number `v`, the ones above it faint. */
const stars = (v: string) =>
  `<span class="ts__stars" role="img" aria-label="${tr(`التقييم {{ ${v} | format_number }} من ٥`, `Rated {{ ${v} }} out of 5`)}">{%- for k in (1..5) -%}${STAR_SVG(`ts__star{% if k > ${v} %} ts__star--off{% endif %}`)}{%- endfor -%}</span>`;

/** A review is drawn when it has a quote, or media this layout shows. Sets `d` and `r`. */
const DRAWN = `{%- assign d = false -%}{%- if b.type == "review" -%}{%- assign r = b.settings -%}{%- if r.quote != blank -%}{%- assign d = true -%}{%- elsif s.media != "none" and r.image != blank -%}{%- assign d = true -%}{%- elsif s.media == "video" and r.video != blank -%}{%- assign d = true -%}{%- endif -%}{%- endif -%}`;

/** The review's rating and product: the picked product wins over the typed name, photo and link. */
const VARS = `{%- assign rt = r.rating | default: 5 -%}
{%- assign p = r.product -%}{%- assign pname = r.product_title -%}{%- assign plink = r.link -%}{%- assign pimg = r.image -%}
{%- if p -%}{%- assign pname = p.title -%}{%- assign plink = p.url -%}{%- if p.featured_image -%}{%- assign pimg = p.featured_image -%}{%- endif -%}{%- endif -%}`;

const COUNT = `{%- assign n = 0 -%}{%- assign sum = 0 -%}{%- assign c1 = 0 -%}{%- assign c2 = 0 -%}{%- assign c3 = 0 -%}{%- assign c4 = 0 -%}{%- assign c5 = 0 -%}
{%- for b in section.blocks -%}${DRAWN}{%- if d -%}{%- assign n = n | plus: 1 -%}{%- assign rt = r.rating | default: 5 -%}{%- assign sum = sum | plus: rt -%}
{%- case rt -%}{%- when 1 -%}{%- assign c1 = c1 | plus: 1 -%}{%- when 2 -%}{%- assign c2 = c2 | plus: 1 -%}{%- when 3 -%}{%- assign c3 = c3 | plus: 1 -%}{%- when 4 -%}{%- assign c4 = c4 | plus: 1 -%}{%- else -%}{%- assign c5 = c5 | plus: 1 -%}{%- endcase -%}
{%- endif -%}{%- endfor -%}
{%- if n > 0 -%}{%- assign avg = sum | times: 1.0 | divided_by: n | round: 1 -%}{%- assign avg_r = avg | round -%}{%- assign n_txt = n | format_number -%}{%- endif -%}`;

const COUNT_TEXT = `{%- if s.count_text != blank -%}<span class="ts__count" data-setting="count_text">{{ s.count_text | replace: "[count]", n_txt }}</span>{%- endif -%}`;
const AVG = (extra = "") => `<span class="ts__avg${extra}">{{ avg | format_number: 1 }}</span>`;

const INLINE = `{%- if s.summary == "inline" -%}<p class="ts__inline">${AVG()}${stars("avg_r")}${COUNT_TEXT}</p>{%- endif -%}`;

const BARS = `<ul class="ts__bars">{%- for k in (1..5) reversed -%}{%- case k -%}{%- when 1 -%}{%- assign c = c1 -%}{%- when 2 -%}{%- assign c = c2 -%}{%- when 3 -%}{%- assign c = c3 -%}{%- when 4 -%}{%- assign c = c4 -%}{%- else -%}{%- assign c = c5 -%}{%- endcase -%}
{%- assign pct = c | times: 100.0 | divided_by: n | round -%}<li class="ts__bar"><span class="ts__bar-k">{{ k | format_number }}${STAR_SVG("ts__bar-star")}</span><span class="ts__track"><span class="ts__fill" style="inline-size: {{ pct }}%"></span></span><span class="ts__bar-c">{{ c | format_number }}</span></li>{%- endfor -%}</ul>`;

const HEAD = `{%- if s.eyebrow != blank or s.heading != blank or s.line != blank or s.summary == "inline" -%}<header class="ts__head">
{%- if s.eyebrow != blank -%}<p class="ts__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="ts__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="ts__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
${INLINE}</header>{%- endif -%}`;

const BUTTON = `{%- if s.button != blank and s.link != blank -%}<p class="ts__more"><a class="button ts__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}</a></p>{%- endif -%}`;

const ASIDE = `<div class="ts__aside">${HEAD}<div class="ts__score">${AVG(" ts__avg--big")}<span class="ts__score-side">${stars("avg_r")}${COUNT_TEXT}</span></div>${BARS}${BUTTON}</div>`;

const TILE = `<li class="ts__tile"${MO.item}>${AVG(" ts__avg--big")}${stars("avg_r")}${COUNT_TEXT}</li>`;

const PERSON = `{%- if r.name != blank or r.place != blank or s.verified_text != blank -%}<figcaption class="ts__who">
{%- if s.show_initials and r.name != blank -%}<span class="ts__avatar" aria-hidden="true" data-setting="{{ b.id }}.name">{{ r.name | slice: 0 }}</span>{%- endif -%}
<span class="ts__id">{%- if r.name != blank -%}<span class="ts__name" data-setting="{{ b.id }}.name">{{ r.name }}</span>{%- endif -%}{%- if r.place != blank -%}<span class="ts__place" data-setting="{{ b.id }}.place">{{ r.place }}</span>{%- endif -%}{%- if s.verified_text != blank -%}<span class="ts__verified" data-setting="verified_text">${CHECK_SVG}{{ s.verified_text }}</span>{%- endif -%}</span>
</figcaption>{%- endif -%}`;

/** The product line of a review: the picked product, or else the typed name (`product_title`). */
const PNAME_MARK = `data-setting="{{ b.id }}.{% if p %}product{% else %}product_title{% endif %}"`;
/** The product a review is about: a thumbnail and its name (`top` above the card, `row` at its foot). */
const PRODUCT = (where: "top" | "row") => `{%- if pname != blank -%}{%- if plink != blank -%}<a class="ts__prod ts__prod--${where}" href="{{ plink }}">{%- else -%}<div class="ts__prod ts__prod--${where}">{%- endif -%}
{%- if pimg != blank -%}<img class="ts__prod-img" data-setting="{{ b.id }}.{% if p.featured_image %}product{% else %}image{% endif %}" src="{{ pimg | image_url }}" alt="" loading="lazy" decoding="async" sizes="48px">{%- endif -%}
<span class="ts__prod-text">${where === "row" ? `<span class="ts__prod-label">${tr("عن المنتج", "About")}</span>` : ""}<span class="ts__prod-name" ${PNAME_MARK}>{{ pname }}</span></span>
{%- if p -%}<span class="ts__prod-price">{{ p.price | money }}</span>{%- endif -%}
{%- if plink != blank -%}</a>{%- else -%}</div>{%- endif -%}{%- endif -%}`;

const IMG = (cls: string, sizes: string) => `<img class="${cls}" data-setting="{{ b.id }}.image" src="{{ r.image | image_url }}" alt="{{ r.image_alt }}" loading="lazy" decoding="async" sizes="${sizes}">`;

const MEDIA = `{%- if chip -%}<div class="ts__photo">${IMG("ts__img", "(min-width: 1024px) 25vw, (min-width: 700px) 50vw, 100vw")}{%- if s.show_stars -%}<span class="ts__chip" role="img" aria-label="${tr("التقييم {{ rt | format_number }} من ٥", "Rated {{ rt }} out of 5")}">${STAR_SVG("ts__chip-star")}{{ rt | format_number }}</span>{%- endif -%}</div>
{%- elsif side -%}<div class="ts__side">${IMG("ts__img", "(min-width: 700px) 22vw, 100vw")}{%- if r.name != blank -%}<span class="ts__strip" data-setting="{{ b.id }}.name">{{ r.name }}</span>{%- endif -%}</div>
{%- elsif s.media == "video" -%}{%- if r.video != blank -%}<div class="ts__video">{% store_element 'video', url: r.video, poster: r.image, title: r.name %}</div>{%- elsif r.image != blank -%}<div class="ts__video"><img class="ts__poster" data-setting="{{ b.id }}.image" src="{{ r.image | image_url }}" alt="{{ r.image_alt }}" loading="lazy" decoding="async" sizes="(min-width: 1024px) 25vw, 50vw"></div>{%- endif -%}
{%- elsif s.media == "product-chip" -%}${PRODUCT("top")}{%- endif -%}`;

const CARD = `{%- assign chip = false -%}{%- if s.media == "photo" and r.image != blank -%}{%- assign chip = true -%}{%- endif -%}
{%- assign side = false -%}{%- if s.media == "photo-side" and r.image != blank -%}{%- assign side = true -%}{%- endif -%}
<figure class="ts__card{% if side %} ts__card--side{% endif %}">${MEDIA}<div class="ts__body">
{%- if s.show_stars and chip == false -%}${stars("rt")}{%- endif -%}
{%- if r.quote != blank -%}<blockquote class="ts__quote"><p data-setting="{{ b.id }}.quote">{{ r.quote }}</p></blockquote>{%- endif -%}
{%- if s.media == "photo-side" and pname != blank -%}<p class="ts__pp"><span class="ts__pp-name" ${PNAME_MARK}>{%- if plink != blank -%}<a href="{{ plink }}">{{ pname }}</a>{%- else -%}{{ pname }}{%- endif -%}</span>{%- if p -%}<span class="ts__prod-price">{{ p.price | money }}</span>{%- endif -%}</p>{%- endif -%}
{%- if side == false -%}${PERSON}{%- endif -%}
{%- if s.media == "product-row" -%}${PRODUCT("row")}{%- endif -%}
{%- if s.media == "video" and pname != blank -%}<p class="ts__pname" ${PNAME_MARK}>{%- if plink != blank -%}<a href="{{ plink }}">{{ pname }}</a>{%- else -%}{{ pname }}{%- endif -%}</p>{%- endif -%}
</div></figure>`;

const LIST = `<ul class="ts__list">{%- if s.summary == "tile" -%}${TILE}{%- endif -%}
{%- for b in section.blocks -%}${DRAWN}{%- if d -%}${VARS}<li class="ts__item"${MO.item}>${CARD}</li>{%- endif -%}{%- endfor -%}
</ul>`;

const SPOT = `{%- assign i = 0 -%}{%- for b in section.blocks -%}${DRAWN}{%- if d -%}{%- assign i = i | plus: 1 -%}{%- if i == 1 -%}${VARS}
<figure class="ts__spot"${MO.media}>{%- if s.quote_icon -%}<span class="ts__mark">${QUOTE_SVG}</span>{%- endif -%}
{%- if s.show_stars -%}${stars("rt")}{%- endif -%}
{%- if r.quote != blank -%}<blockquote class="ts__quote ts__quote--big"><p data-setting="{{ b.id }}.quote">{{ r.quote }}</p></blockquote>{%- endif -%}
${PERSON}</figure>{%- endif -%}{%- endif -%}{%- endfor -%}
{%- if s.others == "initials" and n > 1 -%}<ul class="ts__others" aria-label="${tr("آراء أخرى", "More reviews")}">{%- assign i = 0 -%}{%- for b in section.blocks -%}${DRAWN}{%- if d -%}{%- assign i = i | plus: 1 -%}{%- if i > 1 and r.name != blank -%}<li class="ts__avatar" title="{{ r.name }}" data-setting="{{ b.id }}.name">{{ r.name | slice: 0 }}</li>{%- endif -%}{%- endif -%}{%- endfor -%}</ul>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
${COUNT}
{%- if n > 0 -%}
<section class="ts ts--{{ s.layout }} ts--c{{ s.columns }} ts--card-{{ s.card }} ts--m-{{ s.media }} ts--s-{{ s.summary }} ts--tone-{{ s.tone }} ts--align-{{ s.align }} ts--others-{{ s.others }}" dir="{{ shop.dir }}" aria-label="${tr("آراء العملاء", "Customer reviews")}">
<div class="wrap ts__wrap">
{%- if s.summary == "column" -%}${ASIDE}{%- else -%}${HEAD}{%- endif -%}
{%- if s.layout == "quote" -%}${SPOT}{%- else -%}${LIST}{%- endif -%}
{%- if s.summary != "column" -%}${BUTTON}{%- endif -%}
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.ts { box-sizing: border-box; background: ${PAPER}; color: var(--sf-ink); }
.ts *, .ts *::before, .ts *::after { box-sizing: border-box; }
.ts--tone-shelf { background: ${SHELF}; }
.ts--tone-brand { background: var(--sf-brand); }
.ts__wrap { display: grid; gap: clamp(24px, 3vw, 44px); }
.ts__head { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; max-inline-size: 46rem; }
.ts--align-center .ts__head, .ts--quote .ts__head { align-items: center; text-align: center; margin-inline: auto; }
.ts__eyebrow { font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.ts__line { max-inline-size: 36em; color: var(--sf-muted); }
.ts--tone-brand .ts__head, .ts--tone-brand .ts__title, .ts--tone-brand .ts__aside, .ts--tone-brand .ts__aside .ts__title, .ts--tone-brand .ts__spot, .ts--tone-brand .ts__others { color: var(--sf-brand-ink); }
.ts--tone-brand .ts__eyebrow, .ts--tone-brand .ts__line, .ts--tone-brand .ts__count { color: inherit; opacity: 0.85; }
.ts--tone-brand .ts__head .ts__stars, .ts--tone-brand .ts__aside .ts__stars { color: inherit; }
.ts--tone-brand .ts__btn { background: ${PAPER}; color: var(--sf-ink); }
.ts__stars { display: inline-flex; gap: 2px; color: ${STAR}; }
.ts__star { inline-size: 17px; block-size: 17px; fill: currentColor; }
.ts__star--off { opacity: 0.25; }
.ts__inline { display: flex; flex-wrap: wrap; align-items: center; justify-content: inherit; gap: 6px 12px; margin-block-start: 4px; }
.ts--align-center .ts__inline { justify-content: center; }
.ts__avg { font-family: var(--sf-font-heading); font-size: 22px; font-weight: 700; line-height: 1; }
.ts__avg--big { font-size: clamp(52px, 6vw, 88px); }
.ts__count { font-size: 14px; color: var(--sf-muted); }
.ts__more { display: flex; }
.ts--align-center .ts__more, .ts--quote .ts__more { justify-content: center; }
.ts__btn { transition: filter 0.2s ease; }
.ts__btn:hover { filter: brightness(1.08); }
/* The cards */
.ts__list { display: grid; grid-template-columns: minmax(0, 1fr); align-items: stretch; gap: 16px; margin: 0; padding: 0; list-style: none; }
.ts__item { display: flex; min-inline-size: 0; }
.ts__card { display: flex; flex-direction: column; flex: 1; min-inline-size: 0; margin: 0; overflow: hidden; border-radius: ${RADIUS}; background: ${PAPER}; color: var(--sf-ink); }
.ts--tone-page.ts--card-paper .ts__card { background: ${SHELF}; }
.ts--card-bordered .ts__card { border: 1px solid ${LINE}; }
.ts--card-tinted .ts__card { background: ${SHELF}; }
.ts--tone-shelf.ts--card-tinted .ts__card { background: color-mix(in srgb, var(--sf-brand) 7%, ${PAPER}); }
.ts--tone-brand .ts__card { background: ${PAPER}; }
.ts__body { display: flex; flex-direction: column; flex: 1; gap: 14px; padding: clamp(20px, 2.2vw, 28px); }
.ts__quote { margin: 0; }
.ts__quote p { font-size: 16px; line-height: 1.7; }
.ts__who { display: flex; align-items: center; gap: 12px; margin-block-start: auto; }
.ts__avatar { flex: none; display: grid; place-items: center; inline-size: 42px; block-size: 42px; border-radius: 50%; background: var(--sf-brand); color: var(--sf-brand-ink); font-family: var(--sf-font-heading); font-weight: 700; line-height: 1; }
.ts__id { display: flex; flex-direction: column; gap: 2px; min-inline-size: 0; }
.ts__name { font-size: 15px; font-weight: 600; }
.ts__place, .ts__verified { font-size: 13px; color: var(--sf-muted); }
.ts__verified { display: inline-flex; align-items: center; gap: 4px; }
.ts__verified svg { flex: none; inline-size: 14px; block-size: 14px; color: var(--sf-brand); }
/* Products */
.ts__prod { display: flex; align-items: center; gap: 12px; color: inherit; text-decoration: none; font-size: 14px; }
.ts__prod--top { padding-block: 16px 0; padding-inline: clamp(20px, 2.2vw, 28px); }
.ts__prod--row { padding-block-start: 14px; border-block-start: 1px solid ${LINE}; }
.ts__prod-img { flex: none; inline-size: 48px; block-size: 48px; border-radius: 10px; object-fit: cover; background: ${SHELF}; }
.ts__prod-text { display: flex; flex-direction: column; gap: 2px; min-inline-size: 0; }
.ts__prod-label { font-size: 12px; color: var(--sf-muted); }
.ts__prod-name { font-weight: 600; overflow-wrap: anywhere; }
a.ts__prod:hover .ts__prod-name, .ts__pp a:hover, .ts__pname a:hover { text-decoration: underline; }
.ts__prod-price { margin-inline-start: auto; font-size: 14px; color: var(--sf-muted); white-space: nowrap; }
.ts__pp { display: flex; align-items: baseline; gap: 12px; margin-block-start: auto; padding-block-start: 12px; border-block-start: 1px solid ${LINE}; font-size: 14px; }
.ts__pp-name { font-weight: 600; }
.ts__pp a, .ts__pname a { text-decoration: none; }
.ts__pname { font-size: 14px; color: var(--sf-muted); }
/* Photos and clips */
.ts__img, .ts__poster { inline-size: 100%; block-size: 100%; object-fit: cover; }
.ts__photo { position: relative; aspect-ratio: 4 / 5; background: ${SHELF}; }
.ts__chip { position: absolute; inset-block-start: 12px; inset-inline-start: 12px; display: inline-flex; align-items: center; gap: 4px; padding-block: 4px; padding-inline: 10px; border-radius: 999px; background: ${PAPER}; color: var(--sf-ink); font-size: 13px; font-weight: 700; }
.ts__chip-star { inline-size: 14px; block-size: 14px; fill: ${STAR}; }
.ts__side { position: relative; aspect-ratio: 4 / 3; background: ${SHELF}; }
.ts__strip { position: absolute; inset-inline: 0; inset-block-end: 0; padding-block: 10px; padding-inline: 14px; background: rgb(10 8 6 / 0.72); color: #fff; font-size: 14px; font-weight: 600; }
.ts__video { position: relative; aspect-ratio: 9 / 16; overflow: hidden; background: #14110d; }
.ts__video > * { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; }
.ts--m-video .ts__body { gap: 6px; padding: 12px 4px 0; }
.ts--m-video .ts__card { background: none; border: 0; border-radius: 0; overflow: visible; }
.ts--m-video .ts__video { border-radius: ${RADIUS}; }
.ts--m-video:not(.ts--c1) .ts__list { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
/* Ruled: hairlines between the cells, no cards */
.ts--ruled .ts__list { gap: 0; overflow: hidden; border-block-end: 1px solid ${LINE}; }
.ts--ruled .ts__item { border-block-start: 1px solid ${LINE}; }
.ts--ruled .ts__card { background: none; border: 0; border-radius: 0; }
.ts--ruled .ts__body { padding-inline: 0; }
/* Summary column and bars */
.ts__aside { display: flex; flex-direction: column; align-items: flex-start; gap: 18px; min-inline-size: 0; }
.ts__aside .ts__head { align-items: flex-start; text-align: start; margin-inline: 0; }
.ts__score { display: flex; align-items: center; gap: 16px; }
.ts__score-side { display: flex; flex-direction: column; gap: 4px; }
.ts__bars { display: grid; gap: 8px; inline-size: 100%; max-inline-size: 24rem; margin: 0; padding: 0; list-style: none; }
.ts__bar { display: grid; grid-template-columns: 2.4em minmax(0, 1fr) 2em; align-items: center; gap: 10px; font-size: 14px; }
.ts__bar-k { display: inline-flex; align-items: center; gap: 3px; font-weight: 600; }
.ts__bar-star { inline-size: 12px; block-size: 12px; fill: ${STAR}; }
.ts__track { display: block; block-size: 8px; border-radius: 4px; background: ${LINE}; overflow: hidden; }
.ts__fill { display: block; block-size: 100%; border-radius: 4px; background: ${STAR}; }
.ts__bar-c { text-align: end; color: var(--sf-muted); }
.ts--tone-brand .ts__fill, .ts--tone-brand .ts__bar-star { background: var(--sf-brand-ink); fill: var(--sf-brand-ink); }
.ts--tone-brand .ts__bar-c { color: inherit; }
/* Bento tile */
.ts__tile { display: flex; flex-direction: column; justify-content: flex-end; gap: 10px; min-block-size: 220px; padding: clamp(22px, 2.6vw, 32px); border-radius: ${RADIUS}; background: var(--sf-brand); color: var(--sf-brand-ink); }
.ts__tile .ts__stars { color: inherit; }
.ts__tile .ts__count { color: inherit; opacity: 0.85; }
.ts--tone-brand .ts__tile { background: ${PAPER}; color: var(--sf-ink); }
.ts--tone-brand .ts__tile .ts__stars { color: ${STAR}; }
/* Spotlight */
.ts--quote .ts__wrap { justify-items: center; }
.ts--quote .ts__title { font-family: inherit; font-size: 15px; font-weight: 600; color: var(--sf-muted); }
.ts--tone-brand.ts--quote .ts__title { color: inherit; opacity: 0.85; }
.ts__spot { display: flex; flex-direction: column; align-items: center; gap: 18px; max-inline-size: 44rem; margin: 0; text-align: center; }
.ts__mark { display: block; color: var(--sf-brand); opacity: 0.35; }
.ts__mark svg { display: block; inline-size: 48px; block-size: 48px; fill: currentColor; }
.ts[dir="rtl"] .ts__mark svg { transform: scaleX(-1); }
.ts__quote--big p { font-family: var(--sf-font-heading); font-size: clamp(22px, 2.6vw, 36px); line-height: 1.5; text-wrap: balance; }
.ts__spot .ts__who { margin-block-start: 0; text-align: start; }
.ts__others { display: flex; flex-wrap: wrap; justify-content: center; margin: 0; padding: 0; padding-inline-start: 8px; list-style: none; }
.ts__others .ts__avatar { margin-inline-start: -8px; border: 2px solid ${PAPER}; }
.ts--tone-shelf .ts__others .ts__avatar { border-color: ${SHELF}; }
@media (min-width: 700px) {
  .ts--c2 .ts__list, .ts--c3 .ts__list, .ts--c4 .ts__list { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
  .ts--ruled .ts__list { gap: 0; }
  .ts--ruled:not(.ts--c1) .ts__item { margin-inline-start: -1px; padding-inline: clamp(16px, 2.4vw, 32px); border-inline-start: 1px solid ${LINE}; }
  .ts__card--side { flex-direction: row; }
  .ts__card--side .ts__side { flex: 0 0 42%; aspect-ratio: auto; min-block-size: 280px; }
  .ts--bento .ts__list { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
  .ts--bento .ts__tile { grid-column: 1 / -1; }
}
@media (min-width: 1024px) {
  .ts--c3 .ts__list { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .ts--c4 .ts__list { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .ts--wall .ts__list { align-items: start; }
  .ts--wall .ts__item:nth-child(even) .ts__card { background: color-mix(in srgb, ${STAR} 12%, ${PAPER}); }
  .ts--wall.ts--c3 .ts__item:nth-child(3n+2) { margin-block-start: 48px; }
  .ts--bento .ts__list { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .ts--bento .ts__tile { grid-column: auto; grid-row: span 2; }
  .ts--bento .ts__item:first-child, .ts--bento .ts__tile + .ts__item { grid-column: span 2; }
  .ts--bento .ts__item:first-child .ts__quote p, .ts--bento .ts__tile + .ts__item .ts__quote p { font-family: var(--sf-font-heading); font-size: clamp(20px, 1.8vw, 26px); line-height: 1.5; }
  .ts--s-column .ts__wrap { grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); align-items: start; gap: clamp(32px, 5vw, 72px); }
}
@media (prefers-reduced-motion: reduce) {
  .ts__btn { transition: none; }
}`;

const TEXT = (id: string, ar: string, en: string, dar = "", den = "") => ({ id, type: "text", label: bi(ar, en), default: bi(dar, den) });

export function testimonials(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("آراء العملاء", "Testimonials"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [
          ["grid", "بطاقات", "Cards"], ["ruled", "خطوط رفيعة", "Hairline rules"], ["wall", "حائط آراء", "Review wall"],
          ["quote", "رأي واحد كبير", "One large quote"], ["bento", "مربعات بينتو", "Bento tiles"],
        ]),
        { id: "columns", type: "range", label: bi("عدد الأعمدة", "Columns"), min: 1, max: 4, step: 1, default: 3 },
        choice("card", ["شكل البطاقة", "Card style"], [["paper", "فاتحة", "Paper"], ["bordered", "بإطار", "Bordered"], ["tinted", "ملوّنة", "Tinted"]]),
        choice("media", ["ما يظهر مع الرأي", "With each review"], [
          ["none", "الكلام فقط", "Text only"], ["photo", "صورة فوق الرأي", "Photo on top"], ["photo-side", "صورة بجانب الرأي", "Photo beside"],
          ["product-chip", "المنتج أعلى البطاقة", "Product at the top"], ["product-row", "المنتج أسفل البطاقة", "Product at the foot"], ["video", "فيديو", "Video"],
        ]),
        choice("summary", ["ملخص التقييم", "Rating summary"], [
          ["none", "بدون", "None"], ["inline", "تحت العنوان", "Under the heading"], ["column", "عمود بالأشرطة", "Column with bars"], ["tile", "مربع بلون المتجر", "Brand tile"],
        ]),
        choice("tone", ["الخلفية", "Background"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"], ["brand", "لون المتجر", "Brand colour"]]),
        choice("align", ["محاذاة العنوان", "Heading alignment"], [["start", "في البداية", "Start"], ["center", "في المنتصف", "Centre"]]),
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading", "آراء العملاء", "What customers say"),
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        TEXT("button", "نص الزر", "Button text"),
        { id: "link", type: "url", label: bi("رابط الزر", "Button link") },
        { id: "show_stars", type: "checkbox", label: bi("النجوم", "Stars"), default: true },
        { id: "show_initials", type: "checkbox", label: bi("أول حرف من الاسم في دائرة", "Name initial in a circle"), default: true },
        TEXT("verified_text", "سطر تحت الاسم (مثل: اشترى من المتجر)", "Line under the name (e.g. Bought here)"),
        { id: "quote_icon", type: "checkbox", label: bi("علامة اقتباس كبيرة (رأي واحد كبير)", "Large quote mark (one large quote)"), default: false },
        choice("others", ["باقي الآراء (رأي واحد كبير)", "Other reviews (one large quote)"], [["hide", "لا تظهر", "Hidden"], ["initials", "أول حرف من أسمائهم", "Their initials"]]),
        TEXT("count_text", "سطر العدد ([count] = عدد الآراء)", "Count line ([count] = number of reviews)", "عدد الآراء: [count]", "Reviews: [count]"),
      ],
      blocks: [
        {
          type: "review", name: bi("رأي", "Review"),
          settings: [
            { id: "quote", type: "textarea", label: bi("الرأي", "Review"), default: bi("", "") },
            TEXT("name", "الاسم", "Name"),
            TEXT("place", "المدينة", "City"),
            { id: "rating", type: "range", label: bi("التقييم", "Rating"), min: 1, max: 5, step: 1, default: 5 },
            { id: "image", type: "image_picker", label: bi("الصورة (صورة المنتج)", "Photo (of the product)") },
            TEXT("image_alt", "وصف الصورة", "Image description"),
            { id: "video", type: "video_url", label: bi("الفيديو (يوتيوب أو تيك توك أو ريلز أو ملف)", "Video (YouTube, TikTok, Reels or a file)"), accept: ["youtube", "vimeo", "tiktok", "instagram", "facebook", "file"] },
            { id: "product", type: "product", label: bi("المنتج", "Product") },
            TEXT("product_title", "اسم المنتج (إن لم تختر منتجًا)", "Product name (if none is picked)"),
            { id: "link", type: "url", label: bi("رابط المنتج (إن لم تختر منتجًا)", "Product link (if none is picked)") },
          ],
        },
      ],
      max_blocks: 12,
    },
  };
}
