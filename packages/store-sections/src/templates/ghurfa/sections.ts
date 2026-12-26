/**
 * Ghurfa's own sections: one painted room seen from every side. An armchair
 * stands before the wall the heading is painted on; the categories are rooms
 * of a floor plan (the signature); products stand in one line on the floor,
 * hang as tags in the lounge, stand in painted corners, hang from the ceiling
 * and hang in frames. White packshots are multiplied onto light paint only.
 * Every list is the store's own; an empty one draws nothing. Logical CSS, no
 * script. No React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, CUTOUT, linkSetting, mix, MO, moWords, PAD, photo, photoSetting, picture, PLUS,
  productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

const INK = "var(--sf-ink)";
const PAGE = "var(--sf-paper)";
const SAGE = "var(--sf-shelf)";
const OCHRE = "var(--sf-sun)";
const MOSS = "var(--sf-brand)";
const ON_MOSS = "var(--sf-brand-ink)";

/** The paints beside the theme's own colours, light enough for a multiplied packshot and ink text, and the floor. */
const COLORS = [
  { id: "clay", type: "color", label: bi("طلاء بلون الطين", "Clay paint"), default: "#de9d7a" },
  { id: "sky", type: "color", label: bi("طلاء أزرق هادئ", "Soft blue paint"), default: "#a9c3c4" },
  { id: "plaster", type: "color", label: bi("طلاء بلون الجبس", "Plaster paint"), default: "#eedcc4" },
  { id: "oak", type: "color", label: bi("لون الأرضية الخشبية", "Wooden floor"), default: "#c99663" },
];
const VARS = `style="--clay: {{ s.clay }}; --sky: {{ s.sky }}; --plaster: {{ s.plaster }}; --oak: {{ s.oak }}"`;
/** Gives the children of a list a paint each, in turn. */
const PAINTS = (item: string, colors = [OCHRE, "var(--sky)", "var(--clay)", SAGE, "var(--plaster)"]) =>
  colors.map((color, i) => `${item}:nth-child(${colors.length}n + ${i + 1}) { --c: ${color}; }`).join("\n");

/** `--u` is one unit of a computer layout: a hundredth of the page, up to a wide screen. `--flip` is 1 when the page reads from the right. */
const ROOT = (cls: string) => `
.${cls} { --u: min(1vw, 18.4px); --flip: -1; position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; color: ${INK}; }
[dir="rtl"].${cls} { --flip: 1; }
.${cls} *, .${cls} *::before, .${cls} *::after { box-sizing: border-box; }
ul { margin: 0; padding: 0; list-style: none; }`;

/** Oak boards running away from the viewer; `cls` is an empty element the size of the floor. */
const FLOOR_CSS = (cls: string) => `
.${cls} { position: absolute; z-index: -1; overflow: hidden; background: var(--oak); }
.${cls}::before { content: ""; position: absolute; inset-block: 0 -40%; inset-inline: -40%; background: repeating-linear-gradient(90deg, ${mix(INK, 38)} 0 2px, transparent 2px 7%, ${mix("#fff", 16)} 7% 14%, ${mix(INK, 34)} 14% calc(14% + 2px), ${mix(INK, 9)} calc(14% + 2px) 21%); transform: perspective(600px) rotateX(52deg); transform-origin: 50% 0; }
.${cls}::after { content: ""; position: absolute; inset: 0; background: linear-gradient(${mix(INK, 30)}, transparent 34%); }`;

/** Sun through a paned window, lying across a wall. */
const SUNLIGHT = (cls: string) => `
.${cls} { position: absolute; z-index: -1; pointer-events: none; background: repeating-linear-gradient(90deg, ${mix("#fff6da", 58)} 0 30%, transparent 30% 35%); mask-image: repeating-linear-gradient(#000 0 30%, transparent 30% 35%); transform: skew(calc(var(--flip) * 24deg), calc(var(--flip) * -7deg)); }`;

/** The door of a plan: its leaf, open, and the arc it swings. Its opening is the bottom side. */
const DOOR = (cls: string) =>
  `<svg class="${cls}" viewBox="0 0 100 100" fill="none" stroke="currentColor" aria-hidden="true"><path stroke-width="7" d="M4 100V4"/><path stroke-width="2.4" d="M4 4A92 92 0 0 1 96 100"/></svg>`;

