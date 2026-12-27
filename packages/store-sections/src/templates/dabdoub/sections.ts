/**
 * Dabdoub's own sections: a sheet of paper dolls. A teddy bear lies in the
 * middle of a lagoon sheet with four pieces of clothing round it, each on
 * white paper with its fold-over tabs and dashed cutting line; two rails, tops
 * over trousers, snap to one column under the bear's face, so a swipe makes an
 * outfit (the signature); categories are a folded chain of paper bears; new
 * arrivals are printed on one perforated sheet; outerwear is a list beside the
 * bear in its raincoat; small things are stickers on a backing strip. Every
 * list is the store's own; an empty one draws nothing. Clothes always keep
 * white paper under them. Logical CSS, no script. No React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, GUTTER, linkSetting, markedBrand, mix, MO, moWords, PAD, photo, photoSetting,
  picture, PLUS, productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

const INK = "var(--sf-ink)";
const PAPER = "var(--sf-paper)";
const GRAPE = "var(--sf-brand)";
const ON_GRAPE = "var(--sf-brand-ink)";
const MELON = "var(--sf-sun)";
const LAGOON = "var(--sf-shelf)";
/** The stronger lagoon of the hero's sheet. */
const SHEET = "#3fcfc0";
const HEAD = "font-family: var(--sf-font-heading); font-weight: 700;";

const colour = (id: string, ar: string, en: string, value: string) => ({ id, type: "color", label: bi(ar, en), default: value });

// ── Paper ───────────────────────────────────────────────────────────────────

/**
 * A garment's paper in a 200-wide drawing: a plate from `x` 14 to 186 with two
 * fold-over tabs on its top edge. `o` grows it into the cutting line. `half`
 * is the upper or lower part of an outfit, open where the other one meets it.
 */
const plate = (h: number, o = 0, half?: "top" | "bottom"): string => {
  const [l, r, t, b, c] = [14 - o, 186 + o, 24 - o, h - 14 + o, 9 + o];
  const tab = (x: number) => `H${x - 18 - o}L${x - 13 - o} ${t - 15}H${x + 13 + o}L${x + 18 + o} ${t}`;
  const over = `V${t + c}A${c} ${c} 0 0 1 ${l + c} ${t}${tab(46)}${tab(154)}H${r - c}A${c} ${c} 0 0 1 ${r} ${t + c}`;
  const under = `V${b - c}A${c} ${c} 0 0 1 ${r - c} ${b}H${l + c}A${c} ${c} 0 0 1 ${l} ${b - c}`;
  if (half === "top") return `M${l} ${h}${over}V${h}`;
  if (half === "bottom") return `M${r} 0${under}V0`;
  return `M${l} ${b - c}${over}${under}Z`;
};
const FOLDS = `<path class="paper__fold" d="M28 25H64M136 25H172"/>`;
const PAPER_SHEET = (h: number, half?: "top" | "bottom") =>
  `<svg class="paper" viewBox="0 0 200 ${h}" aria-hidden="true"><path class="paper__cut" d="${plate(h, 7, half)}"/><path class="paper__sheet" d="${plate(h, 0, half)}"/>${half === "bottom" ? "" : FOLDS}</svg>`;
const PAPER_CSS = (line = INK) => `
.paper { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; overflow: visible; }
.paper__cut { fill: none; stroke: ${line}; stroke-width: 1.7; stroke-dasharray: 7 5; }
.paper__sheet { fill: #fff; stroke: #fff; stroke-width: 2; stroke-linejoin: round; }
.paper__fold { fill: none; stroke: ${mix(GRAPE, 55, "#fff")}; stroke-width: 1.4; stroke-dasharray: 3 3; }`;

/** Scissors as a line icon, their blades towards the reading direction's end (needs `SNIP_CSS`). */
const SNIP = `<svg class="snip" viewBox="0 0 34 24" aria-hidden="true"><path d="M10 8L32 18M10 16L32 6"/><circle cx="6.5" cy="6" r="4.5"/><circle cx="6.5" cy="18" r="4.5"/></svg>`;
const SNIP_CSS = `
.snip { flex: none; inline-size: 34px; block-size: 24px; fill: none; stroke: currentColor; stroke-width: 2.6; stroke-linecap: round; }
[dir="rtl"] .snip { transform: scaleX(-1); }`;

/** A paper bear with its arms out: the same outline in the chain, the footer and nowhere else. */
const BEAR = `<path d="M70 226L66 238M130 226L134 238" class="bear__limb"/><path d="M52 132L0 112M148 132L200 112" class="bear__limb"/><circle cx="58" cy="30" r="20"/><circle cx="142" cy="30" r="20"/><ellipse cx="100" cy="58" rx="56" ry="48"/><ellipse cx="100" cy="160" rx="70" ry="68"/>`;
const BEAR_FACE = `<circle class="bear__hole" cx="79" cy="52" r="5"/><circle class="bear__hole" cx="121" cy="52" r="5"/><ellipse class="bear__hole" cx="100" cy="66" rx="9" ry="6.5"/><path class="bear__smile" d="M86 77Q100 89 114 77"/>`;
const BEAR_CSS = `
.bear { display: block; inline-size: 100%; block-size: auto; overflow: visible; fill: var(--bear, #fff); }
.bear__limb { fill: none; stroke: var(--bear, #fff); stroke-width: 40; stroke-linecap: round; }
.bear__hole { fill: var(--hole); }
.bear__smile { fill: none; stroke: var(--hole); stroke-width: 4; stroke-linecap: round; }`;

// ── Words, prices and buttons ───────────────────────────────────────────────

