/**
 * Haql's own sections: a ploughed field on planting day, watered by one thin
 * black drip pipe. A loaded wheelbarrow rolls over the ridge and leaves its
 * track and a planted row behind it, each category stands in the wet ring
 * under its own dripper, products are planted along the curved furrows with
 * their price on a pointed plant label (the signature), long tools stand stuck
 * in the ground, seeds sit in the cells of a plug tray, and the bees and
 * poultry list follows the curve of a round field seen from above. Every list
 * is the store's own; an empty one draws nothing. Logical CSS, no script. No
 * React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, CUTOUT, GUTTER, linkSetting, markedBrand, mix, MO, moWords, PAD, photo, photoSetting,
  picture, PLUS, productsSetting, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

const INK = "var(--sf-ink)";
const PAPER = "var(--sf-paper)";
const SOIL = "var(--sf-brand)";
const SPROUT = "var(--sf-sun)";
const SHELF = "var(--sf-shelf)";
/** Dry earth: the light ground a white packshot melts into. */
const CLOD = mix(PAPER, 56, "#fff");
/** The two sides of a furrow: the shaded groove and the ridge the sun is on. */
const GROOVE = mix(SOIL, 80, INK);
const RIDGE = mix(SOIL, 86, SHELF);
const PIPE = mix(INK, 72, "#000");
/** The drip pipe seen from the side, with the light along its top. */
const PIPE_FILL = `linear-gradient(180deg, ${PIPE} 0 20%, #7d6d63 30% 38%, ${PIPE} 54%)`;
const BLACK = "font-family: var(--sf-font-heading); font-weight: 900;";

