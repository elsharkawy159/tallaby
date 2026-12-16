/**
 * Promo tiles: two to four of the seller's own announcements side by side,
 * each a photo, a small badge, a title, a line and a link (F-146f). Every
 * word is the seller's: the library presets announce collections ("New in"),
 * never a discount. A tile with no title and no photo is skipped; with none
 * left the section draws nothing.
 *
 * - `layout`: `overlay` (photo tiles with the words on a dark fade at the
 *   foot), `bento` (the first tile tall, the others stacked beside it, each
 *   with its badge as a chip and its title on a paper label; the whole tile
 *   is the link) or `cards` (coloured cards, the words at the start and the
 *   photo at the end; the first card in the brand colour, the next in a light
 *   accent, and so on).
 * - `image_shape`: the cards' photo, `round` or `square`.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";

const ACCENT = "var(--sf-accent, color-mix(in srgb, var(--sf-brand) 45%, var(--sf-paper, #fff)))";
const RADIUS = "max(16px, calc(var(--sf-radius, 8px) * 2.5))";
const ARROW = `<svg class="pt__arrow" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>`;

/** Sets `shown` for block `b` (Liquid has no parentheses). */
const SHOWN = `{%- assign shown = false -%}{%- if b.type == "tile" -%}{%- if b.settings.title != blank or b.settings.image != blank -%}{%- assign shown = true -%}{%- endif -%}{%- endif -%}`;
const PHOTO = `{%- if t.image != blank -%}<div class="pt__photo"${MO.media}><img data-setting="{{ b.id }}.image" src="{{ t.image | image_url }}" alt="{{ t.image_alt }}" loading="lazy" decoding="async" sizes="(min-width: 768px) 50vw, 100vw"></div>{%- endif -%}`;
const BADGE = `{%- if t.badge != blank -%}<span class="pt__badge" data-setting="{{ b.id }}.badge">{{ t.badge }}</span>{%- endif -%}`;
const TITLE = `{%- if t.title != blank -%}<h3 class="pt__title" data-setting="{{ b.id }}.title">{{ t.title }}</h3>{%- endif -%}`;
const LINE = `{%- if t.line != blank -%}<p class="pt__line" data-setting="{{ b.id }}.line">{{ t.line }}</p>{%- endif -%}`;
const BUTTON = `{%- if t.button != blank and t.link != blank -%}<a class="button pt__btn" href="{{ t.link }}" data-setting="{{ b.id }}.button">{{ t.button }}</a>{%- endif -%}`;