/** The amount in the heading face, the currency small beside it. */
const cost = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const COST_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1.2; }
.${cls} b { ${HEAD} font-size: ${size}; line-height: 1.2; }
.${cls} small { font-size: 14px; font-weight: 500; }
.${cls} s { font-size: 14px; }`;

/** A button cut out of paper: its own dashed cutting line runs round it. */
const CUT_CSS = (cls: string, face = GRAPE, ink = ON_GRAPE, line = INK) => `
.${cls} { display: inline-flex; flex: none; align-items: center; justify-content: center; gap: 12px; min-block-size: 54px; margin: 7px; padding: 8px 28px; border-radius: 999px; outline: 2px dashed ${line}; outline-offset: 5px; background: ${face}; color: ${ink}; font-size: 18px; font-weight: 600; line-height: 1.35; text-align: center; text-decoration: none; transition: outline-offset 0.18s ease, scale 0.18s ease; }
.${cls}:hover { outline-offset: 8px; scale: 0.97; }
.${cls}:focus-visible { outline: 3px solid ${line}; outline-offset: 4px; }
.${cls} svg { flex: none; }`;
/** A name link reaches 44px without pushing its neighbours away. */
const TAP = "padding-block: 12px; margin-block: -12px;";
/** One link a product: its name, stretched over the whole card; the add button lies on top of it. */
const WHOLE_CSS = (card: string, name: string, add: string) => `
.${card} { position: relative; }
.${name}::after { content: ""; position: absolute; inset: 0; }
.${add} { z-index: 1; }`;
const ADD = (cls: string) => buy(cls, { bare: true, icon: PLUS });
/** The round add button. */
const DOT_CSS = (cls: string, face: string, ink: string) => `
.${cls} { display: grid; flex: none; place-items: center; inline-size: 48px; block-size: 48px; border-radius: 50%; background: ${face}; color: ${ink}; text-decoration: none; transition: rotate 0.25s ease, scale 0.25s ease; }
.${cls} svg { inline-size: 24px; block-size: 24px; stroke-width: 2.8; }
.${cls}:hover { rotate: 90deg; scale: 1.08; }
.${cls}.is-sold { inline-size: auto; block-size: auto; min-block-size: 32px; border-radius: 0; background: none; color: inherit; font-size: 13px; font-weight: 600; rotate: none; scale: none; }`;

const HEADING = T("heading", "العنوان", "Heading");
const ALL = T("button", "نص رابط عرض الكل", "View-all text");
const H2 = `{%- if s.heading != blank -%}<h2{% if s.heading.size > 24 %} class="long"{% endif %} data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}`;
const H2_CSS = (cls: string, color: string, size = "clamp(40px, 6.2vw, 100px)", long = "clamp(32px, 4.4vw, 68px)") => `
.${cls} h2 { color: ${color}; ${HEAD} font-size: ${size}; line-height: 1.3; text-wrap: balance; overflow-wrap: break-word; }
.${cls} h2.long { font-size: ${long}; }`;
const allLink = (cls: string) => `{%- if s.button != blank and s.link != blank -%}<a class="${cls}" href="{{ s.link }}"><span data-setting="button">{{ s.button }}</span>${ARROW}</a>{%- endif -%}`;

// ── The sheet ───────────────────────────────────────────────────────────────

/** The hero: the heading across the top of a sheet of paper dolls, the bear in the middle and four pieces of clothing round it. */
export function dollSheet(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}{%- assign n = s.items.size | at_most: 4 -%}
<section class="dh dh--{{ n }}{% if s.heading.size > 40 %} dh--l{% elsif s.heading.size > 27 %} dh--m{% endif %}{% if s.image == blank %} dh--bare{% endif %}" dir="{{ shop.dir }}" style="--sheet: {{ s.sheet }}; --n: {{ s.heading.size | at_least: 12 }}" aria-label="${tr("الرئيسية", "Hero")}">
<h1 class="dh__title" data-setting="heading"${MO.head}>{{ s.heading }}</h1>
<div class="dh__say">{%- if s.line != blank -%}<p data-setting="line">{{ s.line }}</p>{%- endif -%}<span class="dh__cut" aria-hidden="true">${picture("scissors", "dh__scissors", "(min-width: 900px) 9vw, 1px", { eager: true })}</span>${allLink("dh__btn")}</div>
{%- if n > 0 or s.image != blank -%}<div class="dh__stage">
{%- if n > 0 -%}<ul class="dh__wear">{%- for p in s.items limit: 4 -%}<li class="dh__item dh__item--{{ forloop.index }}"><a class="dh__link" href="{{ p.url }}">${PAPER_SHEET(256)}<span class="dh__pic">${photo("(min-width: 900px) 17vw, 30vw", { eager: true })}</span><b class="dh__name">{{ p.title }}</b>${cost("dh__cost")}</a></li>{%- endfor -%}</ul>{%- endif -%}
{%- if s.image -%}<div class="dh__bear">${picture("image", "dh__doll", "(min-width: 900px) 40vw, 56vw", { eager: true, alt: "image_alt" })}</div>{%- endif -%}
</div>{%- endif -%}
</section>`,
    css: `${BASE_CSS}
.dh { --u: min(1vw, 17px); position: relative; isolation: isolate; box-sizing: border-box; display: grid; overflow: hidden; background: radial-gradient(circle at 50% 62%, ${mix("var(--sheet)", 62, "#fff")}, var(--sheet) 56%); color: ${INK}; }
.dh *, .dh *::before, .dh *::after { box-sizing: border-box; }
.dh__title { color: ${GRAPE}; ${HEAD} text-align: center; text-wrap: balance; overflow-wrap: break-word; }
.dh__say p { font-weight: 500; text-wrap: balance; }
.dh__stage { position: relative; justify-self: center; }
.dh__wear { margin: 0; padding: 0; list-style: none; }
.dh__bear { position: absolute; inset-inline: 0; margin-inline: auto; pointer-events: none; filter: drop-shadow(0 6px 10px rgb(31 20 56 / 0.28)); }
.dh__doll { inline-size: 100%; block-size: 100%; object-fit: contain; }
.dh__item { position: absolute; inline-size: var(--p); rotate: var(--r); }
.dh__link { position: relative; display: block; aspect-ratio: 200 / 256; color: ${INK}; text-decoration: none; transition: rotate 0.25s ease, scale 0.25s ease; }
.dh__link:hover { rotate: calc(var(--r) * -1); scale: 1.05; }
.dh__pic { position: absolute; inset-inline: 8%; inset-block-start: 11%; aspect-ratio: 1; }
.dh__pic img { inline-size: 100%; block-size: 100%; object-fit: contain; }
.dh__name { position: absolute; inset-inline: 10%; inset-block-end: 16%; overflow: hidden; font-weight: 600; line-height: 1.4; text-align: center; text-overflow: ellipsis; white-space: nowrap; }
.dh__cost { position: absolute; inset-inline: 8%; inset-block-end: 7%; justify-content: center; }
${COST_CSS("dh__cost", "calc(var(--p) * 0.086)")}
.dh__cost { flex-wrap: nowrap; }
${PAPER_CSS()}
${CUT_CSS("dh__btn")}
${ARROW_CSS}
@media (max-width: 899px) {
  .dh { --p: 31vw; justify-items: center; padding-block: 18px 30px; }
  .dh__title { padding-inline: 14px; font-size: min(12.2vw, 88px); line-height: 1.28; }
  .dh--m .dh__title { font-size: min(10.6vw, 74px); }
  .dh--l .dh__title { font-size: min(8.2vw, 58px); }
  .dh__stage { order: 1; inline-size: 100%; block-size: 83vw; margin-block: 8px 12px; }
  .dh__bear { inset-block-start: 3vw; inline-size: 54vw; aspect-ratio: 0.948; }
  .dh__item--1 { inset-inline-start: 2vw; inset-block-start: 0; --r: -4deg; }
  .dh__item--2 { inset-inline-end: 2vw; inset-block-start: 1vw; --r: 5deg; }
  .dh__item--3 { inset-inline-start: 2.6vw; inset-block-start: 41vw; --r: 3deg; }
  .dh__item--4 { inset-inline-end: 2.4vw; inset-block-start: 42vw; --r: -4deg; }
  .dh--0 .dh__stage, .dh--1 .dh__stage, .dh--2 .dh__stage { block-size: 64vw; }
  .dh--1 .dh__item--1, .dh--2 .dh__item, .dh--3 .dh__item--2 { inset-block-start: 4vw; }
  .dh__name { display: none; }
  .dh__cost { inset-block-end: 10%; }
  .dh__cost b { font-size: 15px; }
  .dh__cost small, .dh__cost s { font-size: 12px; }
  .dh__say { order: 2; display: grid; justify-items: center; gap: 12px; inline-size: 100%; padding-inline: 16px; }
  .dh__say p { max-inline-size: 32ch; font-size: 17px; line-height: 1.6; text-align: center; }
  .dh__cut { display: none; }
  .dh__btn { inline-size: min(100% - 14px, 420px); }
}
@media (min-width: 900px) {
  .dh { --p: calc(var(--u) * 17.4); padding-block: calc(var(--u) * 1.4) calc(var(--u) * 2.4); }
  .dh__title { padding-inline: 4vw; font-size: clamp(56px, calc(91vw / var(--n) / 0.72), 150px); line-height: 1.34; }
  .dh--m .dh__title, .dh--l .dh__title { font-size: clamp(46px, 5vw, 84px); }
  .dh__say { display: flex; align-items: center; justify-content: space-between; gap: 22px; inline-size: 100%; max-inline-size: var(--sf-max-width); margin-inline: auto; padding: 4px ${PAD}; }
  .dh__say p { flex: 0 1 auto; max-inline-size: 34ch; font-size: clamp(18px, 1.5vw, 24px); }
  .dh__cut { position: relative; flex: 1 1 0; min-inline-size: 60px; block-size: 56px; }
  .dh__cut::before { content: ""; position: absolute; inset-inline: 0; inset-block-start: calc(50% - 1px); border-block-start: 3px dashed ${INK}; }
  .dh__scissors { position: absolute; inset-inline-end: 0; inset-block-start: 50%; inline-size: clamp(84px, 8.2vw, 136px); translate: 0 -50%; }
  [dir="rtl"] .dh__scissors { transform: scaleX(-1); }
  .dh__stage { inline-size: calc(var(--u) * 92); block-size: calc(var(--u) * 41); margin-block-start: calc(var(--u) * 0.6); }
  .dh__bear { inset-block-start: 0; inline-size: calc(var(--u) * 39); aspect-ratio: 0.948; }
  .dh__item--1 { inset-inline-start: calc(var(--u) * 12); inset-block-start: calc(var(--u) * -1); --r: -5deg; }
  .dh__item--2 { inset-inline-end: calc(var(--u) * 11.4); inset-block-start: calc(var(--u) * -0.6); --r: 6deg; }
  .dh__item--3 { inset-inline-start: calc(var(--u) * 0.6); inset-block-start: calc(var(--u) * 18.6); --r: 4deg; }
  .dh__item--4 { inset-inline-end: 0; inset-block-start: calc(var(--u) * 18.8); --r: -4deg; }
  .dh--1 .dh__item--1, .dh--2 .dh__item, .dh--3 .dh__item--2 { inset-block-start: calc(var(--u) * 9); }
  .dh--1 .dh__item, .dh--2 .dh__item, .dh--3 .dh__item--2 { margin-inline: calc(var(--u) * -6); }
  .dh__name { font-size: clamp(14px, calc(var(--u) * 1.12), 19px); }
}
@media (prefers-reduced-motion: no-preference) {
  .dh__item { animation: dh-lay 0.7s cubic-bezier(0.2, 0.9, 0.3, 1.2) backwards; }
  .dh__item--2 { animation-delay: 0.1s; }
  .dh__item--3 { animation-delay: 0.2s; }
  .dh__item--4 { animation-delay: 0.3s; }
  .dh__scissors { animation: dh-cut 1.8s cubic-bezier(0.3, 0, 0.2, 1) backwards; }
}
@keyframes dh-lay { from { opacity: 0; translate: 0 26px; rotate: 0deg; } }
@keyframes dh-cut { from { inset-inline-end: calc(100% - 90px); } }`,
    schema: {
      name: bi("الواجهة: دب وملابس للقص", "Hero: a bear and its cut-out clothes"),
      settings: [
        HEADING,
        T("line", "الوصف", "Line"),
        T("button", "نص الزر", "Button text"),
        linkSetting(),
        photoSetting("image", "صورة الوسط بخلفية شفافة", "Middle picture with a transparent background"),
        T("image_alt", "وصف الصورة", "Picture description"),
        photoSetting("scissors", "صورة المقص بخلفية شفافة", "Scissors with a transparent background"),
        { ...productsSetting(4, { label: ["الملابس حول الصورة (أول 4)", "Clothes round the picture (the first 4)"] }), default: { source: "all", sort: "price-desc", limit: 4 } },
        colour("sheet", "لون الورقة", "Sheet colour", SHEET),
      ],
    },
  };
}

