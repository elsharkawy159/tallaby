/**
 * The occasion board (Hindam's signature section, `KitSection` shape; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §3.2): formal
 * menswear as looks for an occasion (a wedding, Eid, the office, the
 * weekend), each one tap from the category that holds its main piece.
 *
 * - A heading (`eyebrow`, `heading`, `line`), then up to four looks in a list
 *   (`look_N_title`, `look_N_pieces`, `look_N_image`, `look_N_alt`): a photo
 *   with a paper swing tag on its top corner that names the occasion, then the
 *   pieces of the look as a ruled list. `look_N_pieces` is one line, the
 *   pieces separated by commas (Arabic «،» or Latin ","); each piece's last
 *   full stop is dropped, so a line written as a sentence still lists cleanly.
 * - Look N links to the Nth category of `categories` (a `collection_list` the
 *   seller picks; by default the store's first four), with the words
 *   `cta` + the category's own name. A look with no photo of its own shows its
 *   category's photo; with neither it shows its tag and pieces only.
 * - The looks are not a sequence, so nothing is numbered. On a phone they
 *   swipe sideways (each look snaps to the start edge, the next one peeks);
 *   from 900px they stand four across.
 * - `tone`: on the ink colour (default: the charcoal band), the brand colour
 *   or the page.
 *
 * Every part hides on its own: a look with no title and no pieces is
 * skipped, the list hides with none, and the section draws nothing with
 * neither a heading nor a look. Nothing here states a fabric, a fit or a
 * service: every word is the seller's (settings). Logical properties only; no
 * `:has()`, no script. Motion marks (F-148a): the heading (word by word when
 * asked), the lines and each look in turn; no scroll effect, nothing pins.
 * No React here.
 */
import type { KitSection } from "../../kit/compose";
import { choice } from "../../kit/snippets/hero-parts";
import { bi, tr } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";

export const OCCASION_LOOKS = 4;
export const OCCASION_TONES = ["ink", "brand", "page"] as const;

const range = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

const lookShown = (n: number) => `s.look_${n}_title != blank or s.look_${n}_pieces != blank`;

/** The pieces of look N as a list: commas (Arabic or Latin) split it, a full stop at the end is dropped. */
const PIECES = (n: number) => `{%- if s.look_${n}_pieces != blank -%}
{%- assign o_parts = s.look_${n}_pieces | replace: "،", "|" | replace: ",", "|" | split: "|" -%}
<ul class="oc__pieces" data-setting="look_${n}_pieces">{%- for o_piece in o_parts -%}{%- assign o_text = o_piece | strip | remove_last: "." | strip -%}{%- if o_text != blank -%}<li class="oc__piece">{{ o_text }}</li>{%- endif -%}{%- endfor -%}</ul>
{%- endif -%}`;

const LOOK = (n: number) => `{%- if ${lookShown(n)} -%}
{%- assign o_cat = nil -%}{%- for c in s.categories -%}{%- if forloop.index == ${n} -%}{%- assign o_cat = c -%}{%- endif -%}{%- endfor -%}
{%- assign o_img = s.look_${n}_image -%}{%- if o_img == blank and o_cat -%}{%- assign o_img = o_cat.image -%}{%- endif -%}
<li class="oc__look"${MO.item}>
<div class="oc__media{% if o_img == blank %} oc__media--bare{% endif %}">
{%- if o_img != blank -%}<div class="oc__pic"><img class="oc__img"{% if s.look_${n}_image != blank %} data-setting="look_${n}_image"{% endif %} src="{{ o_img | image_url }}" alt="{{ s.look_${n}_alt }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 24vw, 78vw"></div>{%- endif -%}
{%- if s.look_${n}_title != blank -%}<h3 class="oc__tag" data-setting="look_${n}_title">{{ s.look_${n}_title }}</h3>{%- endif -%}
</div>
<div class="oc__body">
${PIECES(n)}
{%- if o_cat -%}<a class="oc__link" href="{{ o_cat.url }}">{%- if s.cta != blank -%}<span data-setting="cta">{{ s.cta }}</span> {% endif -%}{{ o_cat.title }}</a>{%- endif -%}
</div>
</li>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign has_looks = false -%}{%- if ${range(OCCASION_LOOKS).map(lookShown).join(" or ")} -%}{%- assign has_looks = true -%}{%- endif -%}
{%- if s.heading != blank or has_looks -%}
<section class="oc oc--{{ s.tone }}" dir="{{ shop.dir }}" aria-label="${tr("إطلالات المناسبات", "Looks for the occasion")}">
<div class="wrap oc__wrap">
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}<div class="oc__head">
{%- if s.eyebrow != blank -%}<p class="oc__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="oc__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="oc__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>{%- endif -%}
{%- if has_looks -%}<ul class="oc__looks">
${range(OCCASION_LOOKS).map(LOOK).join("\n")}
</ul>{%- endif -%}
</div>
</section>
{%- endif -%}`;

