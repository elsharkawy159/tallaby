/**
 * Story: a few words and a photo (on a phone the photo comes first). Every
 * part is optional: with no photo the words take the whole row, with no words
 * the photo stands alone, with neither nothing is drawn.
 *
 * Runtime settings (F-146f; `media_side` was the build-time `mediaSide`
 * option, which now only sets its default, so theme call sites still work):
 * - `media_side`: the photo at the `start` or `end` of the reading direction.
 * - `layout`: `split` (side by side), `circle` (a round photo in a coloured
 *   ring), `overlap` (a wide photo with the words on a card over its corner),
 *   `wide` (the heading, then a wide photo, then the text and button under
 *   it), `inset` (the words on a brand-coloured panel, the photo rising out
 *   of its top edge) or `two-tone` (a brand-coloured half and a photo half in
 *   one rounded block).
 * - `ratio`: the photo's shape in `split`: `portrait`, `square` or `landscape`.
 * - `tone`: the section's colour, `page`, `shelf` or `brand`.
 * - `button_style`: `solid`, `outline` or `link` (underlined, with an arrow).
 * - `text_2`: a second paragraph. `point` blocks (up to 6): a ticked list
 *   under the text.
 * Motion only through the shared Motion settings (`../section-motion.ts`): its photo can drift (parallax).
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";

const SETTINGS = [
  { id: "eyebrow", type: "text", label: bi("سطر صغير فوق العنوان", "Small line above the heading"), default: bi("قصتنا", "Our story") },
  { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("نختار كل قطعة بعناية", "Every piece, chosen with care") },
  { id: "text", type: "textarea", label: bi("النص", "Text"), default: bi("نبدأ من التفاصيل الصغيرة، ونجهّز كل طلب بنفس الاهتمام قبل أن يصل إلى باب بيتك.", "We start with the small details and prepare every order with the same attention before it reaches your door.") },
  { id: "button", type: "text", label: bi("نص الزر", "Button text"), default: bi("اعرف المزيد", "Learn more") },
  { id: "link", type: "url", label: bi("رابط الزر", "Button link") },
  { id: "image", type: "image_picker", label: bi("الصورة", "Image") },
  { id: "image_alt", type: "text", label: bi("وصف الصورة", "Image description"), default: bi("", "") },
];

const ARROW = `<svg class="st__arrow" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>`;
const TICK = `<svg class="st__tick" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;

const IS_POINT = `b.type == "point" and b.settings.text != blank`;
const POINTS = `{%- if n_pt > 0 -%}<ul class="st__points">{%- for b in section.blocks -%}{%- if ${IS_POINT} -%}<li class="st__point"${MO.item}>${TICK}<span data-setting="{{ b.id }}.text">{{ b.settings.text }}</span></li>{%- endif -%}{%- endfor -%}</ul>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign has_img = false -%}{%- if s.image != blank -%}{%- assign has_img = true -%}{%- endif -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- assign n_pt = 0 -%}{%- for b in section.blocks -%}{%- if ${IS_POINT} -%}{%- assign n_pt = n_pt | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- assign has_copy = false -%}{%- if s.eyebrow != blank or s.heading != blank or s.text != blank or s.text_2 != blank or n_pt > 0 or has_btn -%}{%- assign has_copy = true -%}{%- endif -%}
{%- if has_copy or has_img -%}
<section class="st st--media-{{ s.media_side }} st--{{ s.layout }} st--r-{{ s.ratio }} st--tone-{{ s.tone }} st--btn-{{ s.button_style }}{% unless has_img %} st--noimg{% endunless %}{% unless has_copy %} st--nocopy{% endunless %}" dir="{{ shop.dir }}" aria-label="${tr("قصتنا", "Our story")}">
<div class="wrap st__inner">
{%- if has_img -%}<div class="st__media"${MO.media}${MO.frame}><img data-setting="image" src="{{ s.image | image_url }}" alt="{{ s.image_alt }}" loading="lazy" decoding="async" sizes="(min-width: 768px) 50vw, 100vw"${MO.scroll}></div>{%- endif -%}
{%- if has_copy -%}<div class="st__text">
{%- if s.eyebrow != blank -%}<p class="st__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="st__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.text != blank -%}<p class="st__body" data-setting="text"${MO.text}>{{ s.text }}</p>{%- endif -%}
{%- if s.text_2 != blank -%}<p class="st__body" data-setting="text_2"${MO.text}>{{ s.text_2 }}</p>{%- endif -%}
${POINTS}
{%- if has_btn -%}{%- if s.button_style == "link" -%}<a class="st__link" href="{{ s.link }}"${MO.text}><span data-setting="button">{{ s.button }}</span>${ARROW}</a>{%- else -%}<a class="button st__btn" href="{{ s.link }}" data-setting="button"${MO.text}>{{ s.button }}</a>{%- endif -%}{%- endif -%}
</div>{%- endif -%}
</div>
</section>
{%- endif -%}`;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
/** Kit tokens have no accent colour yet: a theme may set `--sf-accent`, else a light brand tint (as `hero-split`). */
const ACCENT = "var(--sf-accent, color-mix(in srgb, var(--sf-brand) 45%, var(--sf-paper, #fff)))";
const PANEL_RADIUS = "max(20px, calc(var(--sf-radius, 8px) * 2.5))";