// ── The dressing game ───────────────────────────────────────────────────────

/** One rail of the game. `id` is its product list, `h` its paper's height. */
const dressRail = (id: "tops" | "bottoms", half: "top" | "bottom", h: number) => `<div class="og__row og__row--${half}">
<div class="og__ghosts" aria-hidden="true">{%- for i in (1..4) -%}<svg viewBox="0 0 200 ${h}"><path d="${plate(h, 7, half)}"/>${
    half === "top"
      ? `<path d="M78 52Q100 74 122 52L148 60L180 108L158 122L146 104V172H54V104L42 122L20 108L52 60Z"/>`
      : `<path d="M62 14H138L148 156H110L100 62L90 156H52Z"/>`
  }</svg>{%- endfor -%}</div>
<ul class="og__rail" data-sf-rail>{%- for p in s.${id} -%}<li class="og__item"><div class="og__card"><span class="og__pic" aria-hidden="true">${PAPER_SHEET(h, half)}<span class="og__photo">${photo("(min-width: 900px) 22vw, 56vw")}</span></span><div class="og__tag"><a class="og__name" href="{{ p.url }}"><span>{{ p.title }}</span></a>${cost("og__cost")}${ADD("og__add")}</div></div></li>{%- endfor -%}</ul>
${half === "top" ? `{%- if s.doll -%}<span class="og__head" aria-hidden="true">${picture("doll", "og__face", "(min-width: 900px) 24vw, 60vw")}</span>{%- endif -%}` : ""}</div>`;