/** The amount alone in very large figures, its currency small beside it. */
const cost = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const COST_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1; }
.${cls} b { font-family: var(--sf-font-heading); font-size: ${size}; font-weight: 700; line-height: 1.1; font-variant-numeric: lining-nums; }
.${cls} small { font-size: 13px; font-weight: 700; }
.${cls} s { font-size: 14px; }`;

/** Two colours of a control: its background and its text. */
type Pair = readonly [bg: string, ink: string];
const ON_INK: Pair = [INK, "#fff"];
const DEEP: Pair = [MOSS, ON_MOSS];
const ON_OCHRE: Pair = [OCHRE, INK];
const ON_WHITE: Pair = ["#fff", INK];

/** A square add button, one corner round like a door's swing. */
const ADD_CSS = (cls: string, [bg, ink]: Pair, [hoverBg, hoverInk]: Pair) => `
.${cls} { display: grid; flex: none; place-items: center; min-inline-size: 48px; min-block-size: 48px; border-start-end-radius: 30px; background: ${bg}; color: ${ink}; }
.${cls} svg { stroke-width: 2.6; }
.${cls}:hover { background: ${hoverBg}; color: ${hoverInk}; }
.${cls}.is-sold { background: none; color: inherit; font-size: 13px; font-weight: 700; }`;
const BTN_CSS = (cls: string, [bg, ink]: Pair, [hoverBg, hoverInk]: Pair) => `
.${cls} { display: inline-flex; flex: none; align-items: center; justify-content: center; gap: 18px; min-block-size: 56px; padding-inline: 26px; border-start-end-radius: 34px; background: ${bg}; color: ${ink}; font-size: 18px; font-weight: 800; text-decoration: none; }
.${cls}:hover { background: ${hoverBg}; color: ${hoverInk}; }`;

/** On a small computer the price stands over its button: they no longer fit side by side. */
const NARROW = (sel: string) => `@media (min-width: 900px) and (max-width: 1239px) { ${sel} { flex-direction: column; align-items: flex-start; } }`;

const HEADING = T("heading", "العنوان", "Heading");
const ALL = T("button", "نص رابط عرض الكل", "View-all text", ["كل المنتجات", "All products"]);
const title = `{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}`;
const allLink = (cls: string) => `{%- if s.button != blank and s.link != blank -%}<a class="${cls}" href="{{ s.link }}" data-setting="button"><span>{{ s.button }}</span>${ARROW}</a>{%- endif -%}`;
const TITLE_CSS = (cls: string, size = "clamp(52px, 7.6vw, 140px)", latin = "clamp(50px, 7vw, 129px)") => `
.${cls} h2 { color: inherit; font-size: ${size}; font-weight: 700; line-height: 1.16; }
[dir="ltr"].${cls} h2 { font-size: ${latin}; line-height: 0.98; }`;
const EASE = "transition: transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1);";
const STILL = (sel: string) => `@media (prefers-reduced-motion: reduce) { ${sel} { transition: none; } }`;
/** A product's name: a 44 px target that underlines. */
const NAME_CSS = (cls: string) => `
.${cls} { display: flex; align-items: center; min-block-size: 44px; font-weight: 800; line-height: 1.3; text-decoration: none; }
.${cls}:hover { text-decoration: underline; }`;

/** A two-tone wall, sun from a window, an oak floor: the heading is painted on the wall, the armchair stands before it, its price tied to its arm. */
export function paintedWall(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}{%- assign long = s.heading | size -%}
<section class="gw{% if long > 26 %} gw--long{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}" ${VARS}>
<span class="gw__dado" aria-hidden="true"></span><span class="gw__sun" aria-hidden="true"></span><span class="gw__floor" aria-hidden="true"></span>
<div class="gw__in"><h1 data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>
<div class="gw__say">{%- if s.line != blank -%}<p class="gw__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}${allLink("gw__btn")}</div>
{%- if s.image -%}<div class="gw__piece">${picture("image", "gw__img", "(min-width: 900px) 42vw, 92vw", { eager: true, alt: "image_alt" })}
{%- for p in s.items limit: 1 -%}<svg class="gw__string" viewBox="0 0 60 100" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M52 0C20 26 14 62 30 100M52 0C48 34 40 70 30 100"/></svg><a class="gw__tag" href="{{ p.url }}"><span class="gw__name">{{ p.title }}</span>${cost("gw__price")}</a>{%- endfor -%}</div>{%- endif -%}
</div></section>`,
    css: `${BASE_CSS}
${ROOT("gw")}
.gw { background: ${SAGE}; }
.gw__dado { position: absolute; z-index: -1; inset-inline: 0; background: ${MOSS}; border-block-start: clamp(5px, 0.6vw, 11px) solid ${mix("#fff", 60, SAGE)}; }
${SUNLIGHT("gw__sun")}
.gw__sun { z-index: -2; }
${FLOOR_CSS("gw__floor")}
.gw__floor { inset-inline: 0; inset-block-end: 0; border-block-start: clamp(9px, 1.1vw, 20px) solid ${mix("#fff", 72, SAGE)}; }
.gw__in { position: relative; block-size: 100%; }
.gw h1 { color: ${MOSS}; font-weight: 700; text-wrap: wrap; }
.gw__piece { position: absolute; }
.gw__piece::before { content: ""; position: absolute; z-index: -1; inset-block: 86% -3%; inset-inline: -4%; border-radius: 50%; background: radial-gradient(closest-side, ${mix(INK, 62)}, transparent); }
.gw__img { inline-size: 100%; }
.gw__string { position: absolute; color: #fff; }
.gw__tag { position: absolute; display: grid; background: #fff; text-decoration: none; clip-path: polygon(18% 0, 82% 0, 100% 14%, 100% 100%, 0 100%, 0 14%); }
.gw__tag::before { content: ""; justify-self: center; inline-size: 12px; block-size: 12px; border-radius: 50%; background: ${MOSS}; }
.gw__name { font-weight: 800; line-height: 1.3; }
${COST_CSS("gw__price", "clamp(32px, calc(var(--u) * 3.6), 66px)")}
${BTN_CSS("gw__btn", ON_OCHRE, ON_WHITE)}
${ARROW_CSS}
@media (max-width: 899px) {
  .gw { block-size: 172vw; }
  .gw__dado { inset-block: 74vw 0; }
  .gw__floor { block-size: 57vw; }
  .gw__sun { inset-block-start: 8vw; inset-inline-end: 10vw; inline-size: 58vw; block-size: 78vw; }
  .gw h1 { max-inline-size: 5.4em; padding: 5vw ${PAD} 0; font-size: 21vw; line-height: 1.06; }
  [dir="ltr"].gw h1 { font-size: 16vw; line-height: 0.92; }
  .gw.gw--long h1 { max-inline-size: none; font-size: 12vw; }
  .gw__piece { inset-block-start: 51vw; inset-inline: 7vw 5vw; }
  .gw__say { position: absolute; inset-block-end: 6vw; inset-inline: ${PAD}; }
  .gw__line { display: none; }
  .gw__btn { inline-size: 100%; }
  .gw__string { inset-block-start: 38%; inset-inline-end: 1%; inline-size: 14vw; block-size: 19vw; }
  .gw__tag { inset-block-start: calc(38% + 18vw); inset-inline-end: -1vw; inline-size: 35vw; padding: 8px 10px 10px; }
  .gw__name { font-size: 14px; }
}
@media (min-width: 900px) {
  .gw { block-size: calc(var(--u) * 54); }
  .gw__in { max-inline-size: 1840px; margin-inline: auto; }
  .gw__dado { inset-block: calc(var(--u) * 32) 0; }
  .gw__floor { block-size: calc(var(--u) * 11.5); }
  .gw__sun { inset-block-start: calc(var(--u) * 5); inset-inline-end: calc(var(--u) * 26); inline-size: calc(var(--u) * 36); block-size: calc(var(--u) * 34); }
  .gw h1 { max-inline-size: calc(var(--u) * 66); padding: calc(var(--u) * 2.4) calc(var(--u) * 4.4) 0; font-size: calc(var(--u) * 13.6); line-height: 1.04; }
  [dir="ltr"].gw h1 { max-inline-size: calc(var(--u) * 62); padding-block-start: calc(var(--u) * 2.8); font-size: calc(var(--u) * 9.8); line-height: 0.93; }
  .gw.gw--long h1 { font-size: calc(var(--u) * 7); }
  .gw__say { position: absolute; inset-block-start: calc(var(--u) * 34.2); inset-inline-start: calc(var(--u) * 4.4); display: flex; align-items: center; gap: calc(var(--u) * 2.4); color: ${ON_MOSS}; }
  .gw__btn { min-block-size: calc(var(--u) * 5); padding-inline: calc(var(--u) * 2.4); font-size: clamp(16px, calc(var(--u) * 1.5), 27px); }
  .gw__line { order: 2; max-inline-size: calc(var(--u) * 24); font-size: clamp(15px, calc(var(--u) * 1.5), 27px); font-weight: 700; line-height: 1.5; }
  .gw__piece { inset-block-end: calc(var(--u) * 2.4); inset-inline-end: calc(var(--u) * 5); inline-size: calc(var(--u) * 42); }
  .gw__string { inset-block-start: 34%; inset-inline-end: calc(var(--u) * 0.4); inline-size: calc(var(--u) * 6); block-size: calc(var(--u) * 10); }
  .gw__tag { inset-block-start: calc(34% + var(--u) * 9.4); inset-inline-end: calc(var(--u) * -2.4); inline-size: calc(var(--u) * 14); gap: calc(var(--u) * 0.3); padding: calc(var(--u) * 0.8) calc(var(--u) * 1.3) calc(var(--u) * 1.3); }
  .gw__name { font-size: clamp(14px, calc(var(--u) * 1.25), 23px); }
}`,
    schema: {
      name: bi("هيرو الجدار المطلي", "Hero, a painted wall"),
      settings: [
        T("heading", "العنوان (كلمتان إلى أربع)", "Heading (two to four words)", ["أثاث لكل غرفة", "Furniture for every room"]),
        T("line", "الوصف (على الكمبيوتر)", "Description (computer)", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "صورة قطعة أثاث (بخلفية شفافة)", "Photo of one piece (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(1, { source: "featured", label: ["منتج بطاقة السعر", "The product on the price tag"] }),
        ...COLORS,
      ],
    },
  };
}