/** One tile per layout; a bento tile is one link (no button inside a link). */
const TILE = `{%- case s.layout -%}
{%- when "bento" -%}{%- if t.link != blank -%}<a class="pt__tile" href="{{ t.link }}">{%- else -%}<div class="pt__tile">{%- endif -%}${PHOTO}${BADGE}{%- if t.title != blank -%}<span class="pt__label"><span class="pt__title" data-setting="{{ b.id }}.title">{{ t.title }}</span>${ARROW}</span>{%- endif -%}{%- if t.link != blank -%}</a>{%- else -%}</div>{%- endif -%}
{%- when "cards" -%}<div class="pt__tile">${PHOTO}<div class="pt__words">${BADGE}${TITLE}${LINE}${BUTTON}</div></div>
{%- else -%}<div class="pt__tile">${PHOTO}<div class="pt__words">${BADGE}${TITLE}${LINE}${BUTTON}</div></div>
{%- endcase -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n = 0 -%}{%- for b in section.blocks -%}${SHOWN}{%- if shown -%}{%- assign n = n | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- if n > 0 -%}
{%- assign has_all = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_all = true -%}{%- endif -%}
<section class="pt pt--{{ s.layout }} pt--shape-{{ s.image_shape }} pt--n{{ n }}" dir="{{ shop.dir }}" aria-label="${tr("إعلانات المتجر", "Store announcements")}">
<div class="wrap pt__wrap">
{%- if s.heading != blank or has_all -%}<header class="pt__head">
{%- if s.heading != blank -%}<h2 class="pt__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if has_all -%}<a class="pt__all" href="{{ s.link }}"><span data-setting="button">{{ s.button }}</span>${ARROW}</a>{%- endif -%}
</header>{%- endif -%}
<ul class="pt__grid">{%- assign k = 0 -%}{%- for b in section.blocks -%}${SHOWN}{%- if shown -%}{%- assign k = k | plus: 1 -%}{%- assign t = b.settings -%}<li class="pt__item{% if k == 1 %} pt__item--first{% endif %}{% assign odd = k | modulo: 2 %}{% if odd == 1 %} pt__item--odd{% else %} pt__item--even{% endif %}">${TILE}</li>{%- endif -%}{%- endfor -%}</ul>
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.pt { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.pt *, .pt *::before, .pt *::after { box-sizing: border-box; }
.pt__wrap { display: flex; flex-direction: column; gap: clamp(20px, 2.6vw, 32px); }
.pt__head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px 24px; }
.pt__all { display: inline-flex; align-items: center; gap: 8px; min-block-size: 44px; font-weight: 600; text-decoration: underline; }
.pt__arrow { flex: none; transition: transform 0.2s ease; }
.pt[dir="rtl"] .pt__arrow { transform: scaleX(-1); }
.pt__grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; margin: 0; padding: 0; list-style: none; }
.pt__item { display: flex; min-inline-size: 0; }
.pt__tile { position: relative; display: flex; flex: 1; min-inline-size: 0; overflow: hidden; border-radius: ${RADIUS}; text-decoration: none; color: inherit; }
.pt__photo { background: color-mix(in srgb, var(--sf-ink) 8%, transparent); }
.pt__photo img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.pt__words { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; min-inline-size: 0; }
.pt__badge { font-size: 14px; font-weight: 600; }
.pt__title { font-size: clamp(22px, 2.2vw, 32px); line-height: 1.25; }
.pt__btn { margin-block-start: 6px; transition: filter 0.2s ease; }
.pt__btn:hover { filter: brightness(1.08); }
/* Overlay: words on a dark fade at the foot of the photo */
.pt--overlay .pt__tile { flex-direction: column; justify-content: flex-end; min-block-size: 420px; background: #1b1814; color: #fff; }
.pt--overlay .pt__photo { position: absolute; inset: 0; }
.pt--overlay .pt__photo::after { content: ""; position: absolute; inset: 0; background: linear-gradient(to top, rgb(10 8 6 / 0.82) 0%, rgb(10 8 6 / 0.5) 45%, rgb(10 8 6 / 0.2) 100%); }
.pt--overlay .pt__words { position: relative; align-items: center; padding: 28px 20px; text-align: center; }
.pt--overlay .pt__title { color: #fff; }
.pt--overlay .pt__badge, .pt--overlay .pt__line { color: rgb(255 255 255 / 0.9); }
.pt--overlay .pt__btn { background: #fff; color: #1b1814; }
.pt--overlay a:focus-visible { outline-color: #fff; }
/* Bento: a chip at the top, a paper label at the foot */
.pt--bento .pt__tile { min-block-size: 260px; background: color-mix(in srgb, var(--sf-ink) 8%, transparent); }
.pt--bento .pt__photo { position: absolute; inset: 0; }
.pt--bento .pt__badge { position: absolute; inset-block-start: 16px; inset-inline-start: 16px; padding: 6px 16px; border-radius: 999px; background: ${ACCENT}; color: var(--sf-ink); font-size: 16px; font-weight: 800; }
.pt__label { position: absolute; inset-block-end: 16px; inset-inline: 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 16px; border-radius: 16px; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.pt--bento .pt__title { font-family: var(--sf-font-heading); font-size: 17px; font-weight: 700; }
.pt__label .pt__arrow { color: var(--sf-brand); }
a.pt__tile:hover .pt__arrow { transform: translateX(4px); }
.pt[dir="rtl"] a.pt__tile:hover .pt__arrow { transform: scaleX(-1) translateX(4px); }
/* Cards: a coloured card, words then photo */
.pt--cards .pt__tile { flex-direction: row-reverse; align-items: center; gap: 16px; padding: 24px 20px; background: ${ACCENT}; color: var(--sf-ink); }
.pt--cards .pt__item--odd .pt__tile { background: var(--sf-brand); color: var(--sf-brand-ink); }
.pt--cards .pt__item--odd .pt__title { color: var(--sf-brand-ink); }
.pt--cards .pt__item--odd .pt__line { color: color-mix(in srgb, var(--sf-brand-ink) 86%, transparent); }
.pt--cards .pt__item--odd .pt__btn { background: var(--sf-brand-ink); color: var(--sf-brand); }
.pt--cards .pt__item--odd a:focus-visible { outline-color: var(--sf-brand-ink); }
.pt--cards .pt__words { flex: 1; }
.pt--cards .pt__title { font-size: clamp(20px, 2vw, 28px); font-weight: 800; }
.pt--cards .pt__photo { flex: none; inline-size: 38%; max-inline-size: 200px; aspect-ratio: 1 / 1; overflow: hidden; border-radius: 18px; }
.pt--shape-round.pt--cards .pt__photo { border-radius: 50%; border: 6px solid currentColor; }
@media (min-width: 768px) {
  .pt__grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(12px, 2vw, 24px); }
  .pt--overlay .pt__tile { min-block-size: 0; aspect-ratio: 4 / 3; }
  .pt--overlay .pt__words { padding: 32px 24px; }
  .pt--bento .pt__grid { grid-auto-rows: minmax(240px, auto); }
  .pt--bento .pt__item--first { grid-row: span 2; }
  .pt--bento.pt--n1 .pt__item--first, .pt--bento.pt--n2 .pt__item--first { grid-row: auto; }
  .pt--bento.pt--n1 .pt__grid, .pt--bento.pt--n2 .pt__grid { grid-auto-rows: minmax(360px, auto); }
  .pt--cards .pt__tile { padding: 32px; }
}
@media (prefers-reduced-motion: reduce) { .pt__arrow, .pt__btn { transition: none; } }`;

