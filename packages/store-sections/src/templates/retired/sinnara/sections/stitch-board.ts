/**
 * The stitch board (Sinnara's signature section, `KitSection` shape; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §3.2): a yarn shop's
 * shade card beside a basket of yarn. A crochet shopper picks the yarn's
 * colour as much as the piece, so the board shows the colours the seller
 * works with, and says, in the seller's own words, how to ask for one.
 *
 * - A photo (`image`, optional; the basket of yarn), a heading, a short note
 *   (`note`: how ordering a colour works, written by the seller), then the
 *   shade card: up to eight wound skeins, each a colour the seller types
 *   (`yarn_N_color`, a `color` setting) and its name beside it
 *   (`yarn_N_name`). A skein is decoration (`aria-hidden`); its name sits on
 *   the card, never on the colour.
 * - Under the card, links to the first three categories of `pieces` (a
 *   `collection_list` the seller picks; by default the store's first three),
 *   with their own names, after an optional label (`pieces_label`).
 * - A button (`button` + `link`, no default link: the theme sets it).
 * - Phone: the photo, then the words, the card (two skeins a row) and the
 *   links. From 900px the photo and the words sit side by side
 *   (`media_side`).
 *
 * Every part hides on its own: a skein with no colour is skipped, the card
 * with none, the links with no category, the photo without an image, and the
 * section draws nothing with no heading, note, colour or photo. Nothing here
 * states a lead time, a price or a promise of custom work: every word is the
 * seller's (settings) or a category's own name. The background is the kit's
 * Section style (`section_tone`; the theme sets the soft band). Logical
 * properties only; no `:has()`, no script. Motion marks (F-148a): the photo
 * (it may drift: `parallax`), the heading (word by word when asked), the
 * note, the card and the links; nothing pins.
 *
 * Settings budget: 26 of its own (9 + 8 × 2 skeins + the side), plus Section
 * style and Motion, well under the renderer's 40 (`MAX_SECTION_SETTINGS`).
 * No React here.
 */
import type { KitSection } from "../../../kit/compose";
import { choice } from "../../../kit/snippets/hero-parts";
import { bi, tr } from "../../../kit/snippets/i18n";
import { MO, moWords } from "../../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../../kit/styles/base";

export const YARNS = 8;
export const PIECES = 3;

const range = (count: number) => Array.from({ length: count }, (_, i) => i + 1);
const colorId = (n: number) => `yarn_${n}_color`;
const nameId = (n: number) => `yarn_${n}_name`;
const anyYarn = range(YARNS).map((n) => `s.${colorId(n)} != blank`).join(" or ");

const SKEIN = (n: number) => `{%- if s.${colorId(n)} != blank -%}<li class="sb__yarn">
<span class="sb__skein" style="--c: {{ s.${colorId(n)} }}" aria-hidden="true"></span>
{%- if s.${nameId(n)} != blank -%}<span class="sb__name" data-setting="${nameId(n)}">{{ s.${nameId(n)} }}</span>{%- endif -%}
</li>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign has_yarn = false -%}{%- if ${anyYarn} -%}{%- assign has_yarn = true -%}{%- endif -%}
{%- assign n_piece = 0 -%}{%- for c in s.pieces limit: ${PIECES} -%}{%- assign n_piece = n_piece | plus: 1 -%}{%- endfor -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- if s.heading != blank or s.note != blank or has_yarn or s.image != blank -%}
<section class="sb sb--media-{{ s.media_side }}{% if s.image == blank %} sb--noimg{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("ألوان الخيوط", "Yarn colours")}">
<div class="wrap sb__wrap">
{%- if s.image != blank -%}<div class="sb__media"${MO.media}${MO.frame}><img class="sb__img" data-setting="image" src="{{ s.image | image_url }}" alt="{{ s.image_alt }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 46vw, 100vw"${MO.scroll}></div>{%- endif -%}
<div class="sb__body">
{%- if s.heading != blank -%}<h2 class="sb__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.note != blank -%}<p class="sb__note" data-setting="note"${MO.text}>{{ s.note }}</p>{%- endif -%}
{%- if has_yarn -%}<div class="sb__card"${MO.item}><ul class="sb__yarns" role="list">
${range(YARNS).map(SKEIN).join("\n")}
</ul></div>{%- endif -%}
{%- if n_piece > 0 -%}<div class="sb__pieces"${MO.text}>
{%- if s.pieces_label != blank -%}<p class="sb__plabel" data-setting="pieces_label">{{ s.pieces_label }}</p>{%- endif -%}
<ul class="sb__links" role="list">{%- for c in s.pieces limit: ${PIECES} -%}<li><a class="sb__link" href="{{ c.url }}">{{ c.title }}</a></li>{%- endfor -%}</ul>
</div>{%- endif -%}
{%- if has_btn -%}<a class="button sb__btn" href="{{ s.link }}" data-setting="button"${MO.text}>{{ s.button }}</a>{%- endif -%}
</div>
</div>
</section>
{%- endif -%}`;