/** The swing tag's paper and string: the page colour and the ink, so the tag reads on any band. */
const TAG_PAPER = "var(--sf-paper, #fff)";

const CSS = `${BASE_CSS}
.oc { --oc-bg: var(--sf-ink); --oc-fg: var(--sf-paper, #fff); --oc-soft: color-mix(in srgb, var(--sf-paper, #fff) 78%, var(--sf-ink)); --oc-link: var(--sf-paper, #fff); --oc-line: color-mix(in srgb, var(--sf-paper, #fff) 22%, transparent); box-sizing: border-box; background: var(--oc-bg); color: var(--oc-fg); }
.oc--brand { --oc-bg: var(--sf-brand); --oc-fg: var(--sf-brand-ink); --oc-soft: color-mix(in srgb, var(--sf-brand-ink) 80%, var(--sf-brand)); --oc-link: var(--sf-brand-ink); --oc-line: color-mix(in srgb, var(--sf-brand-ink) 26%, transparent); }
.oc--page { --oc-bg: var(--sf-paper, #fff); --oc-fg: var(--sf-ink); --oc-soft: var(--sf-muted); --oc-link: var(--sf-brand); --oc-line: var(--sf-line, color-mix(in srgb, var(--sf-ink) 18%, transparent)); }
.oc *, .oc *::before, .oc *::after { box-sizing: border-box; }
.oc h2, .oc h3 { color: var(--oc-fg); }
.oc a:focus-visible { outline-color: var(--oc-fg); }
.oc__wrap { display: flex; flex-direction: column; gap: clamp(24px, 4vw, 48px); }
.oc__head { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; max-inline-size: 44rem; }
.oc__eyebrow { font-size: 14px; font-weight: 700; color: var(--oc-soft); }
.oc__heading { font-size: clamp(34px, 4.6vw, 64px); line-height: 1.2; }
.oc__line { color: var(--oc-soft); font-size: clamp(15px, 1.1vw, 17px); }
.oc__looks { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 78%); gap: 16px; margin: 0; margin-inline: calc(-1 * clamp(20px, 4vw, 64px)); padding: 0 clamp(20px, 4vw, 64px) 8px; list-style: none; overflow-x: auto; overscroll-behavior-inline: contain; scroll-snap-type: inline mandatory; scroll-padding-inline: clamp(20px, 4vw, 64px); scrollbar-width: thin; }
.oc__look { display: flex; flex-direction: column; gap: 16px; min-inline-size: 0; scroll-snap-align: start; }
.oc__media { position: relative; padding-block-start: 22px; }
.oc__media--bare { padding-block-start: 0; }
.oc__pic { aspect-ratio: 3 / 4; overflow: hidden; border-radius: var(--sf-radius); background: color-mix(in srgb, var(--oc-fg) 10%, transparent); }
.oc__img { display: block; inline-size: 100%; block-size: 100%; object-fit: cover; }
.oc__tag { position: absolute; inset-block-start: 0; inset-inline-start: 14px; z-index: 1; display: flex; align-items: center; gap: 10px; max-inline-size: calc(100% - 28px); margin: 0; padding: 10px 16px 10px 14px; background: ${TAG_PAPER}; color: var(--sf-ink); font-size: clamp(22px, 2vw, 28px); line-height: 1.15; box-shadow: 0 10px 24px rgb(0 0 0 / 0.18); overflow-wrap: anywhere; }
.oc .oc__tag { color: var(--sf-ink); }
.oc__tag::before { content: ""; flex: none; inline-size: 9px; block-size: 9px; border-radius: 50%; background: var(--oc-bg); box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--sf-ink) 45%, transparent); }
.oc__media--bare .oc__tag { position: static; align-self: flex-start; }
.oc__body { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; min-inline-size: 0; }
.oc__pieces { inline-size: 100%; margin: 0; padding: 0; list-style: none; border-block-start: 1px solid var(--oc-line); }
.oc__piece { padding-block: 9px; border-block-end: 1px solid var(--oc-line); color: var(--oc-soft); font-size: 15px; line-height: 1.5; overflow-wrap: anywhere; }
.oc__link { display: inline-flex; align-items: center; min-block-size: 44px; color: var(--oc-link); font-weight: 700; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.32em; overflow-wrap: anywhere; }
.oc__link span { padding-inline-end: 0.3em; }
@media (min-width: 900px) {
  .oc__looks { grid-auto-columns: minmax(0, 1fr); gap: clamp(16px, 2vw, 28px); margin-inline: 0; padding: 0; overflow: visible; scroll-snap-type: none; }
}`;

