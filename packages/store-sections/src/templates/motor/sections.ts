/**
 * Motor's own sections: a custom-bike garage. A motorcycle parked in front of
 * the wall's racing stripes with parts pinned to it, categories as the rollers
 * of a drive chain, a tool board where each product hangs inside its own
 * painted outline (the signature), helmets on racing stripes, parts in hexagon
 * nuts, a riding kit laid out from helmet to boots and a tool chest. Every
 * list is the store's own; an empty one draws nothing. Logical CSS, no script.
 * No React here.
 */
import {
  BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, GUTTER, linkSetting, MO, moWords, PAD, photo, photoSetting, picture, PLUS,
  productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

const INK = "var(--sf-ink)";
const PAPER = "var(--sf-paper)";
const GREEN = "var(--sf-brand)";
const ON_GREEN = "var(--sf-brand-ink)";
const COPPER = "var(--sf-sun)";
const SHELF = "var(--sf-shelf)";
/** The garage wall's enamel, a colour of the section (`style` on its tag). */
const JADE_SETTING = { id: "jade", type: "color", label: bi("لون الحائط", "Wall colour"), default: "#86bfa5" };
const JADE_VAR = `style="--jade: {{ s.jade }}"`;
const STEEL = "linear-gradient(180deg, #f7f8f5, #aab3ad 45%, #7e8a84 55%, #dfe4e0)";
/** A pointy-top hexagon: the head of a bolt. */
const HEX = "polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)";
/** The three racing stripes as one background, across (`180deg`) or down (`90deg`) the box. */
const STRIPES = (turn: string, a = GREEN, b = PAPER, c = COPPER) =>
  `linear-gradient(${turn}, ${a} 0 30%, transparent 0 35%, ${b} 0 65%, transparent 0 70%, ${c} 0)`;

/** The amount in the heading face, the currency small beside it. */
const amount = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const AMOUNT_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1; }
.${cls} b { font-family: var(--sf-font-heading); font-size: ${size}; font-weight: 400; line-height: 1.1; }
.${cls} small { font-size: 13px; font-weight: 600; }
.${cls} s { font-size: 15px; font-weight: 500; }`;

/** The add button is a bolt head: it is screwed a sixth of a turn when pointed at. */
const ADD_CSS = (cls: string, face: string = GREEN, ink: string = ON_GREEN) => `
.${cls} { position: relative; display: grid; flex: none; place-items: center; inline-size: 52px; block-size: 58px; color: ${ink}; text-decoration: none; }
.${cls}:not(.is-sold)::before { content: ""; position: absolute; inset: 0; background: ${face}; clip-path: ${HEX}; transition: rotate 0.35s cubic-bezier(0.3, 1.4, 0.6, 1); }
.${cls} svg { position: relative; inline-size: 24px; block-size: 24px; stroke-width: 3.4; }
.${cls}:hover::before { rotate: 60deg; }
.${cls}.is-sold { inline-size: auto; block-size: auto; min-block-size: 44px; color: inherit; font-size: 13px; font-weight: 600; }`;
const ADD = (cls: string) => buy(cls, { bare: true, icon: PLUS });

const HEADING = T("heading", "العنوان", "Heading");
const ALL = T("button", "نص رابط عرض الكل", "View-all text", ["كل المنتجات", "All products"]);
const H2 = `{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}`;
/** Fuel-tank letters: a painted line runs round them. */
const TANK = (line: string, size: string) => `-webkit-text-stroke: ${size} ${line}; paint-order: stroke fill;`;
const H2_CSS = (cls: string, color: string, line: string, size = "clamp(52px, 8vw, 142px)", sizeEn = "clamp(46px, 6.8vw, 120px)") => `
.${cls} h2 { color: ${color}; font-size: ${size}; font-weight: 400; line-height: 1.14; ${TANK(line, "0.1em")} }
.${cls}[dir="ltr"] h2 { font-size: ${sizeEn}; line-height: 1; }`;
/** The view-all link and the hero's button: a tank panel with three stripes at its end. */
const tankLink = (cls: string) => `{%- if s.button != blank and s.link != blank -%}<a class="${cls}" href="{{ s.link }}" data-setting="button"><span>{{ s.button }}</span></a>{%- endif -%}`;
const TANK_CSS = (cls: string, bg = INK, ink = "#fff", stripes = STRIPES("90deg", COPPER, "#fff", "var(--jade, #86bfa5)")) => `
.${cls} { position: relative; display: inline-flex; flex: none; align-items: center; overflow: hidden; min-block-size: 56px; padding-block: 6px; padding-inline: 24px 74px; border-radius: 12px; background: ${bg}; color: ${ink}; font-size: 18px; font-weight: 700; line-height: 1.3; text-decoration: none; }
.${cls}::after { content: ""; position: absolute; inset-block: -4px; inset-inline-end: 16px; inline-size: 38px; background: ${stripes}; transform: skewX(-16deg); transition: inset-inline-end 0.25s ease; }
.${cls}:hover::after { inset-inline-end: 24px; }`;
/** A section's top line: heading at the start, link at the end. */
const HEAD_CSS = (cls: string) => `.${cls} { position: relative; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px 30px; padding-inline: ${GUTTER}; }`;

/**
 * A product cut out of its white packshot on any colour, with a line painted
 * round it. The first copy of the photo becomes the product's silhouette
 * (white on black, grown by the blur) and is screened onto the wall; the
 * second is multiplied into it. The box must not be a stacking context: the
 * list that holds it is one (`isolation: isolate`) and carries the wall's
 * colour, so no reveal or transform may sit between the two.
 */
const painted = (cls: string, sizes: string) => `<span class="${cls}">{%- if p.featured_image -%}<img class="${cls}-line" src="{{ p.featured_image | image_url }}" alt="" aria-hidden="true" loading="lazy" decoding="async" sizes="${sizes}">{%- endif -%}${photo(sizes)}</span>`;
const PAINT = (grow: string) => `grayscale(1) brightness(0.518) contrast(60) blur(${grow}) brightness(0.53) contrast(40) invert(1)`;
const PAINTED_CSS = (cls: string, grow: string) => `
.${cls} { position: relative; display: block; aspect-ratio: 1; }
.${cls} img { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; object-fit: contain; mix-blend-mode: multiply; }
.${cls} .${cls}-line { filter: ${PAINT(grow)}; mix-blend-mode: screen; clip-path: inset(5px); }`;

/**
 * The parked bike. The heading runs behind the handlebar: its first word
 * stands before it, the rest over the tank. The bike faces the reading start
 * in both languages, and featured parts are pinned to it.
 */
export function parkedHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}{%- assign ws = s.heading | split: " " -%}
<section class="mh{% if ws.size < 2 or s.heading.size > 26 %} mh--plain{% endif %}" dir="{{ shop.dir }}" ${JADE_VAR} aria-label="${tr("الرئيسية", "Hero")}">
<svg class="mh__stripes" viewBox="0 0 1000 330" aria-hidden="true"><path class="mh__s1" d="M1100 40H560C490 40 480 196 410 196H-100"/><path class="mh__s2" d="M1100 88H590C520 88 510 244 440 244H-100"/><path class="mh__s3" d="M1100 136H620C550 136 540 292 470 292H-100"/></svg>
<div class="mh__in">
<h1 class="mh__title" data-setting="heading"${MO.head}>{%- for w in ws -%}{%- if forloop.first -%}<span class="mh__a">{{ w }}</span> <span class="mh__b">{%- else -%}{{ w }}{% unless forloop.last %} {% endunless %}{%- endif -%}{%- endfor -%}{%- if ws.size > 0 -%}</span>{%- endif -%}</h1>
<div class="mh__stage">${picture("image", "mh__bike", "(min-width: 900px) 78vw, 122vw", { eager: true, alt: "image_alt" })}
{%- if s.items.size > 0 -%}<ul class="mh__pins">{%- for p in s.items limit: 3 -%}<li class="mh__pin"><a class="mh__link" href="{{ p.url }}"><span class="mh__photo">${photo("(min-width: 900px) 11vw, 24vw", { eager: true })}</span><span class="mh__name">{{ p.title }}</span>${amount("mh__price")}</a>${ADD("mh__add")}</li>{%- endfor -%}</ul>{%- endif -%}</div>
<div class="mh__say">${tankLink("mh__btn")}{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}</div>
</div>
</section>`,
    css: `${BASE_CSS}
.mh { --u: min(1vw, 17.6px); position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: linear-gradient(0deg, ${PAPER} 0 var(--floor), ${GREEN} 0 calc(var(--floor) + 8px), transparent 0), var(--jade); color: ${INK}; }
.mh * { box-sizing: border-box; }
.mh__in { position: relative; max-inline-size: calc(var(--u) * 100); margin-inline: auto; }
.mh__stripes { position: absolute; z-index: -1; overflow: visible; inset-inline: 0; inline-size: 100%; }
[dir="rtl"] .mh__stripes { transform: scaleX(-1); }
.mh__stripes path { fill: none; stroke-width: 44; }
.mh__s1 { stroke: ${GREEN}; }
.mh__s2 { stroke: ${PAPER}; }
.mh__s3 { stroke: ${COPPER}; }
.mh__title { font-weight: 400; line-height: 1.14; ${TANK(PAPER, "0.09em")} }
.mh__stage { position: relative; }
.mh__bike { inline-size: 100%; max-inline-size: none; block-size: auto; filter: drop-shadow(0 8px 5px rgb(10 20 15 / 0.35)); }
[dir="ltr"] .mh__bike { transform: scaleX(-1); }
.mh__pins { margin: 0; padding: 0; list-style: none; }
.mh__pin { position: relative; border: 3px solid ${INK}; border-radius: 16px; background: #fff; }
.mh__link { display: grid; text-decoration: none; }
.mh__photo { display: block; aspect-ratio: 1; }
.mh__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; }
.mh__name { font-weight: 600; line-height: 1.3; }
${AMOUNT_CSS("mh__price", "calc(var(--u) * 2.7)")}
.mh .mh__price { color: ${GREEN}; }
${ADD_CSS("mh__add")}
${TANK_CSS("mh__btn", GREEN, ON_GREEN)}
.mh__say p { font-weight: 600; }
@media (max-width: 899px) {
  .mh { --floor: 220px; }
  .mh__title { padding: 6px 18px 0; font-size: calc(var(--u) * 21); line-height: 1.12; }
  .mh[dir="ltr"] .mh__title { font-size: calc(var(--u) * 19); line-height: 1; padding-block-start: 14px; }
  .mh--plain .mh__title { font-size: calc(var(--u) * 13); }
  .mh__stripes { inset-block-start: calc(var(--u) * 50); block-size: calc(var(--u) * 48); }
  .mh__stage { margin-block-start: calc(var(--u) * -4); margin-inline-start: calc(var(--u) * 2); inline-size: calc(var(--u) * 122); }
  .mh__pins { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; inline-size: calc(var(--u) * 96 - 8px); margin-block-start: -14px; margin-inline-start: calc(var(--u) * -2 + 12px); }
  .mh__pin { padding: 6px 8px; }
  .mh__pin:nth-child(3) { display: none; }
  .mh__link { grid-template-columns: 60px minmax(0, 1fr); column-gap: 6px; align-items: center; }
  .mh__name { font-size: 14px; }
  .mh .mh__price { grid-column: 1 / -1; padding-inline-end: 44px; }
  .mh .mh__price b { font-size: 28px; }
  .mh .mh__add { position: absolute; inset-block-end: -10px; inset-inline-end: 4px; inline-size: 46px; block-size: 52px; }
  .mh__say { display: grid; gap: 10px; padding: 18px 12px 18px; }
  .mh .mh__btn { min-block-size: 60px; font-size: 20px; }
  .mh__say p { font-size: 15px; }
}
@media (min-width: 900px) {
  .mh { --floor: calc(var(--u) * 8.6); }
  .mh__in { block-size: calc(var(--u) * 56); }
  .mh__title { position: relative; block-size: calc(var(--u) * 14); font-size: calc(var(--u) * 11.4); }
  .mh__a, .mh__b { position: absolute; inset-block-start: calc(var(--u) * 0.4); white-space: nowrap; }
  .mh__a { inset-inline-start: calc(var(--u) * 4); }
  .mh__b { inset-inline-start: calc(var(--u) * 35); }
  .mh[dir="ltr"] .mh__title { font-size: calc(var(--u) * 10.4); }
  .mh[dir="ltr"] .mh__a, .mh[dir="ltr"] .mh__b { inset-block-start: calc(var(--u) * 1.4); }
  .mh--plain .mh__title { display: grid; align-content: center; padding-inline: calc(var(--u) * 4); }
  .mh.mh--plain .mh__title { font-size: calc(var(--u) * 5.2); line-height: 1.15; }
  .mh.mh--plain .mh__title span { position: static; display: inline; white-space: normal; }
  .mh__stripes { inset-block-start: calc(var(--u) * 15); block-size: calc(var(--u) * 32); }
  .mh__stage { position: absolute; inset-block-end: calc(var(--u) * 6.4); inset-inline-start: calc(var(--u) * 11); inline-size: calc(var(--u) * 80); }
  .mh__pin { position: absolute; display: flex; flex-direction: column; inline-size: calc(var(--u) * 13.6); padding: calc(var(--u) * 0.6); }
  .mh__pin::before, .mh__pin::after { content: ""; position: absolute; background: ${INK}; }
  .mh__pin::before { block-size: 3px; }
  .mh__pin::after { inline-size: 16px; block-size: 16px; border: 4px solid #fff; border-radius: 50%; background: ${COPPER}; box-shadow: 0 0 0 3px ${INK}; }
  .mh__name { font-size: max(12px, calc(var(--u) * 1.02)); min-block-size: 2.6em; }
  .mh__photo { inline-size: 72%; margin-inline: auto; }
  .mh .mh__price { padding-block: 2px 14px; }
  .mh .mh__add { position: absolute; inset-block-end: -34px; inset-inline-end: 8px; }
  .mh__pin:nth-child(1) { inset-block-end: calc(var(--u) * -4.4); inset-inline-end: calc(var(--u) * 23.6); inline-size: calc(var(--u) * 27); padding-inline-end: 70px; }
  .mh__pin:nth-child(1) .mh__link { grid-template-columns: calc(var(--u) * 8.4) minmax(0, 1fr); align-items: center; column-gap: calc(var(--u) * 0.8); }
  .mh__pin:nth-child(1) .mh__photo { grid-row: span 2; inline-size: 100%; }
  .mh__pin:nth-child(1) .mh__name { align-self: end; min-block-size: 0; font-size: max(13px, calc(var(--u) * 1.2)); }
  .mh__pin:nth-child(1) .mh__price { align-self: start; padding-block-end: 0; }
  .mh .mh__pin:nth-child(1) .mh__add { inset-block-end: calc(50% - 29px); }
  .mh__pin:nth-child(1)::before, .mh__pin:nth-child(1)::after { display: none; }
  .mh__pin:nth-child(2) { inset-block-start: calc(var(--u) * 19); inset-inline-end: calc(var(--u) * -6.4); }
  .mh__pin:nth-child(2)::before { inset-block-start: 62%; inset-inline-start: calc(var(--u) * -6.6); inline-size: calc(var(--u) * 6.6); }
  .mh__pin:nth-child(2)::after { inset-block-start: calc(62% - 7px); inset-inline-start: calc(var(--u) * -7); }
  .mh__pin:nth-child(3) { inset-block-start: calc(var(--u) * 3.6); inset-inline-start: calc(var(--u) * -8.6); }
  .mh__pin:nth-child(3)::before { inset-block-start: 26%; inset-inline-start: 100%; inline-size: calc(var(--u) * 9); }
  .mh__pin:nth-child(3)::after { inset-block-start: calc(26% - 7px); inset-inline-start: calc(100% + var(--u) * 8.4); }
  .mh__say { position: absolute; inset-block-end: 0; inset-inline: calc(var(--u) * 4); display: flex; align-items: center; justify-content: space-between; gap: 24px; block-size: calc(var(--u) * 6.4); }
  .mh .mh__btn { min-block-size: clamp(56px, 4.6vw, 74px); padding-inline: 30px 84px; font-size: clamp(18px, 1.6vw, 25px); }
  .mh__say p { max-inline-size: calc(var(--u) * 25); font-size: clamp(15px, 1.35vw, 22px); line-height: 1.45; }
}`,
    schema: {
      name: bi("هيرو الدراجة أمام الخطوط", "Hero, the parked bike"),
      settings: [
        T("heading", "العنوان (الكلمة الأولى تقف قبل المقود)", "Heading (its first word stands before the handlebar)", ["قطع غيار وخوذ", "Parts and helmets"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "صورة دراجة نارية من الجانب متجهة إلى اليمين (بخلفية شفافة)", "Side photo of a motorcycle facing right (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(3, { source: "featured", label: ["قطع مثبتة على الدراجة", "Parts pinned to the bike"] }),
        JADE_SETTING,
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** Categories are the rollers of a drive chain that runs from edge to edge. */
export function chainLinks(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="mc" dir="{{ shop.dir }}">
<div class="mc__head">${H2}${tankLink("mc__all")}</div>
<ul class="mc__list" data-sf-rail>{%- for c in s.categories -%}<li class="mc__item"><a class="mc__link" href="{{ c.url }}"><span class="mc__ring"><span class="mc__photo">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 17vw, 52vw">{%- endif -%}</span></span><b class="mc__name">{{ c.title }}</b></a></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.mc { box-sizing: border-box; overflow: hidden; background: ${COPPER}; color: ${INK}; padding-block: clamp(34px, 3.6vw, 64px) clamp(34px, 3.6vw, 64px); }
.mc * { box-sizing: border-box; }
${HEAD_CSS("mc__head")}
${H2_CSS("mc", INK, PAPER, undefined, "clamp(46px, 6.1vw, 108px)")}
${TANK_CSS("mc__all")}
.mc__list { --d: min(15.4vw, 280px); display: flex; margin: 0; padding: clamp(22px, 2.6vw, 44px) 0 0; list-style: none; }
.mc__item { --link: ${INK}; position: relative; flex: 1 1 0; min-inline-size: 0; }
.mc__item:nth-child(even) { --link: ${GREEN}; }
/* One link: a plate from the middle of a roller to the middle of the next, waisted in between. */
.mc__item::before, .mc__item:first-child::after { content: ""; position: absolute; inset-block-start: calc(var(--d) * 0.27); inset-inline-start: 50%; inline-size: 100%; block-size: calc(var(--d) * 0.46); background: radial-gradient(ellipse 34% 26% at 50% 0, ${COPPER} 98%, transparent), radial-gradient(ellipse 34% 26% at 50% 100%, ${COPPER} 98%, transparent), var(--link); }
.mc__item:first-child::after { --link: ${GREEN}; inset-inline-start: -50%; }
.mc__link { position: relative; z-index: 1; display: grid; justify-items: center; gap: clamp(10px, 1.2vw, 20px); text-decoration: none; }
.mc__ring { display: block; inline-size: var(--d); aspect-ratio: 1; padding: calc(var(--d) * 0.05); border-radius: 50%; background: var(--link); box-shadow: 0 0 0 5px ${COPPER}; }
.mc__photo { display: grid; place-items: center; overflow: hidden; block-size: 100%; border: calc(var(--d) * 0.03) solid ${PAPER}; border-radius: 50%; background: #fff; box-shadow: 0 0 0 2px ${COPPER}; }
.mc__photo img { inline-size: 74%; block-size: 74%; object-fit: contain; transition: transform 0.4s ease; }
.mc__link:hover img { transform: scale(1.1); }
.mc__name { font-family: var(--sf-font-heading); font-size: clamp(27px, 3vw, 54px); font-weight: 400; line-height: 1.2; text-align: center; }
@media (max-width: 899px) {
  .mc__list { --d: 40vw; ${RAIL} }
  .mc__list::-webkit-scrollbar { display: none; }
  .mc__item { flex: 0 0 47vw; scroll-snap-align: start; }
  .mc__item:last-child::before { inline-size: 50%; }
}
@media (prefers-reduced-motion: reduce) { .mc__photo img { transition: none; } }`,
    schema: { name: bi("سلسلة الأقسام", "Drive chain of categories"), settings: [HEADING, ALL, linkSetting(), categoriesSetting(5)] },
  };
}

/** The pegboard: holes every 34px in the enamel. */
const PEGBOARD = `radial-gradient(circle, rgb(0 0 0 / 0.42) 3.4px, transparent 4px) 0 0 / 34px 34px, ${GREEN}`;

/** The shadow board (the signature): products hang on a pegboard, each inside the outline painted for it. */
export function shadowBoard(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="mb{% if s.items.size < 12 %} mb--few{% endif %}" dir="{{ shop.dir }}">
<div class="mb__head">${H2}${tankLink("mb__all")}</div>
<ul class="mb__list">{%- for p in s.items -%}<li class="mb__item"><a class="mb__link" href="{{ p.url }}"><i class="mb__peg" aria-hidden="true"></i>${painted("mb__photo", "(min-width: 900px) 34vw, 88vw")}</a>
<div class="mb__label"><a class="mb__name" href="{{ p.url }}">{{ p.title }}</a><span class="mb__foot">${amount("mb__price")}${ADD("mb__add")}</span></div></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.mb { box-sizing: border-box; overflow: hidden; background: ${PEGBOARD}; color: ${INK}; padding-block: clamp(34px, 4vw, 72px) clamp(44px, 5vw, 90px); }
.mb * { box-sizing: border-box; }
${HEAD_CSS("mb__head")}
${H2_CSS("mb", COPPER, INK, "clamp(48px, 7.6vw, 134px)")}
${TANK_CSS("mb__all", PAPER, INK, STRIPES("90deg", GREEN, INK, COPPER))}
/* The list carries the wall itself: the outlines are screened onto it. */
.mb__list { isolation: isolate; display: grid; grid-auto-flow: dense; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 26px 12px; margin: clamp(14px, 1.6vw, 28px) 0 0; padding: 0 14px; background: ${PEGBOARD}; list-style: none; }
.mb__item { display: flex; flex-direction: column; min-inline-size: 0; }
.mb__link { position: relative; display: block; flex: 1; text-decoration: none; }
.mb__peg { position: absolute; inset-block-start: -2px; inset-inline-start: calc(50% - 13px); inline-size: 26px; block-size: 13px; border-radius: 99px; background: ${STEEL}; }
${PAINTED_CSS("mb__photo", "4px")}
.mb__photo { inline-size: 100%; }
.mb__photo img:not(.mb__photo-line) { transition: transform 0.4s cubic-bezier(0.3, 1.4, 0.6, 1); }
.mb__link:hover .mb__photo img:not(.mb__photo-line) { transform: rotate(-3deg); }
.mb__label { position: relative; display: flex; flex-direction: column; justify-content: space-between; min-block-size: 116px; padding: 8px 12px 12px; border-radius: 12px; background: ${PAPER}; box-shadow: inset 0 0 0 3px ${PAPER}, inset 0 0 0 5px ${GREEN}; }
.mb__name { display: flex; align-items: center; min-block-size: 44px; padding-inline: 4px; font-size: clamp(16px, 1.25vw, 21px); font-weight: 600; line-height: 1.35; text-decoration: none; }
.mb__name:hover { text-decoration: underline; }
.mb__foot { display: flex; align-items: center; justify-content: space-between; gap: 4px; padding-inline-start: 4px; }
${AMOUNT_CSS("mb__price", "clamp(30px, 3vw, 50px)")}
${ADD_CSS("mb__add", COPPER, INK)}
.mb__item:first-child .mb__name { font-family: var(--sf-font-heading); font-size: clamp(28px, 3vw, 52px); font-weight: 400; line-height: 1.2; }
.mb__item:first-child .mb__price b { font-size: clamp(44px, 5.4vw, 92px); }
.mb__item:first-child .mb__price { color: ${GREEN}; }
@media (max-width: 899px) { .mb__item:first-child { grid-column: 1 / -1; } .mb__item:first-child .mb__photo { inline-size: 82%; margin-inline: auto; } .mb__item:nth-child(12) { display: none; } .mb__item:not(:first-child) .mb__price { flex-direction: column; align-items: flex-start; } }
@media (min-width: 900px) {
  .mb__list { grid-template-columns: repeat(5, minmax(0, 1fr)); gap: clamp(24px, 2.6vw, 44px) clamp(12px, 1.4vw, 24px); padding-inline: ${GUTTER}; }
  .mb--few .mb__list { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .mb__photo .mb__photo-line { filter: ${PAINT("5.5px")}; }
  .mb__item:first-child { grid-area: span 2 / span 2; }
  .mb__item:first-child .mb__photo { inline-size: min(100%, 38vw); margin-inline: auto; }
}
@media (prefers-reduced-motion: reduce) { .mb__photo img { transition: none; } }`,
    schema: { name: bi("لوحة الورشة", "Shadow board"), settings: [HEADING, ALL, linkSetting(), productsSetting(12), ...BUY_SETTINGS] },
  };
}

/** Helmets stand in front of the racing stripes painted along the wall. */
export function helmetStripes(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="ms" dir="{{ shop.dir }}" ${JADE_VAR}>
<div class="ms__head">${H2}${tankLink("ms__all")}</div>
<ul class="ms__list">{%- for p in s.items limit: 4 -%}<li class="ms__item"><a class="ms__link" href="{{ p.url }}">${painted("ms__photo", "(min-width: 900px) 24vw, 48vw")}<span class="ms__name">{{ p.title }}</span></a><span class="ms__foot">${amount("ms__price")}${ADD("ms__add")}</span></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.ms { box-sizing: border-box; overflow: hidden; background: ${PAPER}; color: ${INK}; padding-block: clamp(34px, 4vw, 72px) clamp(34px, 3.6vw, 64px); }
.ms * { box-sizing: border-box; }
${HEAD_CSS("ms__head")}
${H2_CSS("ms", GREEN, "#fff")}
${TANK_CSS("ms__all", GREEN, ON_GREEN)}
.ms__list { --w: 50vw; isolation: isolate; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: clamp(8px, 1vw, 16px) 0 0; padding: 0; background: ${PAPER}; list-style: none; }
.ms__item { position: relative; display: flex; flex-direction: column; min-inline-size: 0; padding-block-end: 18px; }
.ms__item::before { content: ""; position: absolute; z-index: -1; inset-inline: 0; inset-block-start: calc(var(--w) * 0.22); block-size: calc(var(--w) * 0.6); background: ${STRIPES("180deg", "var(--jade)", GREEN, COPPER)}; }
.ms__link { display: block; flex: 1; text-decoration: none; }
${PAINTED_CSS("ms__photo", "3px")}
.ms__photo { inline-size: 94%; margin-inline: auto; }
.ms__photo img:not(.ms__photo-line) { transition: transform 0.4s ease; }
.ms__name { display: block; padding: 6px 14px 0; font-family: var(--sf-font-heading); font-size: clamp(23px, 2.4vw, 42px); line-height: 1.2; }
.ms__foot { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 4px 14px 0; }
${AMOUNT_CSS("ms__price", "clamp(34px, 4.6vw, 80px)")}
.ms .ms__price { color: ${GREEN}; }
${ADD_CSS("ms__add", INK, "#fff")}
@media (max-width: 899px) { .ms .ms__price { flex-direction: column; align-items: flex-start; } .ms__item:last-child:nth-child(odd) { grid-column: 1 / -1; } .ms__item:last-child:nth-child(odd) .ms__photo { inline-size: 50vw; } }
@media (min-width: 900px) {
  .ms__list { --w: calc((100vw - ${PAD} * 2) / 4); grid-template-columns: repeat(4, minmax(0, 1fr)); padding-inline: ${PAD}; }
  .ms__item:first-child::before { inset-inline-start: -50vw; }
  .ms__item:last-child::before { inset-inline-end: -100vw; }
  .ms__name, .ms__foot { padding-inline: clamp(12px, 1.6vw, 28px); }
  .ms .ms__add { inline-size: 64px; block-size: 72px; }
}
@media (prefers-reduced-motion: reduce) { .ms__photo img { transition: none; } }`,
    schema: { name: bi("خوذ على خطوط السباق", "Helmets on racing stripes"), settings: [HEADING, ALL, linkSetting(), productsSetting(4, { category: 1 }), JADE_SETTING, ...BUY_SETTINGS] },
  };
}

/** Parts in the faces of hexagon nuts: a honeycomb on a computer, a list with a nut per row on a phone. */
export function hexNuts(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="mx" dir="{{ shop.dir }}" ${JADE_VAR}><div class="mx__in">
<div class="mx__head">${H2}${tankLink("mx__all")}</div>
<ul class="mx__list">{%- for p in s.items limit: 7 -%}<li class="mx__item"><a class="mx__link" href="{{ p.url }}"><span class="mx__nut"><span class="mx__photo">${photo("(min-width: 900px) 12vw, 26vw")}</span></span><span class="mx__name">{{ p.title }}</span></a>${amount("mx__price")}${ADD("mx__add")}</li>{%- endfor -%}</ul>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.mx { box-sizing: border-box; overflow: hidden; background: ${INK}; color: ${INK}; padding-block: clamp(38px, 4vw, 72px) clamp(40px, 5vw, 90px); }
.mx * { box-sizing: border-box; }
${H2_CSS("mx", "var(--jade)", GREEN, "clamp(54px, 6.6vw, 116px)", "clamp(48px, 6vw, 106px)")}
${TANK_CSS("mx__all", COPPER, INK, STRIPES("90deg", INK, "#fff", GREEN))}
.mx__head { display: flex; flex-wrap: wrap; align-items: center; gap: 16px 30px; }
.mx__list { margin: 0; padding: 0; list-style: none; }
.mx__item { --ring: ${COPPER}; }
.mx__item:nth-child(3n + 2) { --ring: var(--jade); }
.mx__item:nth-child(3n) { --ring: ${PAPER}; }
.mx__link { text-decoration: none; }
.mx__photo { display: block; }
.mx__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.4s ease; }
.mx__link:hover img { transform: rotate(-8deg) scale(1.06); }
.mx__name { font-weight: 600; line-height: 1.3; }
${AMOUNT_CSS("mx__price", "clamp(32px, 2.9vw, 52px)")}
${ADD_CSS("mx__add")}
.mx a:focus-visible { outline-color: ${COPPER}; }
@media (max-width: 899px) {
  .mx__in { padding-inline: 18px; }
  .mx__list { margin-block-start: 20px; }
  .mx__item { display: grid; grid-template-columns: 112px minmax(0, 1fr) auto; align-items: center; column-gap: 14px; margin-block-start: 8px; color: ${PAPER}; }
  .mx__link { display: contents; }
  .mx__nut { display: grid; grid-row: 1 / 3; place-items: center; inline-size: 112px; block-size: 128px; background: var(--ring); clip-path: ${HEX}; }
  .mx__photo { display: grid; place-items: center; inline-size: 100px; block-size: 114px; padding: 13px; background: #fff; clip-path: ${HEX}; }
  .mx__name { grid-column: 2; grid-row: 1; align-self: end; font-size: 18px; }
  .mx .mx__price { grid-column: 2; grid-row: 2; align-self: start; color: ${COPPER}; }
  .mx .mx__add { grid-column: 3; grid-row: 1 / 3; color: ${INK}; }
  .mx .mx__add::before { background: ${COPPER}; }
}
@media (min-width: 900px) {
  /* Nine half-columns: a row of the heading and three nuts, then a row of four, half a nut further. */
  .mx__in { --w: min((100vw - ${PAD} * 2) / 4.56, 380px); position: relative; inline-size: calc(var(--w) * 4.5); margin-inline: auto; }
  .mx__list { display: grid; grid-template-columns: repeat(9, calc(var(--w) / 2)); grid-auto-rows: calc(var(--w) * 0.866); padding-block-end: calc(var(--w) * 0.289); }
  .mx__head { position: absolute; z-index: 1; inset-block-start: calc(var(--w) * -0.1); inset-inline-start: 0; flex-direction: column; flex-wrap: nowrap; align-items: flex-start; justify-content: center; inline-size: calc(var(--w) * 1.5); block-size: var(--w); }
  .mx__item { position: relative; isolation: isolate; grid-column: span 2; display: flex; flex-direction: column; align-items: center; block-size: calc(var(--w) * 1.1547); padding: calc(var(--w) * 0.19) calc(var(--w) * 0.1) 0; text-align: center; }
  .mx__item:nth-child(1) { grid-column: 4 / span 2; }
  .mx__item:nth-child(4) { grid-column: 1 / span 2; }
  .mx__item::before, .mx__item::after { content: ""; position: absolute; z-index: -1; clip-path: ${HEX}; }
  .mx__item::before { inset: 5px; background: var(--ring); }
  .mx__item::after { inset: calc(var(--w) * 0.055); background: #fff; }
  .mx__link { display: grid; justify-items: center; }
  .mx__photo { inline-size: calc(var(--w) * 0.42); aspect-ratio: 1; }
  .mx__name { display: grid; place-items: center; min-block-size: 2.6em; font-size: clamp(14px, 1.2vw, 20px); }
  .mx .mx__price { color: ${GREEN}; }
  .mx .mx__add { position: absolute; inset-block-end: calc(var(--w) * -0.02); inline-size: clamp(48px, 4vw, 66px); block-size: clamp(54px, 4.5vw, 74px); }
}
@media (prefers-reduced-motion: reduce) { .mx__photo img { transition: none; } }`,
    schema: { name: bi("قطع غيار في صواميل", "Parts in hexagon nuts"), settings: [HEADING, ALL, linkSetting(), productsSetting(7, { category: 3 }), JADE_SETTING, ...BUY_SETTINGS] },
  };
}

/** A riding kit laid out on the garage floor in wearing order: helmet, jacket, and what goes beside them. */
export function ridingKit(): KitSection {
  const card = `<a class="mk__link" href="{{ p.url }}">${painted("mk__photo", "(min-width: 900px) 34vw, 80vw")}</a><div class="mk__tag"><a class="mk__name" href="{{ p.url }}">{{ p.title }}</a>${amount("mk__price")}${ADD("mk__add")}</div>`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="mk" dir="{{ shop.dir }}" ${JADE_VAR}>
<div class="mk__in"><div class="mk__head">${H2}${tankLink("mk__all")}</div>
{%- for p in s.heads limit: 1 -%}<div class="mk__item mk__item--head">${card}</div>{%- endfor -%}
{%- for p in s.items limit: 4 -%}<div class="mk__item mk__item--{{ forloop.index }}">${card}</div>{%- endfor -%}
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.mk { box-sizing: border-box; overflow: hidden; background: ${SHELF}; color: ${INK}; }
.mk * { box-sizing: border-box; }
${H2_CSS("mk", INK, "#fff", "clamp(50px, 7.5vw, 132px)", "clamp(46px, 6.4vw, 112px)")}
${TANK_CSS("mk__all", GREEN, ON_GREEN)}
.mk__in { position: relative; isolation: isolate; display: grid; max-inline-size: var(--sf-max-width); margin-inline: auto; background: ${SHELF}; }
.mk__in::before { content: ""; position: absolute; z-index: -1; inset-block: 0; background: ${STRIPES("90deg", GREEN, "#fff", COPPER)}; }
.mk__head { display: grid; justify-items: start; gap: 18px; }
.mk__item { min-inline-size: 0; }
.mk__link { display: block; }
${PAINTED_CSS("mk__photo", "3px")}
.mk__photo img:not(.mk__photo-line) { transition: transform 0.4s ease; }
.mk__tag { position: relative; z-index: 1; display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 0 8px; padding: 6px 12px 10px; padding-inline-start: 16px; border-radius: 12px; background: #fff; box-shadow: inset 0 0 0 3px #fff, inset 0 0 0 5px ${INK}; }
.mk__name { display: flex; align-items: center; min-block-size: 44px; font-size: clamp(16px, 1.3vw, 21px); font-weight: 600; line-height: 1.3; text-decoration: none; }
.mk__name:hover { text-decoration: underline; }
${AMOUNT_CSS("mk__price", "clamp(30px, 3.2vw, 54px)")}
.mk .mk__price { color: ${GREEN}; }
${ADD_CSS("mk__add", COPPER, INK)}
.mk .mk__add { grid-column: 2; grid-row: 1 / 3; }
@media (max-width: 899px) {
  .mk__in { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 12px; padding: 38px 14px 44px; }
  .mk__in::before { inset-block-start: 236px; inset-inline-start: calc(50% - 66px); inline-size: 132px; }
  .mk__head, .mk__item--head, .mk__item--2, .mk__item--4 { grid-column: 1 / -1; }
  .mk__item--1, .mk__item--3 { order: 1; }
  .mk__item--4 { order: 2; }
  .mk__item--head .mk__photo { inline-size: 62%; margin-inline: auto; margin-block-end: -10px; }
  .mk__item--2 .mk__photo { inline-size: 88%; margin-inline: auto; margin-block-end: -14px; }
  .mk__item--4 .mk__photo { inline-size: 70%; margin-inline: auto; margin-block-end: -10px; }
  .mk__item--1 .mk__tag, .mk__item--3 .mk__tag { align-content: space-between; min-block-size: 122px; padding: 10px; }
  .mk__item--1 .mk__name, .mk__item--3 .mk__name { grid-column: 1 / -1; padding-inline-start: 4px; }
  .mk__item--1 .mk__price, .mk__item--3 .mk__price { padding-inline-start: 4px; }
  .mk .mk__item--1 .mk__add, .mk .mk__item--3 .mk__add { grid-row: 2; }
}
@media (min-width: 900px) {
  .mk__in { grid-template-columns: minmax(0, 31fr) minmax(0, 38fr) minmax(0, 31fr); grid-template-rows: auto auto 1fr auto; column-gap: clamp(18px, 2.4vw, 44px); padding: clamp(40px, 4.4vw, 78px) ${PAD}; }
  .mk__in::before { inset-inline-start: calc(50% - 8.2vw); inline-size: 16.4vw; }
  .mk__head { grid-area: 1 / 1 / 3 / 2; align-content: start; }
  .mk__item--head { grid-area: 1 / 2 / 2 / 3; inline-size: 74%; margin-inline: auto; }
  .mk__item--2 { grid-area: 2 / 2 / 5 / 3; margin-block-start: clamp(20px, 2vw, 36px); }
  .mk__item--1 { grid-area: 1 / 3 / 3 / 4; }
  .mk__item--1:last-child { grid-area: 2 / 2 / 5 / 3; }
  .mk__item--3 { grid-area: 3 / 1 / 5 / 2; align-self: end; }
  .mk__item--4 { grid-area: 3 / 3 / 5 / 4; align-self: end; }
  .mk__item--head .mk__photo { margin-block-end: -4%; }
  .mk__item--2 .mk__photo { margin-block-end: -5%; }
}
@media (prefers-reduced-motion: reduce) { .mk__photo img { transition: none; } }`,
    schema: {
      name: bi("طقم القيادة من الخوذة إلى الحذاء", "Riding kit, helmet to boots"),
      settings: [
        HEADING, ALL, linkSetting(),
        productsSetting(1, { id: "heads", category: 1, offset: 3, label: ["القطعة العليا (خوذة)", "Top piece (a helmet)"] }),
        productsSetting(4, { category: 2 }),
        JADE_SETTING,
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** The tool chest: a photo of the workshop, and each product in an open enamel drawer. */
export function toolChest(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="mt{% if s.image == blank %} mt--plain{% endif %}" dir="{{ shop.dir }}" style="--enamel: {{ s.enamel }}">${picture("image", "mt__scene", "(min-width: 900px) 42vw, 100vw", { alt: "image_alt" })}
<div class="mt__side"><div class="mt__head">${H2}${tankLink("mt__all")}</div>
<ul class="mt__list">{%- for p in s.items limit: 6 -%}<li class="mt__item"><a class="mt__link" href="{{ p.url }}"><span class="mt__photo">${photo("(min-width: 900px) 15vw, 42vw")}</span></a><div class="mt__front"><a class="mt__name" href="{{ p.url }}">{{ p.title }}</a><span class="mt__foot">${amount("mt__price")}${ADD("mt__add")}</span></div></li>{%- endfor -%}</ul></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.mt { box-sizing: border-box; display: grid; overflow: hidden; background: var(--enamel); color: #fff; }
.mt * { box-sizing: border-box; }
.mt__scene { inline-size: 100%; object-fit: cover; }
.mt__side { min-inline-size: 0; }
.mt__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px 24px; }
${H2_CSS("mt", PAPER, INK, "clamp(46px, 5.4vw, 96px)", "clamp(44px, 5vw, 88px)")}
${TANK_CSS("mt__all")}
.mt__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin: clamp(18px, 2vw, 34px) 0 0; padding: 0; list-style: none; }
.mt__item { display: flex; flex-direction: column; min-inline-size: 0; }
.mt__link { display: block; margin-inline: 8px; padding: 8px; border: 4px solid ${INK}; border-block-end: 0; border-radius: 8px 8px 0 0; background: #fff; }
.mt__photo { display: block; aspect-ratio: 1.2; }
.mt__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.4s ease; }
.mt__link:hover img { transform: translateY(-5px); }
.mt__front { position: relative; display: flex; flex: 1; flex-direction: column; justify-content: space-between; padding: 25px 12px 8px; border-radius: 6px 6px 12px 12px; background: linear-gradient(180deg, rgb(255 255 255 / 0.2), transparent 16%), color-mix(in srgb, var(--enamel) 72%, #000); box-shadow: 0 6px 0 rgb(0 0 0 / 0.28); }
.mt__front::before { content: ""; position: absolute; inset-block-start: 9px; inset-inline: 14%; block-size: 12px; border-radius: 99px; background: ${STEEL}; box-shadow: 0 4px 4px rgb(0 0 0 / 0.35); }
.mt__name { display: flex; align-items: center; min-block-size: 44px; font-size: clamp(16px, 1.25vw, 21px); font-weight: 600; line-height: 1.3; text-decoration: none; }
.mt__name:hover { text-decoration: underline; }
.mt__foot { display: flex; align-items: center; justify-content: space-between; gap: 4px; }
${AMOUNT_CSS("mt__price", "clamp(31px, 3vw, 50px)")}
${ADD_CSS("mt__add", COPPER, INK)}
.mt a:focus-visible { outline-color: ${COPPER}; }
@media (max-width: 899px) { .mt .mt__price { flex-direction: column; align-items: flex-start; } .mt__scene { aspect-ratio: 1.05; object-position: 60% 62%; } .mt__side { padding: 26px 14px 44px; } }
@media (min-width: 900px) {
  .mt { grid-template-columns: minmax(0, 40fr) minmax(0, 60fr); }
  .mt--plain { grid-template-columns: minmax(0, 1fr); }
  .mt__scene { block-size: 0; min-block-size: 100%; object-position: 70% 50%; }
  .mt__side { padding: clamp(38px, 4vw, 72px) clamp(28px, 3vw, 54px); padding-inline-end: ${GUTTER}; }
  .mt__list { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: clamp(16px, 1.8vw, 30px) clamp(12px, 1.2vw, 20px); }
}
@media (prefers-reduced-motion: reduce) { .mt__photo img { transition: none; } }`,
    schema: {
      name: bi("خزانة أدوات بأدراج", "Tool chest drawers"),
      settings: [
        HEADING, ALL, linkSetting(),
        photoSetting("image", "صورة الورشة", "Photo of the workshop"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(6, { category: 4 }),
        { id: "enamel", type: "color", label: bi("لون الأدراج", "Drawer colour"), default: "#a4311f" },
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** The newsletter on a bolted race plate in front of the helmet shelf. */
export function plateNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl.nl--banner { position: relative; isolation: isolate; overflow: hidden; background: ${STRIPES("180deg", GREEN, PAPER, COPPER)} 0 50% / 100% 46% no-repeat, #86bfa5; }
.nl.nl--banner .nl__inner { max-inline-size: none; padding: 0; }
.nl.nl--banner .nl__media { border-radius: 0; }
.nl.nl--banner .nl__card { position: relative; align-items: stretch; gap: 18px; padding: clamp(30px, 3vw, 54px) clamp(22px, 3.4vw, 60px); border: clamp(7px, 0.7vw, 12px) solid ${INK}; border-radius: clamp(34px, 5vw, 90px); background: #fff; text-align: start; }
.nl.nl--banner .nl__copy { align-items: flex-start; text-align: start; }
.nl.nl--banner .nl__title { max-inline-size: 7em; color: ${GREEN}; font-size: clamp(50px, 5.8vw, 104px); font-weight: 400; line-height: 1.14; }
.nl.nl--banner[dir="ltr"] .nl__title { font-size: clamp(46px, 5vw, 90px); line-height: 1; }
.nl.nl--banner .nl__line { color: ${INK}; font-size: clamp(17px, 1.4vw, 22px); font-weight: 500; }
.nl.nl--banner .nl__form { inline-size: 100%; margin: 0; }
@media (max-width: 899px) {
  .nl.nl--banner .nl__media { aspect-ratio: 1.1; }
  .nl.nl--banner .nl__media img { object-position: 60% 58%; }
  .nl.nl--banner .nl__card { margin: -54px 12px 30px; }
}
@media (min-width: 900px) {
  .nl.nl--banner.nl--has-media .nl__inner { place-items: center start; min-block-size: clamp(600px, 48vw, 900px); }
  .nl.nl--banner.nl--has-media .nl__media { z-index: -1; inset-block: 0; inset-inline: 56% 0; border-radius: 0; }
  .nl.nl--banner .nl__media img { object-position: 50% 78%; }
  .nl.nl--banner .nl__card { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); align-items: center; gap: clamp(24px, 3.4vw, 64px); }
  .nl.nl--banner.nl--has-media .nl__card { inline-size: min(64%, 1180px); margin-inline-start: ${PAD}; }
}`,
  };
}

/** The header: a bone strip over a thin trio of stripes, the name beside a round race plate. */
export function stripeHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    css: `${base.css}
.hb .hb__note { background: ${GREEN}; color: ${ON_GREEN}; }
.hb .hb__shell { padding-block-end: 13px; }
.hb .hb__shell::after { content: ""; position: absolute; inset-inline: 0; inset-block-end: 0; block-size: 13px; background: linear-gradient(180deg, ${GREEN} 0 5px, ${PAPER} 0 7px, ${COPPER} 0 11px, ${INK} 0); }
.hb .hb__brand { gap: 10px; justify-self: start; }
.hb .hb__brand::before { content: ""; flex: none; inline-size: 44px; aspect-ratio: 1; border: 4px solid ${INK}; border-radius: 50%; background: linear-gradient(115deg, transparent 32%, ${GREEN} 0 43%, transparent 0 46%, ${INK} 0 54%, transparent 0 57%, ${COPPER} 0 68%, transparent 0), #fff; }
.hb .hb__name { font-size: clamp(33px, 3vw, 48px); font-weight: 400; line-height: 1.2; }
.hb .hb__link, .hb .hb__icon, .hb summary { border-radius: 12px; }
.hb .hb__link { font-size: 17px; }
.hb .hb__cart { background: ${GREEN}; color: ${ON_GREEN}; }
.hb .hb__mcat { font-weight: 400; font-size: 25px; }
@media (min-width: 960px) and (max-width: 1239px) { .hb .hb__nav { flex-wrap: nowrap; } .hb .hb__link { padding-inline: 7px; font-size: 14px; } }`,
  };
}

/** The footer is the bike's fuel tank: racing green, the stripes over it and the name as its lettering. */
export function tankFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb.fb::before { content: ""; display: block; block-size: clamp(54px, 6vw, 104px); background: ${STRIPES("180deg", "#86bfa5", PAPER, COPPER)}, ${INK}; }
.fb .fb__h { color: ${COPPER}; font-size: 27px; font-weight: 400; }
.fb .fb__about { font-size: 20px; font-weight: 500; }
.fb .fb__name { color: ${COPPER}; font-size: clamp(42px, 3.8vw, 62px); font-weight: 400; }
.fb .fb__big { margin-block: clamp(14px, 2vw, 34px) clamp(10px, 1.4vw, 24px); color: ${COPPER}; font-size: clamp(130px, 33vw, 540px); font-weight: 400; line-height: 1.24; ${TANK(PAPER, "0.07em")} }
.fb[dir="ltr"] .fb__big { font-size: clamp(120px, 31vw, 520px); line-height: 1.1; }`,
  };
}
