/**
 * Pick your phone (Ghilaf's signature section, `KitSection` shape; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §3.2): a case shop
 * starts with the phone, so the first choice is the phone's shape, and each
 * shape is one tap from the category that holds its cases.
 *
 * - A heading (`eyebrow`, `heading`, `line`), then up to four tiles. Tile N
 *   links to the Nth category of `categories` (a `collection_list` the seller
 *   picks; by default the store's first three), so the section keeps working
 *   when a store applies the template. Each tile shows a phone outline drawn
 *   in CSS (`tile_N_shape`: tall, compact, an open foldable or a flip phone;
 *   a plain case back with one round opening, no real model's camera layout),
 *   the seller's own label (`tile_N_label`, else the category's name) and, under
 *   a label, `cta` + the category's name. A tile with no category is not drawn.
 * - Under the tiles, optional chips: the categories the seller picks in
 *   `models` (one per phone model, for example), with a short heading
 *   (`models_heading`). No default list, so a store shows chips only once it
 *   has such categories.
 * - An optional photo (`image`, `image_alt`) beside the tiles on a computer and
 *   under them on a phone.
 * - `tone`: the page (default), the soft shelf colour or the brand colour.
 *
 * Every part hides on its own, and the section draws nothing with neither a
 * heading nor a tile. Nothing here names a brand or a model, or states a fit,
 * a material or a protection level: every word is the seller's (settings).
 * Logical properties only; no `:has()`, no script. The phone outline tilts on
 * hover (a reply to the pointer, off with reduced motion). Motion marks
 * (F-148a): the heading (word by word when asked), the lines, each tile in
 * turn and the photo; no scroll effect, nothing pins. No React here.
 */
import type { KitSection } from "../../../kit/compose";
import { choice } from "../../../kit/snippets/hero-parts";
import { bi, tr } from "../../../kit/snippets/i18n";
import { MO, moWords } from "../../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../../kit/styles/base";