/** The signature: tops over trousers in two rails that snap to one column, under the bear's face. */
export function dressingGame(): KitSection {
  const [TOP, BOTTOM] = [186, 188];
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.tops.size > 0 or s.bottoms.size > 0 -%}
<section class="og{% if s.tops.size == 0 or s.bottoms.size == 0 %} og--one{% endif %}" dir="{{ shop.dir }}">
<div class="og__side">${H2}{%- if s.line != blank -%}<p class="og__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}${allLink("og__all")}</div>
<div class="og__table"><i class="og__spot" aria-hidden="true"></i>
{%- if s.tops.size > 0 -%}${dressRail("tops", "top", TOP)}{%- endif -%}
{%- if s.bottoms.size > 0 -%}${dressRail("bottoms", "bottom", BOTTOM)}{%- endif -%}
</div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.og { --p: 56vw; --tag: 27vw; --in: 14px; --unit: calc(var(--p) / 200); position: relative; box-sizing: border-box; background: ${PAPER}; color: ${INK}; }
.og *, .og *::before, .og *::after { box-sizing: border-box; }
.og__side { display: grid; justify-items: start; align-content: center; gap: 12px; padding: 34px 20px 40px; background: ${GRAPE}; color: ${ON_GRAPE}; }
${H2_CSS("og", "#fff", "clamp(42px, 4.6vw, 76px)", "clamp(32px, 3.4vw, 54px)")}
.og__line { max-inline-size: 30ch; font-size: clamp(17px, 1.5vw, 23px); font-weight: 500; }
${CUT_CSS("og__all", MELON, INK, "#fff")}
.og__table { position: relative; isolation: isolate; min-inline-size: 0; padding-block: calc(var(--unit) * 34) 34px; background: ${LAGOON}; }
/* The bear's place: every rail stops here. */
.og__spot { position: absolute; z-index: -1; inset-block: 0; inset-inline-start: 0; inline-size: calc(var(--in) + var(--p) + var(--tag)); background: ${mix(MELON, 62, "#fff")}; }
.og__row { position: relative; }
/* The two papers overlap by a hair, so no line shows between them. */
.og__row--bottom { margin-block-start: -1px; }
.og__rail { ${RAIL} margin: 0; padding: 0; padding-inline: var(--in) calc(100% - var(--in) - var(--p) - var(--tag)); scroll-padding-inline-start: var(--in); list-style: none; }
.og__rail::-webkit-scrollbar { display: none; }
.og__item { flex: none; inline-size: calc(var(--p) + var(--tag)); scroll-snap-align: start; }
${WHOLE_CSS("og__card", "og__name", "og__add")}
.og__card { display: grid; grid-template-columns: var(--p) minmax(0, 1fr); align-items: center; }
.og__pic { position: relative; display: block; overflow: hidden; }
.og__row--top .og__pic, .og__row--top .og__ghosts svg { aspect-ratio: 200 / ${TOP}; }
.og__row--bottom .og__pic, .og__row--bottom .og__ghosts svg { aspect-ratio: 200 / ${BOTTOM}; }
.og__photo { position: absolute; inset-inline: 8%; aspect-ratio: 1; transition: scale 0.25s ease; }
.og__row--top .og__photo { inset-block-start: calc(var(--unit) * 26); }
.og__row--bottom .og__photo { inset-block-start: calc(var(--unit) * -2); }
.og__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; }
.og__card:hover .og__photo { scale: 1.04; }
.og__tag { display: grid; justify-items: start; gap: 6px; padding-inline: 4px var(--in); }
.og__name { display: block; ${TAP} max-inline-size: 100%; font-size: 15px; font-weight: 600; line-height: 1.4; text-decoration: none; overflow-wrap: break-word; }
.og__name span { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 4; }
.og__name:hover { text-decoration: underline; }
${COST_CSS("og__cost", "clamp(19px, 1.6vw, 26px)")}
${DOT_CSS("og__add", GRAPE, ON_GRAPE)}
.og__add { position: relative; }
/* Clothes still to be coloured in: what shows where a rail has no more pieces. */
.og__ghosts { position: absolute; z-index: -1; inset-inline: var(--in) 0; display: flex; gap: var(--tag); overflow: hidden; }
.og__row--top .og__ghosts { inset-block-end: 0; }
.og__row--bottom .og__ghosts { inset-block-start: 0; }
.og__ghosts svg { flex: none; inline-size: var(--p); fill: none; stroke: ${mix(INK, 42)}; stroke-width: 1.7; stroke-dasharray: 7 5; }
/* The bear's face stays while the clothes slide under it. */
.og__head { position: absolute; z-index: 2; inset-block-end: calc(var(--unit) * ${TOP - 57}); inset-inline-start: calc(var(--in) + var(--unit) * 41); overflow: hidden; inline-size: calc(var(--unit) * 118); aspect-ratio: 1.9; border-end-start-radius: 50% 46%; border-end-end-radius: 50% 46%; pointer-events: none; }
.og__face { inline-size: 166.7%; max-inline-size: none; margin-inline: -33.35%; }
/* One row alone: its paper gets the missing edge. */
.og--one .og__table { display: grid; grid-template-columns: minmax(0, 1fr); align-content: center; }
.og--one .og__pic { overflow: visible; }
.og--one .og__pic::after { content: ""; position: absolute; inset-inline: calc(var(--unit) * 6.2); block-size: calc(var(--unit) * 8); border: calc(var(--unit) * 1.7) dashed ${INK}; }
.og--one .og__row--top .og__pic::after { inset-block-start: 100%; border-block-start: 0; }
.og--one .og__row--bottom .og__pic::after { inset-block-end: 100%; border-block-end: 0; }
.og--one .og__row--top .og__rail { padding-block-end: calc(var(--unit) * 10); }
.og--one .og__row--bottom .og__rail { padding-block-start: calc(var(--unit) * 10); }
.og--one .og__row--top .og__ghosts { inset-block: 0 auto; }
.og--one .og__row--bottom .og__ghosts { inset-block: auto 0; }
.og--one .og__head { inset-block-end: calc(var(--unit) * ${TOP - 47}); }
${PAPER_CSS()}
${ARROW_CSS}
@media (min-width: 900px) {
  .og { --p: clamp(168px, 20vw, 360px); --tag: clamp(112px, 10.2vw, 184px); --in: 20px; display: grid; grid-template-columns: minmax(0, 34fr) minmax(0, 66fr); }
  .og__side { gap: 24px; padding-block: 60px; padding-inline: max(${PAD}, calc((100vw - var(--sf-max-width)) / 2 + ${PAD})) clamp(20px, 2.4vw, 40px); }
  .og__table { padding-block: calc(var(--unit) * 36) calc(var(--unit) * 14); }
  .og__name { font-size: clamp(15px, 1.25vw, 20px); }
  .og__tag { gap: 10px; padding-inline-start: 8px; }
}
@media (min-width: 1700px) { .og { grid-template-columns: minmax(0, 39fr) minmax(0, 61fr); } .og h2 { font-size: 66px; } }
/* A mouse gets a bar to drag: over the tops, under the trousers, so nothing comes between them. */
@media (min-width: 900px) and (hover: hover) and (pointer: fine) {
  .og__rail { scrollbar-width: auto; scrollbar-color: ${GRAPE} ${mix(GRAPE, 16, "#fff")}; }
  .og__rail::-webkit-scrollbar { display: block; }
  .og__row--top .og__rail, .og__row--top .og__card { transform: scaleY(-1); }
  .og--one .og__row--top .og__rail, .og--one .og__row--top .og__card { transform: none; }
}`,
    schema: {
      name: bi("تنسيق طقم من صفين", "Mix-and-match rows"),
      settings: [
        HEADING,
        T("line", "الوصف", "Line"),
        ALL,
        linkSetting(),
        productsSetting(6, { id: "tops", category: 1, label: ["الصف العلوي (قمصان مثلًا)", "Upper row (tops, for example)"] }),
        productsSetting(6, { id: "bottoms", category: 2, label: ["الصف السفلي (بناطيل مثلًا)", "Lower row (trousers, for example)"] }),
        photoSetting("doll", "صورة الدمية بخلفية شفافة (يظهر الرأس فقط)", "Doll with a transparent background (only its head shows)"),
        ...BUY_SETTINGS,
      ],
    },
  };
}

// ── The paper chain ─────────────────────────────────────────────────────────

/** Categories as a folded chain of paper bears, hand in hand, each with its photo on the tummy. */
export function bearChain(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
{%- assign n = s.categories.size -%}{%- assign per = n -%}{%- if n > 6 -%}{%- assign per = n | plus: 1 | divided_by: 2 | floor -%}{%- endif -%}{%- assign per = per | at_least: 4 -%}
<section class="pc" dir="{{ shop.dir }}" style="--per: {{ per }}">
<div class="pc__top">${H2}${allLink("pc__all")}</div>
<ul class="pc__chain" data-sf-rail>{%- for c in s.categories -%}<li class="pc__item"${MO.item}><a class="pc__link" href="{{ c.url }}"><span class="pc__doll"><svg class="bear" viewBox="0 0 200 258" aria-hidden="true">${BEAR}${BEAR_FACE}</svg><span class="pc__tum">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 12vw, 26vw">{%- else -%}<span class="pc__letter" aria-hidden="true">{{ c.title | slice: 0 }}</span>{%- endif -%}</span></span><b class="pc__name{% if c.title.size > 20 %} pc__name--l{% endif %}">{{ c.title }}</b></a></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.pc { --hole: ${MELON}; box-sizing: border-box; overflow: hidden; padding-block: clamp(30px, 4.6vw, 84px) clamp(34px, 4.8vw, 88px); background: ${MELON}; color: ${INK}; }
.pc *, .pc *::before, .pc *::after { box-sizing: border-box; }
.pc__top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 30px; margin-block-end: clamp(18px, 3vw, 50px); padding-inline: ${GUTTER}; }
${H2_CSS("pc", INK)}
${CUT_CSS("pc__all", INK, "#fff")}
.pc__chain { ${RAIL} margin: 0; padding: 0; list-style: none; }
.pc__chain::-webkit-scrollbar { display: none; }
.pc__item { flex: none; scroll-snap-align: center; }
.pc__item:first-child { margin-inline-start: auto; }
.pc__item:last-child { margin-inline-end: auto; }
.pc__item:nth-child(even) { --bear: ${mix(LAGOON, 100)}; }
.pc__link { display: grid; align-content: start; gap: 12px; color: ${INK}; text-decoration: none; }
.pc__doll { position: relative; display: block; transform-origin: 50% 44%; transition: rotate 0.3s ease; }
.pc__link:hover .pc__doll { rotate: 3deg; }
.pc__tum { position: absolute; inset-inline: 23%; inset-block-start: 41.5%; display: grid; place-items: center; overflow: hidden; aspect-ratio: 1; border-radius: 50%; background: #fff; box-shadow: 0 0 0 2px ${mix(INK, 16)}; }
.pc__tum img { inline-size: 88%; block-size: 88%; object-fit: contain; }
.pc__letter { ${HEAD} color: ${GRAPE}; font-size: 46px; line-height: 1; }
.pc__name { ${HEAD} padding-inline: 10px; font-size: clamp(18px, 1.75vw, 27px); line-height: 1.45; text-align: center; text-wrap: balance; overflow-wrap: break-word; }
.pc__name--l { font-size: clamp(16px, 1.4vw, 21px); }
${BEAR_CSS}
${ARROW_CSS}
@media (max-width: 899px) { .pc__item { inline-size: min(46vw, 260px); } }
@media (min-width: 900px) {
  .pc__chain { flex-wrap: wrap; justify-content: center; gap: 36px 0; overflow: visible; max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: ${PAD}; }
  .pc__item, .pc__item:first-child, .pc__item:last-child { inline-size: calc(100% / var(--per)); margin-inline: 0; }
}`,
    schema: { name: bi("الأقسام: سلسلة دببة ورقية", "Categories: a chain of paper bears"), settings: [HEADING, ALL, linkSetting(), categoriesSetting(6)] },
  };
}

