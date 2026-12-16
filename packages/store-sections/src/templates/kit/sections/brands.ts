/**
 * Brands: the brands a store sells, one `brand` block each (a name, a logo,
 * a short line, a link), under an optional heading. The Liquid objects carry
 * no brands (`code/liquid-objects.ts`), so every brand is the seller's own
 * block: with a logo the logo is drawn (the name is its `alt`), without one
 * the name is set as a wordmark. A brand with neither is skipped; with none
 * left the section draws nothing, so a heading never stands alone.
 *
 * - `layout`: `row` (one strip on a paper card), `wall` (large wordmarks in
 *   pill cells, every other one tinted), `tiles` (cards with a line under the
 *   logo), `cards` (a tall logo area, the line and an arrow at the foot),
 *   `ruled` (hairline cells), `bubbles` (round bubbles of three sizes in a
 *   wave) or `az` (an index: `letter` blocks open a group and are listed as
 *   chips that jump to it). `letter` blocks are skipped in every other layout.
 * - `columns`: brands per row on large screens; fewer brands than that (two
 *   at least) share the row, so no empty slot is left (2026-12-15). `logos`: `muted` (grey until
 *   hover) or `color`. `tone`: `page`, `shelf` or `brand`. `align`: the head.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";

const ARROW = `<svg class="bd__arrow" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>`;

/** `d` is true when brand block `b` has something to draw. */
const DRAWN = `{%- assign d = false -%}{%- if b.type == "brand" -%}{%- if b.settings.name != blank or b.settings.logo != blank -%}{%- assign d = true -%}{%- endif -%}{%- endif -%}`;

/** The logo, or the name as a wordmark. */
const MARK = `{%- if f.logo != blank -%}<img class="bd__logo" src="{{ f.logo | image_url }}" alt="{{ f.name }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 16vw, 40vw" data-setting="{{ b.id }}.logo">{%- else -%}<span class="bd__word" data-setting="{{ b.id }}.name">{{ f.name }}</span>{%- endif -%}`;

/** One brand: a link when it has one. */
const BRAND = `{%- assign f = b.settings -%}<li class="bd__item"${MO.item}>{%- if f.link != blank -%}<a class="bd__brand" href="{{ f.link }}">{%- else -%}<div class="bd__brand">{%- endif -%}
<span class="bd__mark">${MARK}</span>
{%- if f.line != blank -%}<span class="bd__line" data-setting="{{ b.id }}.line">{{ f.line }}</span>{%- endif -%}
{%- if s.layout == "cards" and f.link != blank -%}${ARROW}{%- endif -%}
{%- if f.link != blank -%}</a>{%- else -%}</div>{%- endif -%}</li>`;

const LIST = `<ul class="bd__list">{%- for b in section.blocks -%}${DRAWN}{%- if d -%}${BRAND}{%- endif -%}{%- endfor -%}</ul>`;

