/**
 * Safra's own sections: an airport at sunset. A giant suitcase whose handle
 * parts the heading, categories in lit dots on a departures board, products
 * in trays on a moving baggage belt (the signature), a packing list whose
 * boxes are the add buttons, two tall boarding passes, plane windows with
 * shades that lift, and luggage tags. Every list is the store's own; an empty
 * one draws nothing. Logical CSS, no script. No React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, GUTTER, linkSetting, markedBrand, mix, MO, moWords, PAD, photo, photoSetting, picture, PLUS,
  productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

const INK = "var(--sf-ink)";
const SUN = "var(--sf-sun)";
const BRAND = "var(--sf-brand)";
const ON_BRAND = "var(--sf-brand-ink)";
const SHELF = "var(--sf-shelf)";

/** The sunset sky, a colour of the section (`style` on its tag). */
const TANGERINE = "#ff8b2b";
const SKY_SETTING = { id: "sky", type: "color", label: bi("لون السماء", "Sky colour"), default: TANGERINE };
const SKY = `style="--sky: {{ s.sky }}"`;
/** The bars of a boarding pass. */
const BARS = `repeating-linear-gradient(90deg, ${INK} 0 3px, transparent 3px 5px, ${INK} 5px 6px, transparent 6px 10px, ${INK} 10px 14px, transparent 14px 16px)`;
const PLANE = (cls: string) =>
  `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M22 12c0 .9-1 1.6-2.2 1.6h-5.2L9.6 21H7.4l2.4-7.4H5.4L3.8 15.8H2L3.2 12 2 8.2h1.8l1.6 2.2h4.4L7.4 3h2.2l5 7.4h5.2C21 10.4 22 11.1 22 12Z"/></svg>`;