/** The amount in the heading face, the currency small under or beside it. */
const cost = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const COST_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1.1; }
.${cls} b { ${BLACK} font-size: ${size}; line-height: 1.05; }
.${cls} small { font-size: 14px; font-weight: 700; }
.${cls} s { font-size: 14px; font-weight: 600; }`;

/** A pointed plant label, stuck in the ground: it carries the price. */
const STAKE_CSS = (cls: string, size: string) => `
.${cls} { display: grid; justify-items: center; align-content: start; min-inline-size: 62px; padding: 9px 9px 28px; border-radius: 9px 9px 0 0; background: ${SPROUT}; color: ${INK}; line-height: 1.1; text-align: center; clip-path: polygon(0 0, 100% 0, 100% calc(100% - 22px), 50% 100%, 0 calc(100% - 22px)); }
.${cls} b { ${BLACK} font-size: ${size}; line-height: 1.05; }
.${cls} small { font-size: 13px; font-weight: 700; }
.${cls} s { font-size: 13px; font-weight: 600; }`;

const ADD = (cls: string) => buy(cls, { bare: true, icon: PLUS });
/** The round add button. */
const DOT_CSS = (cls: string, face: string, ink: string) => `
.${cls} { display: grid; flex: none; place-items: center; inline-size: 50px; block-size: 50px; border-radius: 50%; background: ${face}; color: ${ink}; text-decoration: none; transition: scale 0.2s ease; }
.${cls} svg { inline-size: 24px; block-size: 24px; stroke-width: 3.2; }
.${cls}:hover { scale: 1.1; }
.${cls}.is-sold { inline-size: auto; block-size: auto; min-block-size: 34px; padding-inline: 12px; border-radius: 999px; font-size: 13px; font-weight: 700; scale: none; }`;
/** The add button with its words. */
const PILL_CSS = (cls: string, face: string, ink: string) => `
.${cls} { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-block-size: 48px; padding: 6px 16px; border-radius: 12px; background: ${face}; color: ${ink}; font-size: 16px; font-weight: 800; line-height: 1.3; text-align: center; text-decoration: none; }
.${cls} svg { flex: none; stroke-width: 3; }
.${cls}:hover { background: ${mix(face, 86, ink)}; }
.${cls}.is-sold { background: none; color: inherit; font-weight: 700; }`;

const HEADING = T("heading", "العنوان", "Heading");
const ALL = T("button", "نص رابط عرض الكل", "View-all text");
const H2 = `{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}`;
const H2_CSS = (cls: string, color: string, size = "clamp(46px, 7.4vw, 132px)", sizeEn = "clamp(42px, 6.6vw, 118px)") => `
.${cls} h2 { color: ${color}; ${BLACK} font-size: ${size}; line-height: 1.18; text-wrap: balance; }
.${cls}[dir="ltr"] h2 { font-size: ${sizeEn}; line-height: 1; }`;
/** The link to every product: a plant label lying down, its point to the reading direction's end. */
const labelLink = (cls: string) => `{%- if s.button != blank and s.link != blank -%}<a class="${cls}" href="{{ s.link }}"><span data-setting="button">{{ s.button }}</span>${ARROW}</a>{%- endif -%}`;
const LABEL_CSS = (cls: string, face = SPROUT, ink = INK) => `
.${cls} { position: relative; isolation: isolate; display: inline-flex; flex: none; align-items: center; gap: 12px; min-block-size: 58px; padding-block: 8px; padding-inline: 22px 34px; color: ${ink}; font-size: 18px; font-weight: 800; line-height: 1.3; text-decoration: none; }
.${cls}::before { content: ""; position: absolute; z-index: -1; inset: 0; border-radius: 10px; background: ${face}; clip-path: polygon(0 0, calc(100% - 24px) 0, 100% 50%, calc(100% - 24px) 100%, 0 100%); transition: scale 0.2s ease; }
[dir="rtl"] .${cls}::before { clip-path: polygon(24px 0, 100% 0, 100% 100%, 24px 100%, 0 50%); }
.${cls}:hover::before { scale: 1.04; }
${ARROW_CSS}`;
const HEAD_CSS = (cls: string) => `.${cls} { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px 30px; padding-inline: ${GUTTER}; }`;

// ── The wheelbarrow ─────────────────────────────────────────────────────────

/** One line of the ridge, `d` below its top (a 1440 by 260 ground). */
const ridgeLine = (d: number, bend = 36) => `M-20 ${46 + d}C380 ${46 - bend + d} 1060 ${46 - bend + d} 1460 ${46 + d}`;

/** The hero: a loaded wheelbarrow rolls over the ridge towards the reading direction's end; its track and the row it planted are behind it. */
export function barrowHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
<section class="wb{% if s.heading.size > 24 %} wb--long{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}">
<h1 class="wb__title" data-setting="heading"${MO.head}>{{ s.heading }}</h1>
<div class="wb__stage">
<div class="wb__say">{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}${labelLink("wb__btn")}</div>
<svg class="wb__ground" viewBox="0 0 1440 260" aria-hidden="true"><g class="wb__land"><path class="wb__soil" d="${ridgeLine(0)}V262H-20Z"/><path class="wb__g1" d="${ridgeLine(46)}"/><path class="wb__l1" d="${ridgeLine(58)}"/><path class="wb__g2" d="${ridgeLine(104)}"/><path class="wb__l2" d="${ridgeLine(122)}"/><path class="wb__g3" d="${ridgeLine(184)}"/><path class="wb__l3" d="${ridgeLine(208)}"/><path class="wb__track" d="M-20 56C380 20 900 14 1270 41"/></g></svg>
{%- if s.sprout -%}<div class="wb__row" aria-hidden="true">{%- for i in (1..5) -%}<img src="{{ s.sprout | image_url }}" alt="" loading="eager" decoding="async" sizes="(min-width: 900px) 12vw, 24vw">{%- endfor -%}</div>{%- endif -%}
<div class="wb__load">${picture("image", "wb__barrow", "(min-width: 900px) 52vw, 100vw", { eager: true, alt: "image_alt" })}</div>
</div>
</section>`,
    css: `${BASE_CSS}
.wb { position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: ${PAPER}; color: ${INK}; }
.wb * { box-sizing: border-box; }
.wb__title { padding-inline: ${PAD}; color: ${SOIL}; ${BLACK} text-align: center; text-wrap: balance; }
.wb__stage { position: relative; }
.wb__say p { font-weight: 600; }
.wb__ground { position: absolute; overflow: visible; inset-inline: calc(50% - 50vw); inline-size: 100vw; aspect-ratio: 1440 / 260; }
[dir="rtl"] .wb__ground { transform: scaleX(-1); }
.wb__ground path { fill: none; vector-effect: non-scaling-stroke; }
.wb__ground .wb__soil { fill: ${SOIL}; }
.wb__g1, .wb__g2, .wb__g3 { stroke: ${GROOVE}; }
.wb__l1, .wb__l2, .wb__l3 { stroke: ${RIDGE}; }
.wb__g1 { stroke-width: 12; }
.wb__l1 { stroke-width: 9; }
.wb__g2 { stroke-width: 20; }
.wb__l2 { stroke-width: 16; }
.wb__g3 { stroke-width: 32; }
.wb__l3 { stroke-width: 24; }
.wb__ground .wb__track { stroke: ${INK}; stroke-width: 11; stroke-dasharray: 7 6; opacity: 0.72; }
.wb__row img { flex: none; block-size: auto; }
.wb__load { position: relative; }
.wb__barrow { inline-size: 100%; block-size: auto; }
[dir="ltr"] .wb__barrow { transform: scaleX(-1); }
${LABEL_CSS("wb__btn", SPROUT, INK)}
@media (max-width: 899px) {
  .wb__title { padding-block-start: 8px; font-size: 19.4vw; line-height: 1.16; }
  .wb[dir="ltr"] .wb__title { padding-block-start: 18px; font-size: 19.4vw; line-height: 0.94; }
  .wb--long .wb__title, .wb--long[dir="ltr"] .wb__title { font-size: 14vw; line-height: 1.1; }
  .wb__stage { display: grid; padding-block-end: 36vw; }
  .wb__ground { inset-block-end: 27vw; }
  .wb__land { transform: scale(1, 2.5); }
  .wb__say { display: grid; justify-items: center; gap: 16px; padding: 10px 24px 0; text-align: center; }
  .wb__say p { max-inline-size: 30ch; font-size: 18px; line-height: 1.6; }
  .wb__load { inline-size: 92vw; margin-block-start: 14px; margin-inline: auto 0; }
  .wb__row { position: absolute; z-index: 1; inset-inline: -14px; inset-block-end: 16px; display: flex; justify-content: space-between; }
  .wb__row img { inline-size: 21vw; }
  .wb__row img:nth-child(even) { translate: 0 10px; }
}
@media (min-width: 900px) {
  .wb__title { padding-block-start: 0.05em; font-size: 10.3vw; line-height: 1.24; }
  .wb[dir="ltr"] .wb__title { padding-block-start: 0.16em; font-size: 9.4vw; line-height: 1.04; }
  .wb--long .wb__title, .wb--long[dir="ltr"] .wb__title { font-size: min(8vw, 160px); line-height: 1.12; }
  .wb__stage { --g: 18.05vw; display: grid; grid-template-columns: minmax(0, 1fr) 52vw; padding-inline: ${PAD}; padding-block-end: calc(var(--g) * 0.82); }
  .wb__ground { inset-block-end: 0; }
  .wb__say { display: grid; justify-items: start; align-content: start; gap: 22px; padding-block: clamp(14px, 2vw, 40px) 13vw; }
  .wb__say p { max-inline-size: 25ch; font-size: clamp(20px, 1.75vw, 32px); line-height: 1.55; }
  .wb__load { align-self: end; margin-block-start: 0.4vw; }
  .wb__row { position: absolute; inset-inline: -2vw calc(48% + 4vw); inset-block-end: calc(var(--g) * 0.8); display: flex; align-items: flex-end; justify-content: space-between; }
  .wb__row img { inline-size: 9.6vw; }
  .wb__row img:nth-child(1) { translate: 0 1.1vw; }
  .wb__row img:nth-child(2) { translate: 0 0.5vw; }
  .wb__row img:nth-child(n+5) { display: none; }
}
@media (prefers-reduced-motion: no-preference) {
  .wb__load { --from: 26vw; animation: wb-roll 1.9s cubic-bezier(0.2, 0.7, 0.2, 1) backwards; }
  .wb[dir="ltr"] .wb__load { --from: -26vw; }
  .wb__row img { transform-origin: 50% 100%; animation: wb-grow 0.7s cubic-bezier(0.2, 1.3, 0.5, 1) backwards; }
  .wb__row img:nth-child(1) { animation-delay: 0.5s; }
  .wb__row img:nth-child(2) { animation-delay: 0.75s; }
  .wb__row img:nth-child(3) { animation-delay: 1s; }
  .wb__row img:nth-child(4) { animation-delay: 1.25s; }
  .wb__row img:nth-child(5) { animation-delay: 1.5s; }
}
@keyframes wb-roll { from { transform: translateX(var(--from)); } 40% { rotate: 0.7deg; } 70% { rotate: -0.4deg; } to { transform: none; rotate: 0deg; } }
@keyframes wb-grow { from { scale: 1 0; } to { scale: 1 1; } }`,
    schema: {
      name: bi("الواجهة: عربة على خط الحرث", "Hero: a barrow on the furrow"),
      settings: [
        HEADING,
        T("line", "الوصف", "Line"),
        T("button", "نص الزر", "Button text"),
        linkSetting(),
        photoSetting("image", "صورة كبيرة بخلفية شفافة", "Large picture with a transparent background"),
        T("image_alt", "وصف الصورة", "Picture description"),
        photoSetting("sprout", "النبتة المتكررة", "The repeated plant"),
      ],
    },
  };
}

