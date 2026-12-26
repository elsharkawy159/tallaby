/**
 * Hadiyya's own sections: a gift-wrapping table. A parcel as wide as the page
 * is torn open to show the box (hero); the categories hang as paper on their
 * rolls; new products are parcels piled up under bunting, their paper open on
 * the product (the signature); candles stand in a lit window, ceramics on
 * postage stamps, knitting in a patchwork quilt, best sellers on satin
 * ribbons. A ribbon with a bow runs out of every heading to the page's edge.
 * Every list is the store's own; an empty one draws nothing. Logical CSS, no
 * script. No React here.
 */
import {
  BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, GUTTER, linkSetting, mix, MO, moWords, PAD, photo, photoSetting, picture, PLUS,
  productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

const INK = "var(--sf-ink)";
const PINK = "var(--sf-sun)";
const BRAND = "var(--sf-brand)";
const PAGE = "var(--sf-paper)";
/** Satin: the store's own red, brighter where the light falls. */
const SATIN = mix(BRAND, 52, "#ff7c4c");
const SHADE = (percent: number) => mix(INK, percent);

// ── The four papers ─────────────────────────────────────────────────────────

/** Three papers are colours of the section; the fourth is the theme's accent. */
const PAPER_SETTINGS = [
  { id: "lilac", type: "color", label: bi("ورق النجوم", "Star paper"), default: "#b8a4f7" },
  { id: "aqua", type: "color", label: bi("ورق النقاط", "Dotted paper"), default: "#79d3d9" },
  { id: "lemon", type: "color", label: bi("ورق المربعات", "Checked paper"), default: "#ffdc5e" },
];
const PAPER_VARS = `style="--lilac: {{ s.lilac }}; --aqua: {{ s.aqua }}; --lemon: {{ s.lemon }}"`;
const DOT = (at: string) => `radial-gradient(circle at ${at}, #fff calc(var(--z) * 0.13), transparent calc(var(--z) * 0.13 + 1px))`;
const CORNER = (at: string) => `radial-gradient(circle at ${at}, var(--lilac) calc(var(--z) * 0.535), transparent calc(var(--z) * 0.535 + 1px))`;
/** Stars, stripes, dots and checks, drawn with gradients; `--z` is the size of the pattern. */
const PAPERS = `
.pp { --z: 46px; }
.pp1 { background: ${["0 0", "100% 0", "0 100%", "100% 100%"].map(CORNER).join(", ")}, radial-gradient(circle at 50% 50%, #fff calc(var(--z) * 0.47), transparent calc(var(--z) * 0.47 + 1px)), var(--lilac); background-size: var(--z) var(--z); }
.pp2 { background: repeating-linear-gradient(118deg, ${PINK} 0 calc(var(--z) * 0.34), #fff 0 calc(var(--z) * 0.5), ${PINK} 0 calc(var(--z) * 0.84), ${SATIN} 0 var(--z)); }
.pp3 { background: ${DOT("25% 25%")}, ${DOT("75% 75%")}, var(--aqua); background-size: var(--z) var(--z); }
.pp4 { background: linear-gradient(90deg, ${mix(SATIN, 46)} 50%, transparent 0), linear-gradient(0deg, ${mix(SATIN, 46)} 50%, transparent 0), var(--lemon); background-size: var(--z) var(--z); }`;
/** The paper of the nth thing in a loop. */
const NTH = (index: string) => `pp pp{{ ${index} | modulo: 4 | plus: 1 }}`;

/** A torn edge around a box: the same rough line every time, `deep` px at most. */
const tear = (seed: number, steps: number, sides: number, deep: number): string => {
  let state = seed;
  const rough = () => {
    state = (state * 48271) % 2147483647;
    return `${((state / 2147483647) * deep).toFixed(1)}px`;
  };
  const at = (i: number, n: number) => `${((i / n) * 100).toFixed(1)}%`;
  const row = (n: number, point: (i: number) => string) => Array.from({ length: n }, (_, i) => point(i));
  return `polygon(${[
    ...row(steps, (i) => `${at(i, steps)} ${rough()}`),
    ...row(sides, (i) => `calc(100% - ${rough()}) ${at(i, sides)}`),
    ...row(steps, (i) => `${at(steps - i, steps)} calc(100% - ${rough()})`),
    ...row(sides, (i) => `${rough()} ${at(sides - i, sides)}`),
  ].join(", ")})`;
};

// ── Ribbon, bow, tag, button ────────────────────────────────────────────────

const satin = (color: string, angle = "180deg") =>
  `linear-gradient(${angle}, ${mix(color, 76, INK)}, ${color} 12%, ${mix(color, 62, "#fff")} 36%, ${color} 58%, ${mix(color, 86, INK)} 88%, ${mix(color, 70, INK)})`;
/** A satin bow in the colour of `--rb`. */
const BOW = (cls: string) => `<svg class="bow ${cls}" viewBox="0 0 220 150" aria-hidden="true"><path class="bow__b" d="M96 62C80 92 58 116 34 146L62 137L76 150C92 122 104 96 112 66Z"/><path class="bow__b" d="M124 62C140 92 162 116 186 146L158 137L144 150C128 122 116 96 108 66Z"/><path class="bow__a" d="M108 58C82 14 26 -10 10 14C-6 42 28 92 108 66Z"/><path class="bow__a" d="M112 58C138 14 194 -10 210 14C226 42 192 92 112 66Z"/><path class="bow__c" d="M104 60C80 40 46 24 36 36C30 50 58 66 104 64Z"/><path class="bow__c" d="M116 60C140 40 174 24 184 36C190 50 162 66 116 64Z"/><path class="bow__d" d="M22 20C40 8 70 20 92 44M198 20C180 8 150 20 128 44"/><rect class="bow__a" x="92" y="40" width="36" height="42" rx="12"/><path class="bow__d" d="M103 46C100 56 100 66 103 76"/></svg>`;
const BOW_CSS = `
.bow { --rb: ${SATIN}; display: block; overflow: visible; pointer-events: none; }
.bow__a { fill: var(--rb); }
.bow__b { fill: ${mix("var(--rb)", 82, INK)}; }
.bow__c { fill: ${mix("var(--rb)", 62, INK)}; }
.bow__d { fill: none; stroke: ${mix("var(--rb)", 45, "#fff")}; stroke-width: 6; stroke-linecap: round; }
rect.bow__a { stroke: ${mix("var(--rb)", 72, INK)}; stroke-width: 2; }`;

/** The amount in the heading face, the currency small beside it. */
const amount = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls} am"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const AMOUNT_CSS = `
.am { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1.1; }
.am b { font-family: var(--sf-font-heading); font-size: var(--am, 34px); font-weight: 700; line-height: 1.15; }
.am small { font-size: 13px; font-weight: 600; }
.am s { font-size: 15px; }`;

/** The add button is the knot of a small bow; its loops open when pointed at. */
const ADD = buy("ad", { bare: true, icon: PLUS });
const LOOP = "polygon(100% 30%, 70% 9%, 34% 0, 12% 6%, 2% 24%, 0 50%, 2% 76%, 12% 94%, 34% 100%, 70% 91%, 100% 70%)";
const ADD_CSS = `
.ad { --loop: ${SATIN}; --out: 17px; position: relative; isolation: isolate; display: grid; flex: none; place-items: center; inline-size: 44px; block-size: 44px; margin-inline: var(--out); border-radius: 14px; background: ${INK}; color: #fff; text-decoration: none; }
.ad svg { inline-size: 24px; block-size: 24px; stroke-width: 3; }
.ad:not(.is-sold)::before, .ad:not(.is-sold)::after { content: ""; position: absolute; z-index: -1; inset-block: 0; inline-size: calc(var(--out) + 12px); background: radial-gradient(30% 14% at 58% 50%, ${mix(INK, 48, SATIN)} 94%, transparent), var(--loop); clip-path: ${LOOP}; transition: inset-block 0.25s ease; }
.ad::before { inset-inline-end: calc(100% - 12px); }
.ad::after { inset-inline-start: calc(100% - 12px); }
[dir="ltr"] .ad::after, [dir="rtl"] .ad::before { transform: scaleX(-1); }
.ad:not(.is-sold):hover::before, .ad:not(.is-sold):hover::after { inset-block: -6px; }
@media (max-width: 899px) { .ad { --out: 10px; } }
.ad.is-sold { inline-size: auto; margin: 0; padding-inline: 10px; background: none; color: inherit; font-size: 13px; font-weight: 700; }`;

const HEADING = T("heading", "العنوان", "Heading");
const ALL = T("button", "نص رابط عرض الكل", "View-all text", ["كل المنتجات", "All products"]);
/** The section's heading, and the ribbon that runs from its bow to the page's edge with the view-all tag on it. */
const HEAD = `<div class="hd">{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}<span class="hd__rb" aria-hidden="true">${BOW("hd__bow")}</span>{%- if s.button != blank and s.link != blank -%}<a class="tg" href="{{ s.link }}" data-setting="button"><span>{{ s.button }}</span></a>{%- endif -%}</div>`;
const HEAD_CSS = (cls: string, color = INK, ribbon = SATIN) => `
.hd { position: relative; z-index: 2; display: flex; align-items: center; gap: clamp(16px, 2vw, 34px); padding-inline-start: ${GUTTER}; }
.hd h2 { flex: 0 1 auto; max-inline-size: 72%; color: ${color}; font-size: clamp(50px, 7.4vw, 110px); font-weight: 700; line-height: 1.24; }
.${cls}[dir="ltr"] .hd h2 { max-inline-size: 78%; font-size: clamp(46px, 5.9vw, 92px); line-height: 1.08; }
.hd__rb { --rb: ${ribbon}; --bow: clamp(116px, 12vw, 180px); position: relative; flex: 1 0 60px; margin-inline-start: calc(var(--bow) / 2); block-size: clamp(30px, 2.9vw, 50px); background: ${satin("var(--rb)")}; box-shadow: 0 6px 10px ${SHADE(22)}; }
.hd .hd__bow { --rb: ${ribbon}; position: absolute; inset-block-start: 50%; inset-inline-start: calc(var(--bow) / -2); inline-size: var(--bow); translate: 0 -42%; filter: drop-shadow(0 7px 5px ${SHADE(26)}); }
.tg { display: inline-flex; align-items: center; gap: 12px; min-block-size: 52px; padding: 6px 22px; padding-inline-start: 16px; border-radius: 12px; border-start-start-radius: 999px; border-end-start-radius: 999px; background: #fff; color: ${INK}; box-shadow: 0 5px 0 ${SHADE(24)}; font-size: 17px; font-weight: 700; line-height: 1.3; text-decoration: none; }
.tg::before { content: ""; flex: none; box-sizing: border-box; inline-size: 18px; aspect-ratio: 1; border: 4px solid ${SATIN}; border-radius: 50%; background: ${INK}; }
.tg:hover { background: ${INK}; color: #fff; }
.hd .tg { position: absolute; inset-inline-end: ${GUTTER}; inset-block-start: 50%; translate: 0 -50%; }
@media (min-width: 900px) and (max-width: 1239px) { .hd h2, .${cls}[dir="ltr"] .hd h2 { max-inline-size: 60%; } }
@media (max-width: 899px) {
  .hd { flex-wrap: wrap; gap: 0; }
  .hd h2, .${cls}[dir="ltr"] .hd h2 { flex: 1 0 100%; max-inline-size: none; padding-inline-end: ${PAD}; }
  .hd__rb { flex: 1 0 100%; margin-block: 34px 30px; margin-inline-start: calc(${PAD} * -1); }
  .hd .hd__bow { inset-inline-start: 14px; }
  .hd .tg { inset-block: auto 19px; translate: none; }
}`;
/** What every product band starts from. */
const BAND = (cls: string, background: string) => `${BASE_CSS}
ul { margin: 0; padding: 0; list-style: none; }
${PAPERS}${BOW_CSS}${AMOUNT_CSS}${ADD_CSS}
.${cls} { position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: ${background}; color: ${INK}; padding-block: clamp(34px, 4.6vw, 82px); }
.${cls} * { box-sizing: border-box; }`;

// ── Hero ────────────────────────────────────────────────────────────────────

/** The page itself is a parcel: its paper is torn open on the box, and the featured product's tag hangs beside it. */
export function tornHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
<section class="hr pp pp1{% if s.heading.size > 26 %} hr--long{% endif %}" dir="{{ shop.dir }}" ${PAPER_VARS} aria-label="${tr("الرئيسية", "Hero")}">
<span class="hr__down" aria-hidden="true"></span><span class="hr__across" aria-hidden="true"></span>
<span class="hr__lift" aria-hidden="true"><span class="hr__rim"></span></span><span class="hr__hole" aria-hidden="true"></span>
<div class="hr__in">
<h1 class="hr__title" data-setting="heading"${MO.head}>{{ s.heading }}</h1>
<div class="hr__stage">${picture("image", "hr__img", "(min-width: 900px) 46vw, 92vw", { eager: true, alt: "image_alt" })}</div>
{%- for p in s.items limit: 1 -%}<article class="hr__tag"><a class="hr__face" href="{{ p.url }}"><span class="hr__name">{{ p.title }}</span>${amount("hr__price")}</a>${ADD}</article>{%- endfor -%}
<div class="hr__say">{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}{%- if s.button != blank and s.link != blank -%}<a class="hr__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}</div>
</div>
</section>`,
    css: `${BASE_CSS}
${PAPERS}${AMOUNT_CSS}${ADD_CSS}
.hr { --u: min(1vw, 17.6px); --z: 50px; position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; color: ${INK}; }
.hr * { box-sizing: border-box; }
.hr__in { position: relative; z-index: 2; max-inline-size: calc(var(--u) * 100); margin-inline: auto; }
.hr__down, .hr__across { position: absolute; }
.hr__across { inset-inline: 0; block-size: calc(var(--u) * 5 + 14px); background: ${satin(SATIN)}; box-shadow: 0 6px 10px ${SHADE(25)}; }
.hr__down { inset-block: 0; inline-size: calc(var(--u) * 5 + 14px); background: ${satin(SATIN, "90deg")}; }
.hr__lift, .hr__rim, .hr__hole { position: absolute; inset: 0; }
.hr__lift { inset: var(--in-t) var(--in-s) var(--in-b); filter: drop-shadow(0 5px 7px ${SHADE(45)}); }
.hr__rim { background: linear-gradient(160deg, #fff, #efeaf9); clip-path: ${tear(7, 34, 16, 17)}; }
.hr__hole { inset: calc(var(--in-t) + 13px) calc(var(--in-s) + 13px) calc(var(--in-b) + 13px); background: radial-gradient(70% 90% at 50% 60%, ${mix(INK, 84, "#3a8b6c")}, ${INK}); clip-path: ${tear(91, 34, 16, 15)}; }
.hr__title { color: var(--lemon); font-weight: 700; }
.hr__stage { position: relative; }
.hr__img { inline-size: 100%; block-size: auto; filter: drop-shadow(0 18px 18px rgb(3 20 15 / 0.5)); }
.hr__tag { display: flex; align-items: center; justify-content: space-between; gap: 10px; border-radius: 18px; border-start-start-radius: 999px; border-end-start-radius: 999px; background: #fff; box-shadow: 0 8px 0 ${mix(INK, 80, "#000")}; }
.hr__tag::before { content: ""; flex: none; inline-size: 24px; aspect-ratio: 1; border: 5px solid ${SATIN}; border-radius: 50%; background: ${INK}; }
.hr__face { display: grid; flex: 1; gap: 2px; min-inline-size: 0; text-decoration: none; }
.hr__name { font-weight: 700; line-height: 1.35; }
.hr__price { color: ${BRAND}; }
.hr__say p { color: #fff; font-weight: 500; }
.hr__btn { display: inline-flex; align-items: center; justify-content: center; min-block-size: 64px; padding: 8px 34px; border-radius: 18px; background: ${PINK}; color: ${INK}; font-size: 20px; font-weight: 700; line-height: 1.3; text-decoration: none; }
.hr__btn:hover { background: #fff; }
@media (max-width: 899px) {
  .hr { --in-t: 12px; --in-s: 10px; --in-b: 42px; }
  .hr__across { inset-block-end: calc(var(--u) * 52); }
  .hr__down { inset-inline-start: calc(50% - var(--u) * 2.5 - 7px); }
  .hr__in { padding: 40px 22px 16px; }
  .hr__title { padding-inline: 12px; font-size: calc(var(--u) * 17.6); line-height: 1.28; }
  .hr[dir="ltr"] .hr__title { font-size: calc(var(--u) * 15); line-height: 1.04; }
  .hr.hr--long .hr__title { font-size: calc(var(--u) * 12); }
  .hr__stage { inline-size: calc(var(--u) * 86); margin-inline: auto; margin-block: calc(var(--u) * -3) calc(var(--u) * -7); }
  .hr__tag { --am: 32px; position: relative; margin-inline: 4px; padding: 10px 14px; }
  .hr__name { font-size: 15px; }
  .hr__say { margin-block-start: 18px; }
  .hr__say p { display: none; }
  .hr__btn { inline-size: 100%; min-block-size: 58px; box-shadow: 0 6px 0 ${SHADE(40)}; }
}
@media (min-width: 900px) {
  .hr { --z: 72px; --in-t: calc(var(--u) * 2.4); --in-s: calc(var(--u) * 4.4); --in-b: calc(var(--u) * 5); }
  .hr__in { block-size: calc(var(--u) * 50); }
  .hr__across { inset-block-start: calc(var(--u) * 24); }
  .hr__down { inset-inline-start: calc(50% - var(--u) * 2.5 - 7px); }
  .hr__title { position: absolute; inset-block-start: calc(var(--u) * 4.2); inset-inline-start: calc(var(--u) * 8.4); max-inline-size: calc(var(--u) * 47); font-size: calc(var(--u) * 10.3); line-height: 1.28; }
  .hr[dir="ltr"] .hr__title { max-inline-size: calc(var(--u) * 38); font-size: calc(var(--u) * 8.7); line-height: 0.96; inset-block-start: calc(var(--u) * 5.2); }
  .hr.hr--long .hr__title { font-size: calc(var(--u) * 6); }
  .hr__stage { position: absolute; inset-inline-end: calc(var(--u) * 6); inset-block-end: calc(var(--u) * 1.8); inline-size: calc(var(--u) * 45); }
  .hr__tag { --am: calc(var(--u) * 3.6); position: absolute; z-index: 1; inset-inline-start: calc(var(--u) * 27.4); inset-block-end: calc(var(--u) * 2.4); inline-size: calc(var(--u) * 27); padding: calc(var(--u) * 1.1) calc(var(--u) * 1.6); rotate: -3deg; }
  [dir="rtl"] .hr__tag { rotate: 3deg; }
  .hr__name { font-size: max(15px, calc(var(--u) * 1.3)); }
  .hr__say { position: absolute; inset-inline-start: calc(var(--u) * 8.6); inset-block-end: calc(var(--u) * 8.4); display: grid; justify-items: start; gap: calc(var(--u) * 1.5); max-inline-size: calc(var(--u) * 30); }
  .hr__say p { font-size: clamp(15px, 1.5vw, 25px); text-wrap: balance; }
}
@media (min-width: 900px) and (max-width: 1239px) { .hr__btn { min-block-size: 50px; font-size: 17px; } }`,
    schema: {
      name: bi("هيرو العلبة المفتوحة", "Hero, the opened parcel"),
      settings: [
        T("heading", "العنوان", "Heading", ["ماذا في العلبة؟", "What's in the box?"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "صورة منتج (بخلفية شفافة)", "Photo of a product (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(1, { source: "featured", label: ["منتج البطاقة", "Product on the tag"] }),
        ...PAPER_SETTINGS,
        ...BUY_SETTINGS,
      ],
    },
  };
}

// ── Categories ──────────────────────────────────────────────────────────────

/** The pinked lower edge of a sheet of paper. */
const PINKED = `polygon(0 0, 100% 0, 100% 100%, ${Array.from({ length: 23 }, (_, i) => `${(100 - ((i + 1) * 100) / 24).toFixed(2)}% calc(100% - ${i % 2 ? 0 : 9}px)`).join(", ")}, 0 100%)`;

/** Categories as wrapping paper on a rack: each roll is pulled down to another length and carries its label. */
export function paperRolls(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="rl" dir="{{ shop.dir }}" ${PAPER_VARS}>
${HEAD}
<div class="rl__rack"><ul class="rl__list" data-sf-rail>{%- for c in s.categories -%}<li class="rl__item"${MO.item}><a class="rl__link" href="{{ c.url }}"><span class="rl__tube ${NTH("forloop.index0")}" aria-hidden="true"></span><span class="rl__sheet ${NTH("forloop.index0")}"><span class="rl__card">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 15vw, 46vw">{%- endif -%}<b class="rl__name">{{ c.title }}</b></span></span></a></li>{%- endfor -%}</ul></div>
</section>
{%- endif -%}`,
    css: `${BAND("rl", PAGE)}
.rl { padding-block-end: clamp(26px, 3vw, 54px); }
${HEAD_CSS("rl")}
.rl__rack { position: relative; margin-block-start: clamp(4px, 1.6vw, 28px); }
.rl__rack::before { content: ""; position: absolute; inset-inline: 0; inset-block-start: clamp(17px, 1.5vw, 26px); block-size: clamp(14px, 1.2vw, 20px); background: linear-gradient(180deg, #e9b77b, #c98a45 45%, #8d5723); }
.rl__list { position: relative; }
.rl__item { --drop: 26px; min-inline-size: 0; }
.rl__item:nth-child(3n + 2) { --drop: 92px; }
.rl__item:nth-child(3n) { --drop: 54px; }
.rl__link { display: block; text-decoration: none; }
.rl .rl__tube, .rl .rl__sheet { --z: 44px; }
.rl__tube { position: relative; z-index: 1; display: block; block-size: clamp(48px, 4.4vw, 74px); border-radius: 10px; box-shadow: 0 9px 10px -3px ${SHADE(45)}; }
.rl__tube::before { content: ""; position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(180deg, ${SHADE(34)}, rgb(255 255 255 / 0.62) 32%, transparent 60%, ${SHADE(42)}); }
.rl__sheet { display: block; margin-inline: 8px; padding: clamp(22px, 2vw, 34px) clamp(12px, 1.1vw, 18px) var(--drop); clip-path: ${PINKED}; transition: padding-block-end 0.4s cubic-bezier(0.3, 1.3, 0.5, 1); }
.rl__card { display: block; overflow: hidden; border-radius: 14px; background: #fff; box-shadow: 0 5px 9px ${SHADE(24)}; }
.rl__card img { inline-size: 100%; aspect-ratio: 1; object-fit: contain; }
.rl__name { display: grid; place-items: center; min-block-size: clamp(74px, 6vw, 104px); padding: 8px 6px 10px; background: ${INK}; color: #fff; font-family: var(--sf-font-heading); font-size: clamp(17px, 1.9vw, 28px); font-weight: 700; line-height: 1.25; overflow-wrap: anywhere; text-align: center; }
@media (hover: hover) { .rl__link:hover .rl__sheet { padding-block-end: calc(var(--drop) + 34px); } }
@media (max-width: 899px) {
  .rl__list { ${RAIL} gap: 6px; padding-inline: 14px; scroll-padding-inline: 14px; }
  .rl__list::-webkit-scrollbar { display: none; }
  .rl__item { flex: 0 0 47%; scroll-snap-align: start; }
  .rl .rl__name { font-size: min(5.6vw, 25px); }
}
@media (min-width: 900px) {
  .rl__list { display: flex; justify-content: center; gap: clamp(4px, 0.5vw, 10px); min-block-size: calc(min(100vw, var(--sf-max-width)) * 0.27 + 60px); padding-inline: ${GUTTER}; }
  .rl__item { flex: 1 1 0; max-inline-size: 300px; }
}
@media (prefers-reduced-motion: reduce) { .rl__sheet { transition: none; } }`,
    schema: { name: bi("لفّات الورق للأقسام", "Paper rolls of categories"), settings: [HEADING, ALL, linkSetting(), categoriesSetting(6), ...PAPER_SETTINGS] },
  };
}

// ── The presents ────────────────────────────────────────────────────────────

const PARCEL = `<article class="pz__box"${MO.item}><a class="pz__pack" href="{{ p.url }}" tabindex="-1" aria-hidden="true"><span class="pz__lid ${NTH("k")}"></span><span class="pz__body ${NTH("k")}"><span class="pz__tie"></span><span class="pz__open"><span class="pz__win">${photo("(min-width: 900px) 20vw, 42vw")}</span></span></span>${BOW("pz__bow")}</a>
<div class="pz__tag"><a class="pz__name" href="{{ p.url }}">{{ p.title }}</a><span class="pz__foot">${amount("pz__price")}${ADD}</span></div></article>`;
const FLAGS = `<div class="pz__flags" aria-hidden="true">{%- for i in (1..24) -%}<i class="${NTH("i")}"></i>{%- endfor -%}</div>`;

/** The presents (the signature): parcels piled in towers of two, the paper torn open on the product. Pointed at, the lid lifts and the paper opens wider. */
export function presents(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="pz{% if s.items.size > 3 %} pz--full{% endif %}" dir="{{ shop.dir }}" ${PAPER_VARS}>
${FLAGS}
${HEAD}
<ul class="pz__pile">{%- for i in (0..3) -%}{%- assign p = s.items[i] -%}{%- if p -%}<li class="pz__tower">{%- assign k = i -%}${PARCEL}{%- assign j = i | plus: 4 -%}{%- assign p = s.items[j] -%}{%- if p -%}{%- assign k = i | plus: 2 -%}${PARCEL}{%- endif -%}</li>{%- endif -%}{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BAND("pz", `linear-gradient(0deg, ${INK} 0 clamp(20px, 2vw, 34px), #fff 0 clamp(34px, 3.4vw, 58px), transparent 0), ${PINK}`)}
.pz { padding-block: clamp(92px, 9vw, 160px) clamp(34px, 3.4vw, 58px); }
${HEAD_CSS("pz")}
.pz__flags { position: absolute; inset-block-start: -4px; inset-inline: -20px; display: flex; }
.pz__flags i { --y: 0; --z: 30px; flex: 1 0 clamp(52px, 5.6vw, 104px); aspect-ratio: 0.86; border-block-start: 6px solid #fff; clip-path: polygon(0 0, 100% 0, 50% 100%); translate: 0 calc(var(--y) * clamp(3px, 0.32vw, 6px)); }
${[[0, 9], [4, 6], [7, 3], [8, 0], [8, 0], [7, -3], [4, -6], [0, -9]].map(([y, r], i) => `.pz__flags i:nth-child(8n + ${i + 1}) { --y: ${y}; rotate: ${r}deg; }`).join("\n")}
.pz__pile { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: end; gap: 34px 14px; padding-inline: 14px; }
.pz__tower { display: flex; flex-direction: column-reverse; align-items: center; min-inline-size: 0; }
.pz__box { position: relative; inline-size: 100%; }
.pz__box + .pz__box { inline-size: 86%; }
.pz__box:nth-child(2) .pz__win { aspect-ratio: 1.16; }
.pz__tower:nth-child(even) .pz__box:first-child .pz__win { aspect-ratio: 1.2; }
.pz__tower:nth-child(even) .pz__box + .pz__box { inline-size: 94%; }
.pz__tower:nth-child(even) .pz__box:nth-child(2) .pz__win { aspect-ratio: 1; }
.pz__pack { position: relative; display: block; text-decoration: none; }
.pz .pz__lid, .pz .pz__body { --z: 36px; }
.pz .pp2 { background: repeating-linear-gradient(118deg, #fff 0 calc(var(--z) * 0.3), ${SATIN} 0 calc(var(--z) * 0.52), #fff 0 calc(var(--z) * 0.82), ${PINK} 0 var(--z)); }
.pz__lid { position: absolute; z-index: 2; inset-block-start: 0; inset-inline: -5px; block-size: clamp(26px, 2.6vw, 44px); border-radius: 7px; box-shadow: inset 0 -9px 12px -4px ${SHADE(30)}, 0 5px 7px ${SHADE(32)}; transition: transform 0.45s cubic-bezier(0.3, 1.5, 0.5, 1); }
.pz__lid::after, .pz__tie { content: ""; position: absolute; inset-block: 0; inset-inline-start: calc(50% - clamp(9px, 0.9vw, 15px)); inline-size: clamp(18px, 1.8vw, 30px); background: ${satin(SATIN, "90deg")}; }
.pz__body { position: relative; display: block; padding: clamp(38px, 4.2vw, 72px) clamp(8px, 0.9vw, 16px) clamp(118px, 9.8vw, 154px); border-radius: 0 0 8px 8px; box-shadow: inset -14px 0 18px -14px ${SHADE(45)}, 0 8px 12px ${SHADE(24)}; }
.pz__open { position: relative; display: block; filter: drop-shadow(0 2px 3px ${SHADE(50)}); transition: transform 0.4s ease; }
.pz__win { display: block; aspect-ratio: 0.94; padding: 7% 5%; background: #fff; clip-path: ${tear(23, 18, 16, 13)}; }
.pz__win img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.4s ease; }
.pz .pz__bow { position: absolute; z-index: 3; inset-block-start: clamp(-14px, -0.8vw, -6px); inset-inline-start: 50%; inline-size: clamp(74px, 8vw, 138px); translate: -50% 0; filter: drop-shadow(0 4px 4px ${SHADE(34)}); transition: transform 0.45s cubic-bezier(0.3, 1.5, 0.5, 1); }
[dir="rtl"] .pz__bow { translate: 50% 0; }
.pz__box:nth-child(2) .pz__bow { --rb: ${INK}; }
.pz__box:nth-child(2) .pz__lid::after, .pz__box:nth-child(2) .pz__tie { background: ${satin(INK, "90deg")}; }
.pz__tag { --am: clamp(27px, 2.6vw, 42px); position: absolute; z-index: 3; inset-inline: clamp(8px, 1vw, 18px); inset-block-end: clamp(9px, 1vw, 16px); display: flex; flex-direction: column; justify-content: space-between; min-block-size: clamp(104px, 8.2vw, 128px); padding: 8px 10px 9px; padding-inline-start: 14px; border-radius: 12px; background: #fff; box-shadow: 0 4px 0 ${SHADE(26)}; }
.pz__name { display: flex; align-items: center; min-block-size: 44px; font-size: clamp(15px, 1.3vw, 21px); font-weight: 700; line-height: 1.32; text-decoration: none; }
.pz__name:hover { text-decoration: underline; }
.pz__foot { display: flex; align-items: center; justify-content: space-between; gap: 4px; }
.pz__price { color: ${BRAND}; }
@media (hover: hover) {
  .pz__box:hover { z-index: 4; }
  .pz__box:hover .pz__lid { transform: translateY(-20px) rotate(-3deg); }
  .pz__box:hover .pz__bow { transform: translateY(-24px) rotate(-3deg); }
  .pz__box:hover .pz__open { transform: scale(1.07); }
  .pz__box:hover .pz__win img { transform: scale(1.06); }
}
@media (max-width: 899px) { .pz .pz__price { flex-direction: column; gap: 0; } .pz__pile { margin-block-start: 10px; padding-inline: 12px; column-gap: 12px; } .pz__box + .pz__box { inline-size: 94%; } .pz__tag { --am: 25px; inset-inline: 6px; padding-inline: 9px 6px; } }
@media (min-width: 900px) { .pz__pile { grid-template-columns: repeat(auto-fit, minmax(0, 340px)); justify-content: center; gap: clamp(18px, 2.2vw, 38px); margin-block-start: clamp(20px, 2.4vw, 44px); padding-inline: ${GUTTER}; } .pz--full .pz__pile { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
@media (prefers-reduced-motion: reduce) { .pz__lid, .pz .pz__bow, .pz__open, .pz__win img { transition: none; } }`,
    schema: { name: bi("كومة الهدايا", "Pile of presents"), settings: [HEADING, ALL, linkSetting(), productsSetting(8), ...PAPER_SETTINGS, ...BUY_SETTINGS] },
  };
}

// ── Candles ─────────────────────────────────────────────────────────────────

/** A window at night: every pane is lit from inside by its candle, and the glow flickers; a photo fills the middle. */
export function litWindow(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="lw{% if s.image == blank %} lw--plain{% endif %}" dir="{{ shop.dir }}" ${PAPER_VARS}>
${HEAD}
<div class="lw__frame">${picture("image", "lw__scene", "(min-width: 900px) 27vw, 94vw", { alt: "image_alt" })}<ul class="lw__list">{%- for p in s.items limit: 8 -%}<li class="lw__pane"><a class="lw__link" href="{{ p.url }}"><span class="lw__photo">${photo("(min-width: 900px) 17vw, 44vw")}</span><span class="lw__name">{{ p.title }}</span></a><span class="lw__foot">${amount("lw__price")}${ADD}</span></li>{%- endfor -%}</ul></div>
<span class="lw__sill" aria-hidden="true"></span>
</section>
{%- endif -%}`,
    css: `${BAND("lw", INK)}
${HEAD_CSS("lw", "var(--lemon)", PINK)}
.lw__frame { --bar: clamp(8px, 0.9vw, 16px); position: relative; margin: clamp(12px, 2.4vw, 44px) 12px 0; padding: var(--bar); border-radius: clamp(14px, 1.6vw, 28px); background: var(--lilac); box-shadow: 0 0 90px 10px ${mix("var(--lemon)", 34)}; }
.lw__scene { inline-size: 100%; aspect-ratio: 1.1; margin-block-end: var(--bar); border-radius: 8px; object-fit: cover; object-position: 50% 82%; }
.lw__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--bar); }
.lw__pane { position: relative; isolation: isolate; display: flex; flex-direction: column; justify-content: space-between; min-inline-size: 0; overflow: hidden; padding: clamp(8px, 0.9vw, 16px); border-radius: 8px; background: radial-gradient(circle at 50% 36%, #fff 34%, #fff3cd 62%, var(--lemon)); }
.lw__pane::before { content: ""; position: absolute; z-index: -1; inset: 0; background: radial-gradient(circle at 50% 36%, transparent 42%, #ffb347); opacity: 0.32; animation: lw-glow 3.6s ease-in-out infinite alternate; }
.lw__pane:nth-child(3n + 2)::before { animation-delay: -1.3s; animation-duration: 2.8s; }
.lw__pane:nth-child(3n)::before { animation-delay: -2.2s; animation-duration: 4.4s; }
@keyframes lw-glow { 0% { opacity: 0.2; } 22% { opacity: 0.5; } 31% { opacity: 0.3; } 58% { opacity: 0.66; } 70% { opacity: 0.42; } 100% { opacity: 0.72; } }
.lw__link { display: block; text-decoration: none; }
.lw__photo { display: block; aspect-ratio: 1.08; }
.lw__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; mix-blend-mode: multiply; transition: transform 0.4s ease; }
.lw__link:hover img { transform: scale(1.06); }
.lw__name { display: flex; align-items: center; min-block-size: 48px; font-size: clamp(16px, 1.3vw, 21px); font-weight: 700; line-height: 1.32; }
.lw__foot { --am: clamp(28px, 2.4vw, 35px); display: flex; align-items: center; justify-content: space-between; gap: 4px; }
.lw__sill { position: relative; display: block; block-size: clamp(16px, 1.7vw, 30px); margin-inline: 4px; border-radius: 8px; background: linear-gradient(180deg, ${mix("var(--lilac)", 60, "#fff")} 40%, ${mix("var(--lilac)", 74, INK)} 0); }
@media (max-width: 899px) { .lw .lw__price { flex-direction: column; } }
@media (min-width: 900px) {
  .lw__frame { max-inline-size: calc(var(--sf-max-width) - ${PAD} * 2); margin-inline: auto; inline-size: calc(100% - ${PAD} * 2); }
  .lw__list { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.42fr) minmax(0, 1fr) minmax(0, 1fr); }
  .lw__scene { position: absolute; inset-block: var(--bar); inset-inline-start: calc(50% - (100% - var(--bar) * 6) * 0.131); inline-size: calc((100% - var(--bar) * 6) * 0.262); block-size: calc(100% - var(--bar) * 2); margin: 0; }
  .lw__pane:nth-child(4n + 3) { grid-column: 4; }
  .lw__pane:nth-child(4n + 1) { grid-column: 1; }
  .lw--plain .lw__list { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .lw--plain .lw__pane { grid-column: auto; }
  .lw__sill { max-inline-size: calc(var(--sf-max-width) - ${PAD}); margin-inline: auto; inline-size: calc(100% - ${PAD}); }
}
@media (prefers-reduced-motion: reduce) { .lw__pane::before { animation: none; } .lw__photo img { transition: none; } }`,
    schema: {
      name: bi("نافذة مضيئة", "Lit window"),
      settings: [HEADING, ALL, linkSetting(), photoSetting("image", "صورة وسط النافذة", "Photo in the middle of the window"), T("image_alt", "وصف الصورة", "Photo description"), productsSetting(8, { category: 1 }), ...PAPER_SETTINGS, ...BUY_SETTINGS],
    },
  };
}

// ── Ceramics ────────────────────────────────────────────────────────────────

const POSTMARK = `<svg class="st__mark" viewBox="0 0 420 170" aria-hidden="true"><circle cx="85" cy="85" r="78"/><circle cx="85" cy="85" r="54"/><path d="M85 52v66M56 68l58 34M56 102l58-34M170 40c30-24 50 24 80 0s50 24 80 0 50 24 80 0M174 70c30-24 50 24 80 0s50 24 80 0 46 24 76 0M174 100c30-24 50 24 80 0s50 24 80 0 46 24 76 0M170 130c30-24 50 24 80 0s50 24 80 0 50 24 80 0"/></svg>`;

/** Products as postage stamps: the price is the stamp's value, and a postmark runs over the large one. */
export function stamps(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="st" dir="{{ shop.dir }}" ${PAPER_VARS}>
${HEAD}
<ul class="st__list">{%- for p in s.items limit: 7 -%}<li class="st__item"${MO.item}><div class="st__in"><a class="st__link" href="{{ p.url }}">${amount("st__price")}<span class="st__photo">${photo("(min-width: 900px) 26vw, 60vw")}</span></a><div class="st__foot"><a class="st__name" href="{{ p.url }}">{{ p.title }}</a>${ADD}</div></div>{%- if forloop.first -%}${POSTMARK}{%- endif -%}</li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BAND("st", "var(--aqua)")}
${HEAD_CSS("st")}
.st__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 14px; margin-block-start: clamp(6px, 2.2vw, 40px); padding-inline: 16px; }
.st__item { --c: ${PINK}; position: relative; display: flex; min-inline-size: 0; padding: clamp(12px, 1.05vw, 18px); background: #fff; }
.st__item::after { content: ""; position: absolute; inset: -6px; border: 12px dotted var(--aqua); pointer-events: none; }
.st__item:nth-child(4n + 2) { --c: var(--lemon); }
.st__item:nth-child(4n + 3) { --c: var(--lilac); }
.st__item:nth-child(4n) { --c: #a9dcae; }
.st__in { display: flex; flex: 1; flex-direction: column; min-inline-size: 0; border: 2px solid ${INK}; background: var(--c); }
.st__link { display: block; flex: 1; text-decoration: none; }
.st__price { --am: clamp(33px, 3.3vw, 56px); padding: 4px clamp(8px, 0.9vw, 16px) 2px; }
.st .ad { --out: 13px; margin-inline-end: 17px; }
@media (min-width: 900px) and (max-width: 1239px) { .st .ad { --out: 7px; margin-inline: 7px 10px; } .st__item + .st__item .st__name { font-size: 14px; } }
.st__photo { display: block; margin-inline: clamp(6px, 0.7vw, 12px); padding: 6px; background: #fff; }
.st__photo img { inline-size: 100%; aspect-ratio: 1.12; object-fit: contain; transition: transform 0.4s ease; }
.st__link:hover img { transform: rotate(-3deg) scale(1.04); }
.st__foot { display: flex; align-items: center; justify-content: space-between; gap: 6px; min-block-size: 68px; padding: 8px 4px; padding-inline-start: clamp(8px, 0.9vw, 16px); }
.st__name { display: flex; flex: 1; align-items: center; min-inline-size: 0; min-block-size: 44px; overflow-wrap: anywhere; font-size: clamp(15px, 1.25vw, 20px); font-weight: 700; line-height: 1.32; text-decoration: none; }
.st__name:hover { text-decoration: underline; }
.st__mark { position: absolute; z-index: 1; inset-block-start: 15%; inset-inline-end: -4%; inline-size: 50%; fill: none; stroke: ${INK}; stroke-width: 5; opacity: 0.62; pointer-events: none; }
@media (max-width: 899px) {
  .st__item:first-child { grid-column: 1 / -1; }
  .st__item:first-child .st__price { --am: 62px; }
  .st__item:first-child .st__name { font-size: 21px; }
  .st__item + .st__item .ad { --out: 7px; margin-inline-end: 9px; }
  .st__item + .st__item .st__name { flex: 1 0 100%; padding-inline-end: 8px; }
  .st__item + .st__item .st__foot { flex-wrap: wrap; justify-content: flex-end; gap: 0; }
}
@media (min-width: 900px) {
  .st__list { grid-template-columns: minmax(0, 1.96fr) repeat(3, minmax(0, 1fr)); gap: clamp(18px, 1.8vw, 32px); padding-inline: ${GUTTER}; }
  .st__item:first-child { grid-row: span 2; }
  .st__item:first-child .st__link { display: flex; flex-direction: column; }
  .st__item:first-child .st__photo { display: grid; flex: 1; align-items: center; }
  .st__item:first-child .st__photo img { aspect-ratio: 1; }
  .st__item:first-child .st__price { --am: clamp(70px, 7.4vw, 128px); }
  .st__item:first-child .st__name { font-family: var(--sf-font-heading); font-size: clamp(26px, 2.6vw, 44px); }
}
@media (prefers-reduced-motion: reduce) { .st__photo img { transition: none; } }`,
    schema: { name: bi("طوابع بريد", "Postage stamps"), settings: [HEADING, ALL, linkSetting(), productsSetting(7, { category: 2 }), ...PAPER_SETTINGS, ...BUY_SETTINGS] },
  };
}

// ── Knitting ────────────────────────────────────────────────────────────────

/** A patchwork quilt: each product is two patches sewn together, its photo and a coloured one with its name and price. */
export function quilt(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="qu" dir="{{ shop.dir }}" ${PAPER_VARS}>
${HEAD}
<div class="qu__bind pp pp2"><ul class="qu__list">{%- for p in s.items -%}<li class="qu__item"><a class="qu__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 17vw, 46vw")}</a><div class="qu__patch"><a class="qu__name" href="{{ p.url }}">{{ p.title }}</a><span class="qu__foot">${amount("qu__price")}${ADD}</span></div></li>{%- endfor -%}</ul></div>
</section>
{%- endif -%}`,
    css: `${BAND("qu", "var(--lemon)")}
${HEAD_CSS("qu", BRAND)}
.qu .qu__bind { --z: 30px; margin: clamp(6px, 2.2vw, 40px) 12px 0; padding: clamp(10px, 1.1vw, 20px); border-radius: clamp(16px, 1.6vw, 28px); box-shadow: 0 14px 20px ${SHADE(24)}; }
.qu__list { display: grid; overflow: hidden; border-radius: clamp(8px, 0.9vw, 16px); }
.qu__item { --c: var(--lilac); display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); min-inline-size: 0; }
.qu__item:nth-child(5n + 2) { --c: ${PINK}; }
.qu__item:nth-child(5n + 3) { --c: var(--aqua); }
.qu__item:nth-child(5n + 4) { --c: #ffb088; }
.qu__item:nth-child(5n) { --c: #a9dcae; }
.qu__photo, .qu__patch { position: relative; min-inline-size: 0; }
.qu__patch { aspect-ratio: 1; }
.qu__photo { overflow: hidden; background: #fff; }
.qu__photo::after, .qu__patch::after { content: ""; position: absolute; inset: 7px; border: 2px dashed ${SHADE(62)}; border-radius: 6px; pointer-events: none; }
.qu__photo img { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; padding: 13px; object-fit: contain; transition: transform 0.4s ease; }
.qu__item:hover img { transform: scale(1.06); }
.qu__patch { --am: clamp(32px, 2.9vw, 44px); display: flex; flex-direction: column; justify-content: space-between; padding: clamp(18px, 1.6vw, 24px); background: var(--c); }
.qu__name { font-family: var(--sf-font-heading); font-size: clamp(22px, 1.95vw, 29px); font-weight: 700; line-height: 1.24; min-block-size: 44px; text-decoration: none; }
.qu__name:hover { text-decoration: underline; }
.qu__foot { display: flex; align-items: flex-end; justify-content: space-between; gap: 4px; }
.qu .qu__price { flex-direction: column; gap: 0; }
.qu .ad { --out: 12px; }
@media (max-width: 899px) { .qu__item:nth-child(even) .qu__photo { order: 1; } }
@media (min-width: 900px) {
  .qu .qu__bind { max-inline-size: calc(var(--sf-max-width) - ${PAD} * 2); margin-inline: auto; inline-size: calc(100% - ${PAD} * 2); }
  .qu__list { grid-template-columns: repeat(auto-fit, minmax(0, calc(100% / 3))); justify-content: center; }
  .qu__item:nth-child(6n + 4) .qu__photo, .qu__item:nth-child(6n + 5) .qu__photo, .qu__item:nth-child(6n) .qu__photo { order: 1; }
}
@media (min-width: 900px) and (max-width: 1199px) { .qu__name { font-size: 20px; } .qu__patch { --am: 26px; padding: 16px; } }
@media (prefers-reduced-motion: reduce) { .qu__photo img { transition: none; } }`,
    schema: { name: bi("مفرش الرقع", "Patchwork quilt"), settings: [HEADING, ALL, linkSetting(), productsSetting(6, { category: 3 }), ...PAPER_SETTINGS, ...BUY_SETTINGS] },
  };
}

// ── Best sellers ────────────────────────────────────────────────────────────

/** Best sellers on wide satin ribbons laid across the page, each cut to another length. */
export function ribbons(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="rw" dir="{{ shop.dir }}" ${PAPER_VARS}>
${HEAD}
<ul class="rw__list">{%- for p in s.items limit: 6 -%}<li class="rw__item"${MO.item}><div class="rw__band"><a class="rw__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 11vw, 24vw")}</a><a class="rw__name" href="{{ p.url }}">{{ p.title }}</a>${amount("rw__price")}${ADD}</div></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BAND("rw", SATIN)}
${HEAD_CSS("rw", "#fff", "var(--lemon)")}
.rw__list { display: grid; gap: clamp(10px, 1vw, 18px); margin-block-start: clamp(4px, 2vw, 36px); }
.rw__item { --c: var(--lilac); --end: 5%; filter: drop-shadow(0 7px 6px ${SHADE(34)}); }
.rw__item:nth-child(5n + 2) { --c: var(--lemon); --end: 13%; }
.rw__item:nth-child(5n + 3) { --c: var(--aqua); --end: 1%; }
.rw__item:nth-child(5n + 4) { --c: ${PINK}; --end: 9%; }
.rw__item:nth-child(5n) { --c: #fff; --end: 3%; }
.rw__band { --cut: clamp(20px, 3vw, 54px); display: flex; align-items: center; gap: clamp(8px, 2vw, 34px); min-block-size: clamp(96px, 9.4vw, 164px); margin-inline-end: var(--end); padding-block: 8px; padding-inline: ${GUTTER} calc(var(--cut) + 10px); background: linear-gradient(180deg, ${mix("var(--c)", 84, INK)}, var(--c) 10%, ${mix("var(--c)", 62, "#fff")} 34%, var(--c) 62%, ${mix("var(--c)", 86, INK)}); clip-path: polygon(0 0, 100% 0, calc(100% - var(--cut)) 50%, 100% 100%, 0 100%); transition: padding-inline-start 0.35s ease; }
[dir="rtl"] .rw__band { clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%, var(--cut) 50%); }
.rw__photo { flex: none; overflow: hidden; inline-size: clamp(76px, 8.2vw, 142px); aspect-ratio: 1; border-radius: clamp(12px, 1.2vw, 22px); background: #fff; box-shadow: 0 3px 5px ${SHADE(30)}; }
.rw__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; }
.rw__name { display: flex; flex: 1; align-items: center; min-block-size: 48px; min-inline-size: 0; padding-block: 8px; font-family: var(--sf-font-heading); font-size: clamp(18px, 3.1vw, 54px); font-weight: 700; line-height: 1.25; text-decoration: none; }
.rw__name:hover { text-decoration: underline; }
.rw__price { --am: clamp(26px, 4.2vw, 74px); flex: none; }
.rw .ad { --loop: ${BRAND}; inline-size: clamp(46px, 4.4vw, 70px); block-size: clamp(46px, 4.4vw, 70px); }
@media (min-width: 900px) { .rw .ad { --out: clamp(17px, 1.9vw, 30px); } }
@media (max-width: 899px) {
  .rw .rw__item { --end: 0px; }
  .rw .rw__item:nth-child(even) { --end: 14px; }
  .rw .rw__band { padding-inline-start: 10px; }
  .rw .rw__price { flex-direction: column; gap: 0; }
  .rw .ad { --out: 8px; }
}
@media (hover: hover) and (min-width: 900px) { .rw__item:hover .rw__band { padding-inline-start: calc(${GUTTER} + 26px); } }
@media (prefers-reduced-motion: reduce) { .rw__band { transition: none; } }`,
    schema: { name: bi("شرائط الأكثر طلبًا", "Ribbons of best sellers"), settings: [HEADING, ALL, linkSetting(), productsSetting(5, { source: "best-sellers" }), ...PAPER_SETTINGS, ...BUY_SETTINGS] },
  };
}

// ── Newsletter, header, footer ──────────────────────────────────────────────

/** The newsletter: a letter tied with a bow on striped paper, beside a photo of parcels. */
export function letterNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    markup: base.markup.replace(`<div class="nl__card">`, `<div class="nl__card">${BOW("nl__bow")}`),
    css: `${base.css}
${BOW_CSS}
.nl.nl--photo { overflow: hidden; background: repeating-linear-gradient(118deg, ${PINK} 0 18px, #fff 0 26px, ${PINK} 0 44px, ${SATIN} 0 52px); }
.nl.nl--photo .nl__inner { max-inline-size: none; padding: 0; gap: 0; }
.nl.nl--photo .nl__media { border-radius: 0; }
.nl.nl--photo .nl__card { position: relative; justify-content: center; gap: 18px; margin: 0 16px; padding: 64px 22px 26px; border-radius: 18px; background: #fff; box-shadow: 0 16px 22px ${SHADE(30)}; }
.nl .nl__bow { position: absolute; inset-block-start: -38px; inset-inline-start: 24px; inline-size: 150px; filter: drop-shadow(0 6px 5px ${SHADE(30)}); }
.nl.nl--photo .nl__title { color: ${BRAND}; font-size: clamp(46px, 5.6vw, 100px); font-weight: 700; line-height: 1.2; }
.nl.nl--photo[dir="ltr"] .nl__title { line-height: 1.05; }
.nl.nl--photo .nl__line { color: ${INK}; font-size: clamp(18px, 1.5vw, 24px); }
.nl.nl--photo .nl__form { inline-size: 100%; }
@media (max-width: 899px) { .nl.nl--photo .nl__media { aspect-ratio: 1.15; } .nl.nl--photo .nl__media img { object-position: 50% 78%; } .nl.nl--photo .nl__card { margin-block: -34px 30px; } }
@media (min-width: 900px) {
  .nl.nl--photo .nl__media { block-size: 100%; aspect-ratio: auto; min-block-size: clamp(560px, 48vw, 900px); }
  .nl.nl--photo .nl__media img { object-position: 50% 84%; }
  .nl.nl--photo .nl__card { align-self: center; margin: 60px clamp(28px, 4.4vw, 90px); padding: clamp(60px, 6vw, 100px) clamp(28px, 3.4vw, 64px) clamp(30px, 3vw, 54px); }
  .nl .nl__bow { inline-size: clamp(170px, 16vw, 280px); inset-block-start: clamp(-96px, -5.4vw, -56px); }
}`,
  };
}

/** The header is a white label tied with the page's ribbon: the name in the middle over a bow. */
export function labelHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    markup: base.markup.replace(`<div class="hb__edge`, `<span class="hb__tie" aria-hidden="true">${BOW("hb__bow")}</span><div class="hb__edge`),
    css: `${base.css}
${BOW_CSS}
.hb { --hb-bg: #fff; }
.hb .hb__note { background: ${INK}; color: #fff; font-size: 15px; }
.hb .hb__bar { min-block-size: 66px; }
.hb .hb__name { color: ${BRAND}; font-size: clamp(33px, 3.3vw, 54px); font-weight: 700; line-height: 1.35; }
.hb .hb__cart { border-radius: 15px; background: ${INK}; color: #fff; }
.hb .hb__cart:hover { background: ${BRAND}; }
.hb .hb__link, .hb .hb__icon, .hb summary { border-radius: 14px; }
.hb__tie { position: relative; display: block; block-size: 16px; background: ${satin(SATIN)}; }
.hb .hb__bow { position: absolute; inset-inline-start: calc(50% - 31px); inset-block-start: -7px; inline-size: 62px; }
@media (min-width: 960px) { .hb .hb__bar { min-block-size: 84px; } .hb__tie { block-size: 20px; } .hb .hb__bow { inline-size: 84px; inset-inline-start: calc(50% - 42px); inset-block-start: -9px; } }`,
  };
}

/** The footer is the bottom of the parcel: one last ribbon and bow, and the shop's name as large as the page. */
export function parcelFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    markup: base.markup.replace(`<div class="fb__in">`, `<span class="fb__sash" aria-hidden="true">${BOW("fb__bow")}</span><div class="fb__in">`),
    css: `${base.css}
${BOW_CSS}
.fb { --fb-bg: ${INK}; --fb-ink: #fff; overflow: hidden; }
.fb__sash { position: relative; display: block; block-size: clamp(30px, 2.9vw, 50px); margin-block-start: clamp(34px, 3.4vw, 60px); background: ${satin(SATIN)}; }
.fb .fb__bow { position: absolute; inset-inline-start: calc(50% - clamp(65px, 7vw, 120px)); inset-block-start: 50%; inline-size: clamp(130px, 14vw, 240px); translate: 0 -42%; }
.fb .fb__h { color: ${PINK}; font-size: 25px; }
.fb .fb__name { color: ${PINK}; font-size: clamp(38px, 3.6vw, 60px); }
.fb .fb__about { font-size: 20px; }
.fb .fb__big { margin-block: clamp(20px, 2vw, 40px) 0; color: ${PINK}; font-size: clamp(120px, 30vw, 500px); font-weight: 700; line-height: 1.42; }
.fb[dir="ltr"] .fb__big { font-size: clamp(60px, 19.5vw, 340px); line-height: 1.35; }`,
  };
}