/** The words on the brand colour (`tone: brand`, the inset panel, the two-tone half). */
const onBrand = (scope: string) => `${scope} { color: var(--sf-brand-ink); }
${scope} .st__title { color: var(--sf-brand-ink); }
${scope} .st__eyebrow { color: var(--sf-brand-ink); opacity: 0.85; }
${scope} .st__body, ${scope} .st__point { color: color-mix(in srgb, var(--sf-brand-ink) 86%, transparent); }
${scope} .st__tick { color: var(--sf-brand-ink); }
${scope} .st__points, ${scope} .st__point { border-color: color-mix(in srgb, var(--sf-brand-ink) 24%, transparent); }
${scope} .st__btn { background: var(--sf-brand-ink); color: var(--sf-brand); }
${scope} a:focus-visible { outline-color: var(--sf-brand-ink); }`;

const CSS = `${BASE_CSS}
.st { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.st *, .st *::before, .st *::after { box-sizing: border-box; }
.st__inner { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(24px, 4vw, 72px); align-items: center; padding-block: clamp(48px, 7vw, 120px); }
.st__media { min-inline-size: 0; overflow: hidden; border-radius: var(--sf-radius); aspect-ratio: 4 / 5; background: color-mix(in srgb, var(--sf-ink) 7%, transparent); }
.st__media img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.st__text { display: flex; flex-direction: column; align-items: flex-start; gap: clamp(12px, 1.4vw, 20px); min-inline-size: 0; max-inline-size: 36rem; }
.st__eyebrow { font-size: 14px; font-weight: 600; color: var(--sf-muted); }
.st__title { font-size: clamp(30px, 3.6vw, 60px); }
.st__body { font-size: clamp(16px, 1.2vw, 19px); color: var(--sf-muted); max-inline-size: 34em; }
.st__btn { margin-block-start: 6px; }
.st__btn:hover { filter: brightness(1.08); }
.st--noimg .st__inner { justify-items: center; text-align: center; }
.st--noimg .st__text { align-items: center; }
.st--nocopy .st__media { aspect-ratio: 16 / 9; }
@media (min-width: 768px) {
  .st:not(.st--noimg):not(.st--nocopy) .st__inner { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .st--media-end:not(.st--noimg) .st__media { order: 1; }
  .st__media { aspect-ratio: 4 / 5; }
  .st--nocopy .st__media { aspect-ratio: 16 / 9; }
}
/* Shared parts: the ticked list, the outline and link buttons, the tones */
.st__points { display: flex; flex-direction: column; inline-size: 100%; max-inline-size: 30rem; margin: 0; padding: 0; list-style: none; border-block-start: 1px solid color-mix(in srgb, var(--sf-ink) 14%, transparent); }
.st__point { display: flex; align-items: flex-start; gap: 12px; padding-block: 14px; border-block-end: 1px solid color-mix(in srgb, var(--sf-ink) 14%, transparent); font-weight: 500; line-height: 1.5; }
.st__tick { flex: none; margin-block-start: 1px; color: var(--sf-brand); }
.st--btn-outline .st__btn { background: transparent; color: inherit; box-shadow: inset 0 0 0 2px currentColor; border-radius: 999px; }
.st__link { display: inline-flex; align-items: center; gap: 8px; min-block-size: 44px; font-weight: 600; text-decoration: underline; }
.st__arrow { flex: none; transition: transform 0.2s ease; }
.st[dir="rtl"] .st__arrow { transform: scaleX(-1); }
.st__link:hover .st__arrow { transform: translateX(4px); }
.st[dir="rtl"] .st__link:hover .st__arrow { transform: scaleX(-1) translateX(4px); }
.st--tone-shelf { background: ${SHELF}; }
.st--tone-brand { background: var(--sf-brand); }
${onBrand(".st--tone-brand")}
.st--tone-brand.st--btn-outline .st__btn { background: transparent; color: var(--sf-brand-ink); }
/* Photo shapes (split) */
.st--r-square .st__media { aspect-ratio: 1 / 1; }
.st--r-landscape .st__media { aspect-ratio: 4 / 3; }
/* Circle: a round photo in a coloured ring */
.st--circle .st__media { justify-self: center; inline-size: min(100%, 260px); aspect-ratio: 1 / 1; border-radius: 50%; border: 12px solid ${ACCENT}; }
/* Overlap: a wide photo, the words on a card over its corner */
.st--overlap .st__inner { display: flex; flex-direction: column; align-items: stretch; gap: 0; }
.st--overlap .st__media { aspect-ratio: 4 / 3; border-radius: ${PANEL_RADIUS}; }
.st--overlap .st__text { position: relative; z-index: 1; margin-block-start: -40px; margin-inline: 12px; padding: 20px; border-radius: ${PANEL_RADIUS}; background: var(--sf-paper, #fff); color: var(--sf-ink); box-shadow: 0 16px 40px color-mix(in srgb, var(--sf-ink) 14%, transparent); }
.st--overlap.st--noimg .st__text { margin: 0; }
/* Wide: the heading, a wide photo, then the text and button under it */
.st--wide .st__inner { align-items: start; }
.st--wide .st__text { display: contents; }
.st--wide .st__eyebrow, .st--wide .st__title { order: -2; }
.st--wide .st__title { max-inline-size: 20ch; }
.st--wide .st__media { order: -1; aspect-ratio: 4 / 3; border-radius: ${PANEL_RADIUS}; }
.st--wide .st__body, .st--wide .st__points { max-inline-size: 52ch; }
.st--wide .st__btn, .st--wide .st__link { justify-self: start; }
/* Inset: a brand panel, the photo rising out of its top edge */
.st--inset .st__inner { padding-block: clamp(24px, 4vw, 48px); }
.st--inset .st__inner > * { min-inline-size: 0; }
.st--inset .st__text { padding: 24px 20px 28px; border-radius: ${PANEL_RADIUS}; background: var(--sf-brand); max-inline-size: none; }
.st--inset .st__media { aspect-ratio: 4 / 3; border-radius: ${PANEL_RADIUS}; }
${onBrand(".st--inset .st__text")}
/* Two-tone: a brand half and a photo half in one block */
.st--two-tone .st__inner { gap: 0; overflow: hidden; border-radius: ${PANEL_RADIUS}; background: var(--sf-brand); padding: 0; inline-size: calc(100% - 2 * clamp(20px, 4vw, 64px)); max-inline-size: calc(var(--sf-max-width) - 2 * clamp(20px, 4vw, 64px)); margin: clamp(32px, 4vw, 48px) auto; }
.st--two-tone .st__media { aspect-ratio: 4 / 3; border-radius: 0; }
.st--two-tone .st__text { align-items: center; justify-self: center; max-inline-size: 30rem; padding: 40px 24px 44px; text-align: center; }
${onBrand(".st--two-tone .st__text")}
@media (min-width: 768px) {
  .st--circle .st__media { inline-size: min(100%, 380px); border-width: 14px; aspect-ratio: 1 / 1; }
  .st--overlap .st__inner { display: grid; grid-template-columns: minmax(0, 1fr); position: relative; padding-block-end: calc(clamp(48px, 7vw, 120px) + 48px); }
  .st--overlap:not(.st--noimg):not(.st--nocopy) .st__inner { grid-template-columns: minmax(0, 1fr); }
  .st--overlap .st__media { aspect-ratio: 21 / 9; }
  .st--overlap .st__text { position: absolute; inset-block-end: calc(clamp(48px, 7vw, 120px) - 8px); inset-inline-end: calc(clamp(20px, 4vw, 64px) + 40px); max-inline-size: 440px; margin: 0; padding: 32px; }
  .st--overlap.st--media-end .st__text { inset-inline-end: auto; inset-inline-start: calc(clamp(20px, 4vw, 64px) + 40px); }
  .st--overlap.st--nocopy .st__inner, .st--overlap.st--noimg .st__inner { padding-block-end: clamp(48px, 7vw, 120px); }
  .st--overlap.st--noimg .st__text { position: static; }
  .st--wide:not(.st--noimg):not(.st--nocopy) .st__inner { grid-template-columns: minmax(0, 1fr) auto; grid-auto-flow: row dense; column-gap: 24px; row-gap: 20px; }
  .st--wide .st__eyebrow, .st--wide .st__title, .st--wide .st__media { grid-column: 1 / -1; }
  .st--wide .st__media { aspect-ratio: 21 / 9; margin-block-end: 8px; }
  .st--wide .st__body, .st--wide .st__points { grid-column: 1; }
  .st--wide .st__btn, .st--wide .st__link { grid-column: 2; align-self: start; margin: 0; }
  .st--inset .st__inner { align-items: start; padding-block-start: clamp(72px, 8vw, 120px); }
  .st--inset:not(.st--noimg):not(.st--nocopy) .st__inner { gap: 0; }
  .st--inset .st__text { block-size: 100%; justify-content: center; padding: 56px; padding-inline-end: calc(56px + 40px); border-start-end-radius: 0; border-end-end-radius: 0; }
  .st--inset .st__media { aspect-ratio: 4 / 5; margin-block-start: -72px; margin-inline-start: -40px; box-shadow: 0 18px 40px color-mix(in srgb, var(--sf-ink) 18%, transparent); }
  .st--inset.st--media-start .st__text { padding-inline-end: 56px; padding-inline-start: calc(56px + 40px); border-radius: ${PANEL_RADIUS}; border-start-start-radius: 0; border-end-start-radius: 0; }
  .st--inset.st--media-start .st__media { margin-inline-start: 0; margin-inline-end: -40px; position: relative; z-index: 1; }
  .st--inset.st--noimg .st__text, .st--inset.st--nocopy .st__media { border-radius: ${PANEL_RADIUS}; margin: 0; padding-inline: 56px; }
  .st--two-tone .st__inner { align-items: stretch; }
  .st--two-tone .st__media { aspect-ratio: auto; block-size: 100%; min-block-size: 420px; }
  .st--two-tone .st__text { align-self: center; padding: 56px 48px; }
}
@media (prefers-reduced-motion: reduce) { .st__arrow { transition: none; } }`;

