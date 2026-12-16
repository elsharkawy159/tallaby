/**
 * Statistics: the seller's own figures, one `stat` block each (a value such
 * as "24/7" or "+100" and a short label). The section never makes a number
 * up: every value is typed by the seller, and the library's demo values are
 * plain facts of any online store. A stat with no value and no label is
 * skipped; with none left the section draws nothing.
 *
 * - `layout`: `tiles` (brand tiles), `panel` (a soft panel, the heading as its
 *   first cell), `strip` (one bordered strip of cells), `band` (a brand band
 *   on one line), `split` (the heading at the start, a hairline grid beside
 *   it), `photo` (a photo beside the heading and a grid; without a photo it
 *   is `split`), `timeline` (an axis with a dot per stat, the last in the
 *   brand colour), `bars` (labels with a bar of `percent`) or `sentence` (one
 *   large sentence: each stat's label, then its value highlighted, then
 *   `sentence_end`).
 * - `count_up`: the figures count up once when they scroll into view, through
 *   the renderer's own count-up runtime (`data-sf-count`; off with reduced
 *   motion, and a value with no number in it stays as written).
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";

const DRAWN = `{%- assign d = false -%}{%- if b.type == "stat" -%}{%- assign t = b.settings -%}{%- if t.value != blank or t.label != blank -%}{%- assign d = true -%}{%- endif -%}{%- endif -%}`;

/** The value, with the count-up copies when `count_up` is on (the final text is in the HTML for readers and search). */
const VALUE = (cls: string) => `{%- if t.value != blank -%}{%- if s.count_up -%}<span class="${cls}" data-setting="{{ b.id }}.value"><span data-sf-count><span class="st__sr">{{ t.value }}</span><span class="st__cbox" aria-hidden="true"><span class="st__cspace">{{ t.value }}</span><span class="st__clive" data-sf-count-live>{{ t.value }}</span></span></span></span>{%- else -%}<span class="${cls}" data-setting="{{ b.id }}.value">{{ t.value }}</span>{%- endif -%}{%- endif -%}`;

const LABEL = `{%- if t.label != blank -%}<span class="st__label" data-setting="{{ b.id }}.label">{{ t.label }}</span>{%- endif -%}`;

const BAR = `{%- if s.layout == "bars" -%}{%- assign pct = t.percent | default: 0 -%}{%- if pct > 100 -%}{%- assign pct = 100 -%}{%- endif -%}<span class="st__track" aria-hidden="true"><span class="st__fill" style="inline-size: {{ pct }}%"></span></span>{%- endif -%}`;

const ITEM = `<li class="st__item"${MO.item}>{%- if s.layout == "bars" -%}<span class="st__row">${LABEL}${VALUE("st__value")}</span>${BAR}{%- else -%}${VALUE("st__value")}${LABEL}{%- endif -%}</li>`;

const LOOP = (item: string) => `{%- for b in section.blocks -%}${DRAWN}{%- if d -%}${item}{%- endif -%}{%- endfor -%}`;

const SENTENCE = `<h2 class="st__sentence">${LOOP(`{%- if t.label != blank -%}<span class="st__words" data-setting="{{ b.id }}.label">{{ t.label }}</span>{%- endif -%}${VALUE("st__mark")}`)}{%- if s.sentence_end != blank -%}<span class="st__words" data-setting="sentence_end">{{ s.sentence_end }}</span>{%- endif -%}</h2>`;