/** The A–Z index: letter chips, then one group per letter block (brands before the first letter form a group with no letter). */
const AZ = `{%- assign letters = 0 -%}{%- for b in section.blocks -%}{%- if b.type == "letter" and b.settings.letter != blank -%}{%- assign letters = letters | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- if letters > 0 -%}<nav class="bd__letters" aria-label="${tr("الحروف", "Letters")}"><ul>{%- assign k = 0 -%}{%- for b in section.blocks -%}{%- if b.type == "letter" and b.settings.letter != blank -%}{%- assign k = k | plus: 1 -%}<li><a class="bd__chip" href="#c-{{ section.id }}-bd-{{ k }}" data-setting="{{ b.id }}.letter">{{ b.settings.letter }}</a></li>{%- endif -%}{%- endfor -%}</ul></nav>{%- endif -%}
<div class="bd__groups">{%- assign open = false -%}{%- assign k = 0 -%}
{%- for b in section.blocks -%}
{%- if b.type == "letter" and b.settings.letter != blank -%}{%- assign k = k | plus: 1 -%}{%- if open -%}</ul></div>{%- endif -%}<div class="bd__group"><h3 class="bd__letter" id="bd-{{ k }}" data-setting="{{ b.id }}.letter">{{ b.settings.letter }}</h3><ul class="bd__names">{%- assign open = true -%}
{%- else -%}${DRAWN}{%- if d -%}{%- unless open -%}<div class="bd__group"><ul class="bd__names">{%- assign open = true -%}{%- endunless -%}{%- assign f = b.settings -%}<li>{%- if f.link != blank -%}<a class="bd__name" href="{{ f.link }}" data-setting="{{ b.id }}.name">{{ f.name }}</a>{%- elsif f.name != blank -%}<span class="bd__name" data-setting="{{ b.id }}.name">{{ f.name }}</span>{%- else -%}<span class="bd__name">${MARK}</span>{%- endif -%}</li>{%- endif -%}
{%- endif -%}
{%- endfor -%}{%- if open -%}</ul></div>{%- endif -%}</div>`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n = 0 -%}{%- for b in section.blocks -%}${DRAWN}{%- if d -%}{%- assign n = n | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- if n > 0 -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- assign bd_c = s.columns | plus: 0 -%}{%- if n > 1 and n < bd_c -%}{%- assign bd_c = n -%}{%- endif -%}
<section class="bd bd--{{ s.layout }} bd--c{{ bd_c }} bd--logos-{{ s.logos }} bd--tone-{{ s.tone }} bd--align-{{ s.align }}" dir="{{ shop.dir }}" aria-label="${tr("العلامات التجارية", "Brands")}">
<div class="wrap bd__wrap">
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank or has_btn -%}<header class="bd__head"><div class="bd__titles">
{%- if s.eyebrow != blank -%}<p class="bd__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="bd__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="bd__intro" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>{%- if has_btn -%}<a class="link bd__all" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}</header>{%- endif -%}
{%- if s.layout == "az" -%}${AZ}{%- else -%}${LIST}{%- endif -%}
</div>
</section>
{%- endif -%}`;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const PAPER = "var(--sf-paper, #fff)";
const RADIUS = "calc(var(--sf-radius, 8px) + 8px)";

const CSS = `${BASE_CSS}
.bd { --bd-bg: ${PAPER}; --bd-ink: var(--sf-ink); --bd-muted: var(--sf-muted); --bd-cell: ${SHELF}; --bd-line: color-mix(in srgb, var(--sf-ink) 12%, transparent); box-sizing: border-box; background: var(--bd-bg); color: var(--bd-ink); }
.bd *, .bd *::before, .bd *::after { box-sizing: border-box; }
.bd--tone-shelf { --bd-bg: ${SHELF}; --bd-cell: ${PAPER}; }
.bd--tone-brand { --bd-bg: var(--sf-brand); --bd-ink: var(--sf-brand-ink); --bd-muted: color-mix(in srgb, var(--sf-brand-ink) 78%, transparent); --bd-cell: color-mix(in srgb, var(--sf-brand-ink) 10%, transparent); --bd-line: color-mix(in srgb, var(--sf-brand-ink) 24%, transparent); }
.bd__wrap { display: grid; gap: clamp(20px, 2.6vw, 36px); padding-block: clamp(36px, 4.5vw, 72px); }
.bd__head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 8px 24px; }
.bd__titles { display: flex; flex-direction: column; gap: 8px; max-inline-size: 44rem; }
.bd--align-center .bd__head { flex-direction: column; align-items: center; text-align: center; }
.bd--align-center .bd__titles { align-items: center; }
.bd__eyebrow { font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.bd--tone-brand .bd__eyebrow { color: inherit; opacity: 0.85; }
.bd__heading { color: inherit; }
.bd__intro { color: var(--bd-muted); max-inline-size: 36em; }
.bd__all { font-weight: 600; }
.bd__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(10px, 1.4vw, 16px); margin: 0; padding: 0; list-style: none; }
.bd__item { display: flex; min-inline-size: 0; }
.bd__brand { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; min-inline-size: 0; min-block-size: 44px; padding: 12px; color: inherit; text-decoration: none; text-align: center; }
.bd__mark { display: grid; place-items: center; min-inline-size: 0; max-inline-size: 100%; }
.bd__logo { max-inline-size: min(100%, 160px); max-block-size: 56px; inline-size: auto; block-size: auto; object-fit: contain; }
.bd__word { font-family: var(--sf-font-heading); font-size: clamp(18px, 1.8vw, 24px); font-weight: 700; line-height: 1.2; overflow-wrap: anywhere; }
.bd__line { font-size: 13px; color: var(--bd-muted); }
.bd--logos-muted .bd__word { color: var(--bd-muted); }
.bd--logos-muted .bd__logo { filter: grayscale(1); opacity: 0.7; }
.bd--logos-muted .bd__brand:hover .bd__word { color: var(--bd-ink); }
.bd--logos-muted .bd__brand:hover .bd__logo { filter: none; opacity: 1; }
.bd__word, .bd__logo { transition: color 0.2s ease, opacity 0.2s ease, filter 0.2s ease; }
/* Row: one strip on a paper card */
.bd--row .bd__list { grid-template-columns: repeat(3, minmax(0, 1fr)); align-items: center; padding: clamp(16px, 2.2vw, 28px) clamp(12px, 2.6vw, 32px); border-radius: ${RADIUS}; background: var(--bd-cell); }
/* Wall: large wordmarks in pill cells */
.bd--wall .bd__brand { padding-block: clamp(18px, 2.4vw, 28px); border-radius: 999px; }
.bd--wall .bd__item:nth-child(odd) .bd__brand { background: var(--bd-cell); }
.bd--wall .bd__word { font-size: clamp(22px, 3vw, 40px); }
.bd--wall .bd__logo { max-block-size: 64px; }
/* Tiles and cards */
.bd--tiles .bd__brand, .bd--cards .bd__brand { padding: clamp(22px, 2.6vw, 32px) 16px; border: 1px solid var(--bd-line); border-radius: ${RADIUS}; background: var(--bd-cell); transition: border-color 0.2s ease, box-shadow 0.2s ease; }
.bd--tiles a.bd__brand:hover, .bd--cards a.bd__brand:hover { border-color: var(--sf-brand); box-shadow: 0 8px 24px color-mix(in srgb, var(--sf-ink) 10%, transparent); }
.bd--cards .bd__brand { display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-rows: 1fr auto; align-items: end; justify-items: start; gap: 14px; text-align: start; }
.bd--cards .bd__mark { grid-column: 1 / -1; justify-self: stretch; min-block-size: clamp(80px, 10vw, 120px); }
.bd--cards .bd__arrow { color: var(--sf-brand); }
.bd[dir="rtl"] .bd__arrow { transform: scaleX(-1); }
.bd--tone-brand .bd__arrow { color: inherit; }
/* Ruled: hairline cells */
.bd--ruled .bd__list { gap: 1px; overflow: hidden; border: 1px solid var(--bd-line); border-radius: ${RADIUS}; background: var(--bd-line); }
.bd--ruled .bd__brand { padding-block: clamp(26px, 3vw, 36px); background: var(--bd-bg); transition: background 0.2s ease; }
.bd--ruled a.bd__brand:hover { background: var(--bd-cell); }
/* Bubbles: round cells of three sizes */
.bd--bubbles .bd__list { display: flex; flex-wrap: wrap; justify-content: center; align-items: flex-start; gap: 10px; }
.bd--bubbles .bd__item { inline-size: 100px; aspect-ratio: 1; }
.bd--bubbles .bd__brand { border-radius: 50%; background: var(--bd-cell); }
.bd--bubbles .bd__word { font-size: 16px; }
.bd--bubbles .bd__logo { max-inline-size: 70%; max-block-size: 40%; }
/* A–Z index */
.bd__letters ul { display: flex; flex-wrap: wrap; gap: 4px; margin: 0; padding: 0; list-style: none; }
.bd__chip { display: inline-grid; place-items: center; min-inline-size: 44px; min-block-size: 44px; padding-inline: 10px; border-radius: 10px; background: var(--bd-cell); color: inherit; font-weight: 600; text-decoration: none; }
.bd__chip:hover { background: var(--sf-brand); color: var(--sf-brand-ink); }
.bd__groups { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px clamp(16px, 2.6vw, 32px); }
.bd__group { display: flex; flex-direction: column; gap: 4px; min-inline-size: 0; }
.bd__letter { padding-block-end: 6px; border-block-end: 1px solid var(--bd-line); font-size: clamp(28px, 3vw, 40px); color: var(--sf-brand); scroll-margin-block-start: 96px; }
.bd--tone-brand .bd__letter { color: inherit; }
.bd__names { display: flex; flex-direction: column; margin: 0; padding: 0; list-style: none; }
.bd__name { display: flex; align-items: center; min-block-size: 40px; font-weight: 500; color: inherit; text-decoration: none; }
a.bd__name:hover { color: var(--sf-brand); }
.bd--tone-brand a.bd__name:hover { color: inherit; text-decoration: underline; }
.bd__name .bd__logo { max-block-size: 32px; }
@media (min-width: 700px) {
  .bd__list { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .bd__groups { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .bd--wall .bd__item:nth-child(4n + 3) .bd__brand { transform: translateX(calc(var(--bd-shift, 1) * 24px)); }
  .bd--wall[dir="rtl"] { --bd-shift: -1; }
}
@media (min-width: 1000px) {
  .bd--c2 .bd__list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .bd--c3 .bd__list { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .bd--c4 .bd__list { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .bd--c5 .bd__list { grid-template-columns: repeat(5, minmax(0, 1fr)); }
  .bd--c6 .bd__list { grid-template-columns: repeat(6, minmax(0, 1fr)); }
  .bd--c7 .bd__list { grid-template-columns: repeat(7, minmax(0, 1fr)); }
  .bd--c8 .bd__list { grid-template-columns: repeat(8, minmax(0, 1fr)); }
  .bd--bubbles .bd__list { gap: 16px; }
  .bd--bubbles .bd__item { inline-size: 140px; }
  .bd--bubbles .bd__item:nth-child(3n + 2) { inline-size: 120px; margin-block-start: 30px; }
  .bd--bubbles .bd__item:nth-child(3n) { inline-size: 165px; margin-block-start: 6px; }
  .bd--bubbles .bd__word { font-size: 20px; }
  .bd__groups { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 32px; }
}
@media (prefers-reduced-motion: reduce) {
  .bd__word, .bd__logo, .bd--tiles .bd__brand, .bd--cards .bd__brand, .bd--ruled .bd__brand { transition: none; }
}`;

const TEXT = (id: string, ar: string, en: string) => ({ id, type: "text", label: bi(ar, en), default: bi("", "") });

export function brands(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("العلامات التجارية", "Brands"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [
          ["row", "شريط واحد", "One strip"], ["wall", "حائط شعارات", "Logo wall"], ["tiles", "بطاقات", "Tiles"],
          ["cards", "بطاقات بسهم", "Cards with an arrow"], ["ruled", "خانات بخطوط رفيعة", "Hairline cells"],
          ["bubbles", "دوائر", "Bubbles"], ["az", "فهرس بالحروف", "A–Z index"],
        ]),
        { id: "columns", type: "range", label: bi("العدد في الصف على الشاشة الكبيرة", "Per row on large screens"), min: 2, max: 8, step: 1, default: 6 },
        choice("logos", ["لون الشعارات", "Logo colour"], [["muted", "رمادي حتى المرور عليه", "Grey until hover"], ["color", "بألوانه", "Full colour"]]),
        choice("tone", ["الخلفية", "Background"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"], ["brand", "لون المتجر", "Brand colour"]]),
        choice("align", ["محاذاة العنوان", "Heading alignment"], [["start", "في البداية", "Start"], ["center", "في المنتصف", "Centre"]]),
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading"),
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        TEXT("button", "نص رابط عرض الكل", "View-all text"),
        { id: "link", type: "url", label: bi("رابط عرض الكل", "View-all link") },
      ],
      blocks: [
        {
          type: "brand", name: bi("علامة تجارية", "Brand"),
          settings: [
            TEXT("name", "الاسم", "Name"),
            { id: "logo", type: "image_picker", label: bi("الشعار (يظهر بدل الاسم)", "Logo (shown instead of the name)") },
            TEXT("line", "سطر تحت الشعار", "Line under the logo"),
            { id: "link", type: "url", label: bi("الرابط", "Link") },
          ],
        },
        {
          type: "letter", name: bi("حرف (للفهرس)", "Letter (for the index)"),
          settings: [TEXT("letter", "الحرف", "Letter")],
        },
      ],
      max_blocks: 40,
    },
  };
}
