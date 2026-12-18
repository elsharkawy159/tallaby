/**
 * The season board (Liwan's first signature section, `KitSection` shape;
 * spec `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §3.2):
 * traditional menswear by the day it is worn for (Friday, Eid) and the
 * season (summer, winter), each one tap from the category that holds it.
 *
 * - A heading (`eyebrow`, `heading`, `line`), then up to four looks
 *   (`look_N_title`, `look_N_pieces`, `look_N_image`, `look_N_alt`): an arched
 *   photo, like an opening on a courtyard, with a thin inner frame; under it
 *   the occasion's name set large, the pieces that make it as one quiet line,
 *   and a link.
 * - Look N links to the Nth category of `categories` (a `collection_list` the
 *   seller picks; by default the store's first four), with the words `cta` +
 *   the category's own name. A look with no photo of its own shows its
 *   category's photo; with neither, its arch is an empty sand frame, so the
 *   row keeps its rhythm.
 * - The looks are a choice, not a sequence: nothing is numbered. Two across
 *   on a phone (all four seen at once), four across from 900px.
 * - `tone`: the sand shelf (default), the page, or the ink colour.
 *
 * Every part hides on its own: a look with no title and no pieces is
 * skipped, and the section draws nothing with neither a heading nor a look.
 * Nothing here states a fabric, an origin, a size or a service: every word is
 * the seller's (settings). Logical properties only; no `:has()`, no script.
 * Motion marks (F-148a): the heading (word by word when asked), the lines and
 * each look in turn; nothing pins. No React here.
 */
import type { KitSection } from "../../kit/compose";
import { choice } from "../../kit/snippets/hero-parts";
import { bi, tr } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";

export const SEASON_LOOKS = 4;
export const SEASON_TONES = ["shelf", "page", "ink"] as const;

const range = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

const lookShown = (n: number) => `s.look_${n}_title != blank or s.look_${n}_pieces != blank`;

const LOOK = (n: number) => `{%- if ${lookShown(n)} -%}
{%- assign z_cat = nil -%}{%- for c in s.categories -%}{%- if forloop.index == ${n} -%}{%- assign z_cat = c -%}{%- endif -%}{%- endfor -%}
{%- assign z_img = s.look_${n}_image -%}{%- if z_img == blank and z_cat -%}{%- assign z_img = z_cat.image -%}{%- endif -%}
<li class="sn__look"${MO.item}>
<div class="sn__arch">{%- if z_img != blank -%}<img class="sn__img"{% if s.look_${n}_image != blank %} data-setting="look_${n}_image"{% endif %} src="{{ z_img | image_url }}" alt="{{ s.look_${n}_alt }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 22vw, 46vw">{%- endif -%}</div>
{%- if s.look_${n}_title != blank -%}<h3 class="sn__name" data-setting="look_${n}_title">{{ s.look_${n}_title }}</h3>{%- endif -%}
{%- if s.look_${n}_pieces != blank -%}<p class="sn__pieces" data-setting="look_${n}_pieces">{{ s.look_${n}_pieces }}</p>{%- endif -%}
{%- if z_cat -%}<a class="sn__link" href="{{ z_cat.url }}">{%- if s.cta != blank -%}<span data-setting="cta">{{ s.cta }}</span> {% endif -%}{{ z_cat.title }}</a>{%- endif -%}
</li>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign has_looks = false -%}{%- if ${range(SEASON_LOOKS).map(lookShown).join(" or ")} -%}{%- assign has_looks = true -%}{%- endif -%}
{%- if s.heading != blank or has_looks -%}
<section class="sn sn--{{ s.tone }}" dir="{{ shop.dir }}" aria-label="${tr("حسب المناسبة والموسم", "By occasion and season")}">
<div class="wrap sn__wrap">
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}<div class="sn__head">
{%- if s.eyebrow != blank -%}<p class="sn__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="sn__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="sn__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>{%- endif -%}
{%- if has_looks -%}<ul class="sn__looks">
${range(SEASON_LOOKS).map(LOOK).join("\n")}
</ul>{%- endif -%}
</div>
</section>
{%- endif -%}`;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";

