/**
 * Sibgha's colour wall (bespoke section, spec §3.2): basics are bought by
 * colour, so the shop shows a wide photo of its folded stock by colour and,
 * under it, a row of dye swatches; each swatch opens the shop's search for its
 * colour (or any link the seller gives it).
 *
 * - `swatch` blocks (up to 12): `color` (the chip), `name` and `link`. A
 *   swatch with no name is skipped; one with no link opens the section's
 *   `link`, and with neither it is a plain chip, not a link.
 * - `layout`: `stack` (the photo across the page, the swatches under it) or
 *   `side` (on a computer, the photo at the start and the swatches in a grid
 *   at the end; stacked on a phone).
 * - Heading, line, eyebrow, button (needs `button` and `link`) and the photo
 *   are settings; each part hides when it is empty, and with no photo, no
 *   heading and no swatch nothing is drawn.
 * The photo can drift as the page scrolls (Motion: parallax); the swatches
 * enter in turn. No script (`CLAUDE.md` rule 9). RTL-safe: logical
 * properties only. A light swatch keeps a hairline so it shows on any page.
 */
import type { KitSection } from "../../kit/compose";
import { choice } from "../../kit/snippets/hero-parts";
import { bi } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";

const OK = `b.type == "swatch" and b.settings.name != blank`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n_sw = 0 -%}{%- for b in section.blocks -%}{%- if ${OK} -%}{%- assign n_sw = n_sw | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- if s.image != blank or s.heading != blank or n_sw > 0 -%}
<section class="cw cw--{{ s.layout }}{% if s.image == blank %} cw--noimg{% endif %}" dir="{{ shop.dir }}">
<div class="wrap cw__wrap">
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank or has_btn -%}<div class="cw__head">
{%- if s.eyebrow != blank -%}<p class="cw__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="cw__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="cw__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if has_btn -%}<a class="link cw__all" href="{{ s.link }}" data-setting="button"${MO.text}>{{ s.button }}</a>{%- endif -%}
</div>{%- endif -%}
{%- if s.image != blank -%}<figure class="cw__media"${MO.media}${MO.frame}><img data-setting="image" src="{{ s.image | image_url }}" alt="{{ s.image_alt }}" loading="lazy" decoding="async" sizes="(min-width: 1100px) 60vw, 100vw"${MO.scroll}></figure>{%- endif -%}
{%- if n_sw > 0 -%}<ul class="cw__chips">
{%- for b in section.blocks -%}{%- if ${OK} -%}
{%- assign href = b.settings.link | default: s.link -%}
<li class="cw__chip"${MO.item}>{%- if href != blank -%}<a class="cw__swatch" href="{{ href }}" {{ b.attributes }}>{%- else -%}<span class="cw__swatch" {{ b.attributes }}>{%- endif -%}
<span class="cw__dye" style="--cw-c: {{ b.settings.color }}"></span><span class="cw__name" data-setting="{{ b.id }}.name">{{ b.settings.name }}</span>
{%- if href != blank -%}</a>{%- else -%}</span>{%- endif -%}</li>
{%- endif -%}{%- endfor -%}
</ul>{%- endif -%}
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.cw { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.cw *, .cw *::before, .cw *::after { box-sizing: border-box; }
.cw__wrap { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(20px, 3vw, 40px); }
.cw__head { display: grid; gap: 10px; justify-items: start; }
.cw__eyebrow { font-size: 15px; font-weight: 600; color: var(--sf-muted); }
.cw__title { max-inline-size: 18ch; font-size: clamp(32px, 4.6vw, 72px); font-weight: 800; line-height: 1.08; }
.cw__line { max-inline-size: 34em; color: var(--sf-muted); }
.cw__all { font-weight: 600; }
.cw__media { position: relative; margin: 0; overflow: hidden; aspect-ratio: 4 / 3; border-radius: var(--sf-radius); background: color-mix(in srgb, var(--sf-ink) 8%, transparent); }
.cw__media img { inline-size: 100%; block-size: 100%; object-fit: cover; }
@media (min-width: 700px) { .cw__media { aspect-ratio: 21 / 9; } }
.cw__chips { display: grid; grid-template-columns: repeat(auto-fill, minmax(76px, 1fr)); gap: clamp(10px, 1.4vw, 18px); margin: 0; padding: 0; list-style: none; }
@media (min-width: 1100px) { .cw--stack .cw__chips { grid-template-columns: repeat(auto-fit, minmax(84px, 1fr)); } }
.cw__chip { min-inline-size: 0; }
.cw__swatch { display: grid; gap: 8px; color: inherit; text-decoration: none; }
.cw__dye { display: block; aspect-ratio: 1; border-radius: var(--sf-radius); background: var(--cw-c, var(--sf-ink)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--sf-ink) 16%, transparent); transition: translate 0.25s ease, box-shadow 0.25s ease; }
a.cw__swatch:hover .cw__dye { translate: 0 -4px; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--sf-ink) 16%, transparent), 0 10px 20px rgb(0 0 0 / 0.14); }
.cw__name { font-size: 14px; font-weight: 600; line-height: 1.35; overflow-wrap: anywhere; }
a.cw__swatch:hover .cw__name { text-decoration: underline; text-underline-offset: 0.22em; }
.cw__swatch:focus-visible { outline: 3px solid var(--sf-ink); outline-offset: 4px; border-radius: var(--sf-radius); }
@media (min-width: 1100px) {
  .cw--side .cw__wrap { grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); align-items: start; column-gap: clamp(32px, 4vw, 64px); }
  .cw--side .cw__head { grid-column: 1 / -1; }
  .cw--side .cw__media { aspect-ratio: 4 / 3; }
  .cw--side .cw__chips { grid-template-columns: repeat(3, minmax(0, 1fr)); align-self: center; }
  .cw--side.cw--noimg .cw__chips { grid-column: 1 / -1; grid-template-columns: repeat(auto-fit, minmax(84px, 1fr)); }
}
@media (prefers-reduced-motion: reduce) { .cw__dye { transition: none; } a.cw__swatch:hover .cw__dye { translate: none; } }`;

/** A dye chip: its colour, its name (both languages, empty by default) and where it goes. */
const SWATCH_BLOCK = {
  type: "swatch",
  name: bi("لون", "Colour"),
  settings: [
    { id: "color", type: "color", label: bi("اللون", "Colour"), default: "#1d1a26" },
    { id: "name", type: "text", label: bi("اسم اللون", "Colour name"), default: bi("", "") },
    { id: "link", type: "url", label: bi("الرابط (وإلا رابط القسم)", "Link (else the section's link)") },
  ],
};

export function colourWall(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    motion: { scroll: ["parallax"] },
    schema: {
      name: bi("حائط الألوان", "Colour wall"),
      settings: [
        { id: "eyebrow", type: "text", label: bi("سطر صغير فوق العنوان", "Small line over the heading"), default: bi("", "") },
        { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("تسوّق حسب اللون", "Shop by colour") },
        { id: "line", type: "text", label: bi("الوصف", "Description"), default: bi("", "") },
        { id: "button", type: "text", label: bi("نص الرابط", "Link text"), default: bi("كل المنتجات", "All products") },
        { id: "link", type: "url", label: bi("الرابط", "Link") },
        { id: "image", type: "image_picker", label: bi("الصورة", "Image") },
        { id: "image_alt", type: "text", label: bi("وصف الصورة", "Image description"), default: bi("", "") },
        choice("layout", ["الترتيب", "Layout"], [["stack", "الصورة ثم الألوان", "Photo, then the colours"], ["side", "الصورة بجانب الألوان", "Photo beside the colours"]]),
      ],
      blocks: [SWATCH_BLOCK],
      max_blocks: 12,
    },
  };
}