export const FINDER_TILES = 4;
export const FINDER_SHAPES = ["tall", "compact", "fold", "flip"] as const;
export const FINDER_TONES = ["page", "shelf", "brand"] as const;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 6%, var(--sf-paper, #fff)))";
const ACCENT = "var(--sf-sun, var(--sf-shelf, #eee))";
const range = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

const TILE = (n: number) => `{%- assign t_cat = nil -%}{%- for c in s.categories -%}{%- if forloop.index == ${n} -%}{%- assign t_cat = c -%}{%- endif -%}{%- endfor -%}
{%- if t_cat -%}<li class="fd__item"${MO.item}><a class="fd__tile" href="{{ t_cat.url }}">
<span class="fd__stage" aria-hidden="true"><span class="fd__phone fd__phone--{{ s.tile_${n}_shape }}"></span></span>
{%- if s.tile_${n}_label != blank -%}<span class="fd__label" data-setting="tile_${n}_label">{{ s.tile_${n}_label }}</span>
<span class="fd__cat">{%- if s.cta != blank -%}<span data-setting="cta">{{ s.cta }}</span> {% endif -%}{{ t_cat.title }}</span>
{%- else -%}<span class="fd__label">{{ t_cat.title }}</span>{%- endif -%}
</a></li>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign fd_count = 0 -%}{%- for c in s.categories limit: ${FINDER_TILES} -%}{%- assign fd_count = fd_count | plus: 1 -%}{%- endfor -%}
{%- if s.heading != blank or fd_count > 0 -%}
<section class="fd fd--{{ s.tone }}{% if s.image != blank %} fd--photo{% endif %}" dir="{{ shop.dir }}" aria-label="{% if s.heading != blank %}{{ s.heading }}{% else %}${tr("اختر هاتفك", "Pick your phone")}{% endif %}">
<div class="wrap fd__wrap">
<div class="fd__main">
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}<div class="fd__head">
{%- if s.eyebrow != blank -%}<p class="fd__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="fd__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="fd__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>{%- endif -%}
{%- if fd_count > 0 -%}<ul class="fd__tiles fd__tiles--{{ fd_count }}">
${range(FINDER_TILES).map(TILE).join("\n")}
</ul>{%- endif -%}
{%- if s.models.size > 0 -%}<nav class="fd__models" aria-label="{% if s.models_heading != blank %}{{ s.models_heading }}{% else %}${tr("الموديلات", "Models")}{% endif %}"${MO.text}>
{%- if s.models_heading != blank -%}<p class="fd__models-title" data-setting="models_heading">{{ s.models_heading }}</p>{%- endif -%}
<ul class="fd__chips">{%- for c in s.models -%}<li><a class="fd__chip" href="{{ c.url }}">{{ c.title }}</a></li>{%- endfor -%}</ul>
</nav>{%- endif -%}
</div>
{%- if s.image != blank -%}<div class="fd__media"${MO.media}><img class="fd__img" data-setting="image" src="{{ s.image | image_url }}" alt="{{ s.image_alt }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 40vw, 100vw"></div>{%- endif -%}
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.fd { --fd-bg: var(--sf-paper, #fff); --fd-fg: var(--sf-ink); --fd-soft: var(--sf-muted); --fd-tile: ${SHELF}; --fd-edge: color-mix(in srgb, var(--sf-ink) 40%, transparent); box-sizing: border-box; background: var(--fd-bg); color: var(--fd-fg); }
.fd--shelf { --fd-bg: ${SHELF}; --fd-tile: var(--sf-paper, #fff); }
.fd--brand { --fd-bg: var(--sf-brand); --fd-fg: var(--sf-brand-ink); --fd-soft: color-mix(in srgb, var(--sf-brand-ink) 82%, var(--sf-brand)); --fd-edge: color-mix(in srgb, var(--sf-brand-ink) 60%, transparent); }
.fd--brand .fd__tile { --fd-tile-fg: var(--sf-ink); --fd-tile-soft: var(--sf-muted); background: var(--sf-paper, #fff); }
.fd *, .fd *::before, .fd *::after { box-sizing: border-box; }
.fd h2 { color: var(--fd-fg); }
.fd a:focus-visible { outline-color: var(--fd-fg); }
.fd__wrap { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(24px, 4vw, 48px); align-items: center; }
.fd__main { display: flex; flex-direction: column; gap: clamp(22px, 3vw, 36px); min-inline-size: 0; }
.fd__head { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; max-inline-size: 38rem; }
.fd__eyebrow { font-size: 14px; font-weight: 600; color: var(--fd-soft); }
.fd__heading { font-size: clamp(32px, 4.4vw, 64px); font-weight: 800; line-height: 1.15; }
.fd[dir="rtl"] .fd__heading { line-height: 1.35; }
.fd__line { color: var(--fd-soft); font-size: clamp(15px, 1.1vw, 18px); }
.fd__tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(10px, 1.4vw, 18px); margin: 0; padding: 0; list-style: none; }
.fd__tiles--1 { grid-template-columns: minmax(0, 1fr); max-inline-size: 16rem; }
.fd__tiles--3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.fd__item { display: flex; min-inline-size: 0; }
.fd__tile { --fd-tile-fg: var(--fd-fg); --fd-tile-soft: var(--fd-soft); display: flex; flex: 1; flex-direction: column; align-items: center; gap: 10px; min-inline-size: 0; padding: clamp(12px, 1.6vw, 22px) clamp(8px, 1.2vw, 16px) clamp(14px, 1.6vw, 20px); border-radius: var(--sf-radius); background: var(--fd-tile); color: var(--fd-tile-fg); text-align: center; text-decoration: none; }
.fd__stage { display: grid; place-items: center; inline-size: 100%; aspect-ratio: 1 / 1.1; }
.fd__phone { --fd-case: ${ACCENT}; position: relative; display: block; block-size: 92%; aspect-ratio: 9 / 19; border-radius: 22% / 10.5%; background: var(--fd-case); box-shadow: inset 0 0 0 3px color-mix(in srgb, var(--sf-ink) 14%, transparent), 0 14px 24px -14px color-mix(in srgb, var(--sf-ink) 70%, transparent); transform: rotate(-4deg); transition: transform 0.25s ease; }
.fd__item:nth-child(2) .fd__phone { --fd-case: var(--sf-brand); transform: rotate(3deg); }
.fd__item:nth-child(3) .fd__phone { --fd-case: color-mix(in srgb, var(--sf-brand) 32%, var(--sf-paper, #fff)); transform: rotate(-2deg); }
.fd__item:nth-child(4) .fd__phone { --fd-case: color-mix(in srgb, ${ACCENT} 55%, var(--sf-brand)); transform: rotate(4deg); }
.fd__phone::before { content: ""; position: absolute; inset-block-start: 6%; inset-inline-start: 11%; inline-size: 30%; aspect-ratio: 1; border-radius: 50%; background: color-mix(in srgb, var(--sf-ink) 78%, var(--fd-case)); box-shadow: 0 0 0 3px color-mix(in srgb, var(--sf-paper, #fff) 55%, var(--fd-case)); }
.fd__phone--compact { block-size: 76%; aspect-ratio: 9 / 17; }
.fd__phone--fold { block-size: 74%; aspect-ratio: 6 / 7; border-radius: 12% / 10%; }
.fd__phone--fold::before { inline-size: 16%; }
.fd__phone--fold::after { content: ""; position: absolute; inset-block: 4%; inset-inline-start: calc(50% - 1.5px); inline-size: 3px; border-radius: 3px; background: color-mix(in srgb, var(--sf-ink) 26%, var(--fd-case)); }
.fd__phone--flip { block-size: 56%; aspect-ratio: 9 / 10; border-radius: 20% / 18%; }
.fd__phone--flip::before { inset-block-start: 12%; inline-size: 26%; }
.fd__phone--flip::after { content: ""; position: absolute; inset-inline: 6%; inset-block-end: 12%; block-size: 3px; border-radius: 3px; background: color-mix(in srgb, var(--sf-ink) 26%, var(--fd-case)); }
.fd__tile:hover .fd__phone, .fd__tile:focus-visible .fd__phone { transform: rotate(0deg) translateY(-6px); }
.fd__label { font-family: var(--sf-font-heading); font-size: clamp(16px, 1.5vw, 22px); font-weight: 700; line-height: 1.3; overflow-wrap: anywhere; color: var(--fd-tile-fg); }
.fd__cat { font-size: 14px; line-height: 1.5; color: var(--fd-tile-soft); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.3em; overflow-wrap: anywhere; }
.fd__cat span { padding-inline-end: 0.25em; }
.fd__models { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; }
.fd__models-title { font-family: var(--sf-font-heading); font-size: 16px; font-weight: 700; }
.fd__chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; padding: 0; list-style: none; }
.fd__chip { display: inline-flex; align-items: center; min-block-size: 44px; padding-inline: 18px; border: 1.5px solid var(--fd-edge); border-radius: 999px; color: var(--fd-fg); font-size: 15px; font-weight: 600; text-decoration: none; transition: background-color 0.15s ease; }
.fd__chip:hover { background: color-mix(in srgb, var(--fd-fg) 10%, transparent); }
.fd__media { overflow: hidden; aspect-ratio: 16 / 11; border-radius: var(--sf-radius); background: color-mix(in srgb, var(--fd-fg) 8%, transparent); }
.fd__img { inline-size: 100%; block-size: 100%; object-fit: cover; }
@media (min-width: 900px) {
  .fd__tiles, .fd__tiles--3 { grid-template-columns: repeat(var(--fd-cols, 4), minmax(0, 1fr)); }
  .fd__tiles--2 { --fd-cols: 2; }
  .fd__tiles--3 { --fd-cols: 3; }
  .fd--photo .fd__wrap { grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); }
  .fd--photo .fd__tiles--4 { --fd-cols: 2; }
  .fd__media { aspect-ratio: 4 / 5; }
}
@media (prefers-reduced-motion: reduce) { .fd__phone, .fd__chip { transition: none; } .fd__tile:hover .fd__phone, .fd__tile:focus-visible .fd__phone { transform: none; } }`;

const TEXT = (id: string, ar: string, en: string, value: [string, string] = ["", ""]) => ({ id, type: "text", label: bi(ar, en), default: bi(...value) });

/** The four tiles' default shapes and labels: phone shapes only, never a brand or a model. */
const TILE_DEFAULTS: readonly { shape: (typeof FINDER_SHAPES)[number]; label: [string, string] }[] = [
  { shape: "tall", label: ["هاتف كبير", "Large phone"] },
  { shape: "compact", label: ["هاتف صغير", "Compact phone"] },
  { shape: "fold", label: ["هاتف قابل للطي", "Foldable phone"] },
  { shape: "flip", label: ["هاتف بغطاء قلّاب", "Flip phone"] },
];

const SHAPE_OPTIONS: readonly (readonly [string, string, string])[] = [
  ["tall", "هاتف طويل", "Tall phone"],
  ["compact", "هاتف صغير", "Compact phone"],
  ["fold", "هاتف يُفتح كالكتاب", "Opens like a book"],
  ["flip", "هاتف بغطاء قلّاب", "Flip phone"],
];

export function finder(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("اختر هاتفك", "Pick your phone"),
      settings: [
        choice("tone", ["اللون", "Colour"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"], ["brand", "لون المتجر", "Brand colour"]]),
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading", ["اختر هاتفك", "Pick your phone"]),
        { id: "line", type: "textarea", label: bi("سطر تحت العنوان", "Line under the heading"), default: bi("", "") },
        { id: "categories", type: "collection_list", label: bi("قسم كل مربع بالترتيب", "Each tile's category, in order"), limit: FINDER_TILES, default: { source: "all", limit: 3 } },
        TEXT("cta", "كلمة قبل اسم القسم", "Word before the category name", ["تسوّق", "Shop"]),
        ...TILE_DEFAULTS.flatMap(({ shape, label }, i) => {
          const n = i + 1;
          return [
            TEXT(`tile_${n}_label`, `المربع ${n}: الاسم (وإلا اسم القسم)`, `Tile ${n}: name (else the category's)`, label),
            choice(`tile_${n}_shape`, [`المربع ${n}: شكل الهاتف`, `Tile ${n}: phone shape`], SHAPE_OPTIONS, shape),
          ];
        }),
        TEXT("models_heading", "عنوان الموديلات", "Models: heading", ["كل الموديلات", "All models"]),
        { id: "models", type: "collection_list", label: bi("أقسام الموديلات تظهر كأزرار", "Model categories shown as chips"), limit: 8 },
        { id: "image", type: "image_picker", label: bi("صورة بجانب المربعات", "Photo beside the tiles") },
        TEXT("image_alt", "وصف الصورة", "Image description"),
      ],
    },
  };
}