/** The floor plan (the signature): thick walls, windows and door arcs; the heading is the hall and each category is a room with its photo inside. On a phone the rooms open onto one corridor. */
export function floorPlan(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="gp" dir="{{ shop.dir }}" ${VARS}><div class="gp__plan"><span class="gp__win gp__win--a" aria-hidden="true"></span><span class="gp__win gp__win--b" aria-hidden="true"></span><span class="gp__win gp__win--c" aria-hidden="true"></span>
<div class="gp__hall">${title}${allLink("gp__all")}${DOOR("gp__entry")}</div>
<ul class="gp__rooms gp__rooms--{{ s.categories.size | at_most: 12 }}">{%- for c in s.categories limit: 12 -%}<li class="gp__room{% unless c.image %} gp__room--bare{% endunless %}"><a href="{{ c.url }}">
{%- if c.image -%}<span class="gp__photo"><img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 42vw, 80vw"></span>{%- endif -%}<b class="gp__name">{{ c.title }}</b></a>${DOOR("gp__door")}</li>{%- endfor -%}</ul>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
${ROOT("gp")}
.gp { --wall: clamp(8px, 0.95vw, 17px); padding: clamp(30px, 5vw, 92px) clamp(12px, 4vw, 64px); background: ${PAGE}; }
${TITLE_CSS("gp", "clamp(50px, 8vw, 147px)", "clamp(56px, 8.6vw, 158px)")}
.gp__plan { position: relative; max-inline-size: 1720px; margin-inline: auto; padding: var(--wall); background: ${INK}; box-shadow: 0 30px 40px -26px ${mix(INK, 60)}; }
.gp__hall { position: relative; display: flex; flex-direction: column; align-items: start; justify-content: space-between; background: ${PAGE}; }
${BTN_CSS("gp__all", DEEP, ON_INK)}
${PAINTS(".gp__room")}
.gp__room { position: relative; min-inline-size: 0; background: var(--c); }
.gp__room > a { display: flex; flex-direction: column; block-size: 100%; text-decoration: none; }
.gp__photo { position: relative; display: block; flex: 1; min-block-size: 0; overflow: hidden; }
.gp__photo img { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; object-fit: cover; ${EASE} }
.gp__room:hover img { transform: scale(1.05); }
.gp__name { display: flex; flex: none; align-items: center; font-family: var(--sf-font-heading); font-weight: 700; line-height: 1.15; }
.gp__room--bare .gp__name { flex: 1; }
.gp__door, .gp__entry { position: absolute; pointer-events: none; }
.gp__win { position: absolute; background: linear-gradient(${INK}, ${INK}) 50% 50% / 100% 2px no-repeat, #fff; }
.gp__win--c { background: linear-gradient(${INK}, ${INK}) 50% 50% / 2px 100% no-repeat, #fff; }
${ARROW_CSS}
@media (max-width: 899px) {
  .gp { --hall: 15vw; }
  .gp__hall { gap: 18px; padding: 26px 18px 30px; }
  .gp__entry { display: none; }
  .gp__win--a { inset-block-start: 0; inset-inline: 22% 40%; block-size: var(--wall); }
  .gp__win--b, .gp__win--c { display: none; }
  .gp__rooms { display: grid; gap: var(--wall); padding-block-start: var(--wall); padding-inline-start: calc(var(--hall) + var(--wall)); background: linear-gradient(${PAGE}, ${PAGE}) 0 0 / var(--hall) 100% no-repeat; }
  [dir="rtl"] .gp__rooms { background-position: 100% 0; }
  .gp__room { block-size: 52vw; }
  .gp__name { min-block-size: 14.5vw; padding-inline: 14px; font-size: clamp(25px, 7vw, 52px); }
  .gp__room::before { content: ""; position: absolute; inset-block-end: 3vw; inset-inline-end: 100%; inline-size: var(--wall); block-size: 11.4vw; background: ${PAGE}; }
  .gp__door { inset-block-end: 3vw; inset-inline-end: calc(100% + var(--wall)); inline-size: 11.4vw; block-size: 11.4vw; transform: rotate(calc(var(--flip) * 90deg)); }
}
@media (min-width: 900px) {
  .gp__plan { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); grid-auto-rows: calc(var(--u) * 20.5); gap: var(--wall); }
  .gp__rooms { display: contents; }
  .gp h2 { font-size: calc(var(--u) * 6.8); line-height: 1.1; }
  [dir="ltr"].gp h2 { font-size: calc(var(--u) * 8.4); }
  .gp__hall { grid-row: 1; grid-column: 6 / -1; padding: calc(var(--u) * 2.6) calc(var(--u) * 3); }
  .gp__all { min-block-size: calc(var(--u) * 4.4); font-size: clamp(15px, calc(var(--u) * 1.35), 24px); }
  .gp__entry { inset-block-end: 0; inset-inline-end: calc(var(--u) * 3); inline-size: calc(var(--u) * 8.6); block-size: calc(var(--u) * 8.6); transform: scaleX(calc(var(--flip) * -1)); }
  .gp__hall::after { content: ""; position: absolute; inset-block-start: 100%; inset-inline-end: calc(var(--u) * 3); inline-size: calc(var(--u) * 8.6); block-size: var(--wall); background: ${PAGE}; }
  .gp__room { grid-column: auto / span 4; }
  .gp__room:nth-child(1) { grid-column: 1 / 6; grid-row: 1 / span 2; }
  .gp__room:nth-child(3), .gp__room:nth-child(4) { grid-column-end: span 3; }
  .gp__room:nth-child(5) { grid-column-end: span 5; }
  .gp__rooms--1 .gp__room:nth-child(1) { grid-row: 1; }
  .gp__rooms--2 .gp__room:nth-child(2) { grid-column-end: span 7; }
  .gp__rooms--4 .gp__room:nth-child(4) { grid-column-end: span 12; }
  .gp__rooms--5 .gp__room:nth-child(4) { grid-column-end: span 5; }
  .gp__rooms--5 .gp__room:nth-child(5) { grid-column-end: span 7; }
  .gp__rooms--7 .gp__room:nth-child(7) { grid-column-end: span 12; }
  .gp__rooms--8 .gp__room:nth-child(n + 7), .gp__rooms--11 .gp__room:nth-child(n + 10) { grid-column-end: span 6; }
  .gp__rooms--10 .gp__room:nth-child(n + 7) { grid-column-end: span 3; }
  .gp__name { min-block-size: calc(var(--u) * 5.4); padding-inline: calc(var(--u) * 1.4) calc(var(--u) * 6.2); font-size: calc(var(--u) * 2.7); }
  [dir="ltr"] .gp__room:nth-child(n + 2) .gp__name { font-size: calc(var(--u) * 2.35); }
  .gp__room:nth-child(1) .gp__name { min-block-size: calc(var(--u) * 8); font-size: calc(var(--u) * 4.8); }
  .gp__room::before { content: ""; position: absolute; inset-block-start: 100%; inset-inline-end: calc(var(--u) * 1); inline-size: calc(var(--u) * 4.8); block-size: var(--wall); background: ${PAGE}; }
  .gp__door { inset-block-end: 0; inset-inline-end: calc(var(--u) * 1); inline-size: calc(var(--u) * 4.8); block-size: calc(var(--u) * 4.8); }
  .gp__win--a { inset-block-start: 0; inset-inline: 8% 72%; block-size: var(--wall); }
  .gp__win--b { inset-block-start: 0; inset-inline: 52% 20%; block-size: var(--wall); }
  .gp__win--c { inset-inline-end: 0; inset-block: 42% 40%; inline-size: var(--wall); }
}
${STILL(".gp__photo img")}`,
    schema: { name: bi("الأقسام على مخطط بيت", "Categories on a floor plan"), settings: [HEADING, ALL, linkSetting(), categoriesSetting(6), ...COLORS] },
  };
}

/** Each product's place in the line-up: its share of the floor and how tall it stands, so a wardrobe is a wardrobe beside a stool. */
const STANDING = [[17, 23], [13.5, 21.5], [13.5, 15.5], [14, 21], [11.5, 11.5], [11.5, 14], [11.5, 16]] as const;

/** One wall, one floor line, and the store's pieces standing side by side at their own height. */
export function lineUp(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="gl" dir="{{ shop.dir }}" ${VARS}><span class="gl__sun" aria-hidden="true"></span>
<div class="gl__head">${title}${allLink("gl__all")}</div>
<ul class="gl__row">{%- for p in s.items limit: 7 -%}<li class="gl__item"><a class="gl__stand" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 24vw, 66vw")}</a>
<div class="gl__info"><a class="gl__name" href="{{ p.url }}">{{ p.title }}</a><span class="gl__buy">${cost("gl__price")}${buy("gl__add", { bare: true, icon: PLUS })}</span></div></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
${ROOT("gl")}
.gl { background: var(--clay); }
${SUNLIGHT("gl__sun")}
.gl__head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 14px 32px; max-inline-size: 1840px; margin-inline: auto; padding: clamp(34px, 4vw, 74px) ${PAD} 0; }
${TITLE_CSS("gl")}
${BTN_CSS("gl__all", ON_INK, DEEP)}
.gl__row { background: linear-gradient(${mix("#fff", 62, "var(--clay)")} calc(var(--stage) - var(--deep)), ${mix(INK, 32, "var(--oak)")} 0, var(--oak) calc(var(--stage) - var(--deep) + 34px)); box-shadow: 0 calc(clamp(5px, 0.6vw, 11px) * -1) 0 ${mix("#fff", 40, "var(--clay)")}; }
.gl__item { display: flex; flex-direction: column; min-inline-size: 0; }
.gl__stand { position: relative; display: flex; flex: none; align-items: end; justify-content: center; block-size: var(--stage); }
.gl__stand img { flex: none; aspect-ratio: 1; max-inline-size: none; object-fit: contain; object-position: 50% 100%; margin-block-end: calc(var(--tall) * -0.06); ${CUTOUT} ${EASE} transform-origin: 50% 94%; }
.gl__item:hover .gl__stand img { transform: scale(1.05); }
.gl__info { position: relative; display: flex; flex: 1; flex-direction: column; justify-content: space-between; gap: 6px; }
${NAME_CSS("gl__name")}
.gl__buy { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
${COST_CSS("gl__price", "clamp(27px, calc(var(--u) * 2.15), 40px)")}
${ADD_CSS("gl__add", ON_INK, DEEP)}
${ARROW_CSS}
@media (max-width: 899px) {
  .gl__sun { inset-block-start: 6vw; inset-inline-end: 8vw; inline-size: 54vw; block-size: 60vw; }
  .gl__row { --stage: 80vw; --deep: 5vw; ${RAIL} margin-block-start: 34px; }
  .gl__row::-webkit-scrollbar { display: none; }
  .gl__item { flex: 0 0 60vw; scroll-snap-align: start; }
  .gl__item:nth-child(5) { flex-basis: 50vw; }
  .gl__stand img { inline-size: var(--tall); }
  ${STANDING.map(([, tall], i) => `.gl__item:nth-child(${i + 1}) { --tall: ${Math.round(Math.max(tall * 3.1, 40))}vw; }`).join("\n  ")}
  .gl__info { padding: 10px ${PAD} 24px; }
  .gl__name { font-size: 17px; }
}
@media (min-width: 900px) {
  .gl__sun { inset-block-start: calc(var(--u) * 1.6); inset-inline-end: calc(var(--u) * 14); inline-size: calc(var(--u) * 42); block-size: calc(var(--u) * 30); }
  .gl__row { --stage: calc(var(--u) * 24.6); --deep: calc(var(--u) * 1.5); display: flex; margin-block-start: calc(var(--u) * 4); padding-inline: calc(var(--u) * 2.6); }
  .gl__item { flex: 1 1 0; }
  ${STANDING.map(([wide, tall], i) => `.gl__item:nth-child(${i + 1}) { --tall: calc(var(--u) * ${tall}); flex-grow: ${wide}; }`).join("\n  ")}
  .gl__stand img { inline-size: var(--tall); }
  .gl__info { padding: calc(var(--u) * 1) calc(var(--u) * 0.7) calc(var(--u) * 2.4); }
  .gl__name { font-size: clamp(14px, calc(var(--u) * 1.25), 22px); }
}
${NARROW(".gl__buy")}
${STILL(".gl__stand img")}`,
    schema: { name: bi("صف واقف على الأرض", "A line-up on the floor"), settings: [HEADING, ALL, linkSetting(), productsSetting(7), ...COLORS, ...BUY_SETTINGS] },
  };
}