const HEAD = `{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}<header class="st__head">
{%- if s.eyebrow != blank -%}<p class="st__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="st__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="st__intro" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</header>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n = 0 -%}${LOOP(`{%- assign n = n | plus: 1 -%}`)}
{%- if n > 0 -%}
{%- assign has_img = false -%}{%- if s.layout == "photo" and s.image != blank -%}{%- assign has_img = true -%}{%- endif -%}
<section class="st st--{{ s.layout }} st--c{{ s.columns }} st--tone-{{ s.tone }} st--align-{{ s.align }}{% if has_img %} st--img{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("بالأرقام", "In numbers")}">
<div class="wrap st__wrap">
{%- if s.layout == "sentence" -%}${SENTENCE}
{%- else -%}
{%- if has_img -%}<div class="st__media"${MO.media}><img class="st__img" src="{{ s.image | image_url }}" alt="{{ s.image_alt }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 45vw, 100vw" data-setting="image"></div>{%- endif -%}
<div class="st__body">${HEAD}<ul class="st__list">${LOOP(ITEM)}</ul></div>
{%- endif -%}
</div>
</section>
{%- endif -%}`;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const PAPER = "var(--sf-paper, #fff)";
const LINE = "color-mix(in srgb, var(--sf-ink) 12%, transparent)";
const RADIUS = "calc(var(--sf-radius, 8px) + 12px)";
const ACCENT = "var(--sf-accent, var(--sf-brand))";

