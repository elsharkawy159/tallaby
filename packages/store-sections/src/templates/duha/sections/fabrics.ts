/**
 * Duha's "fabric and feel" (bespoke section, the theme's signature, spec
 * §3.2): home wear is chosen by fabric first, so the shop lays out its
 * fabrics as big texture tiles, each with its name on a paper hang tag, each
 * opening the shop's search for that fabric (or any link the seller gives it).
 *
 * - `fabric` blocks (up to 6): `name`, an optional short `line`, `pattern`
 *   (the texture drawn in CSS: `weave` like cotton, `satin` with a soft sheen,
 *   `rib` like jersey knit, `check` like flannel, `stripe`, or `plain`),
 *   `color` (the cloth's colour), an optional `image` that replaces the drawn
 *   texture with a photo of the seller's own cloth, and `link`. A block with
 *   no name is skipped; one with no link opens the section's `link`, and with
 *   neither it is a plain tile, not a link.
 * - Eyebrow, heading, line and a link (needs `button` and `link`), each
 *   hidden when empty; with no fabric nothing is drawn.
 * The tiles enter in turn (Motion); the texture drifts a little on hover,
 * never with reduced motion. No script (`CLAUDE.md` rule 9), no claim: the
 * words are the seller's settings. RTL-safe: logical properties only.
 */
import type { KitSection } from "../../kit/compose";
import { choice } from "../../kit/snippets/hero-parts";
import { bi } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";