/** The amount in the heading face, the currency small beside it. */
const amount = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const AMOUNT_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1; }
.${cls} b { font-family: var(--sf-font-heading); font-size: ${size}; font-weight: 800; line-height: 1.1; }
.${cls} small { font-size: 13px; font-weight: 600; }
.${cls} s { font-size: 15px; font-weight: 500; }`;
const ADD_CSS = (cls: string, bg: string, ink: string, hoverBg: string, hoverInk: string) => `
.${cls} { display: grid; flex: none; place-items: center; min-inline-size: 48px; min-block-size: 48px; border-radius: 12px; background: ${bg}; color: ${ink}; text-decoration: none; }
.${cls} svg { stroke-width: 3; }
.${cls}:hover { background: ${hoverBg}; color: ${hoverInk}; }
.${cls}.is-sold { padding-inline: 8px; background: none; color: inherit; font-size: 13px; font-weight: 700; }`;

const HEADING = T("heading", "العنوان", "Heading");
const ALL = T("button", "نص رابط عرض الكل", "View-all text", ["كل المنتجات", "All products"]);
const H2 = `{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}`;
/** The view-all link, a way sign: its arrow stands in a box of the opposite colour. */
const signLink = (cls: string) => `{%- if s.button != blank and s.link != blank -%}<a class="${cls}" href="{{ s.link }}" data-setting="button"><span>{{ s.button }}</span><i>${ARROW}</i></a>{%- endif -%}`;
const SIGN_CSS = (cls: string, bg = SUN, ink = INK) => `
.${cls} { display: inline-flex; align-items: center; gap: 16px; min-block-size: 56px; padding-block: 6px; padding-inline: 22px 6px; border-radius: 12px; background: ${bg}; color: ${ink}; font-size: 18px; font-weight: 700; line-height: 1.3; text-decoration: none; }
.${cls} i { display: grid; flex: none; place-items: center; inline-size: 44px; block-size: 44px; border-radius: 8px; background: ${ink}; color: ${bg}; }
.${cls} i svg { transition: translate 0.25s ease; }
.${cls}:hover i svg { translate: 4px 0; }
[dir="rtl"] .${cls}:hover i svg { translate: -4px 0; }
${ARROW_CSS}`;
const H2_CSS = (cls: string, size = "clamp(46px, 8vw, 140px)", sizeEn = "clamp(44px, 6.9vw, 120px)") => `
.${cls} h2 { color: inherit; font-size: ${size}; font-weight: 800; line-height: 1.24; }
.${cls}[dir="ltr"] h2 { font-size: ${sizeEn}; line-height: 1.06; }`;
/** A section's top line: heading at the start, way sign at the end. */
const HEAD_ROW = "display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 30px;";

/**
 * The suitcase on the belt. The heading is cut in two at its middle word and
 * the raised handle stands between the halves; `--a` and `--b` are how many
 * letters each half has, so the gap falls where the words part.
 */
export function suitcaseHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- assign ws = s.heading | split: " " -%}{%- assign half = ws.size | divided_by: 2 | at_least: 1 -%}{%- assign a = 0 -%}{%- assign b = 0 -%}
{%- for w in ws -%}{%- if forloop.index <= half -%}{%- assign a = a | plus: w.size -%}{%- else -%}{%- assign b = b | plus: w.size -%}{%- endif -%}{%- endfor -%}
{%- assign all = a | plus: b -%}
<section class="fh{% if all > 20 %} fh--long{% elsif all > 12 %} fh--mid{% endif %}" dir="{{ shop.dir }}" data-sf-scroll="track" style="--sky: {{ s.sky }}; --a: {{ a | at_least: 4 }}fr; --b: {{ b | at_least: 4 }}fr" aria-label="${tr("الرئيسية", "Hero")}">
<div class="fh__sky" aria-hidden="true"></div>
{%- if s.plane -%}<div class="fh__flight" aria-hidden="true"><img class="fh__plane" src="{{ s.plane | image_url }}" alt="" loading="eager" decoding="async" sizes="(min-width: 900px) 46vw, 84vw"></div>{%- endif -%}
<div class="fh__in">
<h1 class="fh__title" data-setting="heading"${MO.head}><span>{%- for w in ws limit: half -%}{{ w }} {% endfor -%}</span> <span class="fh__end">{%- for w in ws offset: half -%}{{ w }} {% endfor -%}</span></h1>
<div class="fh__case"><span class="fh__sun" aria-hidden="true"></span>${picture("image", "fh__img", "(min-width: 900px) 27vw, 62vw", { eager: true, alt: "image_alt" })}</div>
<div class="fh__say">{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
${signLink("fh__btn")}</div>
{%- for p in s.items limit: 1 -%}<article class="fh__pass"><div class="fh__main"><p class="fh__strip">${PLANE("fh__jet")}<span>{{ shop.name }}</span></p><a class="fh__link" href="{{ p.url }}"><span class="fh__photo">${photo("(min-width: 900px) 14vw, 90px", { eager: true })}</span><span class="fh__name">{{ p.title }}</span></a></div>
<div class="fh__stub">${amount("fh__price")}${buy("fh__add")}<span class="fh__bars" aria-hidden="true"></span></div></article>{%- endfor -%}
</div>
<div class="fh__belt" aria-hidden="true"></div>
</section>`,
    css: `${BASE_CSS}
.fh { --u: min(1vw, 17.6px); position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: var(--sky); color: ${INK}; }
.fh * { box-sizing: border-box; }
.fh__sky { position: absolute; z-index: -3; inset: 0; background: linear-gradient(var(--sky) 0 56%, ${mix("var(--sky)", 72, "#fff")} 0 68%, ${mix("var(--sky)", 44, "#fff")} 0 79%, ${mix("var(--sky)", 20, "#fff")} 0); }
.fh__flight { position: absolute; z-index: -2; inset-block-start: calc(var(--u) * 20); inset-inline: 0; transform: translateX(calc((var(--sf-progress, 0.5) - 0.5) * 130vw)) rotate(-4deg); }
[dir="rtl"] .fh__flight { transform: translateX(calc((var(--sf-progress, 0.5) - 0.5) * -130vw)) rotate(4deg); }
.fh__plane { display: block; inline-size: calc(var(--u) * 44); block-size: auto; margin-inline-start: calc(50vw + var(--u) * 5); }
[dir="rtl"] .fh__plane { transform: scaleX(-1); }
.fh__in, .fh__title { display: grid; grid-template-columns: minmax(0, var(--a)) var(--slot) minmax(0, var(--b)); }
.fh__in { position: relative; padding-inline: calc(var(--u) * 3); }
.fh__title { --size: 14.4; grid-area: 1 / 1 / 2 / -1; align-self: start; margin-block-start: calc(var(--u) * -2.4); color: inherit; font-size: calc(var(--u) * var(--size)); font-weight: 800; line-height: 1.3; }
.fh__title span { justify-self: end; text-align: end; }
.fh__title .fh__end { grid-column: 3; justify-self: start; text-align: start; }
.fh:not(.fh--mid, .fh--long) .fh__title span { white-space: nowrap; }
.fh[dir="ltr"] .fh__title { --size: 12; margin-block-start: 0; line-height: 1.1; }
.fh--mid .fh__title { --size: 9; margin-block-start: 0; line-height: 1.2; }
.fh--long .fh__title { --size: 6; margin-block-start: 0; line-height: 1.2; }
.fh.fh--mid[dir="ltr"] .fh__title { --size: 8; }
.fh.fh--long[dir="ltr"] .fh__title { --size: 5.6; }
.fh__case { position: relative; grid-area: 1 / 2 / 3 / 3; inline-size: var(--case); margin-inline: calc((var(--slot) - var(--case)) / 2); }
.fh__img { position: relative; display: block; inline-size: 100%; block-size: auto; filter: drop-shadow(0 18px 10px rgb(11 23 54 / 0.35)); }
.fh__sun { position: absolute; z-index: -1; inset-block-start: 27%; inset-inline-start: 50%; inline-size: 178%; aspect-ratio: 1; margin-inline-start: -89%; border-radius: 50%; background: ${SUN}; }
.fh__say { display: grid; justify-items: start; align-content: end; gap: 20px; }
.fh__say p { font-weight: 600; }
${SIGN_CSS("fh__btn", INK, "#fff")}
.fh .fh__btn { min-block-size: 64px; font-size: 20px; }
.fh .fh__btn i { inline-size: 52px; block-size: 52px; background: ${SUN}; color: ${INK}; }
.fh__pass { position: relative; z-index: 2; display: grid; grid-template-columns: minmax(0, 1fr) auto; }
.fh__main, .fh__stub { overflow: hidden; background: #fff; box-shadow: 0 16px 20px -4px rgb(11 23 54 / 0.3); }
.fh__main { border-start-start-radius: 18px; border-end-start-radius: 18px; border-start-end-radius: 12px; border-end-end-radius: 12px; }
.fh__stub { display: grid; align-content: space-between; justify-items: start; gap: 10px; padding: 16px 18px; border-inline-start: 3px dashed ${mix(INK, 45)}; border-radius: 12px; border-start-end-radius: 18px; border-end-end-radius: 18px; }
.fh__strip { display: flex; align-items: center; gap: 10px; min-block-size: 40px; padding-inline: 18px; background: ${BRAND}; color: ${ON_BRAND}; font-weight: 700; }
.fh__jet { inline-size: 24px; block-size: 24px; }
[dir="rtl"] .fh__jet { transform: scaleX(-1); }
.fh__link { display: flex; align-items: center; gap: 12px; padding: 12px 16px; text-decoration: none; }
.fh__photo { flex: none; aspect-ratio: 1; }
.fh__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; }
.fh__name { font-family: var(--sf-font-heading); font-weight: 800; line-height: 1.35; }
${AMOUNT_CSS("fh__price", "clamp(34px, 3.6vw, 60px)")}
.fh__add { display: inline-flex; align-items: center; justify-content: center; min-block-size: 48px; padding-inline: 18px; border-radius: 10px; background: ${SUN}; color: ${INK}; font-weight: 700; text-decoration: none; white-space: nowrap; }
.fh__add:hover { background: ${INK}; color: #fff; }
.fh__add.is-sold { background: none; padding-inline: 0; }
.fh__bars { inline-size: 100%; block-size: 30px; background: ${BARS}; }
.fh__belt { position: absolute; z-index: -1; inset-inline: 0; inset-block-end: 0; border-block-start: 10px solid ${mix(INK, 34, "#fff")}; background: repeating-linear-gradient(90deg, rgb(0 0 0 / 0.3) 0 3px, transparent 3px 74px) 0 0 / 100% 62% no-repeat, linear-gradient(${mix(INK, 84, "#fff")} 0 62%, ${SUN} 0 74%, ${mix(INK, 55, "#fff")} 0); }
.fh a:focus-visible { outline-color: ${INK}; }
@media (prefers-reduced-motion: reduce) { .fh .fh__flight { transform: none; } }
@media (max-width: 899px) {
  .fh { --u: 1vw; --slot: 23vw; --case: 60vw; }
  .fh__in { padding: 8px 4vw 26px; }
  .fh__title { --size: 12.8; }
  .fh[dir="ltr"] .fh__title { --size: 10.6; }
  .fh--mid .fh__title { --size: 9; }
  .fh.fh--mid[dir="ltr"] .fh__title { --size: 8; }
  .fh__plane { inline-size: 58vw; margin-inline-start: 41vw; }
  .fh__flight { inset-block-start: 34vw; }
  .fh__pass { grid-column: 1 / -1; margin-block-start: -26vw; }
  .fh__photo { inline-size: 74px; }
  .fh__name { font-size: 20px; }
  .fh__say { grid-column: 1 / -1; order: 3; margin-block-start: 14px; }
  .fh__say p { display: none; }
  .fh .fh__btn { inline-size: 100%; justify-content: space-between; }
  .fh__belt { block-size: 170px; }
}
@media (min-width: 900px) {
  .fh { --slot: calc(var(--u) * 15.6); --case: calc(var(--u) * 27.6); }
  .fh__in { grid-template-rows: calc(var(--u) * 21) 1fr; padding-block: calc(var(--u) * 1.6) calc(var(--u) * 3.4); }
  .fh.fh[dir="rtl"]:not(.fh--mid, .fh--long) .fh__title { margin-block-start: calc(var(--u) * -3.2); }
  .fh[dir="rtl"] .fh__title span:first-child { padding-inline-end: calc(var(--u) * 2.2); }
  .fh__case { margin-block-start: calc(var(--u) * 1.8); }
  .fh__say { grid-area: 2 / 1; padding-block-end: calc(var(--u) * 11); margin-inline-end: calc(var(--u) * 9); }
  .fh__say p { max-inline-size: 15em; font-size: clamp(18px, 1.7vw, 27px); }
  .fh__pass { grid-area: 2 / 3; align-self: end; justify-self: end; inline-size: min(100% - var(--u) * 8.4, 620px); margin-block-end: calc(var(--u) * 4.4); transform: rotate(-3deg); }
  [dir="rtl"] .fh__pass { transform: rotate(3deg); }
  .fh__photo { inline-size: 42%; }
  .fh__name { font-size: clamp(20px, 2vw, 34px); }
  .fh__belt { block-size: calc(var(--u) * 9.4); }
}`,
    schema: {
      name: bi("هيرو الحقيبة على السير", "Hero, suitcase on the belt"),
      settings: [
        T("heading", "العنوان", "Heading", ["جديد الحقائب", "New bags"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "صورة حقيبة بمقبض مرفوع (بخلفية شفافة)", "Photo of a suitcase with its handle up (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        photoSetting("plane", "صورة طائرة تتجه يمينًا (بخلفية شفافة)", "Photo of a plane facing right (transparent background)"),
        productsSetting(1, { source: "featured", label: ["منتج بطاقة الصعود", "Boarding pass product"] }),
        SKY_SETTING,
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** Categories on a departures board: every name is lit in dots, its goods show in a window at the row's start. */
export function departures(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="fd" dir="{{ shop.dir }}">
<div class="fd__top">${H2}<span class="fd__jet" aria-hidden="true">${PLANE("fd__plane")}</span></div>
<ul class="fd__list">{%- for c in s.categories -%}<li${MO.item}><a class="fd__row" href="{{ c.url }}"><span class="fd__photo">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 12vw, 22vw">{%- endif -%}</span><b class="fd__name">{{ c.title }}</b>{%- if c.products_count > 0 -%}<span class="fd__count">{{ c.products_count }}</span>{%- endif -%}<span class="fd__go">${ARROW}</span></a></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.fd { --dot: clamp(3px, 0.36vw, 6px); box-sizing: border-box; background: ${INK}; color: #fff; padding-block: clamp(34px, 4vw, 70px) clamp(30px, 3.6vw, 64px); }
.fd * { box-sizing: border-box; }
.fd__top { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding-inline: ${GUTTER}; }
${H2_CSS("fd")}
.fd__jet { display: grid; flex: none; place-items: center; inline-size: clamp(64px, 9vw, 150px); aspect-ratio: 1; border-radius: clamp(12px, 1.6vw, 24px); background: ${SUN}; color: ${INK}; }
.fd__plane { inline-size: 70%; block-size: auto; transform: rotate(-32deg); }
[dir="rtl"] .fd__plane { transform: scaleX(-1) rotate(-32deg); }
.fd__list { display: grid; margin: clamp(18px, 2.2vw, 36px) 0 0; padding: 0 ${GUTTER}; list-style: none; }
.fd__list li { border-block-start: 2px solid ${mix("#fff", 20)}; }
.fd__row { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; align-items: center; gap: clamp(12px, 2vw, 34px); padding-block: 7px; color: ${SUN}; text-decoration: none; }
.fd__photo { overflow: hidden; inline-size: clamp(76px, 14vw, 226px); aspect-ratio: 1.4; border-radius: clamp(10px, 1vw, 16px); background: #fff; }
.fd__photo img { inline-size: 100%; block-size: 100%; padding: 4%; object-fit: contain; transition: transform 0.4s ease; }
.fd__name, .fd__count { padding-block: 0.12em; margin-block: -0.12em; font-family: var(--sf-font-heading); font-size: clamp(33px, 7.2vw, 124px); font-weight: 800; line-height: 1.4; text-wrap: balance; mask-image: radial-gradient(circle, #000 52%, rgb(0 0 0 / 0.3) 62%); mask-size: var(--dot) var(--dot); }
.fd[dir="ltr"] .fd__name { font-size: clamp(31px, 6.6vw, 114px); }
.fd__count { color: #fff; font-variant-numeric: lining-nums tabular-nums; }
.fd__go { display: grid; place-items: center; inline-size: clamp(44px, 5vw, 84px); aspect-ratio: 1; border: 3px solid currentColor; border-radius: 50%; }
.fd__go svg { inline-size: 46%; block-size: auto; }
.fd__row:hover { background: ${SUN}; color: ${INK}; }
.fd__row:hover :is(.fd__name, .fd__count) { color: ${INK}; mask-image: none; }
.fd__row:hover img { transform: scale(1.12); }
.fd a:focus-visible { outline-color: ${SUN}; }
${ARROW_CSS}
@media (max-width: 899px) { .fd__row { gap: 12px; } .fd__go { display: none; } }`,
    schema: { name: bi("لوحة الرحلات للأقسام", "Departures board of categories"), settings: [HEADING, categoriesSetting(6)] },
  };
}

/** The baggage belt (the signature): a tray per product, a tag on its handle; two lanes run opposite ways and stop under the pointer. */
export function baggageBelt(): KitSection {
  const tray = `<li class="fr__item"><a class="fr__tray" href="{{ p.url }}"><span class="fr__photo">${photo("(min-width: 900px) 20vw, 56vw")}</span></a><div class="fr__tag"><a class="fr__name" href="{{ p.url }}">{{ p.title }}</a><span class="fr__foot">${amount("fr__price")}${buy("fr__add", { bare: true, icon: PLUS })}</span></div></li>`;
  /** One lane; `slice` is the Liquid that picks its products. The second set only closes the loop. */
  const lane = (n: number, slice: string) =>
    `<div class="fr__lane fr__lane--${n}" data-sf-rail><div class="fr__run"><ul class="fr__set">{%- for p in s.items ${slice} -%}${tray}{%- endfor -%}</ul>{%- if moving -%}<ul class="fr__set fr__set--again" aria-hidden="true" inert>{%- for p in s.items ${slice} -%}${tray}{%- endfor -%}</ul>{%- endif -%}</div></div>`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
{%- assign moving = false -%}{%- if s.items.size >= 5 -%}{%- assign moving = true -%}{%- endif -%}{%- assign half = s.items.size -%}{%- if s.items.size >= 10 -%}{%- assign half = s.items.size | divided_by: 2 -%}{%- endif -%}
<section class="fr{% if moving %} fr--moving{% endif %}" dir="{{ shop.dir }}">
<div class="fr__head">${H2}${signLink("fr__all")}</div>
${lane(1, "limit: half")}
{%- if half < s.items.size -%}${lane(2, "offset: half")}{%- endif -%}
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.fr { --w: min(22vw, 400px); --p: calc(var(--w) / 6); box-sizing: border-box; overflow: hidden; background: var(--sf-paper); color: ${INK}; }
.fr * { box-sizing: border-box; }
.fr__head { ${HEAD_ROW} padding: clamp(30px, 3.6vw, 62px) ${GUTTER} clamp(18px, 2.4vw, 40px); }
${H2_CSS("fr")}
${SIGN_CSS("fr__all")}
.fr__lane { position: relative; border-block: 14px solid ${mix(INK, 30, "#fff")}; box-shadow: inset 0 5px 0 ${SUN}, inset 0 -5px 0 ${SUN}; background: ${INK}; overflow: hidden; }
.fr__lane + .fr__lane { border-block-start: 0; }
.fr__run { display: flex; inline-size: max-content; min-inline-size: 100%; margin-block: 5px; padding-block: clamp(20px, 2vw, 36px) clamp(24px, 2.2vw, 40px); background: radial-gradient(circle 1100px at calc(var(--p) - 1100px) 50%, transparent calc(100% - 9px), rgb(0 0 0 / 0.42) calc(100% - 8px), rgb(0 0 0 / 0.42) calc(100% - 3px), ${mix("#fff", 26)} calc(100% - 2px), transparent) 0 0 / var(--p) 100%, ${mix(INK, 80, "#fff")}; }
.fr__set { display: flex; margin: 0; padding: 0; list-style: none; }
.fr__item { position: relative; flex: 0 0 var(--w); padding-inline: calc(var(--w) * 0.05); }
.fr__tray { position: relative; display: block; aspect-ratio: 1.06; padding: 12px; border-radius: 30px; background: ${mix(BRAND, 34, "#cfd8e4")}; box-shadow: inset 0 0 0 3px ${mix("#fff", 55)}, 0 14px 16px rgb(0 0 0 / 0.42); }
.fr__item:nth-child(3n + 2) .fr__tray { background: ${mix(SUN, 78, "#fff")}; }
.fr__item:nth-child(3n) .fr__tray { background: ${mix(SHELF, 60, TANGERINE)}; }
.fr__photo { display: block; overflow: hidden; block-size: 100%; border-radius: 20px; background: #fff; }
.fr__photo img { inline-size: 100%; block-size: 100%; padding: 2% 2% 9%; object-fit: contain; transition: transform 0.4s ease; }
.fr__item:hover .fr__photo img { transform: scale(1.06); }
.fr__tag { position: relative; margin: -30px 6px 0; padding: 14px 14px 12px; border-radius: 14px; background: #fff; box-shadow: 0 8px 14px rgb(0 0 0 / 0.36); }
.fr__item:nth-child(odd) .fr__tag { transform: rotate(-1.6deg); }
.fr__item:nth-child(even) .fr__tag { transform: rotate(1.4deg); }
.fr__tag::before { content: ""; position: absolute; inset-block-start: -13px; inset-inline-start: calc(50% - 17px); inline-size: 34px; block-size: 24px; border-radius: 12px; background: radial-gradient(circle, ${INK} 5px, transparent 5.6px), ${SUN}; }
.fr__name { display: flex; align-items: center; min-block-size: 44px; font-weight: 600; font-size: clamp(16px, 1.25vw, 20px); line-height: 1.35; text-decoration: none; }
.fr__name:hover { color: ${BRAND}; }
.fr__foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
${AMOUNT_CSS("fr__price", "clamp(30px, 2.7vw, 48px)")}
${ADD_CSS("fr__add", BRAND, ON_BRAND, INK, "#fff")}
.fr__lane a:focus-visible { outline-color: ${SUN}; }
@keyframes fr-go { from { transform: translateX(-50%); } }
@keyframes fr-back { to { transform: translateX(-50%); } }
@keyframes fr-go-rtl { from { transform: translateX(50%); } }
@keyframes fr-back-rtl { to { transform: translateX(50%); } }
@media (max-width: 899px) {
  .fr { --w: 62vw; --p: calc(var(--w) / 7); }
  .fr__lane { ${RAIL} scroll-padding-inline: 10px; }
  .fr__lane::-webkit-scrollbar { display: none; }
  .fr__item { scroll-snap-align: start; }
  .fr__set--again { display: none; }
}
@media (min-width: 900px) {
  .fr--moving .fr__run { animation: fr-go 64s linear infinite; }
  .fr--moving .fr__lane--2 .fr__run { animation-name: fr-back; }
  [dir="rtl"].fr--moving .fr__run { animation-name: fr-go-rtl; }
  [dir="rtl"].fr--moving .fr__lane--2 .fr__run { animation-name: fr-back-rtl; }
  .fr .fr__lane:hover .fr__run, .fr .fr__lane:focus-within .fr__run { animation-play-state: paused; }
  .fr:not(.fr--moving) { --w: min(26vw, 460px); }
  .fr:not(.fr--moving) .fr__run { justify-content: center; }
  .fr__lane::after { content: ""; position: absolute; z-index: 2; inset-block: 0; inset-inline-start: 0; inline-size: 5.4vw; background: repeating-linear-gradient(90deg, #0a0f1c 0 1.7vw, #2b3448 1.7vw 1.8vw); box-shadow: 0 0 22px rgb(0 0 0 / 0.6); }
  .fr__lane--2::after { inset-inline: auto 0; }
}
@media (prefers-reduced-motion: reduce) { .fr .fr__photo img { transition: none; } }
@media (prefers-reduced-motion: reduce) and (min-width: 900px) { .fr.fr .fr__lane .fr__run { animation: none; } .fr__lane { overflow-x: auto; } .fr__set--again { display: none; } }`,
    schema: { name: bi("سير الحقائب", "Baggage belt"), settings: [HEADING, ALL, linkSetting(), productsSetting(10), ...BUY_SETTINGS] },
  };
}

/** The packing list: a photo of what goes in, and a sheet of small things whose empty box adds each one to the cart. */
export function packingList(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="fl{% if s.image == blank %} fl--plain{% endif %}" dir="{{ shop.dir }}">${picture("image", "fl__scene", "(min-width: 900px) 42vw, 100vw", { alt: "image_alt" })}
<div class="fl__side">${H2}
<ul class="fl__sheet">{%- for p in s.items limit: 10 -%}<li class="fl__row"${MO.item}>${buy("fl__add", { bare: true, icon: PLUS })}<a class="fl__link" href="{{ p.url }}"><span class="fl__photo">${photo("96px")}</span><span class="fl__name">{{ p.title }}</span></a>${amount("fl__price")}</li>{%- endfor -%}</ul>
${signLink("fl__all")}</div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.fl { position: relative; box-sizing: border-box; display: grid; background: ${SUN}; color: ${INK}; }
.fl * { box-sizing: border-box; }
.fl__scene { inline-size: 100%; object-fit: cover; }
.fl__side { display: grid; align-content: center; justify-items: start; gap: clamp(16px, 1.8vw, 30px); min-inline-size: 0; }
${H2_CSS("fl", "clamp(44px, 6.6vw, 118px)", "clamp(42px, 5.6vw, 98px)")}
.fl__sheet { inline-size: 100%; margin: 0; padding: clamp(6px, 1vw, 18px) clamp(14px, 1.8vw, 32px); border-radius: 18px; background: #fff; list-style: none; box-shadow: 10px 10px 0 ${mix(INK, 14)}; }
.fl__row { display: flex; align-items: center; gap: 12px; min-block-size: 76px; border-block-start: 2px dashed ${mix(INK, 26)}; }
.fl__row:first-child { border-block-start: 0; }
${ADD_CSS("fl__add", "#fff", BRAND, BRAND, ON_BRAND)}
.fl .fl__add:not(.is-sold) { border: 3px solid ${INK}; border-radius: 10px; }
.fl__link { display: flex; flex: 1; align-items: center; gap: 12px; min-inline-size: 0; min-block-size: 64px; text-decoration: none; }
.fl__photo { flex: none; inline-size: clamp(58px, 4.8vw, 82px); aspect-ratio: 1; }
.fl__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; }
.fl__name { font-weight: 600; font-size: clamp(16px, 1.35vw, 21px); line-height: 1.35; }
.fl__link:hover .fl__name { color: ${BRAND}; }
${AMOUNT_CSS("fl__price", "clamp(24px, 2vw, 34px)")}
.fl .fl__price { flex-direction: column; align-items: flex-end; }
${SIGN_CSS("fl__all", INK, SUN)}
@media (max-width: 899px) { .fl__scene { aspect-ratio: 1.15; } .fl__side { padding: 24px ${PAD} 38px; } }
@media (min-width: 900px) {
  .fl { grid-template-columns: minmax(0, 42fr) minmax(0, 58fr); }
  .fl--plain { grid-template-columns: minmax(0, 1fr); }
  .fl__scene { position: absolute; inset-block: 0; inset-inline-start: 0; inline-size: 42%; block-size: 100%; }
  .fl__side { grid-column: 2; padding: clamp(40px, 4.4vw, 84px) clamp(30px, 4vw, 80px); }
  .fl--plain .fl__side { grid-column: 1; padding-inline: ${GUTTER}; }
  .fl__sheet { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: clamp(24px, 2.6vw, 50px); }
  .fl__row:nth-child(2) { border-block-start: 0; }
}`,
    schema: {
      name: bi("قائمة تجهيز الحقيبة", "Packing list"),
      settings: [
        HEADING, ALL, linkSetting(),
        photoSetting("image", "صورة محتويات الحقيبة", "Photo of what goes in the bag"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(8, { category: 5 }),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** Two trips as two tall boarding passes: the trip's photo, a perforation, and its bags. */
export function twoPasses(): KitSection {
  const pass = (n: number) => `{%- if s.items_${n}.size > 0 -%}<div class="ft__pass ft__pass--${n}"${MO.media}><div class="ft__view">${picture(`image_${n}`, "ft__scene", "(min-width: 900px) 48vw, 100vw", { alt: `image_${n}_alt` })}
{%- if s.title_${n} != blank -%}<h2 data-setting="title_${n}">{{ s.title_${n} }}</h2>{%- endif -%}</div>
<ul class="ft__list" data-sf-rail>{%- for p in s.items_${n} limit: 3 -%}<li class="ft__card"><a class="ft__link" href="{{ p.url }}"><span class="ft__photo">${photo("(min-width: 900px) 14vw, 40vw")}</span><span class="ft__name">{{ p.title }}</span></a><span class="ft__foot">${amount("ft__price")}${buy("ft__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul>
<span class="ft__bars" aria-hidden="true"></span></div>{%- endif -%}`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items_1.size > 0 or s.items_2.size > 0 -%}
<section class="ft" dir="{{ shop.dir }}" ${SKY}>${pass(1)}${pass(2)}</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.ft { --hole: clamp(16px, 1.7vw, 28px); --drop: clamp(30px, 4vw, 72px); box-sizing: border-box; display: grid; gap: clamp(20px, 2.4vw, 44px); padding: clamp(28px, 4vw, 74px) ${GUTTER}; background: linear-gradient(var(--sky) 0 50%, ${mix("var(--sky)", 62, "#fff")} 0 78%, ${SHELF} 0); color: ${INK}; }
.ft * { box-sizing: border-box; }
.ft__pass { position: relative; display: flex; flex-direction: column; overflow: hidden; min-inline-size: 0; max-inline-size: 760px; border-radius: 26px; background: #fff; }
.ft__view { position: relative; isolation: isolate; overflow: hidden; aspect-ratio: 1.02; background: ${SHELF}; }
.ft__scene { position: absolute; z-index: -1; inset: 0; inline-size: 100%; block-size: 100%; object-fit: cover; object-position: 50% 100%; }
.ft h2 { max-inline-size: 8.4em; padding: clamp(18px, 2vw, 34px) clamp(18px, 2.2vw, 38px); color: inherit; font-size: clamp(44px, 5.6vw, 98px); font-weight: 800; line-height: 1.24; }
.ft[dir="ltr"] h2 { line-height: 1.06; }
.ft__list { position: relative; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); flex: 1; margin: 0; padding: clamp(14px, 1.4vw, 24px) 8px 6px; border-block-start: 4px dashed ${mix(INK, 40)}; list-style: none; }
.ft__list::before, .ft__list::after { content: ""; position: absolute; z-index: 2; inset-block-start: calc(var(--hole) * -1 - 2px); inline-size: calc(var(--hole) * 2); aspect-ratio: 1; border-radius: 50%; background: ${mix("var(--sky)", 62, "#fff")}; }
.ft__list::before { inset-inline-start: calc(var(--hole) * -1); }
.ft__list::after { inset-inline-end: calc(var(--hole) * -1); }
.ft__card { display: flex; flex-direction: column; justify-content: space-between; gap: 8px; min-inline-size: 0; padding-inline: clamp(6px, 0.8vw, 14px); }
.ft__card + .ft__card { border-inline-start: 2px solid ${mix(INK, 14)}; }
.ft__link { display: block; text-decoration: none; }
.ft__photo { display: block; aspect-ratio: 1; }
.ft__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.4s ease; }
.ft__link:hover img { transform: translateY(-6px) rotate(-3deg); }
.ft__name { display: block; margin-block-start: 6px; font-weight: 600; font-size: clamp(15px, 1.2vw, 19px); line-height: 1.35; }
.ft__foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px; }
${AMOUNT_CSS("ft__price", "clamp(25px, 2.1vw, 38px)")}
${ADD_CSS("ft__add", INK, "#fff", BRAND, ON_BRAND)}
.ft__pass--2 .ft__add:not(.is-sold) { background: ${SUN}; color: ${INK}; }
.ft__bars { block-size: 40px; margin: 14px clamp(14px, 1.6vw, 28px) clamp(16px, 1.6vw, 28px); background: ${BARS}; }
@media (max-width: 899px) {
  .ft__list { overflow-x: auto; grid-template-columns: none; grid-auto-flow: column; grid-auto-columns: 44%; scrollbar-width: none; scroll-snap-type: x mandatory; }
  .ft__list::-webkit-scrollbar { display: none; }
  .ft__list::before, .ft__list::after { content: none; }
  .ft__card { scroll-snap-align: start; }
  .ft__view { aspect-ratio: 1.08; }
  .ft .ft__foot { flex-wrap: nowrap; }
  .ft .ft__price { flex-direction: column; }
}
@media (min-width: 900px) {
  .ft { grid-template-columns: repeat(2, minmax(0, 1fr)); justify-items: center; }
  .ft__pass { inline-size: 100%; }
  .ft__pass:only-child { grid-column: 1 / -1; }
  .ft__pass--2:not(:only-child) { margin-block: var(--drop) calc(var(--drop) * -0.4); }
}
@media (prefers-reduced-motion: reduce) { .ft__photo img { transition: none; } }`,
    schema: {
      name: bi("بطاقتا صعود لرحلتين", "Two trips, two boarding passes"),
      settings: [
        ...([1, 2] as const).flatMap((n) => [
          T(`title_${n}`, `عنوان البطاقة ${n}`, `Pass ${n} heading`),
          photoSetting(`image_${n}`, `صورة البطاقة ${n} (أعلاها فارغ)`, `Pass ${n} photo (empty at the top)`),
          T(`image_${n}_alt`, `وصف الصورة ${n}`, `Photo ${n} description`),
          productsSetting(3, { id: `items_${n}`, ...(n === 1 ? { category: 1, offset: 4 } : { category: 4, offset: 3 }), label: [`منتجات البطاقة ${n}`, `Pass ${n} products`] }),
        ]),
        SKY_SETTING,
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** Bags seen through a row of plane windows; the shade lifts from the one pointed at. */
export function planeWindows(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="fw" dir="{{ shop.dir }}">
<div class="fw__head">${H2}${signLink("fw__all")}</div>
<ul class="fw__list" data-sf-rail>{%- for p in s.items -%}<li class="fw__item"${MO.item}><a class="fw__link" href="{{ p.url }}"><span class="fw__frame"><span class="fw__pane">${photo("(min-width: 900px) 19vw, 58vw")}<span class="fw__shade" aria-hidden="true"></span></span></span><span class="fw__name">{{ p.title }}</span></a><span class="fw__foot">${amount("fw__price")}${buy("fw__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.fw { --wall: ${mix("var(--sf-paper)", 46, "#fff")}; box-sizing: border-box; overflow: hidden; background: linear-gradient(var(--wall) 0 calc(100% - 26px), ${BRAND} 0 calc(100% - 12px), ${SUN} 0); color: ${INK}; padding-block: clamp(34px, 4vw, 70px) clamp(60px, 6vw, 104px); }
.fw * { box-sizing: border-box; }
.fw__head { ${HEAD_ROW} margin-block-end: clamp(18px, 2.4vw, 40px); padding-inline: ${GUTTER}; }
${H2_CSS("fw")}
${SIGN_CSS("fw__all", BRAND, ON_BRAND)}
.fw__list { ${RAIL} gap: 16px; margin: 0; padding: 0 ${GUTTER}; list-style: none; scroll-padding-inline: ${PAD}; }
.fw__list::-webkit-scrollbar { display: none; }
.fw__item { display: flex; flex: 0 0 60%; flex-direction: column; min-inline-size: 0; scroll-snap-align: start; }
.fw__link { display: block; flex: 1; text-decoration: none; }
.fw__frame { display: block; padding: 7.5%; border-radius: 46% / 32%; background: #fff; box-shadow: inset 0 0 0 2px ${mix(INK, 12)}, inset 0 12px 20px ${mix(INK, 16)}, 0 2px 0 #fff; }
.fw__pane { position: relative; isolation: isolate; display: grid; place-items: center; overflow: hidden; aspect-ratio: 0.7; border: 5px solid ${mix(INK, 32, "#fff")}; border-radius: 44% / 31%; background: linear-gradient(#fff 0 80%, ${mix(BRAND, 26, "#fff")} 0 88%, ${mix(BRAND, 48, "#fff")} 0); }
.fw__pane img { inline-size: 100%; aspect-ratio: 1; margin-block-start: 12%; object-fit: contain; transition: transform 0.5s ease; }
.fw__shade { position: absolute; inset-inline: 0; inset-block-start: 0; block-size: 17%; border-block-end: 5px solid ${mix(INK, 34, "#fff")}; background: linear-gradient(90deg, transparent 38%, ${mix(INK, 40, "#fff")} 0 62%, transparent 0) 0 calc(100% - 9px) / 100% 6px no-repeat, ${mix(INK, 11, "#fff")}; transition: transform 0.5s cubic-bezier(0.2, 0.7, 0.2, 1); }
.fw__item:nth-child(even) .fw__shade { transform: translateY(-46%); }
.fw__item:hover .fw__shade { transform: translateY(-100%); }
.fw__item:hover .fw__pane img { transform: scale(1.06); }
.fw__name { display: block; margin-block-start: 14px; font-weight: 600; font-size: clamp(17px, 1.35vw, 21px); line-height: 1.35; text-align: center; }
.fw__foot { display: flex; align-items: center; justify-content: center; gap: 14px; margin-block-start: 8px; }
${AMOUNT_CSS("fw__price", "clamp(30px, 2.6vw, 46px)")}
${ADD_CSS("fw__add", INK, "#fff", BRAND, ON_BRAND)}
.fw .fw__add { border-radius: 50%; }
@media (min-width: 900px) { .fw__list { gap: clamp(16px, 1.8vw, 34px); overflow: visible; justify-content: center; } .fw__item { flex: 1 1 0; max-inline-size: 330px; } }
@media (prefers-reduced-motion: reduce) { .fw__shade, .fw__pane img { transition: none; } }`,
    schema: { name: bi("نوافذ الطائرة", "Plane windows"), settings: [HEADING, ALL, linkSetting(), productsSetting(5, { category: 3 }), ...BUY_SETTINGS] },
  };
}

/** Best sellers as luggage tags, each on its own strap. */
export function luggageTags(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="fg" dir="{{ shop.dir }}" ${SKY}>
<div class="fg__head">${H2}${signLink("fg__all")}</div>
<ul class="fg__list">{%- for p in s.items limit: 8 -%}<li class="fg__item"${MO.item}><span class="fg__strap" aria-hidden="true"></span><div class="fg__tag"><a class="fg__link" href="{{ p.url }}"><span class="fg__photo">${photo("(min-width: 900px) 21vw, 42vw")}</span><span class="fg__name">{{ p.title }}</span></a><span class="fg__foot">${amount("fg__price")}${buy("fg__add", { bare: true, icon: PLUS })}</span></div></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.fg { box-sizing: border-box; overflow: hidden; background: ${BRAND}; color: ${ON_BRAND}; padding: clamp(34px, 4vw, 70px) ${GUTTER} clamp(40px, 5vw, 90px); }
.fg * { box-sizing: border-box; }
.fg__head { ${HEAD_ROW} }
${H2_CSS("fg")}
${SIGN_CSS("fg__all")}
.fg__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 12px; margin: 0; padding: 0; list-style: none; }
.fg__item { --c: ${SUN}; position: relative; display: flex; flex-direction: column; padding-block-start: clamp(58px, 6vw, 104px); transform-origin: 50% 0; }
.fg__item:nth-child(4n + 2) { --c: var(--sky); }
.fg__item:nth-child(4n + 3) { --c: ${mix(SUN, 34, "#fff")}; }
.fg__item:nth-child(4n) { --c: ${SHELF}; }
.fg__item:hover .fg__tag { translate: 0 6px; }
.fg__strap { position: absolute; z-index: 1; inset-block-start: clamp(12px, 1.4vw, 24px); inset-inline-start: calc(50% - clamp(13px, 1.3vw, 22px)); inline-size: clamp(26px, 2.6vw, 44px); block-size: clamp(68px, 6.6vw, 116px); border: clamp(6px, 0.6vw, 10px) solid #fff; border-radius: 999px; }
.fg__tag { --cut: clamp(26px, 3.4vw, 58px); position: relative; display: flex; flex: 1; flex-direction: column; justify-content: space-between; padding: clamp(40px, 3.8vw, 66px) clamp(9px, 1vw, 18px) clamp(9px, 1vw, 18px); border-end-start-radius: 20px; border-end-end-radius: 20px; background: radial-gradient(circle clamp(10px, 0.9vw, 15px) at 50% clamp(20px, 1.9vw, 33px), ${BRAND} 97%, transparent), var(--c); color: ${INK}; clip-path: polygon(var(--cut) 0, calc(100% - var(--cut)) 0, 100% var(--cut), 100% 100%, 0 100%, 0 var(--cut)); transition: translate 0.3s ease; }
.fg__link { display: block; text-decoration: none; }
.fg__photo { display: block; overflow: hidden; aspect-ratio: 1; border-radius: 12px; background: #fff; }
.fg__photo img { inline-size: 100%; block-size: 100%; padding: 3%; object-fit: contain; }
.fg__name { display: block; padding: 10px 4px 6px; font-weight: 600; font-size: clamp(16px, 1.35vw, 21px); line-height: 1.35; }
.fg__foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px; padding-inline-start: 4px; }
${AMOUNT_CSS("fg__price", "clamp(29px, 3.1vw, 56px)")}
${ADD_CSS("fg__add", INK, "#fff", "#fff", INK)}
.fg__head a:focus-visible { outline-color: ${SUN}; }
@media (max-width: 899px) { .fg .fg__foot { flex-wrap: nowrap; } .fg .fg__price { flex-direction: column; } }
@media (min-width: 900px) { .fg__list { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0 clamp(16px, 1.8vw, 32px); } }
@media (prefers-reduced-motion: reduce) { .fg__tag { transition: none; } }`,
    schema: { name: bi("بطاقات الحقائب", "Luggage tags"), settings: [HEADING, ALL, linkSetting(), productsSetting(8, { source: "best-sellers" }), SKY_SETTING, ...BUY_SETTINGS] },
  };
}

/** The newsletter on a wide luggage tag in front of the airport window. */
export function tagNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl.nl--banner { --cut: clamp(34px, 6vw, 110px); position: relative; isolation: isolate; overflow: hidden; background: ${SHELF}; }
.nl.nl--banner .nl__inner { max-inline-size: none; padding: 0; }
.nl.nl--banner .nl__media { border-radius: 0; }
.nl.nl--banner .nl__card { align-items: stretch; gap: 20px; background: radial-gradient(circle at var(--hx) var(--hy), ${INK} 13px, #fff 14px 24px, transparent 25px), ${SUN}; box-shadow: none; text-align: start; }
.nl.nl--banner .nl__copy { align-items: flex-start; text-align: start; }
.nl.nl--banner .nl__title { max-inline-size: 7em; font-size: clamp(46px, 5vw, 88px); font-weight: 800; line-height: 1.24; }
.nl.nl--banner[dir="ltr"] .nl__title { line-height: 1.06; }
.nl.nl--banner .nl__line { color: ${INK}; font-size: clamp(17px, 1.4vw, 22px); font-weight: 500; }
.nl.nl--banner .nl__form { inline-size: 100%; margin: 0; padding: clamp(16px, 1.6vw, 28px); border-radius: 14px; background: #fff; }
@media (max-width: 899px) {
  .nl.nl--banner .nl__media { aspect-ratio: 1.3; }
  .nl.nl--banner .nl__media img { object-position: 78% 50%; }
  .nl.nl--banner .nl__card { --hx: 50%; --hy: 40px; position: relative; margin: -90px 14px 26px; padding: 76px 18px 18px; clip-path: polygon(var(--cut) 0, calc(100% - var(--cut)) 0, 100% var(--cut), 100% 100%, 0 100%, 0 var(--cut)); }
}
@media (min-width: 900px) {
  .nl.nl--banner.nl--has-media .nl__inner { place-items: end start; min-block-size: clamp(540px, 52vw, 940px); }
  .nl.nl--banner[dir="rtl"] .nl__media img { transform: scaleX(-1); }
  .nl.nl--banner.nl--has-media .nl__media { z-index: -1; inset: 0; border-radius: 0; }
  .nl.nl--banner .nl__card { --hx: clamp(48px, 4.4vw, 80px); --hy: 50%; display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); align-items: center; gap: clamp(24px, 3vw, 56px); padding: clamp(28px, 2.8vw, 50px); padding-inline-start: clamp(96px, 8.6vw, 156px); }
  .nl.nl--banner.nl--has-media .nl__card { inline-size: min(68vw, 1160px); margin: 0 4vw clamp(36px, 4vw, 72px); border-radius: 0; }
  .nl.nl--banner[dir="ltr"] .nl__card { clip-path: polygon(var(--cut) 0, 100% 0, 100% 100%, var(--cut) 100%, 0 calc(100% - var(--cut)), 0 var(--cut)); }
  .nl.nl--banner[dir="rtl"] .nl__card { --hx: calc(100% - clamp(48px, 4.4vw, 80px)); clip-path: polygon(0 0, calc(100% - var(--cut)) 0, 100% var(--cut), 100% calc(100% - var(--cut)), calc(100% - var(--cut)) 100%, 0 100%); }
}`,
  };
}

/** The kit header with the airport's plane sign before the name and the airline's stripes under it. */
export function signHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    markup: markedBrand(base.markup),
    css: `${base.css}
.hb.hb--paper { --hb-bg: #fff; }
.hb .hb__note { color: ${SUN}; font-size: 15px; }
.hb .hb__shell::after { content: ""; display: block; block-size: 12px; background: linear-gradient(${BRAND} 0 6px, ${SUN} 0); }
.hb .hb__brand { position: relative; gap: 10px; justify-self: start; }
.hb .hb__brand--mark::before { content: ""; flex: none; inline-size: clamp(42px, 3.6vw, 52px); aspect-ratio: 1; border-radius: 10px; background: ${SUN}; }
.hb .hb__brand--mark::after { content: ""; position: absolute; inset-inline-start: clamp(6px, 0.5vw, 7px); inline-size: clamp(30px, 2.6vw, 38px); aspect-ratio: 1; background: ${INK}; clip-path: polygon(98% 50%, 90% 57%, 62% 57%, 40% 92%, 30% 92%, 42% 57%, 20% 57%, 12% 68%, 4% 68%, 10% 50%, 4% 32%, 12% 32%, 20% 43%, 42% 43%, 30% 8%, 40% 8%, 62% 43%, 90% 43%); transform: rotate(-32deg); }
.hb[dir="rtl"] .hb__brand--mark::after { transform: scaleX(-1) rotate(-32deg); }
.hb .hb__name { font-size: clamp(28px, 2.7vw, 42px); }
.hb .hb__icon, .hb summary, .hb .hb__link { border-radius: 10px; }
.hb .hb__link:hover { background: ${SUN}; }
.hb .hb__cart { background: ${INK}; color: #fff; }
.hb .hb__cart:hover { background: ${BRAND}; }
@media (min-width: 960px) and (max-width: 1239px) { .hb .hb__nav { flex-wrap: nowrap; } .hb .hb__link { padding-inline: 7px; font-size: 15px; } }`,
  };
}

/** The kit footer as the sunset sky over a runway: flat stripes on top, the store's name in ink, threshold bars at the end. */
export function skyFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb.fb--shelf { --fb-bg: ${TANGERINE}; --fb-ink: ${INK}; }
.fb.fb::before { content: ""; display: block; block-size: clamp(48px, 6vw, 104px); background: linear-gradient(${BRAND} 0 25%, ${SUN} 0 50%, ${SHELF} 0 75%, ${mix(SHELF, 50, TANGERINE)} 0); }
.fb .fb__h { font-size: 24px; font-weight: 800; }
.fb .fb__about { font-size: 20px; font-weight: 500; }
.fb .fb__big { margin-block: clamp(10px, 1vw, 20px) 0; color: ${INK}; font-size: clamp(130px, 31vw, 520px); font-weight: 800; line-height: 1.35; }
.fb[dir="ltr"] .fb__big { font-size: clamp(110px, 27vw, 460px); line-height: 1.1; }
.fb .fb__base { position: relative; margin-block-start: 20px; padding-block-start: clamp(64px, 7vw, 110px); border-block-start: 0; }
.fb .fb__base::before { content: ""; position: absolute; inset-block-start: 0; inset-inline: 0; block-size: clamp(44px, 5vw, 84px); background: repeating-linear-gradient(90deg, #fff 0 clamp(14px, 2vw, 32px), transparent 0 clamp(26px, 3.6vw, 58px)); }`,
  };
}