/** A wound skein: the seller's colour with a twist of lighter and deeper strands across it. */
const STRANDS =
  "repeating-linear-gradient(118deg, color-mix(in srgb, var(--c) 70%, #fff) 0 2px, transparent 2px 5px, color-mix(in srgb, var(--c) 82%, #000) 5px 6px, transparent 6px 8px)";
const ROUND = "linear-gradient(to bottom, color-mix(in srgb, var(--c) 86%, #fff) 0%, var(--c) 48%, color-mix(in srgb, var(--c) 78%, #000) 100%)";
const RING = "color-mix(in srgb, var(--sf-ink) 20%, transparent)";

const CSS = `${BASE_CSS}
.sb { box-sizing: border-box; }
.sb *, .sb *::before, .sb *::after { box-sizing: border-box; }
.sb__wrap { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(24px, 4vw, 64px); align-items: center; }
.sb__media { position: relative; overflow: hidden; aspect-ratio: 4 / 5; max-block-size: 70svh; border-radius: var(--sf-radius); background: var(--sf-shelf); }
.sb__img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.sb__body { display: flex; flex-direction: column; align-items: flex-start; gap: clamp(14px, 1.6vw, 22px); min-inline-size: 0; }
.sb__heading { max-inline-size: 18ch; font-size: clamp(28px, 3.6vw, 52px); line-height: 1.3; }
.sb__note { max-inline-size: 36em; font-size: clamp(16px, 1.2vw, 18px); color: var(--sf-muted); white-space: pre-line; }
.sb__card { position: relative; inline-size: 100%; max-inline-size: 34rem; padding: clamp(28px, 3vw, 36px) clamp(16px, 2vw, 24px) clamp(16px, 2vw, 22px); border: 1px solid var(--sf-line, ${RING}); border-radius: var(--sf-radius); background: var(--sf-shelf); }
.sb__card::before { content: ""; position: absolute; inset-block-start: 12px; inset-inline-start: 50%; inline-size: 12px; aspect-ratio: 1 / 1; margin-inline-start: -6px; border-radius: 50%; background: var(--sf-paper, #fff); box-shadow: inset 0 1px 2px rgb(0 0 0 / 0.18); }
.sb__yarns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 18px; margin: 0; padding: 0; list-style: none; }
.sb__yarn { display: flex; align-items: center; gap: 12px; min-inline-size: 0; }
.sb__skein { display: block; flex: none; inline-size: clamp(48px, 4.4vw, 64px); aspect-ratio: 2 / 1; border-radius: 999px; background-color: var(--c); background-image: ${STRANDS}, ${ROUND}; box-shadow: 0 0 0 1px ${RING}, inset 0 -3px 6px rgb(0 0 0 / 0.14); }
.sb__name { font-size: 14px; font-weight: 600; line-height: 1.4; color: var(--sf-ink); overflow-wrap: anywhere; }
.sb__pieces { display: flex; flex-direction: column; gap: 10px; }
.sb__plabel { font-size: 14px; font-weight: 600; color: var(--sf-muted); }
.sb__links { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; padding: 0; list-style: none; }
.sb__link { display: inline-flex; align-items: center; min-block-size: 44px; padding-inline: 18px; border: 1px solid var(--sf-brand); border-radius: 999px; color: var(--sf-brand); font-weight: 600; text-decoration: none; overflow-wrap: anywhere; }
.sb__link:hover { background: var(--sf-brand); color: var(--sf-brand-ink); }
.sb__btn { margin-block-start: 4px; }
@media (min-width: 900px) {
  .sb:not(.sb--noimg) .sb__wrap { grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr); }
  .sb--media-end .sb__media { order: 2; }
  .sb__media { max-block-size: none; }
  .sb__name { font-size: 15px; }
}`;