// ── The perforated sheet ────────────────────────────────────────────────────

/** New arrivals printed on one big sheet, a line of punched holes between the pieces. The last cell is the way to the rest. */
export function perforatedSheet(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
{%- assign n = s.items.size -%}{%- assign cols = n | plus: 1 | at_most: 4 -%}
{%- assign rest = n | modulo: cols -%}{%- assign wide = cols | minus: rest -%}{%- assign odd = n | modulo: 2 -%}
<section class="pp" dir="{{ shop.dir }}">
<div class="pp__in">${H2}
<ul class="pp__sheet pp__sheet--{{ cols }}">{%- for p in s.items -%}<li class="pp__cell"${MO.item}><span class="pp__pic" aria-hidden="true">${photo("(min-width: 900px) 22vw, 46vw")}</span><a class="pp__name" href="{{ p.url }}">{{ p.title }}</a><span class="pp__foot">${cost("pp__cost")}${buy("pp__add")}</span></li>{%- endfor -%}
{%- if s.button != blank and s.link != blank -%}<li class="pp__cell pp__cell--all pp__cell--{{ wide }}{% if odd == 0 %} pp__cell--row{% endif %}"><a class="pp__more" href="{{ s.link }}">${picture("scissors", "pp__scissors", "(min-width: 900px) 18vw, 40vw")}<span class="pp__all"><span data-setting="button">{{ s.button }}</span>${ARROW}</span></a></li>{%- endif -%}</ul></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.pp { --hole: ${GRAPE}; box-sizing: border-box; padding-block: clamp(30px, 4.6vw, 84px) clamp(40px, 5.6vw, 100px); background: ${GRAPE}; color: ${INK}; }
.pp *, .pp *::before, .pp *::after { box-sizing: border-box; }
.pp__in { max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: clamp(14px, 4vw, 64px); }
${H2_CSS("pp", "#fff")}
.pp h2 { margin-block-end: clamp(18px, 2.6vw, 44px); }
.pp__sheet { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); position: relative; overflow: hidden; margin: 0; padding: 0; background: #fff; list-style: none; }
.pp__sheet::after { content: ""; position: absolute; z-index: 1; inset: 0; outline: 12px dotted var(--hole); outline-offset: -6px; pointer-events: none; }
.pp__cell { display: grid; grid-template-rows: auto 1fr auto; gap: 8px; min-inline-size: 0; padding: 18px 14px 20px; border: dotted var(--hole); border-width: 0; border-block-end-width: 7px; border-inline-end-width: 7px; margin-block-end: -7px; margin-inline-end: -7px; }
${WHOLE_CSS("pp__cell", "pp__name", "pp__add")}
.pp__pic { display: block; aspect-ratio: 1; }
.pp__pic img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: rotate 0.3s ease, scale 0.3s ease; }
.pp__cell:hover .pp__pic img { rotate: -3deg; scale: 1.04; }
.pp__name { align-self: start; ${TAP} font-size: clamp(16px, 1.3vw, 20px); font-weight: 600; line-height: 1.4; text-decoration: none; overflow-wrap: break-word; }
.pp__name:hover { text-decoration: underline; }
.pp__foot { display: grid; gap: 10px; }
${COST_CSS("pp__cost", "clamp(22px, 2vw, 32px)")}
.pp__add { position: relative; display: inline-flex; align-items: center; justify-content: center; min-block-size: 46px; padding: 6px 16px; border-radius: 999px; background: ${MELON}; color: ${INK}; font-size: 16px; font-weight: 600; line-height: 1.3; text-align: center; text-decoration: none; transition: background 0.2s ease, color 0.2s ease; }
.pp__add:hover { background: ${GRAPE}; color: ${ON_GRAPE}; }
.pp__add.is-sold { background: ${mix(INK, 8)}; color: ${INK}; }
.pp__cell--all { grid-template-rows: 1fr; padding: 0; background: ${LAGOON}; }
.pp__cell--row { grid-column: 1 / -1; }
.pp__more { display: grid; place-content: center; justify-items: center; gap: 18px; padding: 28px 16px; text-decoration: none; }
.pp__scissors { inline-size: min(100%, 250px); transition: translate 0.35s ease; }
[dir="rtl"] .pp__scissors { transform: scaleX(-1); }
.pp__more:hover .pp__scissors { translate: 0 -8px; }
.pp__all { display: inline-flex; align-items: center; justify-content: center; gap: 12px; ${HEAD} font-size: clamp(20px, 2vw, 32px); line-height: 1.4; text-align: center; }
.pp__cell--row .pp__more { grid-template-columns: auto auto; align-items: center; }
.pp__cell--row .pp__scissors { inline-size: 120px; }
${ARROW_CSS}
@media (min-width: 900px) {
  .pp__sheet--2 { grid-template-columns: minmax(0, 440px) minmax(0, 1fr); }
  .pp__sheet--3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .pp__sheet--4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .pp__sheet::after { outline-width: 16px; outline-offset: -8px; }
  .pp__cell { padding: clamp(22px, 2.2vw, 36px) clamp(18px, 1.9vw, 30px) clamp(24px, 2.2vw, 34px); }
  .pp__cell--all { padding: 0; }
  .pp__cell--row { grid-column: auto; }
  .pp__cell--row .pp__more { grid-template-columns: none; }
  .pp__cell--row .pp__scissors { inline-size: min(100%, 250px); }
  .pp__cell--2 { grid-column: span 2; }
  .pp__cell--3 { grid-column: span 3; }
  .pp__cell--4 { grid-column: 1 / -1; }
  .pp__cell--4 .pp__more { grid-template-columns: auto auto; align-items: center; gap: 30px; }
  .pp__cell--4 .pp__scissors { inline-size: 170px; }
}`,
    schema: {
      name: bi("منتجات على ورقة مثقّبة", "Products on a perforated sheet"),
      settings: [HEADING, productsSetting(7), ALL, linkSetting(), photoSetting("scissors", "صورة المقص بخلفية شفافة", "Scissors with a transparent background"), ...BUY_SETTINGS],
    },
  };
}

// ── The raincoat ────────────────────────────────────────────────────────────

/** Outerwear as a list cut into strips, beside the bear in its raincoat under paper rain. */
export function rainList(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="rb{% if s.items.size > 5 %} rb--two{% endif %}{% if s.image == blank %} rb--bare{% endif %}" dir="{{ shop.dir }}">
<div class="rb__in">${H2}
{%- if s.image -%}<div class="rb__bear"${MO.media}>${picture("image", "rb__pic", "(min-width: 900px) 30vw, 40vw", { alt: "image_alt" })}</div>{%- endif -%}
<ul class="rb__list">{%- for p in s.items -%}<li class="rb__item"${MO.item}><span class="rb__plate" aria-hidden="true">${PAPER_SHEET(214)}<span class="rb__photo">${photo("(min-width: 900px) 13vw, 28vw")}</span></span><div class="rb__text"><a class="rb__name{% if p.title.size > 34 %} rb__name--l{% endif %}" href="{{ p.url }}">{{ p.title }}</a>${cost("rb__cost")}</div>${buy("rb__add", { icon: PLUS })}{%- if forloop.first -%}<span class="rb__snip" aria-hidden="true">${SNIP}</span>{%- endif -%}</li>{%- endfor -%}</ul></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.rb { position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; padding-block: clamp(30px, 4.4vw, 80px) clamp(36px, 5vw, 90px); background: ${LAGOON}; color: ${INK}; }
.rb *, .rb *::before, .rb *::after { box-sizing: border-box; }
.rb::before { content: ""; position: absolute; z-index: -1; inset: -10%; background: repeating-linear-gradient(90deg, #fff 0 4px, transparent 0 62px); mask: repeating-linear-gradient(0deg, #000 0 26px, transparent 0 92px); transform: rotate(14deg); opacity: 0.72; }
.rb__in { display: grid; grid-template-columns: minmax(0, 1fr) 38vw; align-items: end; max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: 18px; }
${H2_CSS("rb", GRAPE)}
.rb h2 { align-self: center; }
.rb__bear { position: relative; margin-block-end: -10px; }
.rb__bear::after { content: ""; position: absolute; z-index: -1; inset-inline: -4%; inset-block-end: -3%; block-size: 11%; border-radius: 50%; background: radial-gradient(closest-side, ${mix(GRAPE, 34)}, transparent); }
.rb__pic { inline-size: 100%; block-size: auto; }
.rb__list { grid-column: 1 / -1; margin: 0; padding: 4px 14px; border-radius: 14px; background: ${PAPER}; list-style: none; }
${WHOLE_CSS("rb__item", "rb__name", "rb__add")}
.rb__item { display: grid; grid-template-columns: 96px minmax(0, 1fr) auto; align-items: center; gap: 12px; padding-block: 14px; }
.rb__item + .rb__item { border-block-start: 2px dashed ${mix(INK, 62)}; }
.rb__plate { position: relative; display: block; aspect-ratio: 200 / 214; transition: rotate 0.25s ease; }
.rb__item:hover .rb__plate { rotate: -4deg; }
.rb__photo { position: absolute; inset-inline: 9%; inset-block-start: 13%; aspect-ratio: 1; }
.rb__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; }
.rb__text { display: grid; gap: 4px; min-inline-size: 0; }
.rb__name { ${HEAD} ${TAP} font-size: clamp(17px, 1.8vw, 29px); line-height: 1.45; text-decoration: none; overflow-wrap: break-word; }
.rb__name--l { font-size: clamp(15px, 1.5vw, 23px); }
.rb__name:hover { text-decoration: underline; text-decoration-thickness: 2px; }
${COST_CSS("rb__cost", "clamp(19px, 1.7vw, 27px)")}
.rb__add { position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 10px; min-block-size: 50px; min-inline-size: 50px; border-radius: 999px; background: ${GRAPE}; color: ${ON_GRAPE}; font-size: 16px; font-weight: 600; text-decoration: none; transition: background 0.2s ease; }
.rb__add:hover { background: ${INK}; }
.rb__add svg { flex: none; stroke-width: 2.6; }
.rb__add.is-sold { min-inline-size: 0; background: none; color: inherit; font-size: 14px; }
.rb__snip { position: absolute; inset-inline-start: -26px; inset-block-end: -13px; z-index: 1; color: ${GRAPE}; }
.rb__item:last-child .rb__snip { display: none; }
${PAPER_CSS(mix(INK, 58))}
${SNIP_CSS}
@media (max-width: 899px) {
  .rb__add:not(.is-sold) span { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); }
  .rb h2 { font-size: clamp(28px, 9.8vw, 56px); }
  .rb h2.long { font-size: clamp(24px, 7vw, 42px); }
  .rb--bare .rb__in { grid-template-columns: minmax(0, 1fr); gap: 18px; }
}
@media (min-width: 900px) {
  .rb__in { grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); grid-template-rows: 1fr auto auto 1fr; column-gap: clamp(28px, 4vw, 72px); align-items: start; padding-inline: ${PAD}; }
  .rb h2 { grid-row: 2; margin-block-end: clamp(16px, 2vw, 32px); }
  .rb__bear { grid-area: 1 / 2 / span 4 / auto; align-self: end; justify-self: center; inline-size: min(100%, 510px); margin: 0; }
  .rb__list { grid-area: 3 / 1; padding: 10px clamp(18px, 2vw, 34px); }
  .rb__item { grid-template-columns: clamp(104px, 10vw, 156px) minmax(0, 1fr) auto; gap: clamp(16px, 1.8vw, 30px); padding-block: 16px; }
  .rb__add { padding-inline: 22px; }
  .rb__add.is-sold { padding: 0; }
  .rb--two .rb__in { grid-template-columns: minmax(0, 1fr) minmax(0, 24vw); }
  .rb--two .rb__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 34px; }
  .rb--two .rb__item { grid-template-columns: 92px minmax(0, 1fr) auto; gap: 14px; }
  .rb--two .rb__item:nth-child(2) { border: 0; }
  .rb--two .rb__name { font-size: clamp(16px, 1.4vw, 21px); }
  .rb--two .rb__add:not(.is-sold) { padding: 0; }
  .rb--two .rb__add:not(.is-sold) span { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); }
  .rb--bare .rb__in { grid-template-columns: minmax(0, 1fr); }
}`,
    schema: {
      name: bi("قائمة بجانب صورة تحت المطر", "A list beside a picture in the rain"),
      settings: [HEADING, productsSetting(4, { category: 4 }), photoSetting("image", "صورة طولية بخلفية شفافة", "Tall picture with a transparent background"), T("image_alt", "وصف الصورة", "Picture description"), linkSetting(), ...BUY_SETTINGS],
    },
  };
}