const TEXT = (id: string, ar: string, en: string) => ({ id, type: "text", label: bi(ar, en), default: bi("", "") });

export function promoTiles(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("مربعات إعلانات", "Promo tiles"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [["overlay", "الكلام على الصورة", "Words on the photo"], ["bento", "مربع كبير ومربعان", "One tall, two stacked"], ["cards", "بطاقات ملونة بصورة", "Colour cards with a photo"]]),
        choice("image_shape", ["شكل صورة البطاقة", "Card photo shape"], [["round", "دائرية", "Round"], ["square", "مربعة", "Square"]]),
        TEXT("heading", "العنوان", "Heading"),
        TEXT("button", "نص رابط الكل", "View-all link text"),
        { id: "link", type: "url", label: bi("رابط الكل", "View-all link") },
      ],
      blocks: [
        {
          type: "tile", name: bi("مربع", "Tile"),
          settings: [
            { id: "image", type: "image_picker", label: bi("الصورة", "Image") },
            TEXT("image_alt", "وصف الصورة", "Image description"),
            TEXT("badge", "كلمة صغيرة (مثل جديد)", "Small badge (such as New)"),
            TEXT("title", "العنوان", "Title"),
            TEXT("line", "سطر قصير", "Short line"),
            TEXT("button", "نص الزر", "Button text"),
            { id: "link", type: "url", label: bi("الرابط", "Link") },
          ],
        },
      ],
      max_blocks: 4,
    },
  };
}