const TEXT = (id: string, ar: string, en: string, value: readonly [string, string]) => ({ id, type: "text", label: bi(ar, en), default: bi(value[0], value[1]) });

/**
 * The shade card's yarns: plain colour names (the name settings' defaults)
 * and their colours (no default: the theme writes them, `YARN_COLOURS`),
 * true for any crochet shop until the seller types their own.
 */
export const YARN_DEFAULTS: readonly (readonly [ar: string, en: string, color: string])[] = [
  ["أبيض", "White", "#f4f0e8"],
  ["بيج", "Beige", "#d8c5a4"],
  ["وردي فاتح", "Soft pink", "#eab0b3"],
  ["أصفر خردلي", "Mustard", "#d79f36"],
  ["أحمر طوبي", "Brick red", "#b0503a"],
  ["أخضر زيتي", "Olive green", "#7a8748"],
  ["أزرق سماوي", "Sky blue", "#8db6d4"],
  ["أزرق داكن", "Navy", "#2b3b63"],
];

/** The colour settings of the card's yarns: what a theme writes to show them (colours are layout, not copy). */
export const YARN_COLOURS: Readonly<Record<string, string>> = Object.fromEntries(YARN_DEFAULTS.map(([, , color], i) => [colorId(i + 1), color]));

export function stitchBoard(): KitSection {
  return {
    motion: { scroll: ["parallax"] },
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("لوحة ألوان الخيوط", "Yarn colour board"),
      settings: [
        TEXT("heading", "العنوان", "Heading", ["ألوان الخيوط لدينا", "Our yarn colours"]),
        {
          id: "note", type: "textarea", label: bi("ملاحظة (مثلًا: كيف تطلب لونًا)", "Note (for example: how to order a colour)"),
          default: bi("اسألنا عن الألوان المتاحة لكل قطعة قبل الطلب.", "Ask us which colours each piece comes in before you order."),
        },
        { id: "image", type: "image_picker", label: bi("الصورة", "Image") },
        TEXT("image_alt", "وصف الصورة", "Image description", ["", ""]),
        choice("media_side", ["مكان الصورة على الكمبيوتر", "Photo side on a computer"], [["start", "في البداية", "At the start"], ["end", "في النهاية", "At the end"]]),
        ...range(YARNS).flatMap((n) => {
          const [ar, en] = YARN_DEFAULTS[n - 1]!;
          return [
            TEXT(nameId(n), `الخيط ${n}: الاسم`, `Yarn ${n}: name`, [ar, en]),
            // No default: the platform puts a default back when a setting is cleared, so a skein could never be removed.
            { id: colorId(n), type: "color", label: bi(`الخيط ${n}: اللون`, `Yarn ${n}: colour`) },
          ];
        }),
        TEXT("pieces_label", "عنوان روابط الأقسام", "Category links label", ["تسوّق حسب القطعة", "Shop by piece"]),
        { id: "pieces", type: "collection_list", label: bi("الأقسام تحت اللوحة", "Categories under the card"), limit: PIECES, default: { source: "all", limit: PIECES } },
        TEXT("button", "نص الزر", "Button text", ["اسألنا عن لون", "Ask about a colour"]),
        { id: "link", type: "url", label: bi("رابط الزر", "Button link") },
      ],
    },
  };
}
