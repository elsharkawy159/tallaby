/**
 * Shabaka's own sections: a drafting sheet. Two measured phones, one grid of
 * categories and products (the signature), phones on a common baseline, a
 * numbered parts drawing, a tablet with its projections, watches side by side
 * and bracketed best sellers. Every price stands on a dimension line. Every
 * list is the store's own; an empty one draws nothing. Logical CSS, no script.
 * No React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, CUTOUT, GUTTER, linkSetting, mix, MO, moWords, PAD, photo, photoSetting, picture, PLUS,
  productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

const INK = "var(--sf-ink)";
const PAGE = "var(--sf-paper)";
const ICE = "var(--sf-sun)";
const VOLT = "var(--sf-brand)";
const ON_VOLT = "var(--sf-brand-ink)";

/** Graph paper: a fine line every 24px and a strong one every 120px, drawn over a band's colour. */
const GRAPH = (line: string, fine: number, strong: number) => {
  const rule = (percent: number, size: number) => ["", "90deg, "].map((turn) => `linear-gradient(${turn}${mix(line, percent)} 1px, transparent 1px) 0 0 / ${size}px ${size}px`);
  return [...rule(strong, 120), ...rule(fine, 24)].join(", ");
};
/** Four corner brackets as one background. */
const CORNERS = (color: string, long: number, thick: number) =>
  ["0 0", "100% 0", "0 100%", "100% 100%"].flatMap((at) => [`${long}px ${thick}px`, `${thick}px ${long}px`].map((size) => `linear-gradient(${color} 0 0) ${at} / ${size} no-repeat`)).join(", ");
/** A crosshair on the top corner of a cell, where the grid's lines meet. */
const CROSSHAIR = (sel: string) => `
${sel}::after { content: ""; position: absolute; z-index: 3; inset-block-start: -11px; inset-inline-start: -11px; inline-size: 21px; block-size: 21px; background: linear-gradient(${INK} 0 0) 50% 50% / 100% 3px no-repeat, linear-gradient(${INK} 0 0) 50% 50% / 3px 100% no-repeat; pointer-events: none; }`;