// ── Categories ──────────────────────────────────────────────────────────────

/** Categories under one drip pipe: a dripper over each one, and the ring its drops have wet in the dry ground. */
export function dripLine(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="dl" dir="{{ shop.dir }}">
<div class="dl__head">${H2}</div>
<ul class="dl__list">{%- for c in s.categories -%}<li class="dl__item"><a class="dl__link" href="{{ c.url }}"><i class="dl__drip" aria-hidden="true"></i><i class="dl__drop" aria-hidden="true"></i><span class="dl__wet"${MO.item}><span class="dl__photo">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 17vw, 38vw">{%- endif -%}</span></span><b class="dl__name">{{ c.title }}</b></a></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.dl { box-sizing: border-box; overflow: hidden; padding-block: clamp(36px, 4.4vw, 80px) clamp(40px, 4.6vw, 84px); background: ${SHELF}; color: ${INK}; }
.dl * { box-sizing: border-box; }
.dl__head { padding-inline: ${GUTTER}; text-align: center; }
${H2_CSS("dl", INK)}
.dl__list { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: center; margin: clamp(16px, 2vw, 34px) 0 0; padding: 0; padding-inline: max(8px, calc((100% - 1560px) / 2)); list-style: none; row-gap: 26px; }
.dl__item { position: relative; inline-size: 33.333%; }
.dl__item::before { content: ""; position: absolute; inset-inline: -100vw; inset-block-start: 0; block-size: 13px; background: ${PIPE_FILL}; }
.dl__link { position: relative; display: grid; justify-items: center; gap: 12px; padding: 78px 4px 0; text-decoration: none; }
.dl__drip { position: absolute; inset-block-start: 9px; inline-size: 24px; block-size: 20px; border-radius: 4px 4px 9px 9px; background: linear-gradient(90deg, ${PIPE} 30%, #7d6d63 42%, ${PIPE} 58%); }
.dl__drip::after { content: ""; position: absolute; inset-block-start: 100%; inset-inline: 8px; block-size: 9px; border-radius: 0 0 4px 4px; background: ${PIPE}; }
.dl__drop { position: absolute; inset-block-start: 48px; inline-size: 13px; block-size: 13px; border-radius: 0 50% 50% 50%; background: #fff; rotate: 45deg; }
.dl__wet { position: relative; display: grid; inline-size: min(100%, max(122px, 24vw)); aspect-ratio: 1; padding: 11px; border-radius: 47% 53% 51% 49% / 52% 48% 53% 47%; background: radial-gradient(closest-side, ${SOIL} 86%, ${mix(SOIL, 46, SHELF)} 87%); }
.dl__item:nth-child(3n+2) .dl__wet { border-radius: 53% 47% 48% 52% / 48% 53% 47% 52%; }
.dl__photo { display: block; overflow: hidden; padding: 7%; border-radius: inherit; background: ${CLOD}; isolation: isolate; }
.dl__photo img { inline-size: 100%; block-size: 100%; object-fit: cover; ${CUTOUT} transition: scale 0.35s ease; }
.dl__link:hover img { scale: 1.07; }
.dl__name { ${BLACK} font-size: 19px; line-height: 1.3; text-align: center; text-wrap: balance; overflow-wrap: anywhere; }
@media (min-width: 900px) {
  .dl__list { row-gap: 44px; }
  .dl__item { inline-size: auto; flex: 0 1 max(200px, 19.6%); }
  .dl__item::before { block-size: 18px; }
  .dl__link { gap: 18px; padding-block-start: 122px; }
  .dl__item:nth-child(even) .dl__link { padding-block-start: 184px; }
  .dl__drip { inset-block-start: 12px; inline-size: 34px; block-size: 28px; }
  .dl__drip::after { inset-inline: 12px; block-size: 13px; }
  .dl__drop { inset-block-start: 72px; inline-size: 20px; block-size: 20px; }
  .dl__item:nth-child(even) .dl__drop { inset-block-start: 112px; }
  .dl__wet { inline-size: min(90%, 270px); padding: clamp(17px, 1.76vw, 27px); }
  .dl__name { font-size: clamp(24px, 2vw, 34px); }
}
@media (prefers-reduced-motion: no-preference) {
  .dl__drop { animation: dl-fall 2.6s cubic-bezier(0.6, 0, 0.9, 0.5) infinite; }
  .dl__item:nth-child(3n+2) .dl__drop { animation-delay: -0.9s; }
  .dl__item:nth-child(3n) .dl__drop { animation-delay: -1.7s; }
}
@keyframes dl-fall { 0% { translate: 0 -14px; scale: 0.2; } 45% { translate: 0 -8px; scale: 1; } 92% { translate: 0 26px; opacity: 1; } 100% { translate: 0 30px; opacity: 0; } }`,
    schema: { name: bi("الأقسام على أنبوب الري", "Categories on the drip pipe"), settings: [HEADING, categoriesSetting(6)] },
  };
}

// ── The planted furrows (signature) ─────────────────────────────────────────

/**
 * A wave two products long, on a strip four products wide (400 units, 100 to a
 * product): it rises over the first and dips under the second. The strip keeps
 * its proportions, so the drawing and the products' steps (`--a`) always meet.
 */
const STEP = 10;
const wave = (y: number, a = STEP) =>
  `M-50 ${y + a}C0 ${y + a} 0 ${y - a} 50 ${y - a}S100 ${y + a} 150 ${y + a}S200 ${y - a} 250 ${y - a}S300 ${y + a} 350 ${y + a}S400 ${y - a} 450 ${y - a}`;
/** The ploughed ground under the whole list, as many furrows as its rows can need. */
const FURROWS = `<svg class="fu__rows" viewBox="0 0 400 100" aria-hidden="true">{%- assign lines = s.items.size | times: 4 | plus: 5 -%}{%- for i in (0..lines) -%}<g transform="translate(0 {{ i | times: 20 }})"><path class="fu__dark" d="${wave(12)}"/><path class="fu__lit" d="${wave(18.4)}"/></g>{%- endfor -%}</svg>`;
/** The drip pipe of one row. */
const ROW_PIPE = `<svg class="fu__pipe" viewBox="0 0 400 20" aria-hidden="true"><path d="${wave(10)}"/><path class="fu__shine" d="${wave(9.2)}"/></svg>`;

/** The signature: the newest products planted along curved furrows, the drip pipe running under them and a pointed label with the price stuck beside each one. */
export function plantedFurrows(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="fu{% if s.items.size < 4 %} fu--few fu--{{ s.items.size }}{% endif %}" dir="{{ shop.dir }}">
<div class="fu__top" aria-hidden="true"><svg viewBox="0 0 400 16"><path d="${wave(8, 8)}V20H-50Z"/></svg></div>
<div class="fu__head">${H2}${labelLink("fu__all")}</div>
<div class="fu__land">${FURROWS}<ul class="fu__list">{%- for p in s.items -%}{%- assign side = forloop.index0 | modulo: 2 -%}<li class="fu__item">{%- if side == 0 -%}${ROW_PIPE}{%- endif -%}
<div class="fu__plant"${MO.item}><a class="fu__link" href="{{ p.url }}"><span class="fu__clod">${photo("(min-width: 900px) 19vw, 40vw")}</span>${cost("fu__stake")}<span class="fu__name">{{ p.title }}</span></a>${ADD("fu__add")}</div></li>{%- endfor -%}</ul></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.fu { --cols: 2; --shift: 0px; --a: calc(${STEP}vw / var(--cols)); --shot: 39vw; position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: ${SOIL}; color: ${PAPER}; }
.fu * { box-sizing: border-box; }
.fu--1 { --shift: 25vw; }
.fu__top { margin-block-end: -1px; background: ${SHELF}; }
.fu__top path { fill: ${SOIL}; }
.fu__top svg, .fu__rows, .fu__pipe { display: block; overflow: visible; inline-size: calc(400vw / var(--cols)); margin-inline-start: var(--shift); }
[dir="rtl"] .fu__top svg, [dir="rtl"] .fu__rows, [dir="rtl"] .fu__pipe { transform: scaleX(-1); }
.fu__land { position: relative; }
${HEAD_CSS("fu__head")}
.fu__head { padding-block: clamp(14px, 1.4vw, 26px) clamp(20px, 2.4vw, 44px); }
${H2_CSS("fu", PAPER, "clamp(42px, 7.4vw, 132px)")}
${LABEL_CSS("fu__all")}
.fu__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 0; padding: 0; list-style: none; }
.fu__item { position: relative; }
.fu__rows, .fu__pipe { position: absolute; z-index: -1; inset-block-start: 0; inset-inline-start: 0; }
.fu__rows path, .fu__pipe path { fill: none; }
.fu__dark { stroke: ${GROOVE}; stroke-width: 7.4; }
.fu__lit { stroke: ${RIDGE}; stroke-width: 4.6; }
.fu__pipe { inset-block-start: calc(var(--shot) + 6px); }
.fu__pipe path { stroke: ${PIPE}; stroke-width: 4; }
.fu__pipe .fu__shine { stroke: #8a7a70; stroke-width: 0.8; }
.fu__plant { position: relative; inline-size: var(--shot); margin-inline: auto; padding-block-end: 34px; }
.fu__item:nth-child(even) .fu__plant { padding-block-start: calc(var(--a) * 2); }
.fu__link { display: grid; color: inherit; text-decoration: none; }
.fu__clod { display: block; overflow: hidden; inline-size: var(--shot); block-size: var(--shot); padding: 9%; border-radius: 56% 44% 48% 52% / 54% 50% 50% 46%; background: ${CLOD}; isolation: isolate; }
.fu__item:nth-child(4n+2) .fu__clod { border-radius: 46% 54% 53% 47% / 50% 56% 44% 50%; }
.fu__item:nth-child(4n+3) .fu__clod { border-radius: 52% 48% 44% 56% / 47% 53% 47% 53%; }
.fu__item:nth-child(4n) .fu__clod { border-radius: 48% 52% 56% 44% / 55% 45% 55% 45%; }
.fu__clod img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} transition: scale 0.35s ease; }
.fu__link:hover .fu__clod img { scale: 1.06; }
${STAKE_CSS("fu__stake", "clamp(25px, 2.5vw, 44px)")}
.fu__stake { --up: 38px; position: absolute; inset-inline-end: -7%; inset-block-start: calc(var(--shot) - var(--up)); rotate: 4deg; }
.fu__item:nth-child(even) .fu__stake { inset-block-start: calc(var(--shot) + var(--a) * 2 - var(--up)); rotate: -3deg; }
${DOT_CSS("fu__add", PAPER, INK)}
.fu__add { position: absolute; inset-inline-start: 0; inset-block-start: calc(var(--shot) - 36px); }
.fu__item:nth-child(even) .fu__add { inset-block-start: calc(var(--shot) + var(--a) * 2 - 36px); }
.fu__name { padding-block-start: 44px; font-size: 17px; font-weight: 800; line-height: 1.4; text-align: center; text-wrap: balance; overflow-wrap: anywhere; }
@media (max-width: 899px) { .fu--1 .fu__item { grid-column: 1 / -1; } }
@media (min-width: 900px) {
  .fu { --cols: 4; --shot: 17vw; }
  .fu__head { padding-inline: 4vw; }
  .fu--few { --shot: min(24vw, 420px); }
  .fu--1, .fu--2 { --cols: 2; }
  .fu--3 { --cols: 3; }
  .fu__list { grid-template-columns: repeat(var(--cols), minmax(0, 1fr)); }
  .fu--1 .fu__list { grid-template-columns: minmax(0, 1fr); }
  .fu__item:nth-child(4n+3) .fu__pipe { display: none; }
  .fu__pipe { inset-block-start: calc(var(--shot) + 0.7vw); }
  .fu__plant { padding-block-end: 60px; }
  .fu__stake { --up: 48px; inset-inline-end: -12%; min-inline-size: 92px; padding: 14px 12px 34px; }
  .fu__add { inline-size: 58px; block-size: 58px; inset-inline-start: 4%; inset-block-start: calc(var(--shot) - 46px); }
  .fu__item:nth-child(even) .fu__add { inset-block-start: calc(var(--shot) + var(--a) * 2 - 46px); }
  .fu__name { padding-block-start: calc(36px + 1.7vw); font-size: clamp(20px, 1.6vw, 30px); }
}`,
    schema: {
      name: bi("منتجات مزروعة في الخطوط", "Products planted in furrows"),
      settings: [HEADING, ALL, linkSetting(), productsSetting(8), ...BUY_SETTINGS],
    },
  };
}

// ── Long tools ──────────────────────────────────────────────────────────────

/** Tools standing in a row, their blades already in the ground; the name and price are written on the soil under each one. */
export function standingTools(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="gt{% if s.items.size < 4 %} gt--few{% endif %}" dir="{{ shop.dir }}">
<div class="gt__head">${H2}${labelLink("gt__all")}</div>
<ul class="gt__list" style="--n: {{ s.items.size | at_most: 4 }}">{%- for p in s.items -%}<li class="gt__item"><a class="gt__stand" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 32vw, 64vw")}</a>
<div class="gt__soil"><a class="gt__name" href="{{ p.url }}">{{ p.title }}</a>${cost("gt__cost")}${buy("gt__add")}</div></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.gt { position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; padding-block-start: clamp(34px, 4vw, 72px); background: ${PAPER}; color: ${INK}; }
.gt * { box-sizing: border-box; }
${HEAD_CSS("gt__head")}
${H2_CSS("gt", SOIL)}
${LABEL_CSS("gt__all")}
.gt__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 0; padding: 0; padding-inline: ${GUTTER}; list-style: none; }
.gt__item { display: grid; grid-template-rows: auto 1fr; min-inline-size: 0; }
.gt__stand { position: relative; display: block; overflow-y: clip; aspect-ratio: 1 / 1.24; margin-block-start: 18px; }
.gt__stand img { position: absolute; inset-inline-start: -19%; inset-block-end: -4.4%; inline-size: 138%; max-inline-size: none; aspect-ratio: 1; object-fit: contain; ${CUTOUT} transition: translate 0.35s cubic-bezier(0.3, 1.3, 0.6, 1); }
.gt__item:hover img { translate: 0 -5%; }
.gt__stand::after { content: ""; position: absolute; inset-inline: 0; inset-block-end: -1px; block-size: clamp(11px, 1.5vw, 28px); border-radius: 50% 50% 0 0 / 100% 100% 0 0; background: ${SOIL}; }
.gt__soil { position: relative; display: grid; grid-template-rows: 1fr auto auto; justify-items: center; gap: 8px; padding: 14px 8px 34px; color: ${PAPER}; text-align: center; }
.gt__soil::before { content: ""; position: absolute; z-index: -1; inset-block: 0; inset-inline: -100vmax; background: linear-gradient(180deg, ${SOIL} 0 58%, ${GROOVE} 0 62%, ${RIDGE} 0 66%, ${SOIL} 0 82%, ${GROOVE} 0 88%, ${RIDGE} 0 93%, ${SOIL} 0); }
.gt__name { display: flex; align-items: center; align-self: start; min-block-size: 48px; color: inherit; font-size: 18px; font-weight: 800; line-height: 1.35; text-decoration: none; text-wrap: balance; overflow-wrap: anywhere; }
${COST_CSS("gt__cost", "clamp(30px, 3vw, 50px)")}
.gt__cost { justify-content: center; color: ${SPROUT}; }
${PILL_CSS("gt__add", PAPER, INK)}
.gt--few .gt__item:first-child:last-child { grid-column: 1 / -1; inline-size: min(100%, 330px); margin-inline: auto; }
@media (max-width: 899px) { .gt__item:last-child:nth-child(odd):not(:first-child) { grid-column: 1 / -1; inline-size: 50%; margin-inline: auto; } }
@media (min-width: 900px) {
  .gt__list { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .gt--few .gt__list { grid-template-columns: repeat(var(--n), minmax(0, 340px)); justify-content: center; }
  .gt--few .gt__head { justify-content: center; }
  .gt__stand { margin-block-start: 26px; }
  .gt__soil { gap: 12px; padding-block: 22px 54px; }
  .gt__name { font-size: clamp(21px, 1.7vw, 28px); }
}`,
    schema: {
      name: bi("عدد مغروسة في الأرض", "Tools standing in the ground"),
      settings: [HEADING, ALL, linkSetting(), productsSetting(4, { category: 2 }), ...BUY_SETTINGS],
    },
  };
}

// ── Watering ────────────────────────────────────────────────────────────────

/** A sprinkler's jets: arcs of drops round one corner. */
const JETS = `<svg class="wk__jets" viewBox="0 0 1000 1000" aria-hidden="true">${[120, 200, 280, 360, 440, 520].map((r) => `<circle cx="1000" cy="0" r="${r}"/>`).join("")}</svg>`;

/** The watered strip: sprout green under a sprinkler's drops, one large product and the rest beside it. */
export function wateredStrip(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="wk" dir="{{ shop.dir }}">${JETS}
<div class="wk__head">${H2}${labelLink("wk__all")}</div>
<ul class="wk__list wk__list--{{ s.items.size | at_most: 5 }}">{%- for p in s.items -%}<li class="wk__item"${MO.item}><a class="wk__link" href="{{ p.url }}"><span class="wk__photo">${photo("{% if forloop.first or s.items.size < 4 %}(min-width: 900px) 42vw, 92vw{% else %}(min-width: 900px) 20vw, 44vw{% endif %}")}</span><span class="wk__name">{{ p.title }}</span></a><div class="wk__foot">${cost("wk__cost")}{%- if forloop.first -%}${buy("wk__add")}{%- else -%}${ADD("wk__dot")}{%- endif -%}</div></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.wk { position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; padding-block: clamp(34px, 4vw, 72px) clamp(40px, 4.6vw, 84px); background: ${SPROUT}; color: ${INK}; }
.wk * { box-sizing: border-box; }
.wk__jets { position: absolute; z-index: -1; overflow: visible; inset-block-start: 0; inset-inline-end: 0; inline-size: max(100vw, 760px); aspect-ratio: 1; }
[dir="rtl"] .wk__jets { transform: scaleX(-1); }
.wk__jets circle { fill: none; stroke: ${mix(SPROUT, 60, "#fff")}; stroke-width: 9; stroke-linecap: round; stroke-dasharray: 9 20; }
${HEAD_CSS("wk__head")}
${H2_CSS("wk", INK)}
${LABEL_CSS("wk__all", INK, PAPER)}
.wk__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(10px, 1.3vw, 22px); margin: clamp(16px, 2vw, 36px) 0 0; padding: 0; padding-inline: ${GUTTER}; list-style: none; }
.wk__item { display: flex; flex-direction: column; min-inline-size: 0; padding: clamp(12px, 1.2vw, 22px); border-radius: clamp(18px, 1.8vw, 30px); background: ${mix(SPROUT, 13, "#fff")}; }
.wk__item:first-child { grid-column: 1 / -1; }
.wk__link { display: flex; flex: 1; flex-direction: column; color: inherit; text-decoration: none; }
.wk__photo { display: block; flex: 1; isolation: isolate; background: ${mix(SPROUT, 13, "#fff")}; }
.wk__photo img { inline-size: 100%; block-size: 100%; aspect-ratio: 1.06; object-fit: contain; ${CUTOUT} transition: scale 0.35s ease; }
.wk__item:first-child .wk__photo img { aspect-ratio: 1.24; }
.wk__link:hover img { scale: 1.05; }
.wk__name { padding-block-start: 8px; font-size: 17px; font-weight: 800; line-height: 1.4; text-wrap: balance; overflow-wrap: anywhere; }
.wk__item:first-child .wk__name { ${BLACK} font-size: clamp(30px, 3.4vw, 60px); line-height: 1.2; }
.wk__foot { display: flex; align-items: center; justify-content: space-between; gap: 6px 10px; padding-block-start: 8px; }
${COST_CSS("wk__cost", "clamp(26px, 2.3vw, 38px)")}
.wk__item:first-child .wk__cost b { font-size: clamp(38px, 3.8vw, 66px); }
.wk__cost { flex: 1; min-inline-size: 0; color: ${SOIL}; }
${PILL_CSS("wk__add", INK, PAPER)}
${DOT_CSS("wk__dot", INK, PAPER)}
@media (max-width: 899px) { .wk__item:last-child:nth-child(even) { grid-column: 1 / -1; } .wk__item:last-child:nth-child(even) .wk__photo img { aspect-ratio: 1.7; } }
@media (min-width: 900px) {
  .wk__list { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .wk__item:first-child { grid-column: span 2; grid-row: span 2; }
  .wk__item:first-child .wk__photo { position: relative; min-block-size: 24vw; }
  .wk__item:first-child .wk__photo img { position: absolute; inset: 0; aspect-ratio: auto; }
  .wk__name { font-size: clamp(18px, 1.4vw, 24px); }
  .wk__item:last-child:nth-child(4n+6) { grid-column: 1 / -1; }
  .wk__item:last-child:nth-child(4n+6) img { max-block-size: 340px; }
  .wk__item:nth-last-child(2):nth-child(4n+6), .wk__item:last-child:nth-child(4n+7), .wk__item:last-child:nth-child(4n+8) { grid-column: span 2; }
  .wk__item:nth-last-child(2):nth-child(4n+6) img, .wk__item:last-child:nth-child(4n+7) img, .wk__item:last-child:nth-child(4n+8) img { aspect-ratio: 2.2; }
  .wk__list--1 { grid-template-columns: minmax(0, 760px); }
  .wk__list--1 .wk__item:first-child { grid-area: auto; }
  .wk__list--2 .wk__item:first-child { grid-row: auto; }
  .wk__list--2 .wk__item, .wk__list--3 .wk__item { grid-column: span 2; }
  .wk__list--3 .wk__item:not(:first-child) img { max-block-size: 300px; }
  .wk__list--4 .wk__item:last-child { grid-column: span 2; }
  .wk__list--4 .wk__item:last-child img { aspect-ratio: 2.2; }
  .wk .wk__add { padding-inline: 26px; min-block-size: 56px; font-size: 18px; }
}`,
    schema: {
      name: bi("لوازم الري على شريط أخضر", "Watering on a green strip"),
      settings: [HEADING, ALL, linkSetting(), productsSetting(5, { category: 1 }), ...BUY_SETTINGS],
    },
  };
}

// ── The plug tray ───────────────────────────────────────────────────────────

/** Two young leaves in a cell nobody has filled yet. */
const SEEDLING = `<svg viewBox="0 0 120 120" aria-hidden="true"><path class="pt__stem" d="M60 112C60 92 58 80 60 62"/><path class="pt__leaf" d="M60 66C52 40 30 30 10 34C14 56 34 70 60 66Z"/><path class="pt__leaf" d="M60 60C62 34 82 18 108 18C108 44 88 62 60 60Z"/></svg>`;

/** Seeds, seedlings and soil in the cells of a black plug tray; a cell with no product holds a seedling. */
export function plugTray(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
{%- assign wide = 0 -%}{%- if s.items.size > 2 -%}{%- assign over = s.items.size | plus: 2 | modulo: 3 -%}{%- if over > 0 -%}{%- assign wide = 3 | minus: over -%}{%- endif -%}{%- endif -%}
{%- assign slim = s.items.size | modulo: 2 -%}
<section class="pt" dir="{{ shop.dir }}">
<div class="pt__tray{% if s.items.size < 3 %} pt__tray--{{ s.items.size }}{% endif %}">
<div class="pt__say"><div class="pt__head">${H2}${labelLink("pt__all")}</div>{%- if s.plant and s.items.size > 2 -%}<img class="pt__plant" src="{{ s.plant | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 24vw, 1px">{%- endif -%}</div>
{%- for p in s.items -%}<div class="pt__cell"${MO.item}><a class="pt__link" href="{{ p.url }}"><span class="pt__photo">${photo("(min-width: 900px) 28vw, 44vw")}</span><span class="pt__name">{{ p.title }}</span></a><div class="pt__foot">${cost("pt__cost")}${ADD("pt__add")}</div></div>{%- endfor -%}
{%- for i in (1..3) -%}{%- if i <= wide or i <= slim -%}<div class="pt__free{% if i > wide %} pt__free--slim{% endif %}{% if i > slim %} pt__free--wide{% endif %}" aria-hidden="true">${SEEDLING}</div>{%- endif -%}{%- endfor -%}
</div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.pt { --rim: ${mix(INK, 88, "#fff")}; box-sizing: border-box; padding-block: clamp(28px, 4.4vw, 80px); background: ${SHELF}; color: ${INK}; }
.pt * { box-sizing: border-box; }
.pt__tray { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(9px, 1vw, 18px); max-inline-size: calc(var(--sf-max-width) - 60px); margin-inline: clamp(8px, 3vw, 48px); padding: clamp(9px, 1vw, 18px); border-radius: clamp(24px, 2.6vw, 44px); background: ${PIPE}; box-shadow: inset 0 0 0 3px var(--rim), 0 9px 0 ${mix(INK, 90, "#fff")}, 0 14px 0 ${mix(SOIL, 40, SHELF)}; }
.pt__say { grid-column: 1 / -1; min-inline-size: 0; padding: clamp(14px, 1.8vw, 36px); }
.pt__head { display: grid; justify-items: start; gap: 18px; }
.pt__plant { display: none; }
${H2_CSS("pt", PAPER, "clamp(46px, 7.4vw, 107px)", "clamp(42px, 5.4vw, 78px)")}
${LABEL_CSS("pt__all")}
.pt__cell, .pt__free { border-radius: clamp(18px, 2vw, 34px) clamp(18px, 2vw, 34px) clamp(24px, 3vw, 52px) clamp(24px, 3vw, 52px); }
.pt__cell { display: flex; flex-direction: column; min-inline-size: 0; padding: clamp(10px, 1.1vw, 20px); padding-block-end: clamp(12px, 1.3vw, 24px); background: ${CLOD}; box-shadow: inset 0 9px 0 ${mix(SOIL, 34, PAPER)}; }
.pt__link { display: flex; flex: 1; flex-direction: column; color: inherit; text-decoration: none; }
.pt__photo { display: block; margin-block-start: 10px; background: ${CLOD}; isolation: isolate; }
.pt__photo img { inline-size: 100%; aspect-ratio: 1; block-size: auto; object-fit: contain; ${CUTOUT} transition: scale 0.35s ease; }
.pt__link:hover img { scale: 1.05; }
.pt__name { flex: 1; padding-block-start: 6px; font-size: 17px; font-weight: 800; line-height: 1.4; text-wrap: balance; overflow-wrap: anywhere; }
.pt__foot { display: flex; align-items: center; justify-content: space-between; gap: 4px 8px; padding-block-start: 6px; }
${COST_CSS("pt__cost", "clamp(26px, 2.5vw, 42px)")}
.pt__cost { flex: 1; min-inline-size: 0; }
${DOT_CSS("pt__add", SOIL, "#fff")}
.pt__free { display: grid; place-items: end center; min-block-size: 150px; background: linear-gradient(0deg, ${GROOVE} 0 30%, transparent 0), ${mix(INK, 84, SOIL)}; }
.pt__free svg { inline-size: 52%; margin-block-end: 24%; }
.pt__stem { fill: none; stroke: ${SPROUT}; stroke-width: 7; stroke-linecap: round; }
.pt__leaf { fill: ${SPROUT}; }
@media (max-width: 899px) { .pt__free--wide { display: none; } }
@media (min-width: 900px) {
  .pt__free--slim { display: none; }
  .pt__tray { margin-inline: auto; inline-size: calc(100% - 2 * ${PAD}); grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .pt__tray--1 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .pt__say { display: flex; flex-direction: column; justify-content: space-between; gap: 24px; grid-column: auto; grid-row: span 2; overflow: hidden; padding-block-end: 0; border-radius: clamp(18px, 2vw, 34px) clamp(18px, 2vw, 34px) clamp(24px, 3vw, 52px) clamp(24px, 3vw, 52px); background: ${mix(INK, 84, SOIL)}; }
  .pt__head { gap: 24px; }
  .pt__plant { display: block; inline-size: 84%; block-size: auto; margin-inline: auto; margin-block-end: -10px; }
  .pt__tray--1 .pt__say, .pt__tray--2 .pt__say { grid-row: auto; justify-content: center; padding-block-end: clamp(14px, 1.8vw, 36px); }
  .pt__photo img { aspect-ratio: 1.25; }
  .pt__name { font-size: clamp(20px, 1.6vw, 27px); }
}`,
    schema: {
      name: bi("صينية الشتلات", "The plug tray"),
      settings: [HEADING, ALL, linkSetting(), photoSetting("plant", "نبتة بخلفية شفافة", "Plant with a transparent background"), productsSetting(4, { category: 4 }), ...BUY_SETTINGS],
    },
  };
}

// ── Bees and poultry ────────────────────────────────────────────────────────

/** A round field seen from above, and a list that follows its curve, one line of pipe between the products. */
export function roundField(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="vg vg--{{ s.items.size | at_most: 5 }}{% if s.image == blank %} vg--plain{% endif %}" dir="{{ shop.dir }}">
{%- if s.image -%}<div class="vg__round"${MO.media}>${picture("image", "vg__view", "(min-width: 900px) {% if s.items.size > 4 %}84vw{% else %}66vw{% endif %}, 130vw", { alt: "image_alt" })}</div>{%- endif -%}
<div class="vg__side"><div class="vg__head">${H2}${labelLink("vg__all")}</div>
<ul class="vg__list">{%- for p in s.items -%}<li class="vg__item"${MO.item}><a class="vg__link" href="{{ p.url }}"><span class="vg__photo">${photo("(min-width: 900px) 13vw, 32vw")}</span><span class="vg__name">{{ p.title }}</span></a>${cost("vg__cost")}${ADD("vg__add")}</li>{%- endfor -%}</ul></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.vg { position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: ${PAPER}; color: ${INK}; }
.vg * { box-sizing: border-box; }
.vg__round { z-index: 1; overflow: hidden; border-radius: 50%; background: ${SOIL}; box-shadow: 0 0 0 clamp(8px, 1vw, 18px) ${PIPE}; }
.vg__view { inline-size: 100%; block-size: 100%; object-fit: cover; }
[dir="ltr"] .vg__view { transform: scaleX(-1); }
${H2_CSS("vg", SOIL, "clamp(46px, 6vw, 108px)", "clamp(42px, 5.4vw, 96px)")}
${LABEL_CSS("vg__all")}
.vg__head { display: grid; justify-items: start; gap: 14px; }
.vg__list { margin: 0; padding: 0; list-style: none; }
.vg__item { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 2px 12px; padding-block: 12px; }
.vg__item + .vg__item::before { content: ""; position: absolute; inset-inline: 0 -100vw; inset-block-start: -5px; block-size: 9px; border-start-start-radius: 9px; border-end-start-radius: 9px; background: ${PIPE_FILL}; }
.vg__link { grid-row: 1 / span 2; display: grid; grid-template-columns: 112px minmax(0, 1fr); align-items: center; gap: 12px; color: inherit; text-decoration: none; }
.vg__photo { display: block; aspect-ratio: 1; background: ${PAPER}; isolation: isolate; }
.vg__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} transition: scale 0.35s ease; }
.vg__link:hover img { scale: 1.07; }
.vg__name { font-size: 18px; font-weight: 800; line-height: 1.4; text-wrap: balance; overflow-wrap: anywhere; }
${COST_CSS("vg__cost", "clamp(27px, 2.7vw, 46px)")}
.vg__cost { justify-content: flex-end; color: ${SOIL}; }
${DOT_CSS("vg__add", SPROUT, INK)}
.vg__add { justify-self: end; }
@media (max-width: 899px) {
  .vg__round { inline-size: 128vw; aspect-ratio: 1; margin-block: -62vw 22px; margin-inline: -14vw; }
  .vg__view { object-position: 50% 100%; }
  .vg__side { padding: 8px ${PAD} 34px; }
  .vg--plain { padding-block-start: 34px; }
  .vg__list { padding-block-start: 10px; }
}
@media (min-width: 900px) {
  .vg { display: grid; align-items: center; min-block-size: min(62vw, 1080px); }
  .vg__round { position: absolute; inline-size: min(66vw, 1180px); aspect-ratio: 1; inset-block-start: 50%; inset-inline-start: calc(max(0px, (100% - 1700px) / 2) - 22vw); translate: 0 -50%; }
  .vg__side { position: relative; padding-block: clamp(40px, 4.4vw, 80px); padding-inline: max(48vw, calc((100% - 1700px) / 2 + 800px)) max(${PAD}, calc((100% - 1700px) / 2)); }
  .vg--plain .vg__side { padding-inline: ${GUTTER}; }
  .vg__list { padding-block-start: 18px; }
  .vg__item { grid-template-columns: minmax(0, 1fr) auto auto; gap: 18px; padding-block: 14px; }
  .vg__link { grid-row: auto; grid-template-columns: clamp(110px, 10.4vw, 190px) minmax(0, 1fr); gap: 20px; }
  .vg__name { font-size: clamp(20px, 1.6vw, 28px); }
  .vg__item + .vg__item::before { inset-inline-start: -12vw; }
  .vg--3 .vg__head { margin-inline-start: -3vw; }
  .vg--4 .vg__head { margin-inline-start: -9vw; }
  .vg--4 .vg__item:nth-child(1) { margin-inline-start: -2.6vw; }
  .vg--4 .vg__item:nth-child(3), .vg--3 .vg__item:nth-child(3) { margin-inline-start: -1.2vw; }
  .vg--4 .vg__item:nth-child(4) { margin-inline-start: -7vw; }
  .vg--plain.vg .vg__head, .vg--plain.vg .vg__item:nth-child(n) { margin-inline-start: 0; }
  .vg--5 { display: block; min-block-size: 0; }
  .vg--5 .vg__round { position: relative; inset: auto; translate: none; inline-size: 84vw; margin-block: -58vw 0; margin-inline: auto; }
  .vg--5 .vg__view { object-position: 50% 100%; }
  .vg--5 .vg__side { padding-block: clamp(34px, 3.4vw, 64px) clamp(40px, 4.4vw, 80px); padding-inline: ${GUTTER}; }
  .vg--5 .vg__head { justify-items: center; text-align: center; }
  .vg--5 .vg__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 5vw; }
  .vg--5 .vg__item:nth-child(even)::before { content: none; }
  .vg--5 .vg__item:nth-child(odd)::before { inset-inline: -100vw; }
  .vg--5 .vg__item:last-child:nth-child(odd) { grid-column: 1 / -1; justify-self: center; inline-size: calc(50% - 2.5vw); }
}`,
    schema: {
      name: bi("قائمة حول أرض مستديرة", "A list round a circular field"),
      settings: [HEADING, ALL, linkSetting(), photoSetting("image", "صورة الأرض من أعلى", "The land from above"), T("image_alt", "وصف الصورة", "Picture description"), productsSetting(4, { category: 5 }), ...BUY_SETTINGS],
    },
  };
}

// ── Newsletter, header and footer ───────────────────────────────────────────

/** The kit newsletter on wet soil, a tall young plant beside its form. */
export function sproutNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl.nl--banner { overflow: hidden; padding-block-end: 0; background: ${SOIL}; color: ${PAPER}; }
.nl.nl--banner .nl__inner { position: relative; display: grid; gap: 0; max-inline-size: var(--sf-max-width); min-block-size: 0; margin-inline: auto; padding: clamp(30px, 4vw, 70px) ${PAD} 0; place-items: stretch; }
.nl.nl--banner .nl__media { position: static; inset: auto; order: 2; overflow: visible; aspect-ratio: auto; border-radius: 0; background: none; }
.nl.nl--banner .nl__media img { display: block; inline-size: min(66vw, 300px); block-size: auto; margin-inline: auto; margin-block-end: -8px; object-fit: contain; }
.nl.nl--banner .nl__card { inline-size: 100%; margin: 0; padding: 0 0 20px; border-radius: 0; background: none; color: ${PAPER}; box-shadow: none; }
.nl.nl--banner .nl__title { max-inline-size: none; color: ${PAPER}; font-size: clamp(48px, 7vw, 102px); font-weight: 900; line-height: 1.18; text-wrap: balance; }
.nl.nl--banner[dir="ltr"] .nl__title { font-size: clamp(44px, 6.2vw, 94px); line-height: 1; }
.nl.nl--banner .nl__line { color: ${PAPER}; font-size: clamp(18px, 1.5vw, 23px); font-weight: 600; }
.nl.nl--banner .nl__form { padding: clamp(16px, 1.8vw, 26px); border-radius: 22px; background: ${CLOD}; color: ${INK}; }
.nl.nl--banner .nl__form label { font-size: 16px; }
.nl.nl--banner .nl__form input:not([type="checkbox"]) { min-block-size: 50px; font-size: 17px; }
@media (min-width: 900px) {
  .nl.nl--banner.nl--has-media .nl__inner { grid-template-columns: minmax(0, 1fr) min(30vw, 480px); align-items: end; min-block-size: 0; }
  .nl.nl--banner .nl__card { align-items: flex-start; align-self: center; padding-block-end: clamp(40px, 4.4vw, 80px); text-align: start; }
  .nl.nl--banner .nl__copy { align-items: flex-start; text-align: start; }
  .nl.nl--banner .nl__media img { inline-size: 100%; margin-block-end: -14px; }
}`,
  };
}

/** The header: the drip pipe runs along its lower edge, a dripper at every step. */
export function pipeHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    markup: markedBrand(base.markup),
    css: `${base.css}
.hb .hb__note { background: ${SOIL}; color: ${PAPER}; font-size: 15px; }
.hb .hb__shell { padding-block-end: 21px; }
.hb .hb__shell::after { content: ""; position: absolute; inset-inline: 0; inset-block-end: 0; block-size: 21px; background: ${PIPE_FILL} 0 0 / 100% 11px no-repeat, linear-gradient(90deg, transparent 58px, ${PIPE} 0 74px, transparent 0) 0 9px / 132px 8px repeat-x, linear-gradient(90deg, transparent 63px, ${PIPE} 0 69px, transparent 0) 0 17px / 132px 4px repeat-x; }
.hb .hb__brand { gap: 10px; }
.hb .hb__brand--mark::before { content: ""; flex: none; inline-size: 42px; aspect-ratio: 1; border-radius: 50%; background: repeating-radial-gradient(circle at 12% 120%, ${SOIL} 0 5px, ${SPROUT} 0 8px); box-shadow: inset 0 0 0 3px ${SOIL}; }
.hb .hb__name { color: ${SOIL}; font-size: clamp(30px, 2.9vw, 46px); font-weight: 900; line-height: 1.2; }
.hb .hb__cart { background: ${SOIL}; color: #fff; }
.hb .hb__mcat { font-size: 23px; font-weight: 900; }
@media (min-width: 960px) and (max-width: 1239px) { .hb .hb__nav { flex-wrap: nowrap; } .hb .hb__link { padding-inline: 8px; font-size: 14px; } }`,
  };
}

/** The footer: the field at night, its last furrows across the top and the name along them. */
export function lastFurrows(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb.fb::before { content: ""; display: block; block-size: clamp(56px, 6vw, 104px); background: linear-gradient(180deg, ${INK} 0 16%, ${SOIL} 0 38%, ${INK} 0 56%, ${SOIL} 0 70%, ${INK} 0 86%, ${SOIL} 0 94%, transparent 0); }
.fb .fb__name { color: ${SPROUT}; font-size: clamp(40px, 3.8vw, 62px); font-weight: 900; }
.fb .fb__h { color: ${SPROUT}; font-size: 24px; font-weight: 900; }
.fb .fb__about { font-size: 19px; font-weight: 600; }
.fb .fb__big { color: ${SOIL}; font-weight: 900; font-size: clamp(130px, 34vw, 560px); line-height: 1.1; }`,
  };
}