// ── Stickers ────────────────────────────────────────────────────────────────

/** Small things as round stickers on their backing strip, one corner already peeling. */
export function stickerStrip(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="st" dir="{{ shop.dir }}">
${H2}
<div class="st__strip"><ul class="st__row" data-sf-rail>{%- for p in s.items -%}<li class="st__item"${MO.item}><div class="st__round"><span class="st__pic" aria-hidden="true">${photo("(min-width: 900px) 17vw, 42vw")}</span>${ADD("st__add")}</div><a class="st__name" href="{{ p.url }}">{{ p.title }}</a>${cost("st__cost")}</li>{%- endfor -%}</ul></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.st { box-sizing: border-box; overflow: hidden; padding-block: clamp(30px, 4.4vw, 80px) clamp(34px, 3.6vw, 64px); background: ${PAPER}; color: ${INK}; }
.st *, .st *::before, .st *::after { box-sizing: border-box; }
${H2_CSS("st", GRAPE)}
.st h2 { padding-inline: ${GUTTER}; }
.st__strip { position: relative; isolation: isolate; margin-block-start: clamp(18px, 2.6vw, 44px); padding-block: 28px 30px; }
.st__strip::before { content: ""; position: absolute; z-index: -1; inset-block: 0; inset-inline: -3%; background: repeating-linear-gradient(115deg, ${mix("#fff", 46)} 0 2px, transparent 0 26px), ${mix(MELON, 62, "#fff")}; rotate: -1.2deg; }
.st__row { ${RAIL} gap: 18px; margin: 0; padding: 6px 18px; scroll-padding-inline: 18px; list-style: none; }
.st__row::-webkit-scrollbar { display: none; }
.st__item { display: grid; flex: none; grid-template-rows: auto auto 1fr; justify-items: center; align-content: start; gap: 4px; inline-size: 44vw; max-inline-size: 280px; scroll-snap-align: start; text-align: center; }
.st__item:first-child { margin-inline-start: auto; }
.st__item:last-child { margin-inline-end: auto; }
${WHOLE_CSS("st__item", "st__name", "st__add")}
.st__round { position: relative; z-index: 1; pointer-events: none; inline-size: 100%; margin-block-end: 10px; filter: drop-shadow(0 5px 7px rgb(31 20 56 / 0.26)); }
.st__pic { --turn: 45deg; --x: -56.6%; position: relative; display: block; overflow: hidden; aspect-ratio: 1; padding: 12%; border-radius: 50%; background: #fff; mask: linear-gradient(var(--turn), transparent 21.5%, #000 21.8%); transition: rotate 0.3s ease, translate 0.3s ease; }
[dir="rtl"] .st__pic { --turn: -45deg; --x: 56.6%; }
.st__pic img { inline-size: 100%; block-size: 100%; object-fit: contain; }
.st__item:nth-child(odd) .st__pic { rotate: -5deg; }
.st__item:nth-child(even) .st__pic { rotate: 4deg; }
.st__item:hover .st__pic { rotate: 0deg; translate: 0 -6px; }
/* The peeling corner: the disc is cut along a chord, and its own mirror image across that chord is the back that folds over. */
.st__pic::after { content: ""; position: absolute; inset: 0; border-radius: 50%; background: linear-gradient(var(--turn), ${mix(GRAPE, 34, "#fff")} 77%, ${mix(GRAPE, 10, "#fff")} 87%); box-shadow: 0 0 9px rgb(31 20 56 / 0.4); translate: var(--x) 56.6%; }
.st__add { pointer-events: auto; position: absolute; inset-block-end: 0; inset-inline-end: 0; border: 4px solid #fff; }
${DOT_CSS("st__add", GRAPE, ON_GRAPE)}
.st .st__add { inline-size: 56px; block-size: 56px; }
.st .st__add.is-sold { inset-inline: 0; margin-inline: auto; inline-size: max-content; block-size: auto; padding: 4px 14px; border-radius: 999px; background: #fff; }
.st__name { ${TAP} font-size: clamp(16px, 1.35vw, 21px); font-weight: 600; line-height: 1.4; text-decoration: none; overflow-wrap: break-word; }
.st__name:hover { text-decoration: underline; }
${COST_CSS("st__cost", "clamp(20px, 1.8vw, 28px)")}
@media (min-width: 900px) {
  .st__strip { padding-block: clamp(34px, 3.4vw, 56px); }
  .st__row { flex-wrap: wrap; justify-content: center; gap: clamp(28px, 3vw, 48px) clamp(24px, 3vw, 54px); overflow: visible; max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: ${PAD}; }
  .st__item, .st__item:first-child, .st__item:last-child { inline-size: clamp(150px, 17.5vw, 270px); margin-inline: 0; }
}`,
    schema: { name: bi("منتجات صغيرة على شكل ملصقات", "Small products as stickers"), settings: [HEADING, productsSetting(4, { category: 5 }), linkSetting(), ...BUY_SETTINGS] },
  };
}

// ── The room, the header and the footer ─────────────────────────────────────

/** The newsletter: a cut-out paper card on the free wall of the bear's room. */
export function roomNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    markup: base.markup.replace('sizes="(min-width: 900px) 50vw, 100vw"', 'sizes="100vw"'),
    css: `${base.css}
.nl.nl { background: ${GRAPE}; }
.nl.nl--banner .nl__inner { max-inline-size: none; padding: 0; }
.nl.nl--banner .nl__media { border-radius: 0; }
.nl.nl--banner .nl__card { position: relative; border-radius: 14px; background: #fff; }
.nl.nl--banner .nl__card::before { content: ""; position: absolute; inset: -9px; border: 2px dashed ${INK}; border-radius: 21px; pointer-events: none; }
.nl .nl__title { color: ${GRAPE}; ${HEAD} font-size: clamp(32px, 3.4vw, 56px); line-height: 1.35; }
.nl .nl__line { color: ${INK}; font-size: 18px; }
.nl .nl__form button { min-block-size: 54px; border-radius: 999px; background: ${GRAPE}; color: ${ON_GRAPE}; font-weight: 600; }
@media (max-width: 899px) {
  .nl.nl--banner .nl__media { position: static; inset: auto; aspect-ratio: 16 / 10; }
  .nl.nl--banner .nl__inner { min-block-size: 0; }
  .nl.nl--banner.nl--has-media .nl__card { inline-size: auto; margin: -34px 22px 40px; border-radius: 14px; }
  .nl.nl--banner .nl__card::before { border-color: #fff; }
}
@media (min-width: 900px) {
  .nl.nl--banner.nl--has-media .nl__inner { min-block-size: clamp(520px, 50vw, 860px); }
  .nl.nl--banner.nl--has-media .nl__media { inset: 0; }
  .nl.nl--banner.nl--has-media .nl__card { justify-self: end; inline-size: min(35vw, 540px); margin-inline: clamp(28px, 4vw, 90px); }
  .nl.nl--banner.nl--has-media[dir="rtl"] .nl__card { justify-self: start; }
}`,
  };
}

/** A strip of fold-over tabs, hung under the header: `n` tabs of 56px, 120px apart. */
const TAB_STRIP = (n: number) => {
  const tabs = Array.from({ length: n }, (_, i) => `M${i * 120 + 30} 0H${i * 120 + 90}L${i * 120 + 80} 16H${i * 120 + 40}Z`).join("");
  return `<svg class="hb__tabs" viewBox="0 0 ${n * 120} 17" aria-hidden="true"><path d="${tabs}"/></svg>`;
};

/** The header: a strip of white paper, folded along its dashed line, its tabs lying on the sheet's colour. */
export function tabHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    schema: { ...base.schema, settings: [...(base.schema.settings ?? []), colour("strip", "لون الشريط تحت الهيدر", "Colour of the strip under the header", SHEET)] },
    markup: markedBrand(
      base.markup
        .replace('class="hb__brand"', 'class="hb__brand{% assign brand = s.logo_text | default: shop.name %}{% if brand.size > 14 %} hb__brand--l{% endif %}{% if brand.size > 24 %} hb__brand--xl{% endif %}"')
        .replace('<div class="hb__edge', `<div class="hb__fold" style="--strip: {{ s.strip }}" aria-hidden="true">${TAB_STRIP(24)}</div><div class="hb__edge`),
    ),
    css: `${base.css}
.hb.hb--paper { --hb-bg: #fff; }
.hb .hb__note { background: ${GRAPE}; color: ${ON_GRAPE}; font-size: 15px; }
.hb__fold { position: relative; overflow: hidden; block-size: 17px; background: var(--strip); }
.hb__fold::before { content: ""; position: absolute; inset-inline: 0; inset-block-start: 0; border-block-start: 2px dashed ${mix(GRAPE, 50, "#fff")}; }
.hb__tabs { display: block; inline-size: 2880px; max-inline-size: none; block-size: 17px; margin-inline: calc(50% - 1440px); fill: var(--hb-bg); }
.hb .hb__name { color: ${GRAPE}; font-size: clamp(22px, 2.5vw, 38px); font-weight: 700; line-height: 1.5; }
.hb--brand .hb__name, .hb--ink .hb__name { color: inherit; }
.hb[dir] .hb__brand--l .hb__name { max-inline-size: 10em; font-size: clamp(18px, 1.7vw, 26px); line-height: 1.35; text-wrap: balance; overflow-wrap: break-word; }
.hb[dir] .hb__brand--xl .hb__name { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 3; max-inline-size: 15em; font-size: clamp(14px, 1.35vw, 20px); line-height: 1.3; }
.hb .hb__brand { gap: clamp(6px, 0.8vw, 10px); }
.hb .hb__brand--mark::before { content: ""; flex: none; inline-size: 40px; block-size: 36px; background: radial-gradient(circle at 37% 54%, #fff 0 2.2px, transparent 2.8px), radial-gradient(circle at 63% 54%, #fff 0 2.2px, transparent 2.8px), radial-gradient(ellipse 4.6px 3.4px at 50% 70%, #fff 96%, transparent), radial-gradient(ellipse 43% 41% at 50% 59%, ${GRAPE} 97%, transparent), radial-gradient(circle at 19% 23%, ${GRAPE} 0 7.4px, transparent 8px), radial-gradient(circle at 81% 23%, ${GRAPE} 0 7.4px, transparent 8px); }
@media (max-width: 699px) { .hb .hb__brand--mark::before { zoom: 0.8; } .hb .hb__brand--l::before { content: none; } }
@media (max-width: 374px) { .hb .hb__brand--mark::before { content: none; } }
.hb .hb__link { font-weight: 600; }
.hb .hb__link:hover { background: ${LAGOON}; }
.hb .hb__cart { background: ${MELON}; color: ${INK}; }
.hb .hb__count { background: ${GRAPE}; color: ${ON_GRAPE}; }
@media (min-width: 900px) and (max-width: 1279px) { .hb .hb__link { padding-inline: 8px; } }`,
  };
}

/** The footer: grape paper hung from a second chain of bears, the shop's name under it. */
export function chainFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    markup: base.markup
      .replace(/(<footer class="fb[^>]*>)/, `$1<div class="fb__chain" aria-hidden="true">{%- for i in (1..12) -%}<svg class="bear" viewBox="0 0 200 258">${BEAR}</svg>{%- endfor -%}</div>`)
      .replace('class="fb__big"', 'class="fb__big{% assign big = s.logo_text | default: shop.name %}{% if big.size > 22 %} fb__big--wrap{% endif %}" style="--n: {{ big.size | at_least: 5 }}"'),
    css: `${base.css}${BEAR_CSS}
.fb__chain { display: flex; justify-content: center; overflow: hidden; padding-block: clamp(22px, 2.6vw, 44px) 4px; }
.fb__chain .bear { flex: none; inline-size: clamp(96px, 10vw, 168px); }
.fb__chain .bear:nth-child(3n + 1) { --bear: ${MELON}; }
.fb__chain .bear:nth-child(3n + 2) { --bear: #fff; }
.fb__chain .bear:nth-child(3n) { --bear: ${LAGOON}; }
.fb .fb__name { font-size: clamp(32px, 2.8vw, 46px); font-weight: 700; line-height: 1.4; }
.fb .fb__h { color: ${MELON}; }
.fb--paper .fb__h, .fb--shelf .fb__h { color: ${GRAPE}; }
.fb .fb__about { font-size: 18px; }
.fb .fb__big { margin-block: -0.16em 0; color: ${mix("#fff", 14, "var(--fb-bg)")}; font-weight: 700; font-size: calc(min(100vw - 40px, 92vw, 1312px) / var(--n) / 0.76); line-height: 1.4; }
.fb .fb__big.fb__big--wrap { font-size: clamp(34px, 6vw, 96px); white-space: normal; text-wrap: balance; }
.fb--paper .fb__big, .fb--shelf .fb__big { color: ${mix(GRAPE, 14, "var(--fb-bg)")}; }
@media (max-width: 699px) { .fb .fb__big.fb__big--wrap { display: none; } }`,
  };
}
