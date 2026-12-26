/**
 * Kurrasa's own sections: a pupil's desk. An open squared page with a full bag
 * on a marker scribble, the timetable on the blackboard, the open pencil
 * case (the signature), exercise books with name labels, a checklist on the
 * desk, a lunch box whose compartments are products and giant pencils that
 * hold the colours. Every list is the store's own; an empty one draws nothing.
 * Logical CSS, no script. No React here.
 */
import {
  BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, CUTOUT, GUTTER, linkSetting, mix, MO, moWords, PAD, photo, photoSetting, picture, PLUS,
  productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

const INK = "var(--sf-ink)";
const PAPER = "var(--sf-paper)";
const RED = "var(--sf-brand)";
const ON_RED = "var(--sf-brand-ink)";
const NEON = "var(--sf-sun)";
const PINK = "#ff9dbb";
const SKY = "#93d6ff";
const MINT = "#8fe8b4";
const ORANGE = "#ffba66";
/** A colour of the section itself, on its tag as `--band`. */
const bandSetting = (value: string) => ({ id: "band", type: "color", label: bi("لون الخلفية", "Background colour"), default: value });
const BAND_VAR = `style="--band: {{ s.band }}"`;
/** Squared exercise paper, `size` a side. */
const SQUARES = (size: string, line = "rgb(72 132 214 / 0.26)") =>
  `linear-gradient(${line} 1px, transparent 1px) 0 0 / ${size} ${size}, linear-gradient(90deg, ${line} 1px, transparent 1px) 0 0 / ${size} ${size}`;
/** The wire binding of a notebook: punched holes and a double loop through each. */
const WIRE = `linear-gradient(90deg, transparent 17px, #8391ad 17px 20px, transparent 20px 24px, #8391ad 24px 27px, transparent 27px) 0 0 / 44px 32px repeat-x, radial-gradient(circle at 22px 32px, ${INK} 0 7px, transparent 8px) 0 0 / 44px 44px repeat-x`;
/** Corners cut by hand: no two are the same. */
const ROUGH = "255px 18px 225px 18px / 18px 225px 18px 255px";
const ROUGH_2 = "18px 225px 18px 255px / 255px 18px 225px 18px";

/** The amount in the heading face, the currency small beside it. */
const amount = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const AMOUNT_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1; }
.${cls} b { font-family: var(--sf-font-heading); font-size: ${size}; font-weight: 900; line-height: 0.95; }
.${cls} small { font-size: 13px; font-weight: 600; }
.${cls} s { font-size: 14px; font-weight: 500; }`;

/** The add button: a circle drawn round a plus by hand. */
const ADD = (cls: string) => buy(cls, { bare: true, icon: PLUS });
const ADD_CSS = (cls: string, face: string = INK, ink = "#fff") => `
.${cls} { display: grid; flex: none; place-items: center; inline-size: 50px; block-size: 50px; border-radius: 47% 53% 44% 56% / 55% 46% 54% 45%; background: ${face}; color: ${ink}; text-decoration: none; transition: rotate 0.3s ease; }
.${cls} svg { inline-size: 24px; block-size: 24px; stroke-width: 3.2; }
.${cls}:not(.is-sold):hover { rotate: 90deg; }
.${cls}.is-sold { inline-size: auto; block-size: auto; min-block-size: 44px; background: none; color: inherit; font-size: 13px; font-weight: 600; }`;

const HEADING = T("heading", "العنوان", "Heading");
const ALL = T("button", "نص رابط عرض الكل", "View-all text", ["كل المنتجات", "All products"]);
const H2 = `{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}><span>${moWords("s.heading")}</span></h2>{%- endif -%}`;
/** A marker's stroke under the words. */
const MARKED = (color: string) =>
  `padding-inline: 0.12em; margin-inline: -0.12em; border-radius: 0.3em 0.1em 0.35em 0.12em; background: linear-gradient(177deg, transparent 0 37%, ${color} 38% 72%, transparent 73%); box-decoration-break: clone; -webkit-box-decoration-break: clone;`;
const H2_CSS = (cls: string, marker: string, size = "clamp(49px, 8.6vw, 150px)", sizeEn = "clamp(44px, 7.4vw, 128px)") => `
.${cls} h2 { color: ${INK}; font-size: ${size}; font-weight: 900; line-height: 1.2; }
.${cls} h2 > span { ${MARKED(marker)} }
.${cls}[dir="ltr"] h2 { font-size: ${sizeEn}; line-height: 1; }`;
const LINK = (cls: string) => `{%- if s.button != blank and s.link != blank -%}<a class="${cls}" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}`;
const LINK_CSS = (cls: string, bg = INK, ink = "#fff") => `
.${cls} { display: inline-flex; flex: none; align-items: center; justify-content: center; min-block-size: 54px; padding: 8px 28px; border-radius: ${ROUGH}; background: ${bg}; color: ${ink}; font-size: 18px; font-weight: 700; line-height: 1.3; text-align: center; text-decoration: none; transition: border-radius 0.3s ease; }
.${cls}:hover { border-radius: ${ROUGH_2}; }`;
/** A section's top line: heading at the start, link at the end. */
const HEAD_CSS = (cls: string) => `.${cls} { position: relative; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px 30px; padding-inline: ${GUTTER}; }`;

const STAR = `<path class="draw" d="M50 6 L63 38 L97 40 L70 61 L80 95 L50 76 L20 95 L30 61 L3 40 L37 38 Z"/>`;
const CLIP = `<svg class="clip" viewBox="0 0 40 96" aria-hidden="true"><path fill="none" stroke="#7f8ca8" stroke-width="5" stroke-linecap="round" d="M12 30V74a9 9 0 0 0 18 0V20a13 13 0 0 0-26 0V72"/></svg>`;
/** A folded paper plane and the loop it flew. */
const PLANE = (cls: string) =>
  `<svg class="${cls}" viewBox="0 0 420 200" aria-hidden="true"><path class="${cls}-trail" d="M8 176 C70 200 150 190 158 140 C164 100 112 96 116 132 C120 176 230 170 296 92"/><path class="${cls}-wing" d="M300 92 L410 14 L360 128 L334 98 Z M334 98 L410 14 L340 132 Z"/></svg>`;
const PLANE_CSS = (cls: string, trail: string) => `
.${cls} { position: absolute; overflow: visible; }
[dir="rtl"] .${cls} { transform: scaleX(-1); }
.${cls}-trail { fill: none; stroke: ${trail}; stroke-width: 5; stroke-dasharray: 3 13; stroke-linecap: round; }
.${cls}-wing { fill: #fff; stroke: ${INK}; stroke-width: 5; stroke-linejoin: round; }`;

/** The open page: the heading is written on squared paper, the full bag lies on a marker scribble, its price on a clipped note. */
export function openPageHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}{%- assign ws = s.heading | split: " " -%}{%- assign p = s.items[0] -%}
<section class="kh{% if s.heading.size > 26 %} kh--long{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}">
<svg class="kh__scribble" viewBox="0 0 1000 800" aria-hidden="true"><path class="draw" d="M1080 70 L180 150 L1060 250 L70 360 L1060 470 L130 580 L1060 660 L300 760"/></svg>
<div class="kh__in">
<div class="kh__say">
<h1 class="kh__title" data-setting="heading"${MO.head}>{%- for w in ws -%}{%- if w == s.mark -%}<mark>{{ w }}</mark>{%- else -%}{{ w }}{%- endif -%}{% unless forloop.last %} {% endunless %}{%- endfor -%}</h1>
{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
${LINK("kh__btn")}
</div>
<div class="kh__stage">{%- if s.image -%}${picture("image", "kh__bag", "(min-width: 900px) 46vw, 90vw", { eager: true, alt: "image_alt" })}{%- elsif p -%}<span class="kh__shot">${photo("(min-width: 900px) 46vw, 90vw", { eager: true })}</span>{%- endif -%}
<svg class="kh__star kh__star--a" viewBox="0 0 100 100" aria-hidden="true">${STAR}</svg><svg class="kh__star kh__star--b" viewBox="0 0 100 100" aria-hidden="true">${STAR}</svg></div>
{%- if p -%}<div class="kh__note">${CLIP}<a class="kh__name" href="{{ p.url }}">{{ p.title }}</a>${amount("kh__price")}${buy("kh__add")}
<svg class="kh__arrow" viewBox="0 0 160 110" aria-hidden="true"><path class="draw" d="M6 96 C40 20 90 10 148 34 M118 12 L150 35 L116 58"/></svg></div>{%- endif -%}
</div>
</section>`,
    css: `${BASE_CSS}
.kh { --u: min(1vw, 17.6px); --sq: clamp(24px, 2.4vw, 42px); position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: ${WIRE}, ${SQUARES("var(--sq)")}, #fff; color: ${INK}; }
.kh * { box-sizing: border-box; }
.kh::before { content: ""; position: absolute; z-index: -1; inset-block: 0; inset-inline-start: calc(var(--u) * 3); inline-size: 3px; background: ${RED}; opacity: 0.55; }
.kh__in { position: relative; max-inline-size: calc(var(--u) * 100); margin-inline: auto; }
/* The doodles draw themselves once; at rest they are finished. */
.kh .draw { fill: none; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 8200; animation: kh-draw 1.8s 0.2s ease-out backwards; }
@keyframes kh-draw { from { stroke-dashoffset: 8200; } }
.kh__scribble { position: absolute; z-index: -2; overflow: visible; }
[dir="rtl"] .kh__scribble { transform: scaleX(-1); }
.kh__scribble path { stroke: ${NEON}; stroke-width: 104; }
.kh__title { font-weight: 900; line-height: 1.14; text-wrap: balance; }
.kh[dir="ltr"] .kh__title { line-height: 1; }
.kh__title mark { color: inherit; ${MARKED(PINK)} }
.kh__say p { font-weight: 600; line-height: 1.6; }
${LINK_CSS("kh__btn", RED, ON_RED)}
.kh__bag { filter: drop-shadow(0 14px 10px rgb(20 35 92 / 0.32)); }
.kh__shot { display: block; }
.kh__shot img { inline-size: 100%; border-radius: 24px; }
.kh__star { position: absolute; overflow: visible; }
.kh__star path { stroke: ${RED}; stroke-width: 7; }
.kh__note { position: absolute; z-index: 2; display: grid; background: ${PINK}; box-shadow: 0 14px 18px -8px rgb(20 35 92 / 0.45); rotate: -4deg; }
.kh__note .clip { position: absolute; inset-block-start: -34px; inset-inline-start: 18px; inline-size: 26px; }
.kh__name { display: flex; align-items: center; min-block-size: 44px; font-weight: 700; line-height: 1.3; text-decoration: none; }
.kh__name:hover { text-decoration: underline; }
${AMOUNT_CSS("kh__price", "clamp(56px, calc(var(--u) * 6), 106px)")}
.kh__add { display: inline-flex; align-items: center; justify-content: center; min-block-size: 48px; padding: 6px 12px; border-radius: ${ROUGH_2}; background: ${INK}; color: #fff; font-size: 16px; font-weight: 700; text-align: center; text-decoration: none; }
.kh__arrow { position: absolute; overflow: visible; }
.kh__arrow path { stroke: ${INK}; stroke-width: 7; }
[dir="rtl"] .kh__arrow { transform: scaleX(-1); }
@media (max-width: 899px) {
  .kh { padding-block: 50px 20px; }
  .kh__say { display: contents; }
  .kh__in { display: grid; padding-inline: 26px 16px; }
  .kh__title { grid-row: 1; font-size: calc(var(--u) * 18); }
  .kh[dir="ltr"] .kh__title { font-size: calc(var(--u) * 17.6); }
  .kh.kh--long .kh__title { font-size: calc(var(--u) * 13); }
  .kh__stage { grid-area: 2 / 1; position: relative; margin-block-start: calc(var(--u) * 1); margin-inline-start: calc(var(--u) * 15); }
  .kh__bag { inline-size: calc(var(--u) * 76); block-size: auto; }
  .kh .kh__btn { grid-row: 3; min-block-size: 58px; margin-block-start: 14px; font-size: 20px; }
  .kh__say p { grid-row: 4; margin-block-start: 12px; font-size: 16px; }
  .kh__scribble { inset-inline: -20px; inset-block-start: calc(var(--u) * 34); inline-size: calc(100% + 40px); }
  .kh__note { position: relative; grid-area: 2 / 1; align-self: end; justify-self: start; inline-size: 144px; margin-inline-start: -14px; margin-block-end: 6px; padding: 4px 8px 8px; }
  .kh .kh__price b { font-size: 46px; }
  .kh .kh__add { padding-inline: 2px; font-size: 15px; }
  .kh__arrow, .kh__star--b { display: none; }
  .kh__name { font-size: 14px; }
  .kh__add { margin-block-start: 6px; }
  .kh__star--a { inset-block-start: 1%; inset-inline-start: -10vw; inline-size: 40px; }
}
@media (min-width: 900px) {
  .kh__in { block-size: calc(var(--u) * 51); }
  .kh__say { position: absolute; z-index: 1; inset-block-start: calc(var(--u) * 6); inset-inline-start: calc(var(--u) * 6); inline-size: calc(var(--u) * 54); display: grid; justify-items: start; }
  .kh__title { font-size: calc(var(--u) * 10.9); }
  .kh[dir="ltr"] .kh__title { font-size: calc(var(--u) * 9.7); }
  .kh.kh--long .kh__title { font-size: calc(var(--u) * 8); line-height: 1.06; }
  .kh__say p { max-inline-size: calc(var(--u) * 29); margin-block: calc(var(--u) * 1.8); font-size: clamp(17px, 1.6vw, 26px); }
  .kh .kh__btn { min-block-size: clamp(58px, 4.8vw, 78px); padding-inline: 40px; font-size: clamp(19px, 1.7vw, 27px); }
  .kh__scribble { inset-block-start: calc(var(--u) * 2); inset-inline-end: -2vw; inline-size: 66vw; }
  .kh__stage { position: absolute; inset-block-start: calc(var(--u) * 2.4); inset-inline-end: calc(var(--u) * 2); inline-size: calc(var(--u) * 42); }
  .kh__bag { inline-size: 100%; block-size: calc(var(--u) * 47); object-fit: contain; rotate: 3deg; }
  .kh__note { inset-block-end: calc(var(--u) * 3); inset-inline-end: calc(var(--u) * 40); inline-size: calc(var(--u) * 17); padding: calc(var(--u) * 1.2) calc(var(--u) * 1.4) calc(var(--u) * 1.4); gap: 4px; }
  .kh__name { font-size: clamp(16px, 1.5vw, 25px); }
  .kh__arrow { inset-block-end: 78%; inset-inline-start: 96%; inline-size: calc(var(--u) * 8); rotate: -8deg; }
  .kh__star { inline-size: calc(var(--u) * 5); }
  .kh__star--a { inset-block-start: 4%; inset-inline-start: 86%; }
  .kh[dir="ltr"] .kh__star--a { inset-block-start: 8%; inset-inline-start: -4%; }
  .kh__star--b { inset-block-start: 88%; inset-inline-start: 97%; inline-size: calc(var(--u) * 3.6); }
}
@media (prefers-reduced-motion: reduce) { .kh .draw { animation: none; } }`,
    schema: {
      name: bi("هيرو صفحة الكرّاسة", "Hero, the open page"),
      settings: [
        T("heading", "العنوان", "Heading", ["كل أدوات المدرسة", "All school supplies"]),
        T("mark", "الكلمة المظللة في العنوان (كما هي مكتوبة فيه)", "The heading's highlighted word (as written in it)", ["المدرسة", "school"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "صورة المنتج (بخلفية شفافة)", "Product photo (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(1, { source: "featured", label: ["المنتج الظاهر في الصورة", "The product in the photo"] }),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** The timetable on the blackboard: five periods of two places, each a category or a product. */
export function timetable(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}{%- assign days = s.days | split: "/" -%}{%- assign plan = "c,p,p,c,c,c,p,c,c,p" | split: "," -%}
{%- if s.categories.size > 0 or s.items.size > 0 -%}{%- assign total = s.categories.size | plus: s.items.size -%}
<section class="kt{% if total < 9 %} kt--few{% endif %}" dir="{{ shop.dir }}" ${BAND_VAR}>
<div class="kt__head">${H2}</div>
<ul class="kt__grid">{%- assign ci = 0 -%}{%- assign pi = 0 -%}{%- for want in plan -%}
{%- assign kind = "" -%}
{%- if want == "c" and ci < s.categories.size -%}{%- assign kind = "c" -%}{%- elsif pi < s.items.size -%}{%- assign kind = "p" -%}{%- elsif ci < s.categories.size -%}{%- assign kind = "c" -%}{%- endif -%}
{%- assign half = forloop.index0 | modulo: 2 -%}{%- if half == 0 and kind != "" -%}{%- assign d = forloop.index0 | divided_by: 2 -%}<li class="kt__day" aria-hidden="true">{{ days[d] | strip }}</li>{%- endif -%}
{%- if kind == "c" -%}{%- assign c = s.categories[ci] -%}{%- assign ci = ci | plus: 1 -%}<li class="kt__cell"><a class="kt__cat" href="{{ c.url }}"><b>{{ c.title }}</b>{%- if c.image -%}<span><img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 15vw, 34vw"></span>{%- endif -%}</a></li>
{%- elsif kind == "p" -%}{%- assign p = s.items[pi] -%}{%- assign pi = pi | plus: 1 -%}<li class="kt__cell"><div class="kt__card"><a class="kt__link" href="{{ p.url }}"><span class="kt__photo">${photo("(min-width: 900px) 15vw, 40vw")}</span><span class="kt__name">{{ p.title }}</span></a><span class="kt__foot">${amount("kt__price")}${ADD("kt__add")}</span></div></li>{%- endif -%}
{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.kt { --chalk: rgb(255 255 255 / 0.62); box-sizing: border-box; overflow: hidden; border-block: clamp(12px, 1.3vw, 22px) solid #d79a55; background: radial-gradient(60% 50% at 20% 30%, rgb(255 255 255 / 0.1), transparent), radial-gradient(50% 60% at 85% 75%, rgb(255 255 255 / 0.09), transparent), var(--band); color: ${INK}; padding-block: clamp(26px, 3vw, 54px) clamp(24px, 2vw, 36px); }
.kt * { box-sizing: border-box; }
${HEAD_CSS("kt__head")}
.kt h2 { color: #fff; font-size: clamp(49px, 8.4vw, 146px); font-weight: 900; line-height: 1.06; }
.kt[dir="ltr"] h2 { font-size: clamp(42px, 6.4vw, 112px); line-height: 1; }
.kt h2 > span { background: linear-gradient(178.6deg, transparent 0 74%, ${NEON} 74.5% 79%, transparent 79.5%); box-decoration-break: clone; -webkit-box-decoration-break: clone; }
.kt__grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: clamp(18px, 2vw, 34px) 0 0; padding: 0 12px; list-style: none; }
.kt__day { grid-column: 1 / -1; padding-block: 12px 2px; color: #fff; font-family: var(--sf-font-heading); font-size: clamp(27px, 2.8vw, 50px); font-weight: 800; line-height: 1.2; }
.kt__cell { display: grid; min-inline-size: 0; padding: 5px; }
.kt__cat, .kt__card { display: flex; flex-direction: column; min-inline-size: 0; border-radius: 6px 20px 8px 18px; }
.kt__cat { gap: 10px; padding: 14px; background: ${NEON}; text-decoration: none; }
.kt__cat b { font-family: var(--sf-font-heading); font-size: clamp(29px, 2.9vw, 52px); font-weight: 900; line-height: 1.05; }
.kt__cat span { display: block; overflow: hidden; margin-block-start: auto; aspect-ratio: 1.5; border-radius: ${ROUGH_2}; background: #fff; }
.kt__cat img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.35s ease; }
.kt__cat:hover img { transform: rotate(-4deg) scale(1.08); }
.kt__cell:nth-child(5n + 1) .kt__cat { background: ${PINK}; }
.kt__cell:nth-child(5n + 3) .kt__cat { background: ${SKY}; }
.kt__cell:nth-child(5n + 4) .kt__cat { background: ${ORANGE}; }
.kt__cell:nth-child(5n) .kt__cat { background: ${MINT}; }
.kt__card { padding: 8px 12px 12px; background: #fff; }
.kt__link { display: block; flex: 1; text-decoration: none; }
.kt__photo { display: block; aspect-ratio: 1.25; }
.kt__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; }
.kt__name { display: block; padding-block-start: 4px; font-size: clamp(15px, 1.2vw, 20px); font-weight: 600; line-height: 1.35; }
.kt__foot { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding-block-start: 4px; }
${AMOUNT_CSS("kt__price", "clamp(36px, 3.4vw, 60px)")}
.kt .kt__price { color: ${RED}; }
${ADD_CSS("kt__add")}
@media (max-width: 899px) { .kt__day { margin: 8px 6px 0; border-block-start: 2px dashed var(--chalk); } .kt__day:first-child { margin-block-start: 0; border: 0; padding-block-start: 0; } .kt .kt__price { flex-direction: column; } }
@media (min-width: 900px) {
  .kt__grid { grid-template-columns: none; grid-template-rows: auto auto auto; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); padding-inline: calc(${GUTTER} - 10px); }
  .kt--few .kt__grid { grid-auto-columns: minmax(0, 340px); }
  .kt__day { grid-column: auto; padding-block: 0 8px; border-block-end: 3px solid var(--chalk); text-align: center; }
  .kt__day, .kt__cell { border-inline-start: 3px solid var(--chalk); }
  .kt__grid > :nth-child(-n + 3) { border-inline-start: 0; }
  .kt__cell { padding: 10px; }
  .kt__cell:nth-child(3n + 2) { border-block-end: 3px solid var(--chalk); }
}
@media (prefers-reduced-motion: reduce) { .kt__cat img { transition: none; } }`,
    schema: {
      name: bi("جدول الحصص على السبورة", "Timetable on the blackboard"),
      settings: [
        HEADING,
        T("days", "عناوين الأعمدة (بينها /)", "Column titles (separated by /)", ["الحصة الأولى/الحصة الثانية/الحصة الثالثة/الحصة الرابعة/الحصة الخامسة", "Period 1/Period 2/Period 3/Period 4/Period 5"]),
        categoriesSetting(6),
        productsSetting(4, { source: "best-sellers" }),
        bandSetting("#23584a"),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** The pencil case (the signature): an open zip case as wide as the page, the products lying inside at every angle. */
export function pencilCase(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="kc{% if s.items.size < 4 %} kc--few{% endif %}" dir="{{ shop.dir }}" style="--case: {{ s.case }}">
<div class="kc__head">${H2}${LINK("kc__all")}</div>
<div class="kc__case"><svg class="kc__zip" aria-hidden="true"><rect class="kc__tape" x="0" y="0" rx="50" width="100%" height="100%"/><rect class="kc__teeth" x="0" y="0" rx="50" width="100%" height="100%"/></svg>
<svg class="kc__pull" viewBox="0 0 150 64" aria-hidden="true"><rect x="2" y="10" width="54" height="44" rx="12" fill="#7f8ca8"/><rect x="12" y="20" width="26" height="24" rx="6" fill="#e9eef6"/><path d="M44 32H70" stroke="#7f8ca8" stroke-width="10" stroke-linecap="round"/><rect x="62" y="12" width="84" height="40" rx="20" fill="#c4143c"/><rect x="104" y="23" width="30" height="18" rx="9" fill="#ffffff"/></svg>
<ul class="kc__list">{%- for p in s.items limit: 8 -%}<li class="kc__item"><a class="kc__link" href="{{ p.url }}"><span class="kc__photo">${photo("(min-width: 900px) 24vw, 46vw")}</span><span class="kc__name">{{ p.title }}</span></a>${amount("kc__price")}${ADD("kc__add")}</li>{%- endfor -%}</ul></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.kc { box-sizing: border-box; overflow: hidden; background: ${NEON}; color: ${INK}; padding-block: clamp(34px, 4vw, 72px) clamp(40px, 5vw, 90px); }
.kc * { box-sizing: border-box; }
${HEAD_CSS("kc__head")}
${H2_CSS("kc", "#fff", "clamp(54px, 10.4vw, 184px)", "clamp(46px, 8.6vw, 150px)")}
${LINK_CSS("kc__all", RED, ON_RED)}
.kc__case { --r: clamp(38px, 7vw, 124px); --lip: clamp(15px, 2.3vw, 40px); position: relative; margin: clamp(24px, 2.8vw, 48px) clamp(8px, 2.6vw, 46px) 0; padding: calc(var(--lip) * 1.75); border-radius: var(--r); background: linear-gradient(170deg, rgb(255 255 255 / 0.22), transparent 30% 70%, rgb(20 35 92 / 0.18)), var(--case); box-shadow: 0 26px 30px -16px rgb(20 35 92 / 0.55), inset 0 0 0 3px rgb(20 35 92 / 0.12); }
/* The seam of the fabric. */
.kc__case::before { content: ""; position: absolute; inset: calc(var(--lip) * 0.32); border: 2px dashed rgb(255 255 255 / 0.85); border-radius: calc(var(--r) - var(--lip) * 0.32); }
.kc__zip { position: absolute; inset: var(--lip); display: block; overflow: visible; inline-size: calc(100% - var(--lip) * 2); block-size: calc(100% - var(--lip) * 2); }
.kc__zip rect { rx: calc(var(--r) - var(--lip)); fill: none; }
.kc__zip .kc__tape { fill: #fff; stroke: #2b3a72; stroke-width: calc(var(--lip) * 0.72); }
.kc__zip .kc__teeth { stroke: #dfe5ef; stroke-width: calc(var(--lip) * 0.42); stroke-dasharray: 5 4; }
.kc__pull { position: absolute; z-index: 2; inset-block-start: calc(var(--lip) * 0.4); inset-inline-end: 16%; inline-size: clamp(74px, 8.4vw, 148px); rotate: -9deg; filter: drop-shadow(0 6px 4px rgb(20 35 92 / 0.4)); }
.kc__list { position: relative; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 4px; margin: 0; padding: 8px 0 4px; list-style: none; }
.kc__item { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: end; gap: 4px 6px; min-inline-size: 0; padding-inline: 6px; }
.kc__link { display: grid; min-inline-size: 0; grid-column: 1 / -1; grid-template-columns: subgrid; text-decoration: none; }
.kc__photo { grid-column: 1 / -1; display: block; margin-block-start: 6%; margin-inline-start: 27%; aspect-ratio: 1; }
.kc__photo img { --tilt: -14deg; inline-size: 100%; block-size: 100%; object-fit: contain; transform: rotate(var(--tilt)) scale(1.06); ${CUTOUT} transition: transform 0.45s cubic-bezier(0.3, 1.5, 0.6, 1); }
.kc__item:nth-child(3n + 2) img { --tilt: 9deg; }
.kc__item:nth-child(3n) img { --tilt: 22deg; }
.kc__item:nth-child(5n + 4) img { --tilt: -7deg; }
.kc__item:nth-child(8) img { --tilt: 12deg; }
.kc__item:hover img { transform: rotate(0deg) scale(1.12); }
.kc__name { display: flex; align-items: center; min-block-size: 58px; font-size: clamp(16px, 1.4vw, 23px); font-weight: 700; line-height: 1.3; }
.kc__link:hover .kc__name { text-decoration: underline; }
/* The price is a sticker, on the left in both languages: most packshots lean to the right. */
.kc[dir="rtl"] .kc__photo { margin-inline: 0 27%; }
.kc__price { position: absolute; z-index: 1; inset-block-start: -8px; inset-inline-start: -4px; display: grid; place-content: center; justify-items: center; inline-size: clamp(58px, 5.9vw, 104px); aspect-ratio: 1; border-radius: 50%; background: ${SKY}; box-shadow: 0 0 0 4px #fff, 0 7px 10px 2px rgb(20 35 92 / 0.3); line-height: 1; rotate: -10deg; }
.kc[dir="rtl"] .kc__price { inset-inline: auto -4px; }
.kc__price b { font-family: var(--sf-font-heading); font-size: clamp(27px, 3vw, 53px); font-weight: 900; line-height: 0.86; }
.kc__price small { font-size: clamp(11px, 0.95vw, 15px); font-weight: 700; }
.kc__price s { font-size: 12px; }
.kc__item:nth-child(even) .kc__price { rotate: 8deg; background: ${PINK}; }
.kc__item:nth-child(3n) .kc__price { background: ${NEON}; }
.kc__item:nth-child(4n) .kc__price { background: ${MINT}; }
${ADD_CSS("kc__add")}
.kc .kc__add { position: absolute; inset-block-end: 4px; inset-inline-end: 6px; }
.kc__name { padding-inline-end: 56px; grid-column: 1 / -1; }
@media (max-width: 899px) { .kc .kc__pull { inset-inline-end: 27%; } .kc[dir="ltr"] .kc__pull { inset-inline-end: 8%; } .kc .kc__name { padding-inline-end: 46px; font-size: 15px; } .kc .kc__add { inset-inline-end: 0; inline-size: 44px; block-size: 44px; } }
@media (min-width: 900px) {
  .kc__list { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: clamp(20px, 2.4vw, 44px) clamp(14px, 1.8vw, 34px); padding: clamp(12px, 1.4vw, 26px) clamp(14px, 2vw, 40px); }
  .kc--few .kc__list { grid-template-columns: repeat(auto-fit, minmax(0, 420px)); justify-content: center; }
  .kc__photo { aspect-ratio: 1; }
  .kc .kc__add { inline-size: 58px; block-size: 58px; }
  .kc__name { padding-inline-end: 66px; }
}
@media (prefers-reduced-motion: reduce) { .kc__photo img { transition: none; } }`,
    schema: {
      name: bi("المقلمة المفتوحة", "Open pencil case"),
      settings: [HEADING, ALL, linkSetting(), productsSetting(8), { id: "case", type: "color", label: bi("لون المقلمة", "Case colour"), default: "#ff7fa6" }, ...BUY_SETTINGS],
    },
  };
}

/** Exercise books: each product on its own cover, its name and price on the white label stuck to it. */
export function exerciseBooks(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="kn" dir="{{ shop.dir }}" ${BAND_VAR}>
<div class="kn__head">${H2}${LINK("kn__all")}</div>
<ul class="kn__list" data-sf-rail>{%- for p in s.items limit: 5 -%}<li class="kn__book"><a class="kn__link" href="{{ p.url }}"><span class="kn__photo">${photo("(min-width: 900px) 18vw, 60vw")}</span></a>
<div class="kn__label"><a class="kn__name" href="{{ p.url }}">{{ p.title }}</a><span class="kn__foot">${amount("kn__price")}${ADD("kn__add")}</span></div></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.kn { box-sizing: border-box; overflow: hidden; background: var(--band); color: ${INK}; padding-block: clamp(34px, 4vw, 72px) clamp(40px, 4.6vw, 84px); }
.kn * { box-sizing: border-box; }
${HEAD_CSS("kn__head")}
${H2_CSS("kn", "#fff")}
${LINK_CSS("kn__all")}
.kn__list { ${RAIL} gap: 16px; margin: 0; padding: clamp(28px, 3.4vw, 58px) 18px 30px; scroll-padding-inline: 18px; list-style: none; }
.kn__list::-webkit-scrollbar { display: none; }
/* A cover: its cloth spine, the pages under it and a print of its own. */
.kn__book { --cover: ${PINK}; position: relative; display: flex; flex: 0 0 68vw; flex-direction: column; min-inline-size: 0; padding: 18px 14px; padding-inline-start: 38px; border-start-start-radius: 4px; border-end-start-radius: 4px; border-start-end-radius: 20px; border-end-end-radius: 20px; background: radial-gradient(circle, rgb(255 255 255 / 0.5) 4px, transparent 4.6px) 0 0 / 30px 30px, var(--cover); box-shadow: 0 5px 0 -1px #fff, 0 9px 0 -2px #b9c9e6, 0 12px 0 -3px #fff, 0 26px 22px -10px rgb(20 35 92 / 0.45); scroll-snap-align: start; transition: rotate 0.35s ease, translate 0.35s ease; }
.kn__book::before { content: ""; position: absolute; inset-block: 0; inset-inline-start: 0; inline-size: 24px; border-start-start-radius: 4px; border-end-start-radius: 4px; background: repeating-linear-gradient(0deg, transparent 0 34px, rgb(255 255 255 / 0.75) 34px 46px) 50% 0 / 3px 100% no-repeat, ${INK}; }
.kn__book:nth-child(5n + 2) { --cover: ${NEON}; background: linear-gradient(90deg, transparent 50%, rgb(255 255 255 / 0.55) 0) 0 0 / 28px 100%, var(--cover); }
.kn__book:nth-child(5n + 3) { --cover: ${MINT}; background: ${SQUARES("26px", "rgb(255 255 255 / 0.85)")}, var(--cover); }
.kn__book:nth-child(5n + 4) { --cover: ${ORANGE}; background: repeating-linear-gradient(45deg, transparent 0 14px, rgb(255 255 255 / 0.45) 14px 22px), var(--cover); }
.kn__book:nth-child(5n) { --cover: #c9b3ff; }
.kn__book:hover { rotate: -2deg; translate: 0 -8px; }
.kn__link { display: block; }
.kn__photo { display: block; overflow: hidden; padding: 4px; aspect-ratio: 1; border-radius: 14px; background: #fff; }
.kn__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; }
.kn__label { display: flex; flex: 1; flex-direction: column; margin-block-start: 14px; padding: 6px 14px 10px; border: 3px solid ${RED}; border-radius: 14px; outline: 5px solid #fff; outline-offset: -1px; background: #fff; }
.kn__name { display: flex; flex: 1; align-items: center; min-block-size: 66px; padding-block-end: 6px; border-block-end: 2px dotted ${INK}; font-size: clamp(17px, 1.35vw, 22px); font-weight: 700; line-height: 1.3; text-decoration: none; }
.kn__name:hover { text-decoration: underline; }
.kn__foot { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding-block-start: 10px; }
${AMOUNT_CSS("kn__price", "46px")}
.kn .kn__price { flex-direction: column; color: ${RED}; }
${ADD_CSS("kn__add")}
@media (min-width: 700px) and (max-width: 1199px) { .kn__book { flex-basis: 250px; } }
@media (min-width: 1200px) {
  .kn__list { justify-content: center; gap: clamp(16px, 1.7vw, 30px); overflow: visible; padding-inline: ${GUTTER}; }
  .kn__book { flex: 0 1 400px; }
  .kn .kn__price b { font-size: clamp(36px, 4vw, 60px); }
  .kn .kn__label { padding-inline: clamp(7px, 1vw, 14px); }
  .kn .kn__add { inline-size: 44px; block-size: 44px; }
  .kn__book:nth-child(even) { translate: 0 18px; }
  .kn__book:nth-child(even):hover { translate: 0 4px; }
}
@media (prefers-reduced-motion: reduce) { .kn__book { transition: none; } }`,
    schema: { name: bi("دفاتر عليها ملصق الاسم", "Exercise books with labels"), settings: [HEADING, ALL, linkSetting(), productsSetting(5, { category: 3 }), bandSetting(SKY), ...BUY_SETTINGS] },
  };
}

/** The checklist: a ruled sheet clipped over the desk, a product on each line. */
export function deskChecklist(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="kl{% unless s.image %} kl--noimg{% endunless %}" dir="{{ shop.dir }}">
${picture("image", "kl__desk", "100vw", { alt: "image_alt" })}
<div class="kl__sheet">${CLIP}${H2}
<ol class="kl__list">{%- for p in s.items limit: 6 -%}<li class="kl__row"><a class="kl__link" href="{{ p.url }}"><span class="kl__photo">${photo("110px")}</span><span class="kl__name"><span>{{ p.title }}</span></span></a>${amount("kl__price")}${ADD("kl__add")}</li>{%- endfor -%}</ol>
${LINK("kl__all")}</div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.kl { position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: #2d6152; color: ${INK}; }
.kl * { box-sizing: border-box; }
.kl__desk { inline-size: 100%; object-fit: cover; }
[dir="ltr"] .kl__desk { transform: scaleX(-1); }
.kl__sheet { --line: clamp(80px, 6.6vw, 112px); --gap: clamp(46px, 5vw, 86px); position: relative; padding: 30px 16px 26px; padding-inline-start: calc(var(--gap) + 12px); background: #fff; box-shadow: 0 20px 40px -10px rgb(10 20 60 / 0.5); }
.kl__sheet::before { content: ""; position: absolute; inset-block: 0; inset-inline-start: calc(var(--gap) - 4px); inline-size: 6px; border-inline: 2px solid ${mix(RED, 60, "#fff")}; }
.kl__sheet > .clip { position: absolute; z-index: 1; inset-block-start: -26px; inset-inline-end: 34px; inline-size: 34px; }
${H2_CSS("kl", NEON, "clamp(42px, 7vw, 122px)", "clamp(42px, 6.2vw, 106px)")}
.kl__list { margin: 14px 0 0; padding: 0; list-style: none; counter-reset: row; }
.kl__row { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: 10px; min-block-size: var(--line); border-block-end: 2px solid #a9cdf5; counter-increment: row; }
.kl__row::before { content: counter(row); position: absolute; inset-inline-start: calc(var(--gap) * -1 - 12px); inline-size: var(--gap); color: ${RED}; font-family: var(--sf-font-heading); font-size: clamp(32px, 3.2vw, 56px); font-weight: 900; line-height: 1; text-align: center; }
.kl__link { display: grid; grid-template-columns: clamp(66px, 6vw, 104px) minmax(0, 1fr); align-items: center; gap: 12px; min-block-size: 60px; text-decoration: none; }
.kl__photo { display: block; aspect-ratio: 1; }
.kl__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.35s ease; }
.kl__row:hover .kl__photo img { transform: rotate(-8deg) scale(1.12); }
.kl__name { font-size: clamp(16px, 1.5vw, 25px); font-weight: 700; line-height: 1.3; }
.kl__row:hover .kl__name > span { ${MARKED(NEON)} }
${AMOUNT_CSS("kl__price", "clamp(36px, 3.8vw, 66px)")}
${ADD_CSS("kl__add", NEON, INK)}
${LINK_CSS("kl__all")}
.kl .kl__all { margin-block-start: 22px; }
@media (max-width: 899px) {
  .kl__desk { block-size: 58vw; object-position: 22% 50%; }
  .kl__sheet { margin: -44px 10px 26px; border-radius: 6px; }
  .kl--noimg .kl__sheet { margin-block-start: 44px; }
  .kl .kl__price { flex-direction: column; align-items: flex-end; }
}
@media (min-width: 900px) {
  .kl { padding-block: clamp(56px, 5.4vw, 96px); }
  .kl__desk { position: absolute; z-index: -1; inset: 0; block-size: 100%; }
  .kl__sheet { inline-size: min(56%, 1000px); margin-inline-start: ${PAD}; padding-block: clamp(26px, 2.8vw, 50px); padding-inline-end: clamp(20px, 2.4vw, 44px); rotate: -1deg; }
  .kl--noimg .kl__sheet { margin-inline: auto; }
  .kl__row { gap: clamp(12px, 1.6vw, 28px); }
}
@media (prefers-reduced-motion: reduce) { .kl__photo img { transition: none; } }`,
    schema: {
      name: bi("قائمة على ورقة مسطرة", "Checklist on ruled paper"),
      settings: [HEADING, ALL, linkSetting(), photoSetting("image", "صورة المكتب", "Photo of the desk"), T("image_alt", "وصف الصورة", "Photo description"), productsSetting(6, { category: 5 }), ...BUY_SETTINGS],
    },
  };
}

/** The lunch box from above: one compartment holds the heading, every other a product. */
export function lunchBox(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="kb kb--{{ s.items.size | at_most: 4 }}" dir="{{ shop.dir }}" style="--band: {{ s.band }}; --box: {{ s.box }}">
<div class="kb__box"><div class="kb__head">${H2}${LINK("kb__all")}</div>
{%- for p in s.items limit: 4 -%}<div class="kb__cell kb__cell--{{ forloop.index }}"><a class="kb__link" href="{{ p.url }}"><span class="kb__name">{{ p.title }}</span><span class="kb__photo">${photo("(min-width: 900px) 34vw, 88vw")}</span></a><span class="kb__foot">${amount("kb__price")}${ADD("kb__add")}</span></div>{%- endfor -%}</div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.kb { box-sizing: border-box; overflow: hidden; background: radial-gradient(circle, rgb(255 255 255 / 0.34) 9px, transparent 10px) 0 0 / 56px 56px, radial-gradient(circle, rgb(255 255 255 / 0.34) 9px, transparent 10px) 28px 28px / 56px 56px, var(--band); color: ${INK}; padding: clamp(34px, 4.4vw, 80px) clamp(16px, 4.6vw, 84px); }
.kb * { box-sizing: border-box; }
.kb__box { --wall: clamp(10px, 1.2vw, 20px); position: relative; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--wall); max-inline-size: 1500px; margin-inline: auto; padding: calc(var(--wall) * 1.5); border-radius: clamp(38px, 5vw, 90px); background: linear-gradient(160deg, rgb(255 255 255 / 0.35), transparent 40%), var(--box); box-shadow: 0 0 0 5px rgb(255 255 255 / 0.55), 0 30px 34px -14px rgb(20 35 92 / 0.5), inset 0 -8px 0 rgb(20 35 92 / 0.12); }
/* The two latches. */
.kb__box::before, .kb__box::after { content: ""; position: absolute; inset-block-start: calc(50% - 48px); inline-size: 20px; block-size: 96px; border-radius: 10px; background: ${RED}; box-shadow: inset 0 0 0 4px rgb(255 255 255 / 0.3); }
.kb__box::before { inset-inline-start: -13px; }
.kb__box::after { inset-inline-end: -13px; }
.kb__head, .kb__cell { min-inline-size: 0; border-radius: clamp(24px, 2.8vw, 52px); }
.kb__head { grid-column: 1 / -1; display: flex; flex-direction: column; align-items: flex-start; justify-content: space-between; gap: 18px; padding: clamp(18px, 2.4vw, 44px); background: ${NEON}; box-shadow: inset 0 6px 0 rgb(20 35 92 / 0.12); }
${H2_CSS("kb", "#fff", "clamp(49px, 7.8vw, 138px)", "clamp(42px, 6.8vw, 120px)")}
${LINK_CSS("kb__all")}
.kb__cell { display: flex; flex-direction: column; padding: clamp(12px, 1.4vw, 24px); background: #fff; box-shadow: inset 0 6px 0 rgb(20 35 92 / 0.14); }
.kb__link { display: flex; flex: 1; flex-direction: column; text-decoration: none; }
.kb__name { padding-block-end: 0.3em; font-family: var(--sf-font-heading); font-size: clamp(23px, 2vw, 35px); font-weight: 800; line-height: 1.15; }
.kb__link:hover .kb__name { text-decoration: underline; }
.kb__photo { position: relative; display: block; flex: 1; min-block-size: 34vw; }
.kb__photo img { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.4s ease; }
.kb__cell:hover .kb__photo img { transform: scale(1.06); }
.kb__foot { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
${AMOUNT_CSS("kb__price", "clamp(42px, 3.8vw, 66px)")}
${ADD_CSS("kb__add", RED, ON_RED)}
.kb__cell--1 .kb__name { font-size: clamp(32px, 3.3vw, 58px); font-weight: 900; }
.kb .kb__cell--1 .kb__price b { font-size: clamp(72px, 7.6vw, 132px); }
@media (max-width: 899px) {
  .kb__cell--1, .kb--2 .kb__cell { grid-column: 1 / -1; }
  .kb__cell--1 .kb__photo { min-block-size: 62vw; }
  .kb--4 .kb__cell--4 { grid-column: 1 / -1; }
  .kb__cell:not(.kb__cell--1) .kb__price { flex-direction: column; }
}
@media (min-width: 900px) {
  .kb__photo { min-block-size: 13vw; }
  .kb__box { grid-template-columns: repeat(3, minmax(0, 1fr)); min-block-size: 34vw; }
  .kb--1 .kb__box { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .kb--1 .kb__head, .kb--2 .kb__head { grid-column: auto; }
  .kb--4 .kb__box { grid-template-columns: repeat(3, minmax(0, 1fr)) minmax(0, 1.95fr); grid-template-rows: auto minmax(clamp(320px, 29vw, 500px), auto); }
  .kb--4 .kb__head { grid-area: 1 / 1 / 2 / 4; }
  .kb--4 .kb__cell--1 { grid-area: 1 / 4 / 3 / 5; }
}
@media (prefers-reduced-motion: reduce) { .kb__photo img { transition: none; } }`,
    schema: {
      name: bi("علبة الطعام المقسّمة", "Lunch box compartments"),
      settings: [HEADING, ALL, linkSetting(), productsSetting(4, { category: 6 }), bandSetting(PINK), { id: "box", type: "color", label: bi("لون العلبة", "Box colour"), default: "#3fc7a4" }, ...BUY_SETTINGS],
    },
  };
}

/** Giant pencils stand side by side from edge to edge; each one's barrel holds a product. */
export function giantPencils(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="kp" dir="{{ shop.dir }}">
<div class="kp__head">${H2}${LINK("kp__all")}</div>
<ul class="kp__list" data-sf-rail>{%- for p in s.items limit: 5 -%}<li class="kp__pencil"><i class="kp__tip" aria-hidden="true"></i><div class="kp__barrel"><a class="kp__link" href="{{ p.url }}"><span class="kp__photo">${photo("(min-width: 900px) 18vw, 58vw")}</span><span class="kp__name">{{ p.title }}</span></a>${amount("kp__price")}${buy("kp__add")}</div></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.kp { --sq: clamp(24px, 2.4vw, 42px); box-sizing: border-box; overflow: hidden; background: ${SQUARES("var(--sq)")}, ${PAPER}; color: ${INK}; padding-block-start: clamp(34px, 4vw, 72px); }
.kp * { box-sizing: border-box; }
${HEAD_CSS("kp__head")}
${H2_CSS("kp", NEON)}
${LINK_CSS("kp__all", RED, ON_RED)}
.kp__list { --w: 66vw; ${RAIL} gap: 10px; margin: clamp(20px, 2.4vw, 44px) 0 0; padding: 0 18px; scroll-padding-inline: 18px; list-style: none; }
.kp__list::-webkit-scrollbar { display: none; }
.kp__pencil { --paint: #ff6f7d; display: flex; flex: 0 0 var(--w); flex-direction: column; min-inline-size: 0; scroll-snap-align: start; }
.kp__pencil:nth-child(5n + 2) { --paint: #ffa53d; }
.kp__pencil:nth-child(5n + 3) { --paint: #ffd91f; }
.kp__pencil:nth-child(5n + 4) { --paint: #52cf86; }
.kp__pencil:nth-child(5n) { --paint: #57b8f8; }
/* The sharpened end: lead, wood, and the paint cut in three curves. */
.kp__tip { position: relative; z-index: 1; display: block; block-size: calc(var(--w) * 0.62); margin-block-end: -1px; background: linear-gradient(180deg, var(--paint) 0 27%, transparent 0), linear-gradient(90deg, #e9b77e 0 33.33%, #f8d7a8 0 66.66%, #dba66b 0); clip-path: polygon(50% 0, 100% 100%, 0 100%); }
.kp__barrel { position: relative; display: flex; flex: 1; flex-direction: column; padding: calc(var(--w) * 0.2) calc(var(--w) * 0.07) 28px; background: radial-gradient(ellipse 50% 98% at 50% 0, #f8d7a8 98%, transparent) 0 0 / calc(var(--w) / 3) calc(var(--w) * 0.13) repeat-x, linear-gradient(90deg, rgb(255 255 255 / 0.28) 0 33.33%, transparent 0 66.66%, rgb(20 35 92 / 0.14) 0), var(--paint); }
.kp__link { display: flex; flex: 1; flex-direction: column; text-decoration: none; }
.kp__photo { display: block; overflow: hidden; aspect-ratio: 1; padding: 8px; border-radius: ${ROUGH}; background: #fff; }
.kp__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.4s ease; }
.kp__pencil:hover img { transform: rotate(-4deg) scale(1.05); }
.kp__name { flex: 1; padding-block: 14px 6px; font-family: var(--sf-font-heading); font-size: clamp(27px, 2.3vw, 40px); font-weight: 800; line-height: 1.12; }
${AMOUNT_CSS("kp__price", "clamp(64px, 6vw, 106px)")}
.kp__add { display: flex; align-items: center; justify-content: center; min-block-size: 54px; margin-block-start: 14px; padding: 6px 10px; border-radius: ${ROUGH_2}; background: ${INK}; color: #fff; font-size: clamp(16px, 1.25vw, 20px); font-weight: 700; text-align: center; text-decoration: none; }
@media (min-width: 900px) {
  .kp__list { --w: calc((100vw - 5vw) / 5); justify-content: center; gap: 1vw; padding-inline: 0; }
  .kp__pencil:nth-child(1), .kp__pencil:nth-child(4) { margin-block-start: calc(var(--w) * 0.22); }
  .kp__pencil:nth-child(2) { margin-block-start: calc(var(--w) * 0.06); }
  .kp__pencil:nth-child(5) { margin-block-start: calc(var(--w) * 0.12); }
  .kp__barrel { padding-block-end: 44px; }
}
@media (prefers-reduced-motion: reduce) { .kp__photo img { transition: none; } }`,
    schema: { name: bi("أقلام تلوين كبيرة", "Giant pencils"), settings: [HEADING, ALL, linkSetting(), productsSetting(5, { category: 4 }), ...BUY_SETTINGS] },
  };
}

/** The newsletter on a page torn out of the wire binding, a paper plane over it. */
export function tornPageNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    markup: base.markup.replace(`<div class="nl__card">`, `${PLANE("nl__plane")}<div class="nl__card">`),
    css: `${base.css}
.nl.nl--split { position: relative; overflow: hidden; }
.nl.nl--split .nl__inner { position: relative; max-inline-size: none; padding: clamp(80px, 9vw, 170px) clamp(12px, 5vw, 96px) clamp(40px, 5vw, 90px); }
.nl.nl--split .nl__card { position: relative; gap: clamp(20px, 4vw, 72px); padding: 66px 18px 26px; padding-inline-start: 34px; background: ${WIRE}, ${SQUARES("clamp(24px, 2.4vw, 42px)")}, #fff; box-shadow: 0 24px 30px -12px rgb(40 0 20 / 0.5); color: ${INK}; rotate: -1deg; }
.nl.nl--split .nl__card::before { content: ""; position: absolute; inset-block: 0; inset-inline-start: 16px; inline-size: 3px; background: ${RED}; opacity: 0.55; }
.nl.nl--split .nl__copy { align-items: flex-start; text-align: start; }
.nl.nl--split .nl__title { max-inline-size: 8em; color: ${INK}; font-size: clamp(49px, 7.6vw, 134px); font-weight: 900; line-height: 1.02; }
.nl.nl--split[dir="ltr"] .nl__title { font-size: clamp(44px, 6.8vw, 120px); line-height: 0.98; }
.nl.nl--split .nl__line { color: ${INK}; font-size: clamp(17px, 1.5vw, 24px); font-weight: 600; }
.nl.nl--split .nl__form { inline-size: 100%; margin: 0; padding: clamp(18px, 2vw, 34px); border-radius: 4px; background: ${NEON}; box-shadow: 0 12px 16px -8px rgb(20 35 92 / 0.4); }
${PLANE_CSS("nl__plane", "#fff")}
.nl__plane { inset-block-start: clamp(4px, 1vw, 18px); inset-inline-end: 7%; inline-size: clamp(150px, 20vw, 360px); }
@media (min-width: 900px) {
  .nl.nl--split .nl__card { grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); padding: clamp(80px, 6.4vw, 116px) clamp(30px, 4vw, 76px) clamp(40px, 4vw, 76px); padding-inline-start: clamp(70px, 6.4vw, 120px); }
  .nl.nl--split .nl__card::before { inset-inline-start: clamp(36px, 3.4vw, 64px); }
  .nl.nl--split .nl__form { rotate: 2deg; }
}`,
  };
}

/** The header: the shop's name on an exercise book's label. */
export function labelHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    css: `${base.css}
.hb .hb__note { background: ${RED}; color: ${ON_RED}; }
.hb .hb__shell { background: #fff; }
.hb .hb__brand { justify-self: start; }
.hb .hb__name { padding: 0 16px 2px; border: 3px solid ${RED}; border-radius: ${ROUGH}; background: linear-gradient(177deg, transparent 0 52%, ${NEON} 53% 84%, transparent 85%); font-size: clamp(32px, 2.9vw, 46px); font-weight: 900; line-height: 1.25; }
.hb .hb__link { border-radius: ${ROUGH_2}; font-size: 17px; }
.hb .hb__link:hover { background: ${NEON}; }
.hb .hb__cart { border-radius: 47% 53% 44% 56% / 55% 46% 54% 45%; background: ${INK}; }
.hb .hb__mcat { font-size: 26px; font-weight: 800; }
@media (min-width: 960px) and (max-width: 1239px) { .hb .hb__nav { flex-wrap: nowrap; } .hb .hb__link { padding-inline: 7px; font-size: 14px; } }`,
  };
}

/** The footer is the back cover: blue-black, faintly squared, the name written across it over a marker stroke. */
export function coverFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb.fb { background: ${SQUARES("clamp(24px, 2.4vw, 42px)", "rgb(255 255 255 / 0.07)")}, ${INK}; }
.fb .fb__h { color: ${NEON}; font-size: 28px; font-weight: 800; }
.fb .fb__about { font-size: 20px; font-weight: 500; }
.fb .fb__name { color: ${NEON}; font-size: clamp(44px, 4vw, 64px); font-weight: 900; }
.fb .fb__big { margin-block: clamp(18px, 2.4vw, 40px) clamp(18px, 2vw, 34px); background: linear-gradient(177deg, transparent 0 46%, ${NEON} 46.5% 82%, transparent 82.5%); color: #fff; font-size: clamp(110px, 30vw, 440px); font-weight: 900; line-height: 1.12; -webkit-text-stroke: 0.05em ${INK}; paint-order: stroke fill; }
.fb[dir="ltr"] .fb__big { font-size: clamp(88px, 24.5vw, 380px); }`,
  };
}