const CSS = `${BASE_CSS}
.st { --st-bg: ${PAPER}; --st-ink: var(--sf-ink); --st-muted: var(--sf-muted); --st-line: ${LINE}; box-sizing: border-box; background: var(--st-bg); color: var(--st-ink); }
.st *, .st *::before, .st *::after { box-sizing: border-box; }
.st--tone-shelf { --st-bg: ${SHELF}; }
.st--tone-brand, .st--band { --st-bg: var(--sf-brand); --st-ink: var(--sf-brand-ink); --st-muted: color-mix(in srgb, var(--sf-brand-ink) 82%, transparent); --st-line: color-mix(in srgb, var(--sf-brand-ink) 24%, transparent); }
.st__wrap { display: grid; gap: clamp(24px, 3.4vw, 48px); padding-block: clamp(40px, 5vw, 88px); }
.st__body { display: grid; gap: clamp(20px, 3vw, 40px); min-inline-size: 0; }
.st__head { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; max-inline-size: 40rem; }
.st--align-center .st__head { align-items: center; margin-inline: auto; text-align: center; }
.st__eyebrow { font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.st--tone-brand .st__eyebrow, .st--band .st__eyebrow { color: inherit; opacity: 0.85; }
.st__heading { color: inherit; }
.st__intro { max-inline-size: 34em; color: var(--st-muted); }
/* Stats */
.st__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(16px, 2vw, 24px); margin: 0; padding: 0; list-style: none; }
.st__item { display: flex; flex-direction: column; gap: 6px; min-inline-size: 0; }
.st--align-center .st__item { align-items: center; text-align: center; }
.st__value { font-family: var(--sf-font-heading); font-size: clamp(34px, 4vw, 56px); font-weight: 700; line-height: 1.1; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.st__label { font-size: 15px; line-height: 1.5; color: var(--st-muted); }
.st__sr { position: absolute; inline-size: 1px; block-size: 1px; margin: -1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.st__cbox { display: inline-grid; font-variant-numeric: tabular-nums; }
.st__cspace { grid-area: 1 / 1; visibility: hidden; }
.st__clive { grid-area: 1 / 1; }
/* Tiles: brand tiles */
.st--tiles .st__list { gap: 10px; }
.st--tiles .st__item { gap: 8px; padding-block: clamp(20px, 2.4vw, 30px); padding-inline: clamp(16px, 2vw, 26px); border-radius: ${RADIUS}; background: var(--sf-brand); color: var(--sf-brand-ink); }
.st--tiles .st__value { color: ${ACCENT}; }
.st--tiles .st__label { color: inherit; opacity: 0.88; }
.st--tone-brand.st--tiles .st__item { background: color-mix(in srgb, var(--sf-brand-ink) 12%, transparent); }
/* Panel: a soft panel, the heading its first cell */
.st--panel .st__body { padding: clamp(22px, 3vw, 44px); border-radius: calc(var(--sf-radius, 8px) + 20px); background: ${SHELF}; }
.st--tone-shelf.st--panel .st__body { background: ${PAPER}; }
.st--tone-brand.st--panel .st__body { background: color-mix(in srgb, var(--sf-brand-ink) 10%, transparent); }
.st--panel .st__value { font-size: clamp(32px, 3.6vw, 52px); }
/* Strip: one bordered strip of cells */
.st--strip .st__wrap { padding-block: clamp(20px, 2.4vw, 32px); }
.st--strip .st__list { gap: 1px; overflow: hidden; border: 1px solid var(--st-line); border-radius: ${RADIUS}; background: var(--st-line); }
.st--strip .st__item { align-items: center; padding-block: 20px; padding-inline: 12px; background: var(--st-bg); text-align: center; }
.st--strip .st__value { font-size: clamp(26px, 2.6vw, 36px); color: var(--sf-brand); }
.st--tone-brand.st--strip .st__value { color: inherit; }
/* Band: on one line */
.st--band .st__list { display: flex; flex-wrap: wrap; justify-content: space-around; align-items: center; gap: 24px 20px; }
.st--band .st__item { flex: 1 1 40%; align-items: center; text-align: center; }
.st--band .st__value { font-size: clamp(36px, 4.6vw, 64px); }
/* Split and photo: the heading at the start, a hairline grid beside */
.st--split .st__list, .st--photo .st__list { gap: 1px; overflow: hidden; border-block: 1px solid var(--st-line); background: var(--st-line); }
.st--split .st__item, .st--photo .st__item { padding-block: clamp(20px, 2.6vw, 32px); padding-inline: clamp(14px, 2.2vw, 28px); background: var(--st-bg); }
.st--photo.st--img .st__list { border-block: 0; background: none; gap: 8px 16px; }
.st--photo.st--img .st__item { padding-inline: 0; }
.st--photo .st__value { color: var(--sf-brand); }
.st--tone-brand.st--photo .st__value { color: inherit; }
.st__media { overflow: hidden; aspect-ratio: 4 / 3; border-radius: calc(var(--sf-radius, 8px) + 16px); background: ${SHELF}; }
.st__img { display: block; inline-size: 100%; block-size: 100%; object-fit: cover; }
/* Timeline: an axis with a dot per stat */
.st--timeline .st__list { grid-template-columns: minmax(0, 1fr); gap: 24px; padding-inline-start: 22px; border-inline-start: 1px solid var(--st-line); }
.st--timeline .st__item { position: relative; align-items: flex-start; text-align: start; }
.st--timeline .st__item::before { content: ""; position: absolute; inset-block-start: 0.7em; inset-inline-start: -29px; inline-size: 14px; block-size: 14px; border-radius: 50%; background: ${ACCENT}; }
.st--timeline .st__item:last-child::before { background: var(--sf-brand); }
.st--timeline .st__item:last-child .st__value { color: var(--sf-brand); }
.st--tone-brand.st--timeline .st__item:last-child::before { background: var(--sf-brand-ink); }
.st--tone-brand.st--timeline .st__item:last-child .st__value { color: inherit; }
.st--timeline .st__label { color: var(--st-ink); }
/* Bars */
.st--bars .st__list { grid-template-columns: minmax(0, 1fr); gap: 24px; }
.st--bars .st__item { align-items: stretch; text-align: start; gap: 10px; }
.st__row { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
.st--bars .st__label { font-size: 16px; font-weight: 500; color: var(--st-ink); }
.st--bars .st__value { font-family: inherit; font-size: 16px; }
.st__track { display: block; block-size: 12px; overflow: hidden; border-radius: 999px; background: color-mix(in srgb, var(--st-ink) 10%, transparent); }
.st__fill { display: block; block-size: 100%; border-radius: inherit; background: var(--sf-brand); }
.st--tone-brand .st__fill { background: var(--sf-brand-ink); }
/* Sentence */
.st--sentence .st__wrap { justify-items: center; }
.st__sentence { max-inline-size: 56rem; font-size: clamp(26px, 3.4vw, 46px); line-height: 1.6; text-align: center; text-wrap: balance; }
.st__words, .st__mark { margin-inline: 0.12em; }
.st__mark { display: inline-block; padding-inline: 0.35em; border-radius: calc(var(--sf-radius, 8px) + 6px); background: ${ACCENT}; color: var(--sf-brand-ink); line-height: 1.3; }
.st--tone-brand .st__mark { background: var(--sf-brand-ink); color: var(--sf-brand); }
@media (min-width: 700px) {
  .st--band .st__item { flex: 1 1 0; }
  .st--band .st__item { position: relative; }
  .st--band .st__item + .st__item::before { content: ""; position: absolute; inset-block-start: 50%; inset-inline-start: -14px; inline-size: 8px; block-size: 8px; margin-block-start: -4px; border-radius: 50%; background: var(--sf-accent, var(--sf-brand-ink)); opacity: 0.7; }
  .st--timeline .st__list { grid-template-columns: repeat(2, minmax(0, 1fr)); padding-inline-start: 0; padding-block-start: 30px; border-inline-start: 0; border-block-start: 1px solid var(--st-line); }
  .st--timeline .st__item::before { inset-block-start: -38px; inset-inline-start: 0; }
}
@media (min-width: 900px) {
  .st--split .st__body, .st--bars .st__body { grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr); align-items: center; gap: clamp(32px, 5vw, 72px); }
  .st--photo.st--img .st__wrap { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: center; gap: clamp(32px, 5vw, 72px); }
  .st--photo:not(.st--img) .st__body { grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr); align-items: center; gap: clamp(32px, 5vw, 72px); }
  .st--photo .st__media { aspect-ratio: 4 / 5; }
  .st--panel .st__body { grid-template-columns: minmax(0, 1fr) minmax(0, 3fr); align-items: center; }
  .st--panel .st__item { padding-inline-start: clamp(16px, 2vw, 28px); border-inline-start: 1px solid var(--st-line); }
}
@media (min-width: 1024px) {
  .st--c3.st--tiles .st__list, .st--c3.st--strip .st__list, .st--c3.st--panel .st__list, .st--c3.st--timeline .st__list { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .st--c4.st--tiles .st__list, .st--c4.st--strip .st__list, .st--c4.st--panel .st__list, .st--c4.st--timeline .st__list { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}`;