const TEXT = (id: string, ar: string, en: string, value: [string, string] = ["", ""]) => ({ id, type: "text", label: bi(ar, en), default: bi(...value) });
const AREA = (id: string, ar: string, en: string, value: [string, string] = ["", ""]) => ({ id, type: "textarea", label: bi(ar, en), default: bi(...value) });

/** Four occasions, as names only: the seller writes each look's pieces. */
const LOOK_DEFAULTS: readonly (readonly [string, string])[] = [
  ["الزفاف", "Wedding"],
  ["العيد", "Eid"],
  ["العمل", "Office"],
  ["نهاية الأسبوع", "Weekend"],
];

export function occasions(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("إطلالات المناسبات", "Looks for the occasion"),
      settings: [
        choice("tone", ["اللون", "Colour"], [["ink", "لون الكتابة (غامق)", "Text colour (dark)"], ["brand", "لون المتجر", "Brand colour"], ["page", "لون الصفحة", "Page"]]),
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading", ["إطلالة لكل مناسبة", "A look for every occasion"]),
        AREA("line", "سطر تحت العنوان", "Line under the heading"),
        { id: "categories", type: "collection_list", label: bi("قسم كل إطلالة بالترتيب", "Each look's category, in order"), limit: OCCASION_LOOKS, default: { source: "all", limit: OCCASION_LOOKS } },
        TEXT("cta", "كلمة قبل اسم القسم", "Word before the category name", ["تسوّق", "Shop"]),
        ...LOOK_DEFAULTS.flatMap((title, i) => {
          const n = i + 1;
          return [
            TEXT(`look_${n}_title`, `الإطلالة ${n}: المناسبة`, `Look ${n}: occasion`, [title[0], title[1]]),
            AREA(`look_${n}_pieces`, `الإطلالة ${n}: القطع (بينها فاصلة)`, `Look ${n}: pieces (separated by commas)`),
            { id: `look_${n}_image`, type: "image_picker", label: bi(`الإطلالة ${n}: الصورة (وإلا صورة القسم)`, `Look ${n}: photo (else the category's)`) },
            TEXT(`look_${n}_alt`, `الإطلالة ${n}: وصف الصورة`, `Look ${n}: image description`),
          ];
        }),
      ],
    },
  };
}