const CSS = `${BASE_CSS}
.sn { --sn-bg: ${SHELF}; --sn-fg: var(--sf-ink); --sn-soft: var(--sf-muted); --sn-link: var(--sf-brand); --sn-frame: color-mix(in srgb, var(--sf-paper, #fff) 70%, transparent); --sn-well: color-mix(in srgb, var(--sf-ink) 8%, var(--sf-paper, #fff)); box-sizing: border-box; background: var(--sn-bg); color: var(--sn-fg); }
.sn--page { --sn-bg: var(--sf-paper, #fff); --sn-well: ${SHELF}; }
.sn--ink { --sn-bg: var(--sf-ink); --sn-fg: var(--sf-paper, #fff); --sn-soft: color-mix(in srgb, var(--sf-paper, #fff) 80%, var(--sf-ink)); --sn-link: var(--sf-paper, #fff); --sn-well: color-mix(in srgb, var(--sf-paper, #fff) 12%, var(--sf-ink)); }
.sn *, .sn *::before, .sn *::after { box-sizing: border-box; }
.sn h2, .sn h3 { color: var(--sn-fg); }
.sn a:focus-visible { outline-color: var(--sn-fg); }
.sn__wrap { display: flex; flex-direction: column; gap: clamp(28px, 4vw, 56px); }
.sn__head { display: flex; flex-direction: column; align-items: center; gap: 10px; max-inline-size: 40rem; margin-inline: auto; text-align: center; }
.sn__eyebrow { font-size: 14px; font-weight: 700; color: var(--sn-soft); }
.sn__heading { font-size: clamp(36px, 5vw, 68px); line-height: 1.15; }
.sn__line { color: var(--sn-soft); font-size: clamp(15px, 1.1vw, 17px); }
.sn__looks { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(24px, 3vw, 40px) clamp(14px, 2.4vw, 32px); margin: 0; padding: 0; list-style: none; }
.sn__look { display: flex; flex-direction: column; align-items: center; gap: 8px; min-inline-size: 0; text-align: center; }
.sn__arch { position: relative; inline-size: 100%; aspect-ratio: 3 / 4; margin-block-end: 8px; overflow: hidden; border-radius: 999px 999px var(--sf-radius) var(--sf-radius); background: var(--sn-well); }
.sn__arch::after { content: ""; position: absolute; inset: 7px; border: 1px solid var(--sn-frame); border-radius: 999px 999px calc(var(--sf-radius) * 0.6) calc(var(--sf-radius) * 0.6); pointer-events: none; }
.sn__img { display: block; inline-size: 100%; block-size: 100%; object-fit: cover; }
.sn__name { font-size: clamp(26px, 2.6vw, 38px); line-height: 1.2; overflow-wrap: anywhere; }
.sn__pieces { max-inline-size: 24em; color: var(--sn-soft); font-size: 14px; line-height: 1.6; overflow-wrap: anywhere; }
.sn__link { display: inline-flex; align-items: center; min-block-size: 44px; color: var(--sn-link); font-weight: 700; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.32em; overflow-wrap: anywhere; }
.sn__link span { padding-inline-end: 0.3em; }
@media (min-width: 900px) { .sn__looks { grid-template-columns: repeat(4, minmax(0, 1fr)); } }`;

const TEXT = (id: string, ar: string, en: string, value: [string, string] = ["", ""]) => ({ id, type: "text", label: bi(ar, en), default: bi(...value) });
const AREA = (id: string, ar: string, en: string, value: [string, string] = ["", ""]) => ({ id, type: "textarea", label: bi(ar, en), default: bi(...value) });

/** Two days and two seasons, as names only: the seller writes each look's pieces. */
const LOOK_DEFAULTS: readonly (readonly [string, string])[] = [
  ["الجمعة", "Friday"],
  ["العيد", "Eid"],
  ["الصيف", "Summer"],
  ["الشتاء", "Winter"],
];

export function seasons(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("حسب المناسبة والموسم", "By occasion and season"),
      settings: [
        choice("tone", ["اللون", "Colour"], [["shelf", "لون هادئ", "Soft"], ["page", "لون الصفحة", "Page"], ["ink", "لون الكتابة (غامق)", "Text colour (dark)"]]),
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading", ["لكل مناسبة وموسم", "For every occasion and season"]),
        AREA("line", "سطر تحت العنوان", "Line under the heading"),
        { id: "categories", type: "collection_list", label: bi("قسم كل خانة بالترتيب", "Each look's category, in order"), limit: SEASON_LOOKS, default: { source: "all", limit: SEASON_LOOKS } },
        TEXT("cta", "كلمة قبل اسم القسم", "Word before the category name", ["تسوّق", "Shop"]),
        ...LOOK_DEFAULTS.flatMap((title, i) => {
          const n = i + 1;
          return [
            TEXT(`look_${n}_title`, `الخانة ${n}: المناسبة أو الموسم`, `Look ${n}: occasion or season`, [title[0], title[1]]),
            AREA(`look_${n}_pieces`, `الخانة ${n}: القطع`, `Look ${n}: pieces`),
            { id: `look_${n}_image`, type: "image_picker", label: bi(`الخانة ${n}: الصورة (وإلا صورة القسم)`, `Look ${n}: photo (else the category's)`) },
            TEXT(`look_${n}_alt`, `الخانة ${n}: وصف الصورة`, `Look ${n}: image description`),
          ];
        }),
      ],
    },
  };
}
