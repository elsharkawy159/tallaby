/**
 * The occasion board (Buqja's signature section, `KitSection` shape; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §3.2): a gift
 * shopper starts from the occasion, so each occasion is one tap from the
 * category that holds its pieces.
 *
 * - A heading (`eyebrow`, `heading`, `line`), then up to five occasion tiles
 *   in a list (`occasion_N_title`, `occasion_N_image`): a scene photo with a
 *   notched kraft tag (a punched hole at its start) that names the occasion.
 * - Tile N links to the Nth category of `categories` (a `collection_list` the
 *   seller picks; by default the store's first five), with the words `cta` +
 *   the category's own name, so the link always says where it goes. A tile
 *   with no photo of its own shows its category's photo; with neither it is
 *   the tag alone on a kraft card.
 * - On a phone the tiles are a row that snaps tile by tile (about one and a
 *   half in view); from 900px they sit in one row, every other tile lower,
 *   like tags pinned to a board.
 * - `tone`: on the page (default), the soft kraft shelf colour or the brand
 *   colour; the tags stay kraft with ink text on every tone.
 *
 * Every part hides on its own: a tile with no title is skipped, the list hides
 * with none, and the section draws nothing with neither a heading nor a tile.
 * Nothing here promises wrapping, a note, a name or a delivery time: every
 * word is the seller's (settings) or the category's own name. Logical
 * properties only (the tag's notch is mirrored for right-to-left); no
 * `:has()`, no script. Motion marks (F-148a): the heading (word by word when
 * asked), the line and each tile in turn; no scroll effect, nothing pins.
 * No React here.
 */
import type { KitSection } from "../../../kit/compose";
import { choice } from "../../../kit/snippets/hero-parts";
import { bi, tr } from "../../../kit/snippets/i18n";
import { MO, moWords } from "../../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../../kit/styles/base";