/** The price as a measurement: a dimension line, broken by the amount. */
const measure = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><span class="${cls}-n"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span></span>`;
const MEASURE_CSS = (cls: string, size: string) => `
.${cls} { display: flex; flex: 1; align-items: center; gap: 8px; min-inline-size: 0; line-height: 1; }
.${cls}::before, .${cls}::after { content: ""; flex: 1; min-inline-size: 8px; block-size: 17px; background: linear-gradient(currentColor 0 0) 50% 50% / 100% 2px no-repeat; }
.${cls}::before { border-inline-start: 2px solid; }
.${cls}::after { border-inline-end: 2px solid; }
.${cls}-n { display: inline-flex; flex-wrap: wrap; align-items: baseline; justify-content: center; gap: 0 4px; }
.${cls} b { font-size: ${size}; font-weight: 700; line-height: 1.1; font-variant-numeric: tabular-nums; }
.${cls} small { font-size: 13px; font-weight: 600; }
.${cls} s { font-size: 14px; font-weight: 500; }`;
/** A narrow card's price: the amount alone, without its lines. */
const PLAIN_MEASURE = (sel: string) => `${sel}::before, ${sel}::after { display: none; }`;

/** Two colours of a control: its background and its text. */
type Pair = readonly [bg: string, ink: string];
const ON_INK: Pair = [INK, "#fff"];
const ON_ICE: Pair = [ICE, INK];
const BRAND: Pair = [VOLT, ON_VOLT];

const ADD_CSS = (cls: string, [bg, ink]: Pair, [hoverBg, hoverInk]: Pair) => `
.${cls} { display: grid; flex: none; place-items: center; min-inline-size: 46px; min-block-size: 46px; background: ${bg}; color: ${ink}; }
.${cls} svg { stroke-width: 2.4; stroke-linecap: butt; }
.${cls}:hover { background: ${hoverBg}; color: ${hoverInk}; }
.${cls}.is-sold { padding-inline: 6px; background: none; color: inherit; font-size: 13px; font-weight: 600; }`;
const BTN_CSS = (cls: string, [bg, ink]: Pair, [hoverBg, hoverInk]: Pair) => `
.${cls} { display: inline-flex; align-items: center; justify-content: space-between; gap: 22px; min-block-size: 56px; padding-inline: 24px; background: ${bg}; color: ${ink}; font-size: 18px; font-weight: 700; text-decoration: none; }
.${cls}:hover { background: ${hoverBg}; color: ${hoverInk}; }`;
/** A product card's full-width button. */
const BUY_CSS = (cls: string, [bg, ink]: Pair, [hoverBg, hoverInk]: Pair) => `
.${cls} { display: flex; align-items: center; justify-content: center; gap: 8px; min-block-size: 50px; padding-inline: 8px; background: ${bg}; color: ${ink}; font-weight: 700; text-align: center; text-decoration: none; }
.${cls} svg { flex: none; }
.${cls}:hover { background: ${hoverBg}; color: ${hoverInk}; }
.${cls}.is-sold { background: none; color: ${INK}; }`;

/** Kufi letters need more room between lines than Latin ones. */
const TITLE_CSS = (cls: string, size = "clamp(38px, 6vw, 112px)") => `
.${cls} h2 { color: inherit; font-size: ${size}; font-weight: 700; line-height: 1.04; }
[dir="rtl"].${cls} h2 { line-height: 1.42; }`;
const HEAD_CSS = (cls: string, button: Pair, hover: Pair) => `
.${cls}__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px 32px; padding: clamp(30px, 4vw, 72px) ${GUTTER} clamp(18px, 2.4vw, 40px); }
${TITLE_CSS(cls)}
${BTN_CSS(`${cls}__all`, button, hover)}
${ARROW_CSS}`;

const HEADING = T("heading", "العنوان", "Heading");
const ALL = T("button", "نص رابط عرض الكل", "View-all text", ["كل المنتجات", "All products"]);
const H2 = `{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}`;
const allLink = (cls: string) => `{%- if s.button != blank and s.link != blank -%}<a class="${cls}" href="{{ s.link }}" data-setting="button"><span>{{ s.button }}</span>${ARROW}</a>{%- endif -%}`;
const head = (cls: string) => `<div class="${cls}__head">${H2}${allLink(`${cls}__all`)}</div>`;
const EASE = "transition: transform 0.4s cubic-bezier(0.2, 0.7, 0.2, 1);";

/** The hero photo's two phones, split along the front one's edge so each can slide. */
const PHONES = {
  back: "polygon(0 0, 54.7% 0, 53% 22.7%, 48.8% 50%, 39.9% 80.4%, 37.4% 89.5%, 35.4% 100%, 0 100%)",
  front: "polygon(54.7% 0, 100% 0, 100% 100%, 35.3% 100%, 37.2% 89.5%, 39.9% 80.4%, 48.9% 50%, 56.5% 22.7%)",
} as const;

/** Two phones measured on graph paper; they slide apart with the scroll, and featured products are called out from them. */
export function measuredHero(): KitSection {
  const part = (name: keyof typeof PHONES, lines: string, alt: boolean) =>
    `<div class="xh__part xh__part--${name}">${picture("image", "xh__img", "(min-width: 900px) 48vw, 88vw", { eager: true, ...(alt && { alt: "image_alt" }) })}<svg class="xh__dims" viewBox="0 0 1133 1101" aria-hidden="true"><path d="${lines}"/></svg></div>`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
<section class="xh" dir="{{ shop.dir }}" data-sf-scroll="track" aria-label="${tr("الرئيسية", "Hero")}">
<div class="xh__in">
<h1 data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>
<div class="xh__stage">{%- if s.image -%}<div class="xh__phones">
${part("back", "M-50 60 170 895M-66 64-34 56M154 899 186 891", false)}
${part("front", "M1190 108 954 1034M1172 103 1208 113M936 1029 972 1039M690 45 1130 7M688 27 692 63M1128-11 1132 25", true)}
{%- if s.items.size > 0 -%}<svg class="xh__leads" viewBox="0 0 1133 1101" aria-hidden="true"><path d="M300 700 60 930"/><circle cx="300" cy="700" r="13"/>{%- if s.items.size > 1 -%}<path d="M800 560 1010 960"/><circle cx="800" cy="560" r="13"/>{%- endif -%}</svg>{%- endif -%}</div>{%- endif -%}
{%- if s.items.size > 0 -%}<ul class="xh__calls">{%- for p in s.items limit: 2 -%}<li class="xh__call"><a class="xh__name" href="{{ p.url }}">{{ p.title }}</a><span class="xh__row">${measure("xh__price")}${buy("xh__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul>{%- endif -%}</div>
<div class="xh__foot">{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="xh__btn" href="{{ s.link }}" data-setting="button"><span>{{ s.button }}</span>${ARROW}</a>{%- endif -%}</div>
</div></section>`,
    css: `${BASE_CSS}
.xh { position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; border-block-end: 3px solid ${INK}; background: ${GRAPH("#fff", 42, 95)}, ${ICE}; color: ${INK}; }
.xh * { box-sizing: border-box; }
.xh h1 { font-weight: 700; line-height: 1; }
[dir="rtl"].xh h1 { line-height: 1.36; }
.xh__stage { position: relative; }
.xh__phones { position: relative; aspect-ratio: 1133 / 1101; }
[dir="rtl"] .xh__phones { transform: scaleX(-1); }
.xh__part { --slide: calc((var(--sf-progress, 0.5) - 0.5) * var(--far)); position: absolute; inset: 0; transform: translate(calc(var(--slide) * 0.302), calc(var(--slide) * -0.953)); }
.xh__part--back { --far: -20px; }
.xh__part--front { --far: 70px; }
.xh__img { inline-size: 100%; block-size: 100%; object-fit: contain; }
.xh__part--back .xh__img { clip-path: ${PHONES.back}; }
.xh__part--front .xh__img { clip-path: ${PHONES.front}; }
.xh__dims, .xh__leads { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; overflow: visible; }
.xh__dims path, .xh__leads path { fill: none; stroke: ${INK}; stroke-width: 2; vector-effect: non-scaling-stroke; }
.xh__leads circle { fill: ${ICE}; stroke: ${INK}; stroke-width: 6; }
.xh__calls { margin: 0; padding: 0; list-style: none; }
.xh__call { position: relative; z-index: 2; display: flex; flex-direction: column; justify-content: space-between; min-inline-size: 0; border: 2px solid ${INK}; background: #fff; }
.xh__name { display: flex; flex: 1; align-items: center; min-block-size: 46px; padding: 4px 12px; font-size: clamp(14px, 1.2vw, 18px); font-weight: 600; line-height: 1.35; text-decoration: none; }
.xh__name:hover { color: ${VOLT}; }
.xh__row { display: flex; align-items: center; gap: 10px; border-block-start: 2px solid ${INK}; }
${MEASURE_CSS("xh__price", "clamp(22px, 2vw, 32px)")}
.xh__price { padding-inline-start: 10px; }
${ADD_CSS("xh__add", BRAND, ON_INK)}
.xh__foot p { font-size: clamp(17px, 1.5vw, 23px); font-weight: 500; }
${BTN_CSS("xh__btn", ON_INK, BRAND)}
${ARROW_CSS}
@media (prefers-reduced-motion: reduce) { .xh__part { transform: none; } }
@media (max-width: 899px) {
  .xh__in { padding: 14px ${PAD} 24px; }
  .xh h1 { max-inline-size: 7em; font-size: clamp(44px, 14.4vw, 110px); }
  .xh__stage { margin-block-start: 6px; }
  .xh__phones { inline-size: 84%; margin-inline: auto; }
  .xh__leads { display: none; }
  .xh__calls { position: relative; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-block-start: -9vw; }
  ${PLAIN_MEASURE(".xh__price")}
  .xh__price b { font-size: 21px; }
  .xh__price-n { gap: 3px; }
  .xh__row { gap: 0; }
  .xh__foot p { display: none; }
  .xh__btn { inline-size: 100%; min-block-size: 60px; margin-block-start: 12px; }
}
@media (min-width: 900px) {
  .xh__in { display: grid; grid-template-columns: minmax(0, 1fr) 47vw; grid-template-rows: 1fr auto; column-gap: 2vw; max-inline-size: 1840px; margin-inline: auto; padding: clamp(40px, 4vw, 76px) ${PAD} clamp(56px, 6vw, 110px); }
  .xh h1 { position: relative; z-index: 2; margin-inline-end: -8vw; font-size: clamp(64px, 9.4vw, 176px); }
  [dir="ltr"].xh h1 { font-size: clamp(60px, 8.3vw, 156px); }
  .xh__stage { grid-column: 2; grid-row: 1 / span 2; padding-inline: 1vw 3vw; }
  .xh__foot { position: relative; z-index: 2; align-self: end; display: grid; justify-items: start; gap: 24px; margin-block-start: 40px; }
  .xh__foot p { max-inline-size: 17em; }
  .xh__btn { min-inline-size: 270px; min-block-size: 68px; font-size: 21px; }
  .xh__call { position: absolute; inline-size: clamp(230px, 19vw, 330px); }
  .xh__call:nth-child(1) { inset-block-start: 84%; inset-inline-start: -13vw; }
  .xh__call:nth-child(2) { inset-block-start: 87%; inset-inline-end: -1vw; }
}`,
    schema: {
      name: bi("هيرو هاتفين وخطوط قياس", "Hero, two measured phones"),
      settings: [
        T("heading", "العنوان", "Heading", ["أجهزة جديدة", "New devices"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "صورة الهاتفين (بخلفية شفافة)", "Photo of two phones (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(2, { source: "featured", label: ["منتجات بخطوط إشارة", "Products called out"] }),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** The grid (the signature): the first product takes four squares, categories and products one each, and the cell under the pointer turns to ink. */
export function deviceGrid(): KitSection {
  const product = (cls: string, sizes: string) =>
    `<li class="xg__cell ${cls}"><a class="xg__link" href="{{ p.url }}"><span class="xg__photo">${photo(sizes)}</span><b class="xg__name">{{ p.title }}</b></a><span class="xg__row">${measure("xg__price")}${buy("xg__add", { bare: true, icon: PLUS })}</span></li>`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 or s.categories.size > 0 -%}
<section class="xg" dir="{{ shop.dir }}">
<ul class="xg__grid">
{%- for p in s.items limit: 1 -%}${product("xg__cell--big", "(min-width: 900px) 34vw, 92vw")}{%- endfor -%}
<li class="xg__cell xg__cell--title">${H2}${allLink("xg__all")}</li>
{%- for c in s.categories -%}<li class="xg__cell xg__cell--cat"><a class="xg__link" href="{{ c.url }}"><b class="xg__cat">{{ c.title }}</b><span class="xg__photo">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 16vw, 32vw">{%- endif -%}</span></a></li>{%- endfor -%}
{%- for p in s.items offset: 1 -%}${product("xg__cell--item", "(min-width: 900px) 16vw, 46vw")}{%- endfor -%}
</ul></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.xg { box-sizing: border-box; overflow: hidden; background: ${GRAPH(INK, 6, 16)}, ${PAGE}; color: ${INK}; }
.xg *, .xg *::before, .xg *::after { box-sizing: border-box; }
.xg__grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); grid-auto-flow: dense; margin: 0; padding: 0; border-block-end: 2px solid ${INK}; list-style: none; }
.xg__cell { position: relative; isolation: isolate; display: flex; flex-direction: column; justify-content: space-between; min-inline-size: 0; background: #fff; box-shadow: 0 0 0 1px ${INK}; transition: background 0.2s linear, color 0.2s linear; }
${CROSSHAIR(".xg__cell")}
.xg__link { display: flex; flex: 1; flex-direction: column; min-block-size: 0; text-decoration: none; }
.xg__photo { display: block; overflow: hidden; inline-size: 100%; aspect-ratio: 1; }
.xg__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} ${EASE} }
.xg__cat { border-block-end: 2px solid ${INK}; background: ${ICE}; color: ${INK}; font-family: var(--sf-font-heading); font-weight: 700; line-height: 1.4; }
.xg__cell--cat { background: ${PAGE}; }
.xg__cell--cat:nth-child(even) { background: var(--sf-shelf); }
.xg__name { padding: 0 14px 10px; font-size: clamp(15px, 1.15vw, 18px); font-weight: 600; line-height: 1.4; }
.xg__row { display: flex; align-items: center; gap: 8px; padding-inline-start: 12px; border-block-start: 2px solid; }
${MEASURE_CSS("xg__price", "clamp(21px, 1.85vw, 30px)")}
${ADD_CSS("xg__add", BRAND, ON_ICE)}
.xg__cell--title { align-items: start; gap: 18px; background: ${GRAPH("#fff", 9, 24)}, ${VOLT}; color: ${ON_VOLT}; }
.xg h2 { color: inherit; font-weight: 700; line-height: 1; }
[dir="rtl"].xg h2 { line-height: 1.36; }
${BTN_CSS("xg__all", ON_ICE, ON_INK)}
.xg__cell--big { background: ${GRAPH(INK, 6, 16)}, ${PAGE}; }
.xg__cell--big .xg__name, .xg__cell--big .xg__row { background: ${ICE}; color: ${INK}; }
.xg__cell--big .xg__name { padding-block: 10px; border-block-start: 2px solid ${INK}; font-family: var(--sf-font-heading); font-size: clamp(24px, 2.7vw, 50px); font-weight: 700; }
.xg__cell--big .xg__price { padding-block: 8px; }
.xg__cell--big .xg__price b { font-size: clamp(44px, 5vw, 92px); }
.xg__cell--big .xg__price small { font-size: 18px; }
.xg__cell--big .xg__add { align-self: stretch; inline-size: clamp(66px, 6vw, 104px); }
.xg__cell--big .xg__add svg { inline-size: 34px; block-size: 34px; }
.xg a:focus-visible { outline-offset: -4px; }
.xg .xg__all:focus-visible { outline-color: currentColor; }
${ARROW_CSS}
@media (hover: hover) {
  .xg__cell:not(.xg__cell--title):hover { background: ${INK}; color: #fff; }
  .xg__cell:hover .xg__photo { background: #fff; }
  .xg__cell:hover .xg__photo img { transform: scale(1.06); }
}
@media (max-width: 899px) {
  .xg__cell--title { grid-column: span 6; gap: 12px; order: -1; padding: 18px ${PAD} 24px; }
  .xg h2 { font-size: clamp(42px, 12.6vw, 96px); }
  .xg__cell--big { grid-column: span 6; }
  .xg__cell--big .xg__photo { aspect-ratio: 1.12; }
  .xg__cell--cat { grid-column: span 2; }
  .xg__cat { padding: 6px 8px; font-size: clamp(14px, 4vw, 24px); }
  .xg__cell--cat .xg__photo { margin-block-start: auto; }
  .xg__cell--item { grid-column: span 3; }
  ${PLAIN_MEASURE(".xg__cell--item .xg__price")}
}
@media (min-width: 900px) {
  .xg__grid { grid-auto-rows: minmax(17.4vw, auto); }
  .xg__photo { flex: 1; block-size: 11vw; aspect-ratio: auto; }
  .xg__cell--big { grid-column: span 2; grid-row: span 2; }
  .xg__cell--big .xg__photo { block-size: 24vw; }
  .xg__cell--title { grid-column: span 4; padding: clamp(20px, 2.4vw, 44px); }
  .xg h2 { font-size: clamp(64px, 9vw, 170px); }
  .xg__cat { padding: 8px 16px; font-size: clamp(20px, 1.9vw, 34px); }
}
@media (prefers-reduced-motion: reduce) { .xg__cell, .xg__photo img { transition: none; } }`,
    schema: { name: bi("الأقسام والمنتجات في مربعات", "The device grid"), settings: [HEADING, ALL, linkSetting(), productsSetting(5), categoriesSetting(6), ...BUY_SETTINGS] },
  };
}

/** One category on a common baseline, against a ruler. */
export function lineup(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="xm" dir="{{ shop.dir }}">${head("xm")}
<div class="xm__chart"><span class="xm__ruler" aria-hidden="true"></span>
<ul class="xm__list" data-sf-rail>{%- for p in s.items limit: 6 -%}<li class="xm__item"><a class="xm__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 30vw, 70vw")}</a>
<a class="xm__name" href="{{ p.url }}">{{ p.title }}</a>${measure("xm__price")}${buy("xm__buy", { icon: PLUS })}</li>{%- endfor -%}</ul></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.xm { --tall: clamp(300px, 29vw, 520px); isolation: isolate; box-sizing: border-box; overflow: hidden; background: var(--sf-shelf); color: ${INK}; }
.xm * { box-sizing: border-box; }
${HEAD_CSS("xm", ON_INK, BRAND)}
.xm__chart { position: relative; padding-inline-start: 46px; }
.xm__chart::before { content: ""; position: absolute; z-index: -1; inset-inline: 0; inset-block-start: 0; block-size: var(--tall); border-block-end: 5px solid ${INK}; background: repeating-linear-gradient(0deg, transparent 0 59px, ${mix(INK, 26)} 59px 60px); }
.xm__ruler { position: absolute; z-index: 1; inset-block-start: 0; inset-inline-start: 0; inline-size: 34px; block-size: var(--tall); border-inline-end: 2px solid ${INK}; background: repeating-linear-gradient(0deg, ${INK} 0 2px, transparent 2px 60px), repeating-linear-gradient(0deg, ${INK} 0 1.5px, transparent 1.5px 12px) 100% 0 / 14px 100% no-repeat, ${ICE}; }
.xm__list { display: flex; margin: 0; padding: 0; list-style: none; }
.xm__item { display: flex; flex: 1 1 0; flex-direction: column; min-inline-size: 0; padding-block-end: clamp(26px, 3vw, 52px); }
.xm__photo { display: flex; justify-content: center; block-size: var(--tall); padding-block-start: 18px; }
.xm__photo img { flex: none; inline-size: auto; max-inline-size: none; block-size: 100%; aspect-ratio: 1; object-fit: contain; transform: translateY(5.4%) scale(1.02); transform-origin: 50% 94%; ${CUTOUT} ${EASE} }
.xm__item:hover img { transform: translateY(5.4%) scale(1.08); }
.xm__name { display: flex; flex: 1; align-items: center; justify-content: center; min-block-size: 58px; padding: 14px 10px 6px; font-size: clamp(16px, 1.3vw, 20px); font-weight: 600; line-height: 1.35; text-align: center; text-decoration: none; }
.xm__name:hover { color: ${VOLT}; }
${MEASURE_CSS("xm__price", "clamp(30px, 2.9vw, 50px)")}
.xm__price { flex: none; }
${BUY_CSS("xm__buy", ["transparent", INK], ON_INK)}
.xm__buy { margin: 14px 10px 0; border: 2px solid ${INK}; }
.xm__buy.is-sold { border-color: transparent; }
@media (max-width: 899px) {
  .xm__list { ${RAIL} }
  .xm__list::-webkit-scrollbar { display: none; }
  .xm__item { flex: 0 0 56%; scroll-snap-align: start; }
}
@media (min-width: 900px) { .xm__chart { padding-inline-end: ${PAD}; } .xm__item { max-inline-size: 420px; } }
@media (prefers-reduced-motion: reduce) { .xm__photo img { transition: none; } }`,
    schema: { name: bi("أجهزة على خط واحد", "Devices on one baseline"), settings: [HEADING, ALL, linkSetting(), productsSetting(5, { category: 1 }), ...BUY_SETTINGS] },
  };
}

/** An exploded drawing on ink: a cut-out photo, and one category as its numbered parts list. */
export function partsDrawing(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="xp" dir="{{ shop.dir }}" data-sf-scroll="track"><div class="xp__in">
<div class="xp__title">${H2}${allLink("xp__all")}</div>
<div class="xp__stage"><span class="xp__rings" aria-hidden="true"></span>${picture("image", "xp__img", "(min-width: 900px) 40vw, 82vw", { alt: "image_alt" })}</div>
<ol class="xp__list">{%- for p in s.items limit: 6 -%}<li class="xp__row"${MO.item}><span class="xp__no" aria-hidden="true">{{ forloop.index }}</span><a class="xp__link" href="{{ p.url }}"><span class="xp__photo">${photo("120px")}</span><span class="xp__name">{{ p.title }}</span></a>${measure("xp__price")}${buy("xp__add", { bare: true, icon: PLUS })}</li>{%- endfor -%}</ol>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.xp { box-sizing: border-box; overflow: hidden; background: ${GRAPH(ICE, 7, 18)}, ${INK}; color: #fff; }
.xp * { box-sizing: border-box; }
${TITLE_CSS("xp", "clamp(46px, 7.2vw, 132px)")}
.xp__title { display: grid; justify-items: start; gap: 14px; }
${BTN_CSS("xp__all", ON_ICE, BRAND)}
.xp a:focus-visible { outline-color: ${ICE}; }
.xp__stage { position: relative; display: grid; place-items: center; }
.xp__rings { position: absolute; inline-size: 128%; aspect-ratio: 1; border-radius: 50%; background: radial-gradient(closest-side, #fff, ${ICE} 72%, transparent 72.4%); }
.xp__rings::before, .xp__rings::after { content: ""; position: absolute; inset: 8%; border: 2px dashed ${ICE}; border-radius: 50%; opacity: 0.8; }
.xp__rings::after { inset: 0; opacity: 0.4; }
.xp__img { position: relative; inline-size: 100%; transform: translateY(calc((var(--sf-progress, 0.5) - 0.5) * -90px)) rotate(calc((var(--sf-progress, 0.5) - 0.5) * 10deg)); }
.xp__list { margin: 0; padding: 0; border-block-start: 2px solid ${ICE}; list-style: none; }
.xp__row { position: relative; display: flex; align-items: center; gap: 10px 14px; padding-block: 11px; border-block-end: 1px solid ${mix(ICE, 45)}; }
.xp__no { display: grid; flex: none; place-items: center; inline-size: 44px; block-size: 44px; border: 2px solid ${ICE}; border-radius: 50%; background: ${INK}; color: ${ICE}; font-size: 20px; font-weight: 700; }
.xp__row:hover .xp__no { background: ${ICE}; color: ${INK}; }
.xp__link { display: flex; flex: 1; align-items: center; gap: 14px; min-inline-size: 0; min-block-size: 48px; text-decoration: none; }
.xp__photo { flex: none; inline-size: clamp(66px, 6.4vw, 104px); aspect-ratio: 1; background: #fff; }
.xp__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; }
.xp__name { font-size: clamp(17px, 1.5vw, 23px); font-weight: 600; line-height: 1.35; }
.xp__link:hover .xp__name { color: ${ICE}; }
${MEASURE_CSS("xp__price", "clamp(28px, 2.8vw, 46px)")}
.xp__price { color: ${ICE}; }
${ADD_CSS("xp__add", ON_ICE, BRAND)}
${ARROW_CSS}
@media (max-width: 899px) {
  .xp__in { display: grid; padding: 30px ${PAD} 40px; }
  .xp__stage { inline-size: 70%; margin: 34px auto 48px; }
  .xp__row { flex-wrap: wrap; }
  .xp__link { flex: 1 0 calc(100% - 60px); }
  .xp__price { padding-inline-start: 58px; }
  .xp__price::before { display: none; }
}
@media (min-width: 900px) {
  .xp__in { display: grid; grid-template-columns: 38vw minmax(0, 1fr); grid-template-rows: auto 1fr; gap: clamp(20px, 2.2vw, 40px) 9vw; max-inline-size: 1840px; margin-inline: auto; padding: clamp(48px, 5.4vw, 100px) ${PAD}; }
  .xp__title { grid-column: 2; }
  .xp__stage { grid-column: 1; grid-row: 1 / span 2; padding: 0 3vw; }
  .xp__list { grid-column: 2; }
  .xp__price { flex: 0 1 38%; }
  .xp__no::before { content: ""; position: absolute; inset-inline-end: 100%; inset-block-start: 50%; inline-size: 9vw; block-size: 2px; background: ${ICE}; }
  .xp__no::after { content: ""; position: absolute; inset-inline-end: calc(100% + 9vw); inset-block-start: calc(50% - 6px); inline-size: 13px; block-size: 13px; border-radius: 50%; background: ${ICE}; }
}
@media (prefers-reduced-motion: reduce) { .xp__img { transform: none; } }`,
    schema: {
      name: bi("رسم الأجزاء", "Parts drawing"),
      settings: [
        HEADING, ALL, linkSetting(), photoSetting("image", "صورة كبيرة (بخلفية شفافة)", "Large photo (transparent background)"), T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(5, { category: 3 }), ...BUY_SETTINGS,
      ],
    },
  };
}

/** A drawing with its projections: one large device in the middle, the others on the views around it, joined by centre lines. */
export function projections(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="xo" dir="{{ shop.dir }}">${head("xo")}
<ul class="xo__list">{%- for p in s.items limit: 5 -%}<li class="xo__view{% if forloop.first %} xo__view--main{% else %} xo__view--side{% endif %}"><a class="xo__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">{%- if forloop.first -%}${photo("(min-width: 900px) 48vw, 92vw")}{%- else -%}${photo("(min-width: 900px) 20vw, 44vw")}{%- endif -%}</a>
<a class="xo__name" href="{{ p.url }}">{{ p.title }}</a><span class="xo__row">${measure("xo__price")}${buy("xo__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.xo { isolation: isolate; box-sizing: border-box; overflow: hidden; background: ${GRAPH("#fff", 42, 95)}, ${ICE}; color: ${INK}; }
.xo * { box-sizing: border-box; }
${HEAD_CSS("xo", ON_INK, BRAND)}
.xo h2 { max-inline-size: 12em; }
.xo__list { display: grid; margin: 0; padding: 0 ${GUTTER} clamp(34px, 4.6vw, 84px); list-style: none; }
.xo__view { position: relative; display: flex; flex-direction: column; min-inline-size: 0; }
.xo__photo { display: block; aspect-ratio: 1.24; }
.xo__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} ${EASE} }
.xo__view:hover img { transform: scale(1.05); }
.xo__name { display: flex; align-items: center; min-block-size: 46px; padding: 2px 12px; font-size: clamp(15px, 1.25vw, 19px); font-weight: 600; line-height: 1.35; text-decoration: none; }
.xo__name:hover { color: ${VOLT}; }
.xo__row { display: flex; align-items: center; gap: 10px; }
${MEASURE_CSS("xo__price", "clamp(23px, 2.1vw, 34px)")}
${ADD_CSS("xo__add", ON_INK, BRAND)}
.xo__view--side { border: 2px solid ${INK}; background: #fff; }
.xo__view--side:nth-child(4n + 2), .xo__view--side:nth-child(4n + 5) { background: var(--sf-shelf); }
.xo__view--side .xo__name { flex: 1; }
.xo__view--side .xo__row { padding-inline-start: 12px; border-block-start: 2px solid; }
.xo__view--main .xo__photo { background: ${CORNERS(INK, 46, 5)}, radial-gradient(closest-side, #fff 62%, ${mix("#fff", 0)}); aspect-ratio: 1.1; }
.xo__view--main .xo__photo img { padding: 2%; }
.xo__view--main .xo__name { justify-content: center; padding-block-start: 12px; font-family: var(--sf-font-heading); font-size: clamp(24px, 2.5vw, 44px); font-weight: 700; text-align: center; }
.xo__view--main .xo__price b { font-size: clamp(52px, 6vw, 108px); }
.xo__view--main .xo__price small { font-size: 20px; }
.xo__view--main .xo__add { inline-size: 64px; block-size: 64px; background: ${VOLT}; color: ${ON_VOLT}; }
.xo__view--main .xo__add:hover { background: ${INK}; }
@media (max-width: 899px) {
  .xo__list { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .xo__view--main { grid-column: 1 / -1; margin-block-end: 10px; }
  ${PLAIN_MEASURE(".xo__view--side .xo__price")}
  .xo__view--side .xo__price-n { gap: 3px; }
  .xo__view--side .xo__row { gap: 0; padding-inline-start: 10px; }
  .xo__view--side .xo__price b { font-size: 21px; }
}
@media (min-width: 900px) {
  .xo__list { --gap: clamp(40px, 5vw, 92px); grid-template-columns: minmax(0, 1fr) minmax(0, 2fr) minmax(0, 1fr); gap: clamp(20px, 2.4vw, 40px) var(--gap); align-items: center; }
  .xo__view--main { grid-column: 2; grid-row: 1 / span 2; }
  .xo__view--side { grid-column: 3; }
  .xo__view--side:nth-child(even) { grid-column: 1; }
  .xo__view:nth-child(2), .xo__view:nth-child(3) { grid-row: 1; }
  .xo__view:nth-child(4), .xo__view:nth-child(5) { grid-row: 2; }
  .xo__view--side::after { content: ""; position: absolute; z-index: -1; inset-block-start: 40%; inset-inline-end: calc(100% + 2px); inline-size: var(--gap); block-size: 2px; background: repeating-linear-gradient(90deg, ${INK} 0 18px, transparent 18px 23px, ${INK} 23px 27px, transparent 27px 32px); }
  .xo__view--side:nth-child(even)::after { inset-inline: calc(100% + 2px) auto; }
}
@media (prefers-reduced-motion: reduce) { .xo__photo img { transition: none; } }`,
    schema: { name: bi("جهاز ومساقطه", "A device and its views"), settings: [HEADING, ALL, linkSetting(), productsSetting(5, { category: 2 }), ...BUY_SETTINGS] },
  };
}

/** One category side by side on a single sheet, a marker where two products meet: name, photo, price. */
export function sideBySide(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="xc" dir="{{ shop.dir }}">${head("xc")}
<ul class="xc__sheet" data-sf-rail>{%- for p in s.items limit: 4 -%}<li class="xc__col"><a class="xc__name" href="{{ p.url }}">{{ p.title }}</a><a class="xc__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 25vw, 66vw")}</a>
<span class="xc__row">${measure("xc__price")}</span>${buy("xc__buy", { icon: PLUS })}</li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.xc { box-sizing: border-box; overflow: hidden; background: ${GRAPH("#fff", 9, 24)}, ${VOLT}; color: ${ON_VOLT}; }
.xc * { box-sizing: border-box; }
${HEAD_CSS("xc", ON_ICE, ON_INK)}
.xc__head a:focus-visible { outline-color: currentColor; }
.xc__sheet { display: flex; margin: 0; padding: 0; background: #fff; color: ${INK}; list-style: none; }
.xc__col { position: relative; display: flex; flex: 1 1 0; flex-direction: column; min-inline-size: 0; }
.xc__col + .xc__col { border-inline-start: 2px solid ${INK}; }
.xc__col + .xc__col::before { content: ""; position: absolute; z-index: 2; inset-block-start: 40%; inset-inline-start: -33px; inline-size: 64px; block-size: 64px; border: 2px solid ${INK}; border-radius: 50%; background: ${ICE}; }
.xc__col + .xc__col::after { content: ""; position: absolute; z-index: 3; inset-block-start: calc(40% + 23px); inset-inline-start: -18px; inline-size: 34px; block-size: 18px; background: ${INK}; clip-path: polygon(0 50%, 40% 0, 40% 100%, 0 50%, 100% 50%, 60% 0, 60% 100%, 100% 50%); }
.xc__name { display: flex; align-items: center; justify-content: center; min-block-size: calc(2.8em + 24px); padding: 10px 26px; border-block-end: 2px solid ${INK}; font-family: var(--sf-font-heading); font-size: clamp(18px, 1.7vw, 28px); font-weight: 700; line-height: 1.4; text-align: center; text-decoration: none; }
.xc__name:hover { background: ${INK}; color: #fff; }
.xc__photo { display: block; flex: 1; overflow: hidden; }
.xc__photo img { inline-size: 100%; block-size: 100%; aspect-ratio: 1; object-fit: contain; ${EASE} }
.xc__col:hover img { transform: scale(1.07); }
.xc__row { display: flex; padding: 16px 16px 18px; border-block-start: 2px solid ${INK}; background: ${ICE}; }
${MEASURE_CSS("xc__price", "clamp(40px, 4.2vw, 74px)")}
${BUY_CSS("xc__buy", ON_INK, BRAND)}
.xc__buy { min-block-size: 62px; font-size: 18px; }
.xc__sheet a:focus-visible { outline-offset: -5px; }
@media (max-width: 899px) { .xc__sheet { ${RAIL} } .xc__sheet::-webkit-scrollbar { display: none; } .xc__col { flex: 0 0 72%; scroll-snap-align: start; } .xc__col:only-child { flex-basis: 100%; } }
@media (prefers-reduced-motion: reduce) { .xc__photo img { transition: none; } }`,
    schema: { name: bi("منتجات جنبًا إلى جنب", "Side by side"), settings: [HEADING, ALL, linkSetting(), productsSetting(4, { category: 4 }), ...BUY_SETTINGS] },
  };
}

/** Best sellers in a viewfinder's corner brackets, which close in under the pointer. */
export function focusCards(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="xf" dir="{{ shop.dir }}">${head("xf")}
<ul class="xf__list">{%- for p in s.items -%}<li class="xf__card"${MO.item}><a class="xf__link" href="{{ p.url }}"><span class="xf__photo">${photo("(min-width: 900px) 21vw, 44vw")}</span><span class="xf__name">{{ p.title }}</span></a>${measure("xf__price")}${buy("xf__buy", { icon: PLUS })}</li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.xf { box-sizing: border-box; overflow: hidden; padding-block-end: clamp(38px, 5vw, 92px); background: ${PAGE}; color: ${INK}; }
.xf *, .xf *::before { box-sizing: border-box; }
${HEAD_CSS("xf", BRAND, ON_INK)}
.xf__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 26px 14px; margin: 0; padding: 0 ${GUTTER}; list-style: none; }
.xf__card { display: flex; flex-direction: column; min-inline-size: 0; }
.xf__link { display: flex; flex: 1; flex-direction: column; text-decoration: none; }
.xf__photo { position: relative; display: block; aspect-ratio: 1; background: #fff; }
.xf__photo::before { content: ""; position: absolute; z-index: 1; inset: 0; background: ${CORNERS(VOLT, 30, 5)}; transition: inset 0.25s ease; pointer-events: none; }
.xf__card:hover .xf__photo::before { inset: 7%; }
.xf__photo img { inline-size: 100%; block-size: 100%; padding: 5%; object-fit: contain; }
.xf__name { display: flex; flex: 1; align-items: center; min-block-size: 58px; padding-block: 10px 6px; font-size: clamp(16px, 1.35vw, 21px); font-weight: 600; line-height: 1.35; }
.xf__link:hover .xf__name { color: ${VOLT}; }
${MEASURE_CSS("xf__price", "clamp(30px, 3vw, 52px)")}
.xf__price { flex: none; }
${BUY_CSS("xf__buy", ON_INK, BRAND)}
.xf__buy { margin-block-start: 12px; }
@media (min-width: 900px) { .xf__list { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: clamp(30px, 3.4vw, 60px) clamp(18px, 2vw, 34px); } .xf__photo::before { background: ${CORNERS(VOLT, 52, 6)}; } }
@media (prefers-reduced-motion: reduce) { .xf__photo::before { transition: none; } }`,
    schema: { name: bi("منتجات بين أقواس", "Bracketed products"), settings: [HEADING, ALL, linkSetting(), productsSetting(8, { source: "best-sellers" }), ...BUY_SETTINGS] },
  };
}

/** The kit newsletter as a drawing's title block, ruled into cells, at the corner of a full-width photo. */
export function titleBlock(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl.nl--tone-page { border-block-start: 3px solid ${INK}; background: ${GRAPH(INK, 6, 16)}, var(--sf-shelf); }
.nl.nl--banner .nl__inner { max-inline-size: none; padding: 0; }
.nl.nl--banner .nl__media { border-radius: 0; }
.nl.nl--banner .nl__card { align-items: stretch; gap: 0; padding: 0; border: 3px solid ${INK}; background: #fff; box-shadow: none; text-align: start; }
.nl .nl__copy { align-items: stretch; gap: 0; text-align: start; }
.nl.nl--banner .nl__title { max-inline-size: none; padding: clamp(16px, 1.8vw, 30px) clamp(18px, 2.2vw, 36px); border-block-end: 3px solid ${INK}; background: ${ICE}; font-size: clamp(40px, 5.4vw, 94px); font-weight: 700; line-height: 1.06; }
.nl.nl--banner[dir="rtl"] .nl__title { line-height: 1.4; }
.nl.nl--banner .nl__line { max-inline-size: none; padding: 16px clamp(18px, 2.2vw, 36px); border-block-end: 2px solid ${INK}; color: ${INK}; font-size: clamp(17px, 1.4vw, 21px); font-weight: 500; }
.nl .nl__form { inline-size: 100%; margin: 0; padding: clamp(18px, 2vw, 32px) clamp(18px, 2.2vw, 36px); }
.nl .nl__form button[type="submit"] { inline-size: 100%; min-block-size: 58px; font-size: 18px; }
@media (max-width: 699px) { .nl.nl--banner .nl__media { aspect-ratio: 1.05; } .nl .nl__media img { object-position: 50% 78%; } .nl.nl--banner .nl__card { margin: -54px 14px 30px; } }
@media (min-width: 700px) {
  .nl.nl--banner .nl__inner { place-items: stretch start; min-block-size: clamp(560px, 46vw, 860px); padding: 0; }
  .nl.nl--banner .nl__media { inset-block: 0; inset-inline: 50% 0; }
  .nl .nl__media img { object-position: 50% 82%; }
  .nl.nl--banner .nl__card { display: grid; grid-template-rows: 1fr auto; inline-size: 50%; margin: 0; border-block: 0; border-inline-start: 0; border-radius: 0; }
  .nl .nl__copy { display: grid; grid-template-rows: 1fr auto; }
  .nl.nl--banner .nl__title { display: grid; align-items: end; }
}`,
  };
}

/** The kit header as the sheet's top row: ruled cells, the store's name in corner brackets. */
export function sheetHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    css: `${base.css}
.hb .hb__note { background: ${INK}; color: #fff; }
.hb .hb__shell { border-block-end: 3px solid ${INK}; background: #fff; }
.hb .hb__brand { min-block-size: 46px; margin-block: 9px; padding-inline: 16px; background: ${CORNERS(VOLT, 14, 4)}; }
.hb .hb__name { font-size: clamp(22px, 2vw, 32px); font-weight: 700; line-height: 1.3; }
.hb .hb__logo { block-size: 34px; }
.hb .hb__icon, .hb summary { border-radius: 0; }
.hb .hb__cart { background: ${VOLT}; color: ${ON_VOLT}; }
.hb .hb__cart:hover { background: ${INK}; }
@media (max-width: 959px) { .hb .hb__brand { justify-self: start; } }
@media (min-width: 960px) {
  .hb .hb__nav { align-self: stretch; align-items: stretch; flex-wrap: nowrap; border-inline-start: 2px solid ${INK}; }
  .hb .hb__link { padding-inline: clamp(12px, 1.5vw, 24px); border-inline-end: 2px solid ${INK}; border-radius: 0; font-weight: 600; }
  .hb .hb__link:hover { background: ${ICE}; }
}`,
  };
}

/** The kit footer on dark graph paper, the store's name measured from edge to edge. */
export function measuredFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb.fb--ink { background: ${GRAPH(ICE, 7, 18)}, ${INK}; }
.fb .fb__name, .fb .fb__h { color: ${ICE}; font-weight: 700; }
.fb .fb__link:hover { color: ${ICE}; }
.fb .fb__big { position: relative; margin-block: clamp(40px, 5vw, 80px) clamp(10px, 2vw, 30px); padding-block-start: 30px; color: ${ICE}; font-size: clamp(110px, 27vw, 440px); font-weight: 700; line-height: 1.24; }
.fb[dir="ltr"] .fb__big { font-size: clamp(76px, 21vw, 340px); line-height: 1.1; }
.fb .fb__big::before { content: ""; position: absolute; inset-block-start: 0; inset-inline: 0; block-size: 26px; border-inline: 3px solid ${ICE}; background: linear-gradient(${ICE} 0 0) 50% 50% / 100% 3px no-repeat; }`,
  };
}
