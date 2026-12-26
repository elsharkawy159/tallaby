/**
 * Dukkan's own sections: a big general store. A bento dashboard with the full
 * basket, a floor directory of every category (the signature), a chart of best
 * sellers with rank stickers, rooms of one category each, a peel-off sticker
 * sheet and two counters face to face. Photos always fill a calm white frame,
 * so any seller's pictures sit together. Every list is the store's own; an
 * empty one draws nothing. Logical CSS, no script. No React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, linkSetting, mix, MO, moWords, PAD, photo, photoSetting, picture, PLUS,
  productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

/** The bento parts run wider than the theme's container; the full-width bands line up with them. */
const WIDTH = 1760;
const SIDE = `max(${PAD}, calc((100% - ${WIDTH}px) / 2 + 24px))`;

/** The third sticker colour, beside the theme's primary and accent (`style` on the section's tag). */
const POP_SETTING = { id: "pop", type: "color", label: bi("لون الملصقات الثاني", "Second sticker colour"), default: "#ff9142" };
const POP = `style="--pop: {{ s.pop }}"`;

/** A burst sticker (the device): `points` teeth, `depth` percent deep. */
const burst = (points: number, depth: number): string =>
  `clip-path: polygon(${Array.from({ length: points * 2 }, (_, i) => {
    const [r, a] = [i % 2 ? 50 - depth : 50, (Math.PI * i) / points];
    return `${(50 + r * Math.sin(a)).toFixed(1)}% ${(50 - r * Math.cos(a)).toFixed(1)}%`;
  }).join(", ")});`;
/** A ticket (the device): a round bite out of both ends. It grows with its text, so a long price fits. */
const ticket = (bite: number): string => {
  const half = (x: string) => `radial-gradient(circle ${bite}px at ${x} 50%, #0000 96%, #000) ${x} 0 / 51% 100% no-repeat`;
  return `mask: ${half("0")}, ${half("100%")};`;
};