const TEXT = (id: string, ar: string, en: string) => ({ id, type: "text", label: bi(ar, en), default: bi("", "") });

export function stats(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("بالأرقام", "Statistics"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [
          ["tiles", "مربعات بلون المتجر", "Brand tiles"], ["panel", "لوحة هادئة", "Soft panel"], ["strip", "شريط بخانات", "Strip of cells"],
          ["band", "شريط بلون المتجر", "Brand band"], ["split", "العنوان على الجانب", "Heading at the side"], ["photo", "صورة بجانب الأرقام", "Photo beside the figures"],
          ["timeline", "خط زمني", "Timeline"], ["bars", "أشرطة نسب", "Percentage bars"], ["sentence", "جملة واحدة", "One sentence"],
        ]),
        { id: "columns", type: "range", label: bi("عدد الأعمدة على الشاشة الكبيرة", "Columns on large screens"), min: 2, max: 4, step: 1, default: 4 },
        choice("tone", ["الخلفية", "Background"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"], ["brand", "لون المتجر", "Brand colour"]]),
        choice("align", ["المحاذاة", "Alignment"], [["start", "في البداية", "Start"], ["center", "في المنتصف", "Centre"]]),
        { id: "count_up", type: "checkbox", label: bi("تعدّ الأرقام عند ظهورها", "Count the figures up when they appear"), default: false },
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading"),
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        TEXT("sentence_end", "آخر الجملة (شكل الجملة الواحدة)", "End of the sentence (one sentence layout)"),
        { id: "image", type: "image_picker", label: bi("الصورة (صورة بجانب الأرقام)", "Photo (photo beside the figures)") },
        TEXT("image_alt", "وصف الصورة", "Image description"),
      ],
      blocks: [
        {
          type: "stat", name: bi("رقم", "Figure"),
          settings: [
            TEXT("value", "الرقم (رقم متجرك الحقيقي)", "Figure (your store's real number)"),
            TEXT("label", "ماذا يعني الرقم", "What the figure means"),
            { id: "percent", type: "range", label: bi("طول الشريط بالنسبة المئوية (أشرطة نسب)", "Bar length in percent (percentage bars)"), min: 0, max: 100, step: 5, default: 50 },
          ],
        },
      ],
      max_blocks: 8,
    },
  };
}