export function story(opts: { mediaSide?: "start" | "end" } = {}): KitSection {
  const side = opts.mediaSide === "end" ? "end" : "start";
  return {
    motion: { scroll: ["parallax"] },
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("صورة وكلام", "Image with text"),
      settings: [
        ...SETTINGS,
        { id: "text_2", type: "textarea", label: bi("فقرة ثانية", "Second paragraph"), default: bi("", "") },
        choice("media_side", ["مكان الصورة", "Photo side"], [["start", "في البداية", "At the start"], ["end", "في النهاية", "At the end"]], side),
        choice("layout", ["الترتيب", "Layout"], [
          ["split", "صورة بجانب الكلام", "Photo beside the words"], ["circle", "صورة دائرية بإطار", "Round photo in a ring"],
          ["overlap", "بطاقة فوق صورة عريضة", "Card over a wide photo"], ["wide", "صورة عريضة وتحتها الكلام", "Wide photo, words under it"],
          ["inset", "لوحة ملونة بصورة طالعة", "Colour panel, photo rising"], ["two-tone", "نصف ملون ونصف صورة", "Colour half and photo half"],
        ]),
        choice("ratio", ["شكل الصورة", "Photo shape"], [["portrait", "طولية", "Portrait"], ["square", "مربعة", "Square"], ["landscape", "عرضية", "Landscape"]]),
        choice("tone", ["الخلفية", "Background"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"], ["brand", "لون المتجر", "Brand colour"]]),
        choice("button_style", ["شكل الزر", "Button style"], [["solid", "زر", "Button"], ["outline", "زر بإطار", "Outline button"], ["link", "رابط بسهم", "Link with an arrow"]]),
      ],
      blocks: [{ type: "point", name: bi("نقطة", "Point"), settings: [{ id: "text", type: "text", label: bi("النقطة", "Point"), default: bi("", "") }] }],
      max_blocks: 6,
    },
  };
}