/** The price: the amount in the heading face, the currency small beside it. */
const cost = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const COST_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1; }
.${cls} b { font-family: var(--sf-font-heading); font-size: ${size}; font-weight: 900; line-height: 1.12; }
.${cls} small { font-size: 14px; font-weight: 700; }
.${cls} s { font-size: 16px; font-weight: 500; }`;

type Pair = readonly [bg: string, ink: string];
const BRAND: Pair = ["var(--sf-brand)", "var(--sf-brand-ink)"];
const INK: Pair = ["var(--sf-ink)", "var(--sf-paper)"];
const SUN: Pair = ["var(--sf-sun)", "var(--sf-ink)"];
const WHITE: Pair = ["#fff", "var(--sf-ink)"];

/** The round add button, a burst sticker that turns under the pointer. */
const ADD_CSS = (cls: string, [bg, ink]: Pair, [hoverBg, hoverInk]: Pair, size = 56) => `
.${cls} { position: relative; isolation: isolate; display: grid; flex: none; place-items: center; inline-size: ${size}px; block-size: ${size}px; color: ${ink}; }
.${cls}::before { content: ""; position: absolute; z-index: -1; inset: 0; background: ${bg}; ${burst(14, 6)} transition: transform 0.5s ease; }
.${cls} svg { stroke-width: 3.2; }
.${cls}:hover { color: ${hoverInk}; }
.${cls}:hover::before { background: ${hoverBg}; transform: rotate(60deg); }
.${cls}.is-sold { inline-size: auto; color: inherit; font-size: 14px; font-weight: 700; }
.${cls}.is-sold::before { content: none; }`;
const BTN_CSS = (cls: string, [bg, ink]: Pair, [hoverBg, hoverInk]: Pair) => `
.${cls} { display: inline-flex; align-items: center; justify-content: center; gap: 12px; min-block-size: 58px; padding-inline: 28px; border-radius: 999px; background: ${bg}; color: ${ink}; font-size: 19px; font-weight: 700; text-decoration: none; }
.${cls}:hover { background: ${hoverBg}; color: ${hoverInk}; }`;
/** A white frame its photo fills to the edges: a packshot, a phone picture and a tall one look alike. */
const FRAME_CSS = (cls: string, radius = "calc(var(--sf-radius) - 6px)") => `
.${cls} { display: block; overflow: hidden; border-radius: ${radius}; background: #fff; }
.${cls} img { inline-size: 100%; block-size: 100%; object-fit: cover; transition: transform 0.45s ease; }`;

const HEADING = T("heading", "العنوان", "Heading");
const ALL = T("button", "نص رابط عرض الكل", "View-all text", ["كل المنتجات", "All products"]);
const H2 = `{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}`;
const allLink = (cls: string) => `{%- if s.button != blank and s.link != blank -%}<a class="${cls}" href="{{ s.link }}" data-setting="button"><span>{{ s.button }}</span>${ARROW}</a>{%- endif -%}`;
/** `name` and `url` of a one-category part: its own text, else the category of the same place in the section's list. */
const nameOf = (n: number) => `{%- assign name = s.name_${n} -%}{%- assign url = "" -%}
{%- for c in s.categories -%}{%- if forloop.index == ${n} -%}{%- assign name = name | default: c.title -%}{%- assign url = c.url -%}{%- endif -%}{%- endfor -%}`;
const NAME = `{%- if url != blank -%}<a href="{{ url }}">{{ name }}${ARROW}</a>{%- else -%}{{ name }}{%- endif -%}`;

/** The dashboard: one colour panel with the heading, the store's search and the basket; the newest products and a category in tiles beside it. */
export function dashboardHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}{%- assign tiles = s.items.size | at_most: 3 -%}{%- if s.categories.size > 0 -%}{%- assign tiles = tiles | plus: 1 -%}{%- endif -%}
<section class="dh dh--{{ tiles }}" dir="{{ shop.dir }}" ${POP} aria-label="${tr("الرئيسية", "Hero")}">
<div class="dh__main">
<h1 data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>
<div class="dh__basket"><span class="dh__burst" aria-hidden="true"></span>${picture("image", "dh__img", "(min-width: 900px) 40vw, 80vw", { eager: true, alt: "image_alt" })}</div>
<div class="dh__act">
{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.search != blank -%}<div class="dh__search">{% store_element 'search', placeholder: s.search %}</div>{%- endif -%}
${allLink("dh__btn")}
</div></div>
{%- if tiles > 0 -%}<ul class="dh__tiles">
{%- for p in s.items limit: 3 -%}<li class="dh__tile"><a class="dh__link" href="{{ p.url }}"><span class="dh__photo">${photo("(min-width: 900px) 22vw, 46vw", { eager: true })}</span><span class="dh__name">{{ p.title }}</span>${cost("dh__price")}</a>${buy("dh__add", { bare: true, icon: PLUS })}</li>{%- endfor -%}
{%- for c in s.categories limit: 1 -%}<li class="dh__tile dh__tile--cat"><a class="dh__link" href="{{ c.url }}"><span class="dh__photo">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" decoding="async" sizes="(min-width: 900px) 22vw, 46vw">{%- endif -%}</span><b class="dh__cat">{{ c.title }}</b><span class="dh__go">${ARROW}</span></a></li>{%- endfor -%}
</ul>{%- endif -%}
</section>`,
    css: `${BASE_CSS}
.dh { box-sizing: border-box; display: grid; gap: 12px; max-inline-size: ${WIDTH}px; margin-inline: auto; padding: 12px clamp(12px, 1.4vw, 24px) clamp(16px, 1.6vw, 28px); color: var(--sf-ink); }
.dh *, .dh *::before { box-sizing: border-box; }
.dh__main { position: relative; isolation: isolate; overflow: hidden; border-radius: calc(var(--sf-radius) + 8px); background: var(--sf-brand); color: var(--sf-brand-ink); }
.dh h1 { color: inherit; font-weight: 900; line-height: 1.22; }
[dir="ltr"].dh h1 { line-height: 1.02; }
.dh__basket { position: relative; display: grid; place-items: center; }
.dh__burst { position: absolute; z-index: -1; aspect-ratio: 1; background: var(--pop); ${burst(26, 4)} animation: dh-turn 70s linear infinite; }
@keyframes dh-turn { to { transform: rotate(1turn); } }
.dh__img { inline-size: auto; filter: drop-shadow(0 20px 16px rgb(50 0 40 / 0.36)); }
.dh__act { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
.dh__act p { font-size: clamp(18px, 1.5vw, 23px); font-weight: 500; }
.dh__search form { margin: 0; }
.dh__search form > div, .dh__search form[action] { display: flex; align-items: center; gap: 12px; inline-size: 100%; min-block-size: 60px; padding-inline: 24px 10px; border: 0; border-radius: 999px; background: #fff; color: var(--sf-ink); font-size: 19px; font-weight: 500; }
.dh__search form > div:focus-within, .dh__search form[action]:focus-within { box-shadow: 0 0 0 4px var(--sf-sun); }
.dh__search input { flex: 1; min-inline-size: 0; border: 0; outline: 0; background: none; color: inherit; font: inherit; }
.dh__search input::placeholder { color: var(--sf-muted); opacity: 1; }
.dh__search button { display: inline-grid; place-items: center; min-inline-size: 44px; min-block-size: 44px; padding: 0; border: 0; background: none; color: var(--sf-brand); font-size: 24px; cursor: pointer; }
${BTN_CSS("dh__btn", SUN, INK)}
.dh__btn { min-block-size: 60px; font-size: 21px; }
.dh__tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin: 0; padding: 0; list-style: none; }
.dh__tile { --tile: #fff; position: relative; display: grid; min-inline-size: 0; border-radius: var(--sf-radius); background: var(--tile); }
.dh__tile:nth-child(2) { --tile: var(--sf-sun); }
.dh__tile:nth-child(3) { --tile: var(--pop); }
.dh__tile--cat.dh__tile--cat { --tile: var(--sf-ink); color: var(--sf-paper); }
.dh__tile:last-child:nth-child(odd) { grid-column: 1 / -1; }
.dh__link { display: flex; flex-direction: column; min-inline-size: 0; padding: 10px; text-decoration: none; }
${FRAME_CSS("dh__photo")}
.dh__photo { flex: 1; min-block-size: 0; aspect-ratio: 1; }
.dh .dh__photo img { object-fit: contain; }
.dh__link:hover img { transform: scale(1.06); }
.dh__name { padding: 10px 6px 0; font-size: clamp(17px, 1.25vw, 20px); font-weight: 700; line-height: 1.3; }
${COST_CSS("dh__price", "clamp(34px, 3.1vw, 54px)")}
.dh__price { align-items: center; min-block-size: 58px; padding-inline: 6px 58px; }
${ADD_CSS("dh__add", BRAND, INK, 58)}
.dh__add { position: absolute; inset-block-end: 10px; inset-inline-end: 10px; }
.dh__tile:nth-child(n + 2) .dh__add { color: var(--sf-paper); }
.dh__tile:nth-child(n + 2) .dh__add::before { background: var(--sf-ink); }
.dh__cat { padding: 10px 6px 6px; font-family: var(--sf-font-heading); font-size: clamp(25px, 2.7vw, 48px); font-weight: 900; line-height: 1.35; overflow-wrap: anywhere; }
.dh__go { position: absolute; inset-block-start: 18px; inset-inline-end: 18px; display: grid; place-items: center; inline-size: 52px; block-size: 52px; border-radius: 50%; background: var(--sf-sun); color: var(--sf-ink); }
.dh a:focus-visible { outline-offset: -5px; outline-color: currentColor; }
${ARROW_CSS}
@media (max-width: 899px) {
  .dh__main { display: grid; padding: 14px 18px 18px; }
  .dh h1 { font-size: clamp(54px, 17.4vw, 130px); }
  .dh__basket { margin-block: 2px 14px; }
  .dh__img { block-size: clamp(236px, 64vw, 460px); }
  .dh__burst { block-size: 108%; }
  .dh__act p { display: none; }
  .dh .dh__add { inline-size: 48px; block-size: 48px; }
  .dh__price { padding-inline: 6px 46px; }
  .dh__price b { font-size: clamp(30px, 8.4vw, 54px); }
}
@media (min-width: 900px) and (max-width: 1199px) { .dh__act p { display: none; } .dh__basket { margin-inline-start: 14px; } }
@media (min-width: 900px) {
  .dh { grid-template-columns: minmax(0, 1.32fr) minmax(0, 1fr); block-size: clamp(580px, 49vw, 820px); }
  .dh--0 { grid-template-columns: minmax(0, 1fr); }
  .dh--1, .dh--2 { grid-template-columns: minmax(0, 2.4fr) minmax(0, 1fr); }
  .dh--1 .dh__tiles, .dh--2 .dh__tiles { grid-template-columns: minmax(0, 1fr); }
  .dh__tiles { grid-auto-rows: minmax(0, 1fr); min-block-size: 0; }
  .dh__tile, .dh__link { min-block-size: 0; }
  .dh__photo { aspect-ratio: auto; }
  .dh__main { display: grid; grid-template-columns: minmax(0, 43fr) minmax(0, 57fr); grid-template-rows: auto minmax(0, 1fr); padding: clamp(18px, 2vw, 34px) clamp(24px, 2.8vw, 48px) 0; }
  .dh h1 { grid-column: 1 / -1; position: relative; z-index: 1; font-size: clamp(76px, 8.6vw, 148px); }
  [dir="ltr"].dh h1 { font-size: clamp(68px, 7.9vw, 136px); }
  .dh__act { grid-area: 2 / 1; align-content: end; padding-block-end: clamp(24px, 2.8vw, 46px); }
  .dh__btn { justify-self: start; }
  .dh__basket { grid-area: 2 / 2; min-block-size: 0; margin-inline-end: -14px; }
  .dh__img { position: absolute; inset-block-end: -14px; max-inline-size: 104%; max-block-size: 106%; }
  .dh__burst { inline-size: 108%; }
  .dh__act p { max-inline-size: 13em; }
}
@media (prefers-reduced-motion: reduce) { .dh__burst { animation: none; } .dh__photo img, .dh__add::before { transition: none; } }`,
    schema: {
      name: bi("هيرو لوحة المتجر", "Hero, store dashboard"),
      settings: [
        T("heading", "العنوان", "Heading", ["كل شيء في سلة", "One basket, everything"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("search", "نص خانة البحث (فارغ يخفيها)", "Search box text (empty hides it)", ["ابحث عن منتج", "Find a product"]),
        T("button", "نص الزر", "Button text", ["كل المنتجات", "All products"]),
        linkSetting(),
        photoSetting("image", "صورة السلة (بخلفية شفافة)", "Basket photo (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(3, { label: ["منتجات المربعات", "Tile products"] }),
        { ...categoriesSetting(1), label: bi("قسم المربع الأخير", "The last tile's category") },
        POP_SETTING,
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** The floor directory (the signature): every category as one big line with its number on a sticker. */
export function directory(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="dd" dir="{{ shop.dir }}" ${POP}>
<div class="dd__sign"><div class="dd__bar">${H2}<svg class="dd__way" viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" d="M41 4h18v58l22-22 12 12-43 44L7 52l12-12 22 22Z"/></svg></div></div>
<ol class="dd__list{% if s.categories.size > 4 %} dd__list--two{% endif %}">{%- for c in s.categories -%}<li class="dd__row"><a class="dd__link" href="{{ c.url }}"><span class="dd__no" aria-hidden="true">{%- if forloop.index < 10 -%}0{%- endif -%}{{ forloop.index }}</span><b class="dd__name">{{ c.title }}</b>{%- if c.image -%}<span class="dd__photo"><img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 190px, 74px"></span>{%- endif -%}<span class="dd__go">${ARROW}</span></a></li>{%- endfor -%}</ol>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.dd { box-sizing: border-box; overflow: hidden; background: var(--sf-ink); color: var(--sf-paper); }
.dd * { box-sizing: border-box; }
.dd__sign { background: var(--sf-sun); color: var(--sf-ink); }
.dd__bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 0 ${SIDE} clamp(10px, 2.2vw, 38px); }
.dd h2 { font-size: clamp(42px, 8.2vw, 144px); font-weight: 900; line-height: 1.5; }
[dir="ltr"].dd h2 { padding-block-start: 0.26em; line-height: 1.1; }
.dd__way { flex: none; inline-size: clamp(44px, 7.4vw, 128px); margin-block-start: clamp(10px, 2.2vw, 38px); aspect-ratio: 1; }
.dd__list { margin: 0; padding: clamp(6px, 1.4vw, 24px) ${SIDE} clamp(18px, 3vw, 52px); list-style: none; }
.dd__row { break-inside: avoid; border-block-end: 3px dashed ${mix("var(--sf-paper)", 26)}; }
.dd__link { position: relative; display: flex; align-items: center; gap: clamp(12px, 1.4vw, 24px); min-block-size: clamp(82px, 9.6vw, 158px); padding-block: 8px; text-decoration: none; transition: padding 0.3s ease; }
.dd__no { position: relative; isolation: isolate; display: grid; flex: none; place-items: center; inline-size: clamp(56px, 5.8vw, 98px); aspect-ratio: 1; color: var(--sf-ink); font-family: var(--sf-font-heading); font-size: clamp(22px, 2.3vw, 40px); font-weight: 900; line-height: 1; transition: rotate 0.4s ease; }
.dd__no::before { content: ""; position: absolute; z-index: -1; inset: 0; background: var(--sf-sun); ${burst(16, 5)} }
.dd__row:nth-child(4n + 2) .dd__no::before { inset: 4%; border-radius: 50%; background: var(--pop); clip-path: none; }
.dd__row:nth-child(4n + 3) .dd__no::before { inset: 17% 0; border-radius: 8px; background: #fff; clip-path: none; ${ticket(9)} }
.dd__row:nth-child(4n + 4) .dd__no { color: var(--sf-brand-ink); }
.dd__row:nth-child(4n + 4) .dd__no::before { inset: -2%; background: var(--sf-brand); ${burst(9, 9)} }
.dd__row:nth-child(odd) .dd__no { rotate: -8deg; }
.dd__row:nth-child(even) .dd__no { rotate: 6deg; }
.dd__name { flex: 1; min-inline-size: 0; font-family: var(--sf-font-heading); font-size: clamp(33px, 3.9vw, 72px); font-weight: 900; line-height: 1.3; overflow-wrap: anywhere; }
[dir="ltr"] .dd__name { line-height: 1.1; }
${FRAME_CSS("dd__photo", "clamp(14px, 1.4vw, 22px)")}
.dd__photo { flex: none; inline-size: clamp(66px, 8.2vw, 136px); aspect-ratio: 1; transition: transform 0.35s ease; }
.dd__go { flex: none; }
.dd__go svg { display: block; inline-size: clamp(24px, 2.4vw, 40px); block-size: auto; }
.dd__link:hover { padding-inline-start: 12px; color: var(--sf-sun); }
.dd__link:hover .dd__no { rotate: 20deg; }
.dd__link:hover .dd__photo { transform: scale(1.22) rotate(-5deg); }
.dd__link:focus-visible { outline-color: var(--sf-sun); outline-offset: -4px; }
${ARROW_CSS}
@media (max-width: 899px) { .dd__go { display: none; } .dd__row:last-child { border: 0; } }
@media (min-width: 900px) { .dd__list--two { columns: 2; column-gap: clamp(36px, 5vw, 96px); } }
@media (prefers-reduced-motion: reduce) { .dd__no, .dd__photo, .dd__link { transition: none; } }`,
    schema: { name: bi("دليل الأقسام", "Floor directory"), settings: [HEADING, categoriesSetting(8), POP_SETTING] },
  };
}

/** The chart: one list in order, a rank sticker on every photo; the categories as tabs over it. */
export function chart(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="dn" dir="{{ shop.dir }}" ${POP}>
<div class="dn__head">${H2}
<nav class="dn__tabs" aria-label="${tr("الأقسام", "Categories")}" data-sf-rail>${allLink("dn__tab dn__tab--on")}{%- for c in s.categories -%}<a class="dn__tab" href="{{ c.url }}">{{ c.title }}</a>{%- endfor -%}</nav></div>
<ol class="dn__list" data-sf-rail>{%- for p in s.items -%}<li class="dn__card"${MO.item}><a class="dn__link" href="{{ p.url }}"><span class="dn__photo">${photo("(min-width: 900px) 23vw, 66vw")}</span><span class="dn__name">{{ p.title }}</span>${cost("dn__price")}</a><span class="dn__rank" aria-hidden="true">{{ forloop.index }}</span>${buy("dn__add", { icon: PLUS })}</li>{%- endfor -%}</ol>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.dn { box-sizing: border-box; overflow: hidden; background: var(--sf-shelf); color: var(--sf-ink); padding-block: clamp(28px, 3.8vw, 64px); }
.dn * { box-sizing: border-box; }
.dn__head { display: grid; gap: clamp(10px, 1.2vw, 20px); padding-inline: ${SIDE}; }
.dn h2 { color: var(--sf-brand); font-size: clamp(58px, 9.4vw, 164px); font-weight: 900; line-height: 1.24; }
[dir="ltr"].dn h2 { line-height: 1.02; }
.dn__tabs { ${RAIL} gap: 8px; margin-inline: calc(-1 * ${PAD}); padding-inline: ${PAD}; }
.dn__tabs::-webkit-scrollbar { display: none; }
.dn__tab { display: inline-flex; flex: none; align-items: center; gap: 10px; min-block-size: 50px; padding-inline: 22px; border-radius: 12px 12px 0 0; background: #fff; font-size: 18px; font-weight: 700; text-decoration: none; }
.dn__tab--on, .dn__tab:hover { background: var(--sf-ink); color: var(--sf-paper); }
.dn a.dn__tab:focus-visible { outline-offset: -5px; }
.dn__list { ${RAIL} gap: 14px; margin: 0; padding: clamp(22px, 2vw, 32px) ${SIDE} 0; border-block-start: 6px solid var(--sf-ink); list-style: none; scroll-padding-inline: ${SIDE}; }
.dn__list::-webkit-scrollbar { display: none; }
.dn__card { position: relative; display: flex; flex: 0 0 68%; flex-direction: column; min-inline-size: 0; padding: 12px; border-radius: var(--sf-radius); background: #fff; scroll-snap-align: start; }
.dn__link { display: flex; flex: 1; flex-direction: column; text-decoration: none; }
${FRAME_CSS("dn__photo")}
.dn__photo { aspect-ratio: 1; }
.dn__link:hover img { transform: scale(1.05); }
.dn__rank { position: absolute; isolation: isolate; inset-block-start: -10px; inset-inline-start: -6px; display: grid; place-items: center; inline-size: clamp(78px, 6.6vw, 112px); aspect-ratio: 1; font-family: var(--sf-font-heading); font-size: clamp(38px, 3.5vw, 60px); font-weight: 900; line-height: 1; rotate: -10deg; pointer-events: none; }
.dn__rank::before { content: ""; position: absolute; z-index: -1; inset: 0; background: var(--sf-sun); ${burst(18, 5)} }
.dn__card:nth-child(3n + 2) .dn__rank::before { background: var(--pop); }
.dn__card:nth-child(3n + 3) .dn__rank { color: var(--sf-brand-ink); rotate: 8deg; }
.dn__card:nth-child(3n + 3) .dn__rank::before { background: var(--sf-brand); }
.dn__name { display: block; flex: 1; padding: 14px 8px 4px; font-size: clamp(19px, 1.5vw, 24px); font-weight: 700; line-height: 1.3; }
${COST_CSS("dn__price", "clamp(50px, 4.4vw, 76px)")}
.dn__price { padding-inline: 8px; }
${BTN_CSS("dn__add", BRAND, INK)}
.dn__add { margin-block-start: 10px; min-block-size: 54px; padding-inline: 14px; font-size: 18px; }
.dn__add svg { stroke-width: 3; }
.dn__add.is-sold { background: var(--sf-shelf); color: var(--sf-ink); }
${ARROW_CSS}
@media (min-width: 900px) { .dn__list { gap: clamp(14px, 1.3vw, 22px); } .dn__card { flex: 0 0 clamp(270px, 22.6vw, 370px); } }
@media (prefers-reduced-motion: reduce) { .dn__photo img { transition: none; } }`,
    schema: { name: bi("قائمة الأكثر طلبًا بالأرقام", "Numbered chart"), settings: [HEADING, ALL, linkSetting(), productsSetting(8, { source: "best-sellers" }), categoriesSetting(8), POP_SETTING, ...BUY_SETTINGS] },
  };
}

const ROOMS = [1, 2, 3, 4] as const;
/** The wide rooms of the plan, and the products that lie sideways in them: the photo beside its words. */
const WIDE = ".du__room:is(:nth-child(4n + 1), :nth-child(4n), :last-child:nth-child(odd))";
const SIDEWAYS = `${WIDE} :is(.du__goods--1 .du__item, .du__goods--3 .du__item:nth-child(n + 2))`;

/** Rooms: one flat colour per category, a wide one with three products beside a narrow one with a single large product. */
export function rooms(): KitSection {
  const room = (n: number) => `{%- if s.items_${n}.size > 0 -%}
${nameOf(n)}
<li class="du__room du__room--${n}">
{%- if name != blank -%}<h3 data-setting="name_${n}">${NAME}</h3>{%- endif -%}
<ul class="du__goods du__goods--{{ s.items_${n}.size | at_most: 3 }}">{%- for p in s.items_${n} limit: 3 -%}<li class="du__item"><a class="du__link" href="{{ p.url }}"><span class="du__photo">${photo("(min-width: 900px) 34vw, 92vw")}</span><span class="du__name">{{ p.title }}</span></a><span class="du__foot">${cost("du__price")}${buy("du__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul></li>
{%- endif -%}`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if ${ROOMS.map((n) => `s.items_${n}.size > 0`).join(" or ")} -%}
<section class="du" dir="{{ shop.dir }}" ${POP}>
${H2}
<ul class="du__plan">${ROOMS.map(room).join("\n")}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.du { box-sizing: border-box; background: var(--sf-paper); color: var(--sf-ink); padding-block: clamp(22px, 3.4vw, 58px) clamp(14px, 1.4vw, 24px); }
.du * { box-sizing: border-box; }
.du h2 { padding: 0 ${PAD} clamp(12px, 1.6vw, 26px); font-size: clamp(56px, 11vw, 196px); font-weight: 900; line-height: 1.24; text-align: center; }
[dir="ltr"].du h2 { line-height: 1.02; }
.du__plan { display: grid; gap: 12px; max-inline-size: ${WIDTH}px; margin: 0 auto; padding: 0 clamp(12px, 1.4vw, 24px); list-style: none; }
.du__room { --wall: var(--sf-brand); --on: var(--sf-brand-ink); --btn: var(--sf-sun); --sign: var(--sf-ink); display: flex; flex-direction: column; min-inline-size: 0; padding: clamp(14px, 1.5vw, 26px); border-radius: calc(var(--sf-radius) + 8px); background: var(--wall); color: var(--on); }
.du__room--2 { --wall: var(--sf-sun); --on: var(--sf-ink); --btn: var(--sf-ink); --sign: var(--sf-paper); }
.du__room--3 { --wall: var(--pop); --on: var(--sf-ink); --btn: var(--sf-ink); --sign: var(--sf-paper); }
.du__room--4 { --wall: var(--sf-ink); --on: var(--sf-paper); }
.du h3 { margin-block-end: clamp(8px, 1vw, 16px); color: inherit; font-size: clamp(42px, 4.6vw, 80px); font-weight: 900; line-height: 1.3; }
[dir="ltr"].du h3 { line-height: 1.1; }
.du h3 a { display: inline-flex; align-items: center; gap: 0.35em; min-block-size: 44px; text-decoration: none; }
.du h3 .arrow { inline-size: 0.56em; block-size: 0.56em; }
.du__goods { display: grid; flex: 1; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 12px; margin: 0; padding: 0; list-style: none; }
.du__item { display: flex; flex-direction: column; min-inline-size: 0; }
.du__item:first-child { grid-column: 1 / -1; }
.du__link { display: flex; flex: 1; flex-direction: column; text-decoration: none; }
${FRAME_CSS("du__photo", "var(--sf-radius)")}
.du__photo { aspect-ratio: 1; }
.du__link:hover img { transform: scale(1.05); }
.du__name { flex: 1; padding-block-start: 10px; font-size: clamp(18px, 1.45vw, 23px); font-weight: 700; line-height: 1.3; }
.du__foot { display: flex; align-items: center; justify-content: space-between; gap: 4px; min-block-size: 58px; }
${COST_CSS("du__price", "clamp(29px, 3.3vw, 58px)")}
.du__item:first-child .du__price b { font-size: clamp(44px, 3.8vw, 66px); }
${ADD_CSS("du__add", ["var(--btn)", "var(--sign)"], WHITE, 50)}
.du a:focus-visible { outline-color: currentColor; }
${ARROW_CSS}
@media (max-width: 899px) { .du__item:nth-child(n + 2) .du__price { gap: 0 3px; } .du__price small { font-size: 12px; } }
@media (min-width: 900px) {
  .du__plan { grid-template-columns: repeat(12, minmax(0, 1fr)); }
  .du__room { grid-column: span 8; }
  .du__room:nth-child(4n + 2), .du__room:nth-child(4n + 3) { grid-column: span 4; }
  .du__room:last-child:nth-child(odd) { grid-column: 1 / -1; }
  .du__goods { grid-template-columns: minmax(0, 1fr); }
  .du__item:first-child { grid-column: auto; }
  ${WIDE} .du__goods--2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  ${WIDE} .du__goods--3 { grid-template-columns: minmax(0, 1fr) minmax(0, 1.26fr); grid-template-rows: repeat(2, auto) 1fr; gap: 14px 20px; }
  ${WIDE} .du__goods--3 .du__item:first-child { grid-row: 1 / -1; }
  ${SIDEWAYS} { position: relative; }
  ${SIDEWAYS} .du__link { display: grid; flex: none; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 18px; }
  ${SIDEWAYS} .du__name { align-self: end; padding-block-end: 66px; font-size: clamp(20px, 1.8vw, 29px); }
  ${SIDEWAYS} .du__foot { position: absolute; inset-block-end: 4px; inset-inline-end: 0; inline-size: calc(50% - 9px); }
  ${WIDE} .du__goods--1 .du__item .du__link .du__name { padding-block-end: clamp(84px, 9vw, 150px); font-size: clamp(30px, 3.6vw, 60px); }
  ${WIDE} .du__goods--1 .du__price b { font-size: clamp(72px, 8vw, 136px); }
  .du__room:nth-child(4n + 2) .du__item:nth-child(n + 2), .du__room:nth-child(4n + 3):not(:last-child) .du__item:nth-child(n + 2) { display: none; }
}
@media (prefers-reduced-motion: reduce) { .du__photo img, .du__add::before { transition: none; } }`,
    schema: {
      name: bi("غرف الأقسام", "Category rooms"),
      settings: [
        HEADING,
        ...ROOMS.flatMap((n) => [
          productsSetting(3, { id: `items_${n}`, category: n, label: [`منتجات الغرفة ${n}`, `Room ${n} products`] }),
          T(`name_${n}`, `اسم الغرفة ${n} (وإلا اسم القسم)`, `Room ${n} name (else the category's name)`),
        ]),
        { ...categoriesSetting(4), label: bi("أقسام الغرف بالترتيب", "The rooms' categories, in order") },
        POP_SETTING,
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** A sheet of stickers: small cells with perforated lines between them, one corner peeling off. */
export function stickerSheet(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="ds" dir="{{ shop.dir }}" ${POP}>
<div class="ds__head">${H2}${allLink("ds__all")}</div>
<ul class="ds__sheet{% if s.items.size < 6 %} ds__sheet--few{% endif %}">{%- for p in s.items -%}<li class="ds__cell"><a class="ds__link" href="{{ p.url }}"><span class="ds__photo">${photo("(min-width: 900px) 15vw, 44vw")}</span><span class="ds__name">{{ p.title }}</span></a><span class="ds__foot">${cost("ds__price")}${buy("ds__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.ds { box-sizing: border-box; overflow: hidden; background: var(--pop); color: var(--sf-ink); padding: clamp(24px, 3.4vw, 58px) clamp(12px, 1.4vw, 24px) clamp(30px, 4vw, 68px); }
.ds * { box-sizing: border-box; }
.ds__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 30px; max-inline-size: ${WIDTH - 48}px; margin: 0 auto clamp(14px, 1.8vw, 30px); padding-inline: 6px; }
.ds h2 { font-size: clamp(56px, 9.4vw, 164px); font-weight: 900; line-height: 1.24; }
[dir="ltr"].ds h2 { line-height: 1.02; }
${BTN_CSS("ds__all", INK, BRAND)}
.ds__sheet { --fold: clamp(44px, 5vw, 84px); position: relative; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); overflow: hidden; max-inline-size: ${WIDTH - 48}px; margin: 0 auto; padding: 0; border-radius: var(--sf-radius); background: #fff; list-style: none; clip-path: polygon(0 0, 100% 0, 100% calc(100% - var(--fold)), calc(100% - var(--fold)) 100%, 0 100%); }
[dir="rtl"] .ds__sheet { clip-path: polygon(0 0, 100% 0, 100% 100%, var(--fold) 100%, 0 calc(100% - var(--fold))); }
.ds__sheet::after { content: ""; position: absolute; inset-block-end: 0; inset-inline-end: 0; inline-size: var(--fold); aspect-ratio: 1; border-start-start-radius: 14px; background: linear-gradient(135deg, ${mix("var(--sf-ink)", 26, "#fff")}, ${mix("var(--sf-ink)", 8, "#fff")} 50%); }
[dir="rtl"] .ds__sheet::after { background: linear-gradient(225deg, ${mix("var(--sf-ink)", 26, "#fff")}, ${mix("var(--sf-ink)", 8, "#fff")} 50%); }
.ds__cell { display: flex; flex-direction: column; min-inline-size: 0; margin-block-end: -2px; margin-inline-end: -2px; padding: 10px 10px 12px; border: 0 dashed ${mix("var(--sf-ink)", 34, "#fff")}; border-block-end-width: 2px; border-inline-end-width: 2px; }
.ds__link { display: flex; flex: 1; flex-direction: column; text-decoration: none; }
${FRAME_CSS("ds__photo")}
.ds__photo { aspect-ratio: 1; }
.ds__cell:hover img { transform: scale(1.08) rotate(-3deg); }
.ds__name { flex: 1; padding: 8px 4px 2px; font-size: clamp(16px, 1.2vw, 19px); font-weight: 700; line-height: 1.3; }
.ds__foot { display: flex; align-items: center; justify-content: space-between; gap: 4px; padding-inline-start: 4px; }
${COST_CSS("ds__price", "clamp(29px, 2.4vw, 42px)")}
.ds__price { color: var(--sf-brand); }
.ds__price small { font-size: 13px; }
${ADD_CSS("ds__add", SUN, INK, 48)}
.ds__cell:last-child .ds__foot { padding-inline-end: calc(var(--fold) * 0.86); }
.ds a:focus-visible { outline-offset: -4px; }
${ARROW_CSS}
@media (min-width: 640px) { .ds__sheet { grid-template-columns: repeat(3, minmax(0, 1fr)); } .ds__sheet--few { grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); } }
@media (min-width: 1100px) { .ds__sheet:not(.ds__sheet--few) { grid-template-columns: repeat(6, minmax(0, 1fr)); } .ds__cell { padding: 14px 14px 16px; } }
@media (prefers-reduced-motion: reduce) { .ds__photo img, .ds__add::before { transition: none; } }`,
    schema: { name: bi("ورقة الملصقات", "Sticker sheet"), settings: [HEADING, ALL, linkSetting(), productsSetting(12, { offset: 3 }), POP_SETTING, ...BUY_SETTINGS] },
  };
}

/** Two counters face to face: a category each, its products as round die-cut stickers with a price ticket across them. */
export function twoCounters(): KitSection {
  const side = (n: number) => `{%- if s.items_${n}.size > 0 -%}
${nameOf(n)}
<div class="dt__side dt__side--${n}">
{%- if name != blank -%}<h2 data-setting="name_${n}"${MO.head}>${NAME}</h2>{%- endif -%}
<ul class="dt__list">{%- for p in s.items_${n} limit: 4 -%}<li class="dt__item"${MO.item}><a class="dt__link" href="{{ p.url }}"><span class="dt__photo">${photo("(min-width: 900px) 21vw, 44vw")}</span>${cost("dt__price")}<span class="dt__name">{{ p.title }}</span></a>${buy("dt__add", { bare: true, icon: PLUS })}</li>{%- endfor -%}</ul></div>
{%- endif -%}`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items_1.size > 0 or s.items_2.size > 0 -%}
<section class="dt" dir="{{ shop.dir }}" ${POP}>${side(1)}${side(2)}</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.dt { box-sizing: border-box; display: grid; overflow: hidden; }
.dt * { box-sizing: border-box; }
.dt__side { min-inline-size: 0; padding: clamp(22px, 3.2vw, 58px) ${PAD} clamp(34px, 4.4vw, 76px); background: var(--sf-sun); color: var(--sf-ink); }
.dt__side--2 { background: var(--sf-brand); color: var(--sf-brand-ink); }
.dt h2 { color: inherit; font-size: clamp(56px, 7.8vw, 138px); font-weight: 900; line-height: 1.28; }
[dir="ltr"].dt h2 { line-height: 1.1; }
.dt h2 a { display: inline-flex; align-items: center; gap: 0.3em; text-decoration: none; }
.dt h2 .arrow { inline-size: 0.5em; block-size: 0.5em; }
.dt__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(18px, 2vw, 34px) clamp(12px, 1.6vw, 28px); margin: clamp(12px, 1.6vw, 26px) 0 0; padding: 0; list-style: none; }
.dt__item { position: relative; min-inline-size: 0; }
.dt__link { display: grid; justify-items: center; text-align: center; text-decoration: none; }
${FRAME_CSS("dt__photo", "50%")}
.dt__photo { inline-size: 100%; aspect-ratio: 1; border: clamp(6px, 0.7vw, 12px) solid #fff; box-shadow: 0 14px 26px -10px rgb(40 5 40 / 0.5); transition: rotate 0.4s ease; }
.dt__link:hover .dt__photo { rotate: -5deg; }
${COST_CSS("dt__price", "clamp(30px, 3.3vw, 58px)")}
.dt__price { position: relative; z-index: 1; justify-content: center; max-inline-size: 100%; margin-block-start: clamp(-44px, -2.7vw, -26px); padding: 4px clamp(20px, 2vw, 34px); background: var(--sf-ink); color: var(--sf-paper); rotate: -4deg; ${ticket(9)} }
.dt__item:nth-child(even) .dt__price { rotate: 3deg; }
.dt__side--2 .dt__price { background: var(--pop); color: var(--sf-ink); }
.dt__name { display: grid; align-content: center; min-block-size: 44px; padding-block-start: 6px; font-size: clamp(17px, 1.5vw, 24px); font-weight: 700; line-height: 1.3; }
${ADD_CSS("dt__add", BRAND, INK, 58)}
.dt__side--2 .dt__add { color: var(--sf-ink); }
.dt__side--2 .dt__add::before { background: var(--sf-sun); }
.dt__add { position: absolute; inset-block-start: 0; inset-inline-end: 0; }
.dt a:focus-visible { outline-color: currentColor; }
${ARROW_CSS}
@media (min-width: 900px) { .dt { grid-template-columns: repeat(auto-fit, minmax(420px, 1fr)); } .dt__side:only-child .dt__list { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
@media (prefers-reduced-motion: reduce) { .dt__photo, .dt__photo img, .dt__add::before { transition: none; } }`,
    schema: {
      name: bi("قسمان وجهًا لوجه", "Two counters"),
      settings: [
        ...[1, 2].flatMap((n) => [
          productsSetting(4, { id: `items_${n}`, category: n + 4, label: [`منتجات الجهة ${n}`, `Side ${n} products`] }),
          T(`name_${n}`, `اسم الجهة ${n} (وإلا اسم القسم)`, `Side ${n} name (else the category's name)`),
        ]),
        { ...categoriesSetting(2), label: bi("القسمان بالترتيب", "The two categories, in order"), default: { source: "all", limit: 2, offset: 4 } },
        POP_SETTING,
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** The kit newsletter on one big ticket with a tear line. */
export function ticketNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl.nl--tone-page { background: var(--sf-ink); }
.nl .nl__inner { max-inline-size: ${WIDTH}px; padding: clamp(28px, 4vw, 70px) clamp(12px, 1.4vw, 24px); }
.nl .nl__card { background: var(--sf-shelf); color: var(--sf-ink); border-radius: 18px; }
.nl .nl__copy { align-items: flex-start; text-align: start; }
.nl .nl__title { color: var(--sf-brand); font-size: clamp(54px, 7.4vw, 130px); font-weight: 900; line-height: 1.24; }
.nl[dir="ltr"] .nl__title { line-height: 1.04; }
.nl .nl__line { color: var(--sf-ink); font-size: clamp(18px, 1.6vw, 24px); font-weight: 500; }
.nl .nl__form input:not([type="checkbox"]) { border: 2px solid var(--sf-ink); background: #fff; }
@media (max-width: 899px) { .nl .nl__card { align-items: stretch; gap: 0; padding: 24px 20px; } .nl .nl__form { inline-size: 100%; margin-block-start: 22px; padding-block-start: 24px; border-block-start: 4px dashed var(--sf-ink); } }
@media (min-width: 900px) {
  .nl.nl--split .nl__card { grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); gap: 0; min-block-size: clamp(360px, 32vw, 540px); padding-inline: clamp(60px, 6vw, 110px); ${ticket(38)} }
  .nl.nl--split .nl__form { padding-block: 34px; padding-inline-start: clamp(30px, 4vw, 70px); border-inline-start: 5px dashed var(--sf-ink); }
}`,
  };
}

/** The kit header, the store's name on a ticket. */
export function ticketHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    css: `${base.css}
.hb .hb__shell { background: #fff; }
.hb .hb__bar { max-inline-size: ${WIDTH}px; padding-inline: clamp(12px, 1.4vw, 24px); }
.hb .hb__name { padding: 0 24px; background: var(--sf-brand); color: var(--sf-brand-ink); ${ticket(8)} rotate: -3deg; font-size: clamp(27px, 2.4vw, 38px); font-weight: 900; line-height: 1.5; }
.hb .hb__note { background: var(--sf-sun); color: var(--sf-ink); font-weight: 700; }
.hb .hb__link { font-size: 17px; }
.hb .hb__link:hover { background: var(--sf-sun); color: var(--sf-ink); }
.hb .hb__cart { background: var(--sf-brand); color: var(--sf-brand-ink); }`,
  };
}

/** The kit footer, the store's name in full colour across it. */
export function stickerFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb .fb__name, .fb .fb__h { color: var(--sf-sun); font-weight: 900; }
.fb .fb__link:hover { color: var(--sf-sun); }
.fb .fb__big { color: var(--sf-brand); font-weight: 900; line-height: 1.35; }`,
  };
}