export const OCCASION_TILES = 5;
export const OCCASION_TONES = ["page", "shelf", "brand"] as const;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 6%, var(--sf-paper, #fff)))";
const range = (count: number) => Array.from({ length: count }, (_, i) => i + 1);
/** The notch of the tag, in px: the pointed start edge, like a luggage or gift tag. */
const NOTCH = 14;

const TILE = (n: number) => `{%- if s.occasion_${n}_title != blank -%}
{%- assign o_cat = nil -%}{%- for c in s.categories -%}{%- if forloop.index == ${n} -%}{%- assign o_cat = c -%}{%- endif -%}{%- endfor -%}
{%- assign o_img = s.occasion_${n}_image -%}{%- if o_img == blank and o_cat -%}{%- assign o_img = o_cat.image -%}{%- endif -%}
<li class="oc__tile"${MO.item}>
{%- if o_cat -%}<a class="oc__card" href="{{ o_cat.url }}">{%- else -%}<div class="oc__card">{%- endif -%}
<span class="oc__pic{% if o_img == blank %} oc__pic--none{% endif %}">
{%- if o_img != blank -%}<img class="oc__img"{% if s.occasion_${n}_image != blank %} data-setting="occasion_${n}_image"{% endif %} src="{{ o_img | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 19vw, 62vw">{%- endif -%}
<span class="oc__tag"><span class="oc__name" data-setting="occasion_${n}_title">{{ s.occasion_${n}_title }}</span></span>
</span>
{%- if o_cat -%}<span class="oc__go">{%- if s.cta != blank -%}<span class="oc__cta" data-setting="cta">{{ s.cta }}</span> {% endif -%}{{ o_cat.title }}</span>{%- endif -%}
{%- if o_cat -%}</a>{%- else -%}</div>{%- endif -%}
</li>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign has_tiles = false -%}{%- if ${range(OCCASION_TILES).map((n) => `s.occasion_${n}_title != blank`).join(" or ")} -%}{%- assign has_tiles = true -%}{%- endif -%}
{%- if s.heading != blank or has_tiles -%}
<section class="oc oc--{{ s.tone }}" dir="{{ shop.dir }}" aria-label="{% if s.heading != blank %}{{ s.heading }}{% else %}${tr("المناسبات", "Occasions")}{% endif %}">
<div class="wrap oc__wrap">
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}<div class="oc__head">
{%- if s.eyebrow != blank -%}<p class="oc__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="oc__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="oc__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>{%- endif -%}
{%- if has_tiles -%}<ul class="oc__board">
${range(OCCASION_TILES).map(TILE).join("\n")}
</ul>{%- endif -%}
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.oc { --oc-bg: var(--sf-paper, #fff); --oc-fg: var(--sf-ink); --oc-soft: var(--sf-muted); --oc-link: var(--sf-brand); --oc-card: ${SHELF}; box-sizing: border-box; background: var(--oc-bg); color: var(--oc-fg); }
.oc--shelf { --oc-bg: ${SHELF}; --oc-card: var(--sf-paper, #fff); }
.oc--brand { --oc-bg: var(--sf-brand); --oc-fg: var(--sf-brand-ink); --oc-soft: color-mix(in srgb, var(--sf-brand-ink) 82%, var(--sf-brand)); --oc-link: var(--sf-brand-ink); --oc-card: color-mix(in srgb, var(--sf-brand-ink) 12%, var(--sf-brand)); }
.oc *, .oc *::before, .oc *::after { box-sizing: border-box; }
.oc h2 { color: var(--oc-fg); }
.oc a:focus-visible { outline-color: var(--oc-fg); }
.oc__wrap { display: flex; flex-direction: column; gap: clamp(24px, 3.4vw, 44px); }
.oc__head { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; max-inline-size: 40rem; }
.oc__eyebrow { font-size: 14px; font-weight: 700; color: var(--oc-soft); }
.oc__line { color: var(--oc-soft); font-size: clamp(15px, 1.1vw, 17px); }
.oc__board { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(200px, 64%); gap: 14px; margin: 0; margin-inline: calc(-1 * clamp(16px, 4vw, 64px)); padding: 4px clamp(16px, 4vw, 64px) 16px; list-style: none; overflow-x: auto; overscroll-behavior-inline: contain; scroll-snap-type: inline mandatory; scroll-padding-inline: clamp(16px, 4vw, 64px); scrollbar-width: thin; }
.oc__tile { min-inline-size: 0; scroll-snap-align: start; }
.oc__card { display: flex; flex-direction: column; gap: 12px; color: inherit; text-decoration: none; }
.oc__pic { position: relative; display: block; aspect-ratio: 3 / 4; overflow: hidden; border-radius: var(--sf-radius); background: var(--oc-card); }
.oc__pic--none { aspect-ratio: 4 / 3; }
.oc__img { inline-size: 100%; block-size: 100%; object-fit: cover; transition: transform 0.5s ease; }
.oc__tag { position: absolute; inset-block-end: 14px; inset-inline-start: 0; display: flex; align-items: center; max-inline-size: calc(100% - 14px); min-block-size: 44px; padding-block: 8px; padding-inline: ${NOTCH + 22}px 16px; background: ${SHELF}; color: var(--sf-ink); clip-path: polygon(${NOTCH}px 0, 100% 0, 100% 100%, ${NOTCH}px 100%, 0 50%); filter: drop-shadow(0 6px 14px rgb(0 0 0 / 0.14)); }
.oc[dir="rtl"] .oc__tag { clip-path: polygon(0 0, calc(100% - ${NOTCH}px) 0, 100% 50%, calc(100% - ${NOTCH}px) 100%, 0 100%); }
.oc__tag::before { content: ""; position: absolute; inset-block-start: 50%; inset-inline-start: ${NOTCH + 2}px; inline-size: 9px; block-size: 9px; margin-block-start: -4.5px; border: 1.5px solid var(--sf-sun, var(--sf-muted)); border-radius: 50%; background: var(--sf-paper, #fff); }
.oc__pic--none .oc__tag { inset-block-end: auto; inset-block-start: 50%; transform: translateY(-50%); }
.oc__name { font-family: var(--sf-font-heading); font-size: clamp(16px, 1.4vw, 19px); font-weight: 700; line-height: 1.35; overflow-wrap: anywhere; }
.oc__go { display: inline-flex; flex-wrap: wrap; align-items: center; min-block-size: 44px; color: var(--oc-link); font-weight: 600; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.32em; overflow-wrap: anywhere; }
.oc__cta { padding-inline-end: 0.3em; }
.oc__card:hover .oc__img { transform: scale(1.03); }
.oc__card:hover .oc__go { text-decoration-thickness: 2px; }
@media (min-width: 900px) {
  .oc__board { grid-auto-flow: row; grid-auto-columns: auto; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: clamp(16px, 1.8vw, 28px); align-items: start; margin-inline: 0; padding: 0; overflow: visible; }
  .oc__tile:nth-child(even) .oc__card { margin-block-start: 40px; }
}
@media (prefers-reduced-motion: reduce) { .oc__img { transition: none; } .oc__card:hover .oc__img { transform: none; } }`;

const TEXT = (id: string, ar: string, en: string, value: [string, string] = ["", ""]) => ({ id, type: "text", label: bi(ar, en), default: bi(...value) });

/** Five occasions a gift is bought for, as names only: the seller picks the category of each. */
const OCCASION_DEFAULTS: readonly (readonly [string, string])[] = [
  ["عيد ميلاد", "Birthday"],
  ["زفاف", "Wedding"],
  ["مولود جديد", "New baby"],
  ["العيد", "Eid"],
  ["شكر وتقدير", "Thank you"],
];

export function occasions(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("الهدايا حسب المناسبة", "Gifts by occasion"),
      settings: [
        choice("tone", ["اللون", "Colour"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"], ["brand", "لون المتجر", "Brand colour"]]),
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading", ["اختر الهدية حسب المناسبة", "Choose a gift by occasion"]),
        { id: "line", type: "textarea", label: bi("سطر تحت العنوان", "Line under the heading"), default: bi("", "") },
        { id: "categories", type: "collection_list", label: bi("قسم كل مناسبة بالترتيب", "Each occasion's category, in order"), limit: OCCASION_TILES, default: { source: "all", limit: OCCASION_TILES } },
        TEXT("cta", "كلمة قبل اسم القسم", "Word before the category name", ["تسوّق", "Shop"]),
        ...OCCASION_DEFAULTS.flatMap((title, i) => {
          const n = i + 1;
          return [
            TEXT(`occasion_${n}_title`, `المناسبة ${n}: الاسم`, `Occasion ${n}: name`, [title[0], title[1]]),
            { id: `occasion_${n}_image`, type: "image_picker", label: bi(`المناسبة ${n}: الصورة (وإلا صورة القسم)`, `Occasion ${n}: photo (else the category's)`) },
          ];
        }),
      ],
    },
  };
}