/** One room photo as wide as the page; what is in it hangs on the bare wall as tags on strings. */
export function loungeTags(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="gr" dir="{{ shop.dir }}" ${VARS}>${picture("image", "gr__img", "100vw", { alt: "image_alt" })}
<ul class="gr__tags">{%- for p in s.items limit: 3 -%}<li class="gr__tag"><a class="gr__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 16vw, 40vw")}</a><a class="gr__name" href="{{ p.url }}">{{ p.title }}</a><span class="gr__row">${cost("gr__price")}${buy("gr__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul>
<div class="gr__head">${title}${allLink("gr__all")}</div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
${ROOT("gr")}
.gr { background: var(--plaster); }
.gr__img { object-fit: cover; }
[dir="rtl"] .gr__img { transform: scaleX(-1); }
${TITLE_CSS("gr", "clamp(48px, 8.4vw, 154px)", "clamp(46px, 7.8vw, 143px)")}
${BTN_CSS("gr__all", ON_OCHRE, ON_WHITE)}
.gr__tag { position: relative; display: flex; flex-direction: column; background: #fff; box-shadow: 0 18px 22px -14px ${mix(INK, 70)}; }
.gr__tag::before { content: ""; position: absolute; inset-block-end: calc(100% - 14px); inset-inline-start: calc(50% - 1px); inline-size: 2px; block-size: 60vw; background: ${INK}; }
.gr__tag::after { content: ""; position: absolute; inset-block-start: 9px; inset-inline-start: calc(50% - 7px); inline-size: 14px; block-size: 14px; border: 3px solid ${OCHRE}; border-radius: 50%; }
.gr__photo img { inline-size: 100%; aspect-ratio: 1.1; object-fit: contain; ${EASE} }
.gr__tag:hover .gr__photo img { transform: scale(1.06); }
${NAME_CSS("gr__name")}
.gr__row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
${COST_CSS("gr__price", "clamp(28px, calc(var(--u) * 2.5), 46px)")}
${ADD_CSS("gr__add", DEEP, ON_INK)}
${ARROW_CSS}
@media (max-width: 899px) {
  .gr { padding-block-end: 30px; }
  .gr__img { inline-size: 100%; block-size: 92vw; object-position: 82% 50%; }
  .gr__tags { ${RAIL} gap: 12px; margin-block-start: -92vw; padding: 78vw ${PAD} 16px; scroll-padding-inline: ${PAD}; }
  .gr__tags::-webkit-scrollbar { display: none; }
  .gr__tag { flex: 0 0 44vw; padding: 26px 12px 10px; scroll-snap-align: start; }
  .gr__tag::before { block-size: 90vw; }
  .gr__name { font-size: 15px; }
  .gr__head { display: grid; justify-items: start; gap: 16px; padding: 8px ${PAD} 0; }
}
@media (min-width: 900px) {
  .gr { block-size: calc(var(--u) * 55); }
  .gr::after { content: ""; position: absolute; z-index: -1; inset-block: 52% 0; inset-inline: 0; background: linear-gradient(transparent, ${mix("#120d06", 86)}); }
  .gr__img { position: absolute; z-index: -2; inset: 0; inline-size: 100%; block-size: 100%; }
  .gr__tags { display: flex; align-items: start; gap: calc(var(--u) * 1.8); padding-inline-start: calc(var(--u) * 4.4); }
  .gr__tag { inline-size: calc(var(--u) * 15.4); padding: calc(var(--u) * 2.4) calc(var(--u) * 1.1) calc(var(--u) * 1); margin-block-start: calc(var(--u) * 4); }
  .gr__tag:nth-child(2) { margin-block-start: calc(var(--u) * 8); }
  .gr__tag:nth-child(3) { margin-block-start: calc(var(--u) * 2.6); }
  .gr__name { font-size: clamp(14px, calc(var(--u) * 1.25), 22px); }
  .gr__head { position: absolute; inset-block-end: calc(var(--u) * 3); inset-inline: calc(var(--u) * 4.4); display: flex; align-items: end; justify-content: space-between; gap: calc(var(--u) * 3); color: #fff; }
}
${NARROW(".gr__row")}
${STILL(".gr__photo img")}`,
    schema: {
      name: bi("غرفة وبطاقات معلّقة", "A room and hanging tags"),
      settings: [HEADING, ALL, linkSetting(), photoSetting("image", "صورة الغرفة", "Photo of the room"), T("image_alt", "وصف الصورة", "Photo description"), productsSetting(3, { category: 1, offset: 1 }), ...COLORS, ...BUY_SETTINGS],
    },
  };
}

/** A room's floor seen into its corner, which stands at `x`, `y` percent. */
const CORNER_FLOOR = (x: number, y: number) => `polygon(0 100%, 0 ${y + 11}%, ${x}% ${y}%, 100% ${y + 11}%, 100% 100%)`;

/** Best sellers, each standing in the corner of its own painted room: two walls painted to half their height, and a floor. */
export function paintedCorners(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="gc" dir="{{ shop.dir }}" ${VARS}><div class="gc__head">${title}${allLink("gc__all")}</div>
<ul class="gc__list">{%- for p in s.items limit: 8 -%}<li class="gc__room"${MO.item}><span class="gc__walls" aria-hidden="true"></span><span class="gc__floor" aria-hidden="true"></span>
<a class="gc__name" href="{{ p.url }}">{{ p.title }}</a>${cost("gc__price")}<a class="gc__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 26vw, 50vw")}</a>${buy("gc__add", { bare: true, icon: PLUS })}</li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
${ROOT("gc")}
.gc { padding-block: clamp(36px, 5vw, 92px) 0; background: ${PAGE}; }
.gc__head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 14px 32px; max-inline-size: 1840px; margin-inline: auto; padding-inline: ${PAD}; }
${TITLE_CSS("gc", "clamp(52px, 7.6vw, 140px)", "clamp(50px, 6.2vw, 114px)")}
${BTN_CSS("gc__all", DEEP, ON_INK)}
.gc__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin-block-start: clamp(20px, 2.6vw, 48px); }
.gc__room { --x: 15%; --low: ${mix("#fff", 72, "var(--c)")}; position: relative; isolation: isolate; display: flex; flex-direction: column; min-inline-size: 0; overflow: hidden; background: var(--low); }
${PAINTS(".gc__room", [SAGE, "var(--clay)", OCHRE, "var(--sky)", OCHRE, "var(--sky)", SAGE, "var(--clay)"])}
.gc__room:nth-child(even) { --x: 85%; }
.gc__walls, .gc__floor { position: absolute; z-index: -1; inset: 0; }
.gc__walls { background: linear-gradient(90deg, ${mix(INK, 11)} var(--x), transparent 0); }
.gc__room:nth-child(even) .gc__walls { background: linear-gradient(90deg, transparent var(--x), ${mix(INK, 11)} 0); }
.gc__walls::before { content: ""; position: absolute; z-index: -1; inset: 0 0 auto; block-size: var(--paint); border-block-end: clamp(4px, 0.45vw, 8px) solid #fff; background: var(--c); }
.gc__floor { background: linear-gradient(${mix(INK, 16)}, ${mix(INK, 4)} 60%), var(--c); clip-path: ${CORNER_FLOOR(15, 75)}; }
.gc__room:nth-child(even) .gc__floor { clip-path: ${CORNER_FLOOR(85, 75)}; }
${NAME_CSS("gc__name")}
.gc__photo { display: flex; flex: 1; align-items: end; ${CUTOUT} }
.gc__photo img { inline-size: 100%; aspect-ratio: 1; object-fit: contain; ${EASE} }
.gc__room:hover .gc__photo img { transform: scale(1.06); }
${COST_CSS("gc__price", "clamp(33px, calc(var(--u) * 4.3), 79px)")}
${ADD_CSS("gc__add", ON_INK, DEEP)}
.gc__add { position: absolute; inset-block-end: 0; inset-inline-start: 0; }
.gc__add.is-sold { inset-block-end: 12px; inset-inline-start: 14px; min-block-size: 0; }
${ARROW_CSS}
@media (max-width: 899px) {
  .gc__room { --paint: 112px; padding: 10px 12px 16px; }
  .gc__name { min-block-size: 48px; font-size: 16px; }
  .gc__photo { margin: 14px -8px 0; }
  .gc__room:last-child:nth-child(odd) { grid-column: 1 / -1; }
}
@media (min-width: 900px) {
  .gc__list { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .gc__room { --paint: calc(var(--u) * 11.4); padding: calc(var(--u) * 1.4) calc(var(--u) * 1.6) calc(var(--u) * 2); }
  .gc__photo { margin: calc(var(--u) * 1.2) calc(var(--u) * -0.8) 0; }
  .gc__name { font-size: clamp(15px, calc(var(--u) * 1.45), 26px); }
  .gc__add { min-inline-size: calc(var(--u) * 4.6); min-block-size: calc(var(--u) * 4.6); }
}
${STILL(".gc__photo img")}`,
    schema: { name: bi("أركان مطلية", "Painted corners"), settings: [HEADING, ALL, linkSetting(), productsSetting(8, { source: "best-sellers" }), ...COLORS, ...BUY_SETTINGS] },
  };
}

/** Lamps: the first three hang from the ceiling, each at its own height over its own pool of light; the next three stand on a console. */
export function ceilingLamps(): KitSection {
  const words = `<a class="gk__name" href="{{ p.url }}">{{ p.title }}</a><span class="gk__buy">${cost("gk__price")}${buy("gk__add", { bare: true, icon: PLUS })}</span>`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="gk" dir="{{ shop.dir }}" ${VARS}>
<ul class="gk__hang">{%- for p in s.items limit: 3 -%}<li class="gk__lamp"><a class="gk__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 20vw, 58vw")}</a>${words}</li>{%- endfor -%}</ul>
<div class="gk__side"><div class="gk__head">${title}${allLink("gk__all")}</div>
{%- if s.items.size > 3 -%}<ul class="gk__stand">{%- for p in s.items offset: 3 limit: 3 -%}<li class="gk__small"><a class="gk__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 14vw, 34vw")}</a>${words}</li>{%- endfor -%}</ul>{%- endif -%}</div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
${ROOT("gk")}
.gk { border-block-start: clamp(12px, 1.4vw, 26px) solid ${mix("#fff", 80, OCHRE)}; background: ${OCHRE}; }
${TITLE_CSS("gk", "clamp(50px, calc(var(--u) * 7), 129px)", "clamp(48px, calc(var(--u) * 6.4), 118px)")}
${BTN_CSS("gk__all", ON_INK, DEEP)}
.gk__lamp { position: relative; display: flex; flex-direction: column; }
.gk__lamp::before { content: ""; position: absolute; inset-block-start: 0; inset-inline-start: calc(50% - 2px); inline-size: 4px; block-size: calc(var(--drop) + 9%); background: #262522; }
.gk__lamp::after { content: ""; position: absolute; z-index: -1; inset-block-start: calc(var(--drop) + 4%); inset-inline: -14%; aspect-ratio: 1; border-radius: 50%; background: radial-gradient(closest-side, ${mix("#fff8e2", 96)} 22%, ${mix("#fff3cf", 62)} 52%, transparent); }
.gk__photo { display: block; }
.gk__photo img { inline-size: 100%; aspect-ratio: 1; object-fit: contain; ${EASE} }
.gk__lamp .gk__photo { margin-block-start: var(--drop); ${CUTOUT} }
.gk__lamp img { transform-origin: 50% 0; }
.gk__lamp:hover .gk__photo img { transform: rotate(3deg); }
${NAME_CSS("gk__name")}
.gk__buy { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
${COST_CSS("gk__price", "clamp(32px, calc(var(--u) * 3.3), 60px)")}
.gk__small b { font-size: clamp(27px, calc(var(--u) * 2.5), 46px); }
${ADD_CSS("gk__add", ON_INK, DEEP)}
.gk__small .gk__photo { padding-block-start: 8px; background: radial-gradient(90% 90% at 50% 40%, #fffaf0, #fbe7bd); border-block-end: clamp(9px, calc(var(--u) * 0.9), 16px) solid ${mix(INK, 30, "var(--oak)")}; box-shadow: 0 16px 16px -12px ${mix(INK, 60)}; }
.gk__small img { margin-block-end: -6%; ${CUTOUT} transform-origin: 50% 94%; }
.gk__small:hover img { transform: scale(1.05); }
${ARROW_CSS}
@media (max-width: 899px) {
  .gk { display: flex; flex-direction: column; padding-block-end: 34px; }
  .gk__hang { ${RAIL} gap: 26px; padding-inline: ${PAD}; scroll-padding-inline: ${PAD}; }
  .gk__hang::-webkit-scrollbar { display: none; }
  .gk__lamp { --drop: 4vw; flex: 0 0 56vw; scroll-snap-align: start; }
  .gk__lamp:nth-child(2) { --drop: 16vw; }
  .gk__lamp:nth-child(3) { --drop: 8vw; }
  .gk__name { font-size: 17px; }
  .gk__side { padding-inline: ${PAD}; }
  .gk__head { display: grid; justify-items: start; gap: 16px; padding-block: 34px 10px; }
  .gk__stand { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .gk__small { min-inline-size: 0; }
  .gk__small .gk__name, .gk__small .gk__buy { padding-inline-end: 12px; }
  .gk__small:nth-child(3) { display: none; }
}
@media (min-width: 900px) {
  .gk { display: grid; grid-template-columns: minmax(0, 49fr) minmax(0, 43fr); gap: calc(var(--u) * 4); padding-inline: calc(var(--u) * 4.4); }
  .gk__hang { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: calc(var(--u) * 1.6); min-block-size: calc(var(--u) * 46); padding-block-end: calc(var(--u) * 3); }
  .gk__lamp { --drop: calc(var(--u) * 7); }
  .gk__lamp .gk__photo { margin-inline: calc(var(--u) * -2.2); }
  .gk__lamp:nth-child(2) { --drop: calc(var(--u) * 18); }
  .gk__lamp:nth-child(3) { --drop: calc(var(--u) * 2); }
  .gk__name { font-size: clamp(14px, calc(var(--u) * 1.3), 23px); }
  .gk__side { display: flex; flex-direction: column; justify-content: space-between; gap: calc(var(--u) * 2); padding-block: calc(var(--u) * 3.6) calc(var(--u) * 3); }
  .gk__head { display: grid; justify-items: start; gap: calc(var(--u) * 1.6); }
  .gk__stand { display: flex; }
  .gk__small { flex: 1; min-inline-size: 0; }
  .gk__small .gk__name, .gk__small .gk__buy { padding-inline-end: calc(var(--u) * 1.2); }
}
${NARROW(".gk__small .gk__buy")}
${STILL(".gk__photo img")}`,
    schema: { name: bi("إضاءة من السقف", "Lamps from the ceiling"), settings: [HEADING, ALL, linkSetting(), productsSetting(6, { category: 5, offset: 1 }), ...COLORS, ...BUY_SETTINGS] },
  };
}

/** A dark painted wall of frames; each product hangs in its own, over a small white label. */
export function wallOfFrames(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="gf" dir="{{ shop.dir }}" ${VARS}><div class="gf__in"><div class="gf__head">${title}${allLink("gf__all")}</div>
<ul class="gf__list">{%- for p in s.items limit: 6 -%}<li class="gf__item"${MO.item}><a class="gf__frame" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 34vw, 86vw")}</a>
<div class="gf__label"><a class="gf__name" href="{{ p.url }}">{{ p.title }}</a>${cost("gf__price")}${buy("gf__add", { bare: true, icon: PLUS })}</div></li>{%- endfor -%}</ul>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
${ROOT("gf")}
.gf { background: radial-gradient(70% 60% at 50% 0, ${mix("#fff", 13)}, transparent), ${MOSS}; color: ${ON_MOSS}; }
${TITLE_CSS("gf", "clamp(50px, calc(var(--u) * 7.8), 143px)", "clamp(50px, calc(var(--u) * 7.8), 143px)")}
.gf a:focus-visible { outline-color: ${OCHRE}; }
${BTN_CSS("gf__all", ON_OCHRE, ON_WHITE)}
.gf__item { min-inline-size: 0; }
.gf__frame { display: block; overflow: hidden; border: clamp(8px, calc(var(--u) * 0.9), 16px) solid var(--f); background: #fff; box-shadow: 0 26px 26px -14px ${mix("#000", 72)}; }
.gf__item:nth-child(3n + 1) { --f: ${INK}; }
.gf__item:nth-child(3n + 2) { --f: var(--oak); }
.gf__item:nth-child(3n) { --f: ${mix("#fff", 88, SAGE)}; }
.gf__frame img { inline-size: 100%; aspect-ratio: 1; object-fit: contain; ${EASE} }
.gf__item:hover .gf__frame img { transform: scale(1.05); }
.gf__label { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 10px; align-items: center; margin-block-start: clamp(12px, calc(var(--u) * 1.2), 22px); background: #fff; color: ${INK}; }
${NAME_CSS("gf__name")}
${COST_CSS("gf__price", "clamp(27px, calc(var(--u) * 2.4), 44px)")}
.gf__price { grid-column: 1; }
${ADD_CSS("gf__add", ON_OCHRE, ON_INK)}
.gf__add { grid-row: 1 / span 2; grid-column: 2; align-self: end; }
${ARROW_CSS}
@media (max-width: 899px) {
  .gf__in { padding: 40px ${PAD} 44px; }
  .gf__head { display: grid; justify-items: start; gap: 16px; }
  .gf__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 26px 16px; margin-block-start: 28px; }
  .gf__item:nth-child(1), .gf__item:nth-child(2n):last-child { grid-column: 1 / -1; }
  .gf__label { padding: 2px 10px 8px; }
  .gf__name { min-block-size: 50px; font-size: 15px; }
}
@media (min-width: 900px) {
  .gf__in { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: calc(var(--u) * 4) calc(var(--u) * 2); align-items: center; max-inline-size: 1840px; margin-inline: auto; padding: calc(var(--u) * 5) calc(var(--u) * 4.4) calc(var(--u) * 6); }
  .gf__list { display: contents; }
  .gf__head { grid-column: 1 / span 5; display: grid; justify-items: start; gap: calc(var(--u) * 2.4); }
  .gf__item { grid-column-end: span 3; }
  .gf__item:nth-child(1) { grid-column-end: span 4; }
  .gf__item:nth-child(5) { grid-column-end: span 2; }
  .gf__item:nth-child(6) { grid-column-end: span 4; }
  .gf__label { padding: calc(var(--u) * 0.3) calc(var(--u) * 1) calc(var(--u) * 0.8); max-inline-size: calc(var(--u) * 21); }
  .gf__name { font-size: clamp(14px, calc(var(--u) * 1.2), 21px); }
}
${STILL(".gf__frame img")}`,
    schema: { name: bi("جدار اللوحات", "A wall of frames"), settings: [HEADING, ALL, linkSetting(), productsSetting(6, { category: 6 }), ...COLORS, ...BUY_SETTINGS] },
  };
}

/** The kit newsletter as one more room of the plan: thick walls, and its door left open. */
export function roomNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl { overflow: hidden; }
.nl.nl--banner .nl__inner { max-inline-size: none; padding: 0; }
.nl.nl--banner .nl__media { inset: 0; border-radius: 0; }
.nl.nl--banner .nl__card { position: relative; border: clamp(10px, 1vw, 18px) solid ${INK}; border-radius: 0; background: ${SAGE}; box-shadow: none; }
.nl.nl--banner .nl__copy { align-items: start; gap: 8px; text-align: start; }
.nl.nl--banner .nl__title { color: ${MOSS}; font-size: clamp(48px, 6.4vw, 118px); font-weight: 700; line-height: 1.14; }
.nl.nl--banner[dir="ltr"] .nl__title { line-height: 1; }
.nl.nl--banner .nl__line { color: ${INK}; font-size: clamp(17px, 1.4vw, 23px); font-weight: 700; }
.nl.nl--banner .nl__form { inline-size: 100%; padding: 20px 22px; background: #fff; }
@media (max-width: 699px) { .nl.nl--banner .nl__media { aspect-ratio: 1.2; } .nl.nl--banner .nl__card { padding: 30px 20px 34px; } }
@media (min-width: 700px) {
  .nl.nl--banner[dir="rtl"] .nl__media img { transform: scaleX(-1); }
  .nl.nl--banner.nl--has-media .nl__inner { display: flex; align-items: center; justify-content: start; min-block-size: clamp(640px, 50vw, 920px); padding-inline-start: clamp(28px, 6vw, 110px); }
  .nl.nl--banner.nl--has-media .nl__card { --thick: clamp(10px, 1vw, 18px); --door: clamp(110px, 11vw, 200px); align-items: stretch; inline-size: clamp(480px, 44vw, 800px); margin-block: 44px; padding: clamp(26px, 3vw, 56px); }
  .nl.nl--banner.nl--has-media .nl__card::before { content: ""; position: absolute; inset-inline-start: calc(100% + var(--thick)); inset-block-end: 40px; inline-size: var(--door); block-size: var(--door); border: 3px solid ${INK}; border-block-end-width: var(--thick); border-inline-start: 0; border-start-end-radius: 100%; }
  .nl.nl--banner.nl--has-media .nl__card::after { content: ""; position: absolute; inset-inline-start: 100%; inset-block-end: 40px; inline-size: var(--thick); block-size: var(--door); background: ${SAGE}; }
}`,
  };
}

/** The kit header on the hero's own wall, under the ceiling's white cornice; the store's name stands beside an open door. */
export function wallHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    css: `${base.css}
.hb.hb--shelf { --hb-bg: ${SAGE}; }
.hb .hb__note { border-block-end: clamp(5px, 0.6vw, 11px) solid ${mix("#fff", 72, SAGE)}; background: ${MOSS}; color: ${ON_MOSS}; }
.hb .hb__name { display: inline-flex; align-items: end; gap: 0.28em; color: ${MOSS}; font-size: clamp(27px, 2.7vw, 44px); font-weight: 700; }
.hb .hb__name::before { content: ""; flex: none; inline-size: 0.78em; block-size: 0.78em; margin-block-end: 0.3em; border: 0.1em solid currentColor; border-block-end: 0; border-inline-end-width: 0.05em; border-block-start-width: 0.05em; border-start-end-radius: 100%; background: ${OCHRE}; }
.hb .hb__link { padding-inline: 12px; border-radius: 0; font-weight: 800; }
.hb .hb__link:hover { background: ${MOSS}; color: ${ON_MOSS}; }
.hb .hb__icon { border-radius: 0; }
.hb .hb__cart { border-start-end-radius: 24px; background: ${MOSS}; color: ${ON_MOSS}; }
.hb .hb__cart:hover { background: ${INK}; }
@media (min-width: 960px) { .hb .hb__nav { flex-wrap: nowrap; } }
@media (min-width: 960px) and (max-width: 1239px) { .hb .hb__link { padding-inline: 6px; font-size: 13px; } }`,
  };
}

/** The kit footer under a white skirting board; the store's name stands on it as large as the page. */
export function skirtingFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb { border-block-start: clamp(12px, 1.5vw, 28px) solid ${mix("#fff", 72, SAGE)}; }
.fb .fb__name { font-weight: 700; }
.fb .fb__h { color: ${OCHRE}; font-size: 23px; font-weight: 700; }
.fb .fb__big { margin-block: clamp(6px, 1vw, 20px) clamp(20px, 3vw, 54px); color: ${SAGE}; font-size: clamp(110px, 27vw, 480px); font-weight: 700; line-height: 1.3; }
@media (max-width: 899px) { .fb .fb__big { margin-block-start: 34px; } }
.fb[dir="ltr"] .fb__big { font-size: clamp(100px, 25vw, 450px); line-height: 1.1; }`,
  };
}