const OK = `b.type == "fabric" and b.settings.name != blank`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n_fb = 0 -%}{%- for b in section.blocks -%}{%- if ${OK} -%}{%- assign n_fb = n_fb | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- if n_fb > 0 -%}
<section class="fb fb--tags-{{ s.tags }}" dir="{{ shop.dir }}">
<div class="wrap fb__wrap">
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank or has_btn -%}<div class="fb__head">
<div class="fb__titles">
{%- if s.eyebrow != blank -%}<p class="fb__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="fb__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
</div>
{%- if s.line != blank or has_btn -%}<div class="fb__aside">
{%- if s.line != blank -%}<p class="fb__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if has_btn -%}<a class="link fb__all" href="{{ s.link }}" data-setting="button"${MO.text}>{{ s.button }}</a>{%- endif -%}
</div>{%- endif -%}
</div>{%- endif -%}
<ul class="fb__grid fb__grid--{{ n_fb | at_most: 6 }}">
{%- for b in section.blocks -%}{%- if ${OK} -%}
{%- assign href = b.settings.link | default: s.link -%}
<li class="fb__item"${MO.item}>
{%- if href != blank -%}<a class="fb__tile fb__tile--{{ b.settings.pattern }}" href="{{ href }}" style="--fb-c: {{ b.settings.color }}" {{ b.attributes }}>{%- else -%}<div class="fb__tile fb__tile--{{ b.settings.pattern }}" style="--fb-c: {{ b.settings.color }}" {{ b.attributes }}>{%- endif -%}
{%- if b.settings.image != blank -%}<img class="fb__img" data-setting="{{ b.id }}.image" src="{{ b.settings.image | image_url }}" alt="{{ b.settings.name }}" loading="lazy" decoding="async" sizes="(min-width: 1000px) 300px, 46vw">{%- endif -%}
<span class="fb__tag"><span class="fb__name" data-setting="{{ b.id }}.name">{{ b.settings.name }}</span>
{%- if b.settings.line != blank -%}<span class="fb__note" data-setting="{{ b.id }}.line">{{ b.settings.line }}</span>{%- endif -%}</span>
{%- if href != blank -%}</a>{%- else -%}</div>{%- endif -%}
</li>
{%- endif -%}{%- endfor -%}
</ul>
</div>
</section>
{%- endif -%}`;

/** Light and shade over the cloth's colour, so every texture follows the colour the seller picks. */
const HI = (a: number) => `rgb(255 255 255 / ${a})`;
const LO = (a: number) => `rgb(20 12 28 / ${a})`;

const CSS = `${BASE_CSS}
.fb { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.fb *, .fb *::before, .fb *::after { box-sizing: border-box; }
.fb__wrap { display: grid; gap: clamp(20px, 3vw, 40px); }
.fb__head { display: grid; gap: 12px; }
.fb__titles { display: grid; gap: 8px; justify-items: start; }
.fb__eyebrow { font-size: 15px; font-weight: 600; color: var(--sf-muted); }
.fb__title { max-inline-size: 16ch; font-size: clamp(30px, 4vw, 60px); font-weight: 700; line-height: 1.2; }
.fb__aside { display: grid; gap: 6px; justify-items: start; }
.fb__line { max-inline-size: 36em; color: var(--sf-muted); }
.fb__all { font-weight: 600; }
@media (min-width: 900px) { .fb__head { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: end; column-gap: clamp(24px, 4vw, 64px); } .fb__aside { justify-self: end; justify-items: end; text-align: end; } }
.fb__grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(10px, 1.6vw, 20px); margin: 0; padding: 0; list-style: none; }
.fb__grid--1 { grid-template-columns: minmax(0, 1fr); }
.fb__item { min-inline-size: 0; }
.fb__grid--3 .fb__item:first-child, .fb__grid--5 .fb__item:first-child { grid-column: 1 / -1; }
.fb__grid--3 .fb__item:first-child .fb__tile, .fb__grid--5 .fb__item:first-child .fb__tile { aspect-ratio: 16 / 9; }
@media (min-width: 1000px) {
  .fb__grid--3, .fb__grid--5, .fb__grid--6 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .fb__grid--4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .fb__grid--3 .fb__item:first-child, .fb__grid--5 .fb__item:first-child { grid-column: auto; }
  .fb__grid--3 .fb__item:first-child .fb__tile, .fb__grid--5 .fb__item:first-child .fb__tile { aspect-ratio: 3 / 4; }
  .fb__grid--1 .fb__tile { aspect-ratio: 21 / 9; }
}
.fb__tile { position: relative; isolation: isolate; display: flex; align-items: flex-end; aspect-ratio: 3 / 4; overflow: hidden; border-radius: calc(var(--sf-radius) * 1.5); background-color: var(--fb-c, var(--sf-shelf)); color: var(--sf-ink); text-decoration: none; box-shadow: inset 0 0 0 1px ${LO(0.08)}; }
.fb__tile::before { content: ""; position: absolute; inset: -12px; z-index: -1; background-image: var(--fb-p, none); transition: transform 0.8s cubic-bezier(0.2, 0.7, 0.2, 1); }
.fb__tile--weave { --fb-p: repeating-linear-gradient(0deg, ${HI(0.2)} 0 1px, transparent 1px 4px), repeating-linear-gradient(90deg, ${LO(0.07)} 0 1px, transparent 1px 4px), linear-gradient(160deg, ${HI(0.18)}, transparent 60%); }
.fb__tile--satin { --fb-p: linear-gradient(118deg, ${LO(0.2)} 0%, ${HI(0)} 20%, ${HI(0.46)} 36%, ${HI(0)} 50%, ${LO(0.12)} 66%, ${HI(0.3)} 82%, ${LO(0.18)} 100%); }
.fb__tile--rib { --fb-p: repeating-linear-gradient(90deg, ${HI(0.16)} 0 3px, ${LO(0.09)} 3px 6px), linear-gradient(180deg, ${HI(0.12)}, ${LO(0.08)}); }
.fb__tile--check { --fb-p: repeating-linear-gradient(0deg, transparent 0 22px, ${HI(0.24)} 22px 30px, transparent 30px 52px, ${LO(0.2)} 52px 58px), repeating-linear-gradient(90deg, transparent 0 22px, ${HI(0.24)} 22px 30px, transparent 30px 52px, ${LO(0.2)} 52px 58px); }
.fb__tile--stripe { --fb-p: repeating-linear-gradient(90deg, ${HI(0.82)} 0 10px, transparent 10px 26px); }
.fb__img { position: absolute; inset: 0; z-index: -1; inline-size: 100%; block-size: 100%; object-fit: cover; }
.fb__tag { position: relative; display: grid; gap: 2px; max-inline-size: calc(100% - 2 * clamp(10px, 1.6vw, 18px)); margin: clamp(10px, 1.6vw, 18px); padding-block: 10px 12px; padding-inline: 34px 16px; border-radius: calc(var(--sf-radius) * 0.7); background: var(--sf-paper, #fff); color: var(--sf-ink); box-shadow: 0 10px 24px -16px ${LO(0.6)}; }
.fb__tag::before { content: ""; position: absolute; inset-inline-start: 13px; inset-block-start: 50%; inline-size: 10px; block-size: 10px; margin-block-start: -5px; border-radius: 50%; background: var(--fb-c, var(--sf-shelf)); box-shadow: inset 0 0 0 2px var(--sf-paper, #fff), 0 0 0 1px ${LO(0.28)}; }
.fb__name { font-family: var(--sf-font-heading); font-size: clamp(20px, 2.1vw, 30px); font-weight: 700; line-height: 1.25; overflow-wrap: anywhere; }
.fb__note { font-size: 14px; line-height: 1.45; color: var(--sf-muted); overflow-wrap: anywhere; }
.fb--tags-hide .fb__tag { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; margin: 0; padding: 0; }
a.fb__tile:hover .fb__name { text-decoration: underline; text-underline-offset: 0.2em; }
a.fb__tile:focus-visible { outline: 3px solid var(--sf-ink); outline-offset: 3px; }
@media (prefers-reduced-motion: no-preference) { a.fb__tile:hover::before { transform: translate(6px, -6px); } }`;

const FABRIC_BLOCK = {
  type: "fabric",
  name: bi("خامة", "Fabric"),
  settings: [
    { id: "name", type: "text", label: bi("اسم الخامة", "Fabric name"), default: bi("", "") },
    { id: "line", type: "text", label: bi("سطر قصير (اختياري)", "Short line (optional)"), default: bi("", "") },
    choice("pattern", ["شكل النسيج", "Texture"], [
      ["weave", "نسيج قطن", "Cotton weave"],
      ["satin", "لمعة ساتان", "Satin sheen"],
      ["rib", "تريكو مضلع", "Knit rib"],
      ["check", "كاروهات", "Check"],
      ["stripe", "مقلّم", "Stripes"],
      ["plain", "لون سادة", "Plain colour"],
    ]),
    { id: "color", type: "color", label: bi("لون الخامة", "Fabric colour"), default: "#ebe4ef" },
    { id: "image", type: "image_picker", label: bi("صورة الخامة (بدل الرسم)", "Fabric photo (instead of the drawing)") },
    { id: "link", type: "url", label: bi("الرابط (وإلا رابط القسم)", "Link (else the section's link)") },
  ],
};

export function fabricTiles(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("تسوّق حسب الخامة", "Shop by fabric"),
      settings: [
        { id: "eyebrow", type: "text", label: bi("سطر صغير فوق العنوان", "Small line over the heading"), default: bi("", "") },
        { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("تسوّق حسب الخامة", "Shop by fabric") },
        { id: "line", type: "text", label: bi("الوصف", "Description"), default: bi("", "") },
        { id: "button", type: "text", label: bi("نص الرابط", "Link text"), default: bi("كل المنتجات", "All products") },
        { id: "link", type: "url", label: bi("الرابط", "Link") },
        choice("tags", ["الاسم على البطاقة", "Name on the tile"], [["show", "على بطاقة ورقية", "On a paper tag"], ["hide", "بدون", "Hidden"]]),
      ],
      blocks: [FABRIC_BLOCK],
      max_blocks: 6,
    },
  };
}
