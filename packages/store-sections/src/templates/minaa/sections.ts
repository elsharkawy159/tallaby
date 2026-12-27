/**
 * Minaa's own sections: a container port. A crane rolls on the header's
 * lattice girder and lowers a generator beside a ship, in front of a long
 * container with the heading painted over its ribs. Categories are closed
 * container doors, safety gear hangs as mandatory signs, the newest products
 * stand in open containers stacked in uneven columns with the heading in the
 * sky above the low ones (the signature), machines arrive in wooden crates,
 * and a forklift carries one product on its forks. Every list is the store's
 * own; an empty one draws nothing. Logical CSS, no script. No React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, CUTOUT, GUTTER, linkSetting, mix, MO, moWords, PAD, photo, photoSetting,
  picture, PLUS, productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

const INK = "var(--sf-ink)";
const FOG = "var(--sf-paper)";
const TEAL = "var(--sf-brand)";
const ON_TEAL = "var(--sf-brand-ink)";
const ORANGE = "var(--sf-sun)";
const STEEL = "var(--sf-shelf)";
/** The sea under the fog. */
const SEA = mix(TEAL, 34, STEEL);
const BLACK = "font-family: var(--sf-font-heading); font-weight: 900;";

// ── Paint and steel ─────────────────────────────────────────────────────────

const colour = (id: string, ar: string, en: string, value: string) => ({ id, type: "color", label: bi(ar, en), default: value });
const RUST_SETTING = colour("rust", "طلاء أحمر صدئ", "Rust red paint", "#a8402c");
const PAINT_SETTINGS = [RUST_SETTING, colour("ochre", "طلاء أصفر", "Ochre paint", "#f0b341"), colour("navy", "طلاء كحلي", "Navy paint", "#1f4372")];
const PAINT_VARS = `style="--rust: {{ s.rust }}; --ochre: {{ s.ochre }}; --navy: {{ s.navy }}"`;
/** Five paints in turn: `--p` is the steel, `--t` what is painted on it, `--a` and `--ai` the add button and its ink. */
const PAINTS = (sel: string) => `
${sel} { --p: var(--rust); --t: #fff; --a: ${ORANGE}; --ai: ${INK}; }
${sel}:nth-child(5n+2) { --p: ${TEAL}; }
${sel}:nth-child(5n+3) { --p: var(--ochre); --t: ${INK}; --a: ${INK}; --ai: ${FOG}; }
${sel}:nth-child(5n+4) { --p: var(--navy); }
${sel}:nth-child(5n) { --p: ${FOG}; --t: ${INK}; --a: ${TEAL}; --ai: ${ON_TEAL}; }`;

/** The press lines of a steel wall, laid over its paint (and over whatever is painted on it). `--rib` is one rib. */
const RIBS = (turn = "90deg", depth = 0.24) =>
  `repeating-linear-gradient(${turn}, rgb(0 0 0 / ${depth}) 0 calc(var(--rib) * 0.07), rgb(0 0 0 / ${depth * 0.45}) 0 calc(var(--rib) * 0.3), transparent 0 calc(var(--rib) * 0.64), rgb(255 255 255 / ${depth * 0.7}) 0 calc(var(--rib) * 0.72), transparent 0 var(--rib))`;

const CORNERS = ["0 0", "100% 0", "0 100%", "100% 100%"];
/** The four corner castings of a container, each with its oval lock hole. */
const CASTINGS = (w: string, h: string, steel = mix("var(--p)", 62, "#000")) =>
  [
    ...CORNERS.map((at) => `radial-gradient(ellipse 27% 24%, #06121a 92%, transparent) ${at} / ${w} ${h} no-repeat`),
    ...CORNERS.map((at) => `linear-gradient(${steel}, ${steel}) ${at} / ${w} ${h} no-repeat`),
  ].join(", ");
/** Four small lock holes, for a button. */
const HOLES = (ink: string, x: number, y: number) =>
  [`${x}px ${y}px`, `calc(100% - ${x}px) ${y}px`, `${x}px calc(100% - ${y}px)`, `calc(100% - ${x}px) calc(100% - ${y}px)`]
    .map((at) => `radial-gradient(ellipse 4px 2.6px at ${at}, ${ink} 88%, transparent)`)
    .join(", ");

/** Quay cranes on the horizon; `legs` is how far down they stand. */
const CRANES = (cls: string, legs = 300) => {
  const crane = (x: number, y: number, s: number) =>
    `<g transform="translate(${x} ${y}) scale(${s})"><path d="M96 ${legs}V108M196 ${legs}V108M96 206H196M96 108L196 206M196 108L96 206M8 104H520M150 104V18M150 22L18 104M150 22L330 104M150 22L510 104"/><path d="M420 104V168M452 104V168"/><path class="${cls}-box" d="M392 168H480V206H392Z"/></g>`;
  return `<svg class="${cls}" viewBox="0 0 900 300" aria-hidden="true">${crane(0, 0, 1)}${crane(520, 105, 0.65)}</svg>`;
};
const CRANES_CSS = (cls: string, color: string) => `
.${cls} { position: absolute; z-index: -1; overflow: visible; }
.${cls} path { fill: none; stroke: ${color}; stroke-width: 7; stroke-linejoin: round; }
.${cls} .${cls}-box { fill: ${color}; }`;

// ── Words, prices and buttons ───────────────────────────────────────────────

/** The amount in the heading face, the currency small beside it. */
const cost = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const COST_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1.1; }
.${cls} b { ${BLACK} font-size: ${size}; line-height: 1.2; }
.${cls} small { font-size: 14px; font-weight: 700; }
.${cls} s { font-size: 14px; font-weight: 700; }`;

const ADD = (cls: string) => buy(cls, { bare: true, icon: PLUS });
/** The add button: a corner casting with its four lock holes. */
const BLOCK_CSS = (cls: string, face: string, ink: string) => `
.${cls} { display: grid; flex: none; place-items: center; inline-size: 52px; block-size: 52px; border-radius: 4px; background: ${HOLES(ink, 9, 8)}, ${face}; color: ${ink}; text-decoration: none; transition: scale 0.18s ease; }
.${cls} svg { inline-size: 26px; block-size: 26px; stroke-width: 3.4; }
.${cls}:hover { scale: 1.08; }
.${cls}.is-sold { inline-size: auto; block-size: auto; min-block-size: 34px; padding-inline: 10px; font-size: 13px; font-weight: 700; scale: none; }`;
/** A button with words: a steel plate with a lip along its foot. */
const PLATE_CSS = (cls: string, face = ORANGE, ink = INK) => `
.${cls} { display: inline-flex; flex: none; align-items: center; justify-content: center; gap: 12px; min-block-size: 58px; padding: 6px 28px 11px; border-radius: 4px; background: ${HOLES(ink, 11, 10)}, linear-gradient(transparent calc(100% - 6px), rgb(0 0 0 / 0.24) 0), ${face}; color: ${ink}; font-size: 18px; font-weight: 700; line-height: 1.35; text-align: center; text-decoration: none; transition: translate 0.18s ease; }
.${cls} svg { flex: none; stroke-width: 3; }
.${cls}:hover { translate: 0 -3px; }
.${cls}.is-sold { background: none; color: inherit; translate: none; }`;

const HEADING = T("heading", "العنوان", "Heading");
const ALL = T("button", "نص رابط عرض الكل", "View-all text");
const H2 = `{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}`;
const H2_CSS = (cls: string, color: string, size = "clamp(40px, 6vw, 104px)", sizeEn = "clamp(38px, 5.6vw, 98px)") => `
.${cls} h2 { color: ${color}; ${BLACK} font-size: ${size}; line-height: 1.32; text-wrap: balance; }
.${cls}[dir="ltr"] h2 { font-size: ${sizeEn}; line-height: 1.06; }`;
const allLink = (cls: string) => `{%- if s.button != blank and s.link != blank -%}<a class="${cls}" href="{{ s.link }}"><span data-setting="button">{{ s.button }}</span>${ARROW}</a>{%- endif -%}`;

// ── The crane ───────────────────────────────────────────────────────────────

/** The hero: the load hangs from the header's girder, in front of a painted container on a ship's deck. */
export function craneHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
<section class="qc{% if s.heading.size > 26 %} qc--long{% endif %}{% if s.image == blank %} qc--bare{% endif %}" dir="{{ shop.dir }}" style="--rust: {{ s.rust }}" aria-label="${tr("الرئيسية", "Hero")}">${CRANES("qc__far")}
<div class="qc__box"><h1 class="qc__title" data-setting="heading"${MO.head}>{{ s.heading }}</h1></div>
<div class="qc__hull"><div class="qc__say">{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}${allLink("qc__btn")}</div></div>
{%- if s.image -%}<div class="qc__crane"><i class="qc__trolley" aria-hidden="true"></i><div class="qc__load"><i class="qc__rope" aria-hidden="true"></i>${picture("image", "qc__pic", "(min-width: 900px) 36vw, 76vw", { eager: true, alt: "image_alt" })}</div></div>{%- endif -%}
<i class="qc__sea" aria-hidden="true"></i>
</section>`,
    css: `${BASE_CSS}
.qc { --u: min(1vw, 17px); --rib: 34px; position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: linear-gradient(${mix(FOG, 50, "#fff")}, ${FOG} 60%); color: ${INK}; }
.qc *, .qc *::before, .qc *::after { box-sizing: border-box; }
${CRANES_CSS("qc__far", mix(STEEL, 82, TEAL))}
[dir="rtl"] .qc__far { transform: scaleX(-1); }
.qc__box { --p: ${TEAL}; position: relative; background: ${TEAL}; border-block: clamp(10px, 1.1vw, 18px) solid ${mix(TEAL, 80, "#000")}; }
.qc__box::before { content: ""; position: absolute; z-index: 1; inset: 0; background: ${RIBS()}; pointer-events: none; }
.qc__box::after { content: ""; position: absolute; z-index: 2; inset-block: calc(clamp(10px, 1.1vw, 18px) * -1); inset-inline: 0; background: ${CASTINGS("clamp(30px, 3vw, 52px)", "clamp(26px, 2.6vw, 44px)", mix(TEAL, 58, "#000"))}; pointer-events: none; }
.qc__title { color: #fff; ${BLACK} text-wrap: balance; }
.qc__hull { position: relative; isolation: isolate; color: ${FOG}; }
.qc__hull::before { content: ""; position: absolute; z-index: -1; inset: 0; background: linear-gradient(${mix(INK, 62, STEEL)} 0 8px, ${INK} 0 calc(100% - clamp(34px, 4vw, 66px)), var(--rust) 0); clip-path: polygon(0 0, 100% 0, calc(100% - 13vw) 100%, 0 100%); }
[dir="rtl"] .qc__hull::before { clip-path: polygon(0 0, 100% 0, 100% 100%, 13vw 100%); }
.qc__say p { font-weight: 700; text-wrap: balance; }
.qc__sea { position: absolute; z-index: 1; inset-inline: 0; inset-block-end: 0; block-size: clamp(30px, 3.4vw, 58px); background: radial-gradient(circle at 50% -34px, transparent 46px, ${SEA} 47px) 50% 0 / 62px 100%; }
.qc::before { content: ""; position: absolute; z-index: -1; inset-inline: 0; inset-block-end: 0; block-size: clamp(90px, 9vw, 150px); background: ${mix(SEA, 60, FOG)}; }
.qc__crane { z-index: 3; }
.qc__trolley { position: relative; display: block; inline-size: clamp(92px, 9vw, 150px); block-size: clamp(15px, 1.5vw, 24px); margin-inline: auto; border-radius: 0 0 5px 5px; background: radial-gradient(circle at 18% 20%, ${ORANGE} 5px, transparent 6px), radial-gradient(circle at 82% 20%, ${ORANGE} 5px, transparent 6px), ${INK}; }
.qc__load { transform-origin: 50% 0; }
.qc__rope { display: block; inline-size: clamp(22px, 2.2vw, 38px); margin-inline: auto; border-inline: clamp(3px, 0.3vw, 5px) solid ${INK}; }
.qc__pic { inline-size: 100%; block-size: auto; }
${PLATE_CSS("qc__btn")}
${ARROW_CSS}
@media (max-width: 899px) {
  .qc { display: flex; flex-direction: column; }
  .qc__crane { order: -1; inline-size: min(72vw, 440px); margin-inline: auto; margin-block-end: max(-5vw, -30px); }
  .qc__rope { block-size: 10px; }
  .qc__far { inline-size: 150vw; inset-block-start: 26vw; inset-inline-start: -22vw; }
  .qc__box { inline-size: calc(100% + 24px); margin-inline: -12px; padding: min(9vw, 54px) 40px min(7vw, 42px); text-align: center; }
  .qc__title { font-size: min(13.4vw, 84px); line-height: 1.3; }
  .qc[dir="ltr"] .qc__title { font-size: min(12vw, 84px); line-height: 1.1; }
  .qc--long .qc__title.qc__title { font-size: min(10vw, 64px); }
  .qc__hull { padding: 26px ${PAD} 92px; }
  .qc__say { display: grid; gap: 16px; text-align: center; }
  .qc__say p { font-size: 18px; line-height: 1.6; }
  .qc__btn { inline-size: min(100%, 440px); margin-inline: auto; }
}
@media (min-width: 900px) {
  .qc { padding-block-start: calc(var(--u) * 7); }
  .qc__far { inline-size: calc(var(--u) * 52); inset-block-start: 4px; inset-inline-start: calc(${GUTTER} + var(--u) * 5); }
  .qc__box { display: grid; align-items: center; inline-size: calc(100% - 3vw + 60px); min-block-size: calc(var(--u) * 28.6); margin-inline-start: -60px; padding-block: calc(var(--u) * 1.4); padding-inline: calc(${GUTTER} + 60px) calc(5vw + var(--u) * 33); }
  .qc--bare .qc__box { padding-inline-end: ${PAD}; }
  .qc__title { font-size: calc(var(--u) * 7.2); line-height: 1.36; }
  .qc[dir="ltr"] .qc__title { font-size: calc(var(--u) * 7); line-height: 1.08; }
  .qc--long .qc__title.qc__title { font-size: calc(var(--u) * 5); }
  .qc__hull { inline-size: 98%; padding-block: calc(var(--u) * 2.6) calc(var(--u) * 7.4); padding-inline: ${GUTTER} calc(5vw + var(--u) * 38); }
  .qc__say { display: flex; align-items: center; justify-content: space-between; gap: 30px; }
  .qc__say p { max-inline-size: 24ch; font-size: clamp(18px, calc(var(--u) * 1.6), 28px); line-height: 1.55; }
  .qc__crane { position: absolute; inset-block-start: 0; inset-inline-end: 5vw; inline-size: calc(var(--u) * 36); }
  .qc__rope { block-size: calc(var(--u) * 3.2); }
}
@media (prefers-reduced-motion: no-preference) {
  .qc__load { animation: qc-lower 1.7s cubic-bezier(0.2, 0.75, 0.25, 1) backwards, qc-sway 7s 1.7s ease-in-out infinite; }
}
@keyframes qc-lower { from { translate: 0 -62%; } to { translate: 0 0; } }
@keyframes qc-sway { 0%, 100% { rotate: 0deg; } 25% { rotate: 0.7deg; } 75% { rotate: -0.7deg; } }`,
    schema: {
      name: bi("الواجهة: حمولة معلّقة بالرافعة", "Hero: a load on the crane"),
      settings: [
        HEADING,
        T("line", "الوصف", "Line"),
        T("button", "نص الزر", "Button text"),
        linkSetting(),
        photoSetting("image", "صورة كبيرة بخلفية شفافة", "Large picture with a transparent background"),
        T("image_alt", "وصف الصورة", "Picture description"),
        RUST_SETTING,
      ],
    },
  };
}

// ── Categories ──────────────────────────────────────────────────────────────

/** Categories as the closed doors of containers standing side by side: the name on the header beam, the photo on a plate between the lock rods. */
export function closedDoors(): KitSection {
  const rod = (x: string) => `linear-gradient(90deg, #f3f7f7 0 25%, #a9b8bb 0 70%, #62747a 0) ${x} 0 / 9px 100% no-repeat`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="dr" dir="{{ shop.dir }}" ${PAINT_VARS}>
<div class="dr__head">${H2}</div>
<ul class="dr__row dr__row--{{ s.categories.size | at_most: 7 }}">{%- for c in s.categories -%}<li class="dr__item"><a class="dr__door" href="{{ c.url }}"><b class="dr__name"><span>{{ c.title }}</span></b><span class="dr__leaf"><span class="dr__plate">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 18vw, 40vw">{%- endif -%}</span></span></a></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.dr { box-sizing: border-box; overflow: hidden; background: ${SEA}; color: ${INK}; }
.dr *, .dr *::before, .dr *::after { box-sizing: border-box; }
.dr__head { padding: clamp(26px, 3vw, 52px) ${PAD} clamp(18px, 2.2vw, 38px); text-align: center; }
${H2_CSS("dr", INK)}
.dr__row { display: flex; flex-wrap: wrap; justify-content: center; margin: 0; padding: 0; list-style: none; }
.dr__item { flex: 1 1 50%; min-inline-size: 0; }
${PAINTS(".dr__item")}
.dr__door { position: relative; display: grid; grid-template-rows: auto minmax(0, 1fr); block-size: 100%; border-inline: clamp(7px, 0.8vw, 13px) solid ${mix("var(--p)", 84, "#000")}; border-block-end: clamp(12px, 1.3vw, 22px) solid ${mix("var(--p)", 84, "#000")}; background: var(--p); color: var(--t); text-decoration: none; }
.dr__door::after { content: ""; position: absolute; inset-block: 0 calc(clamp(12px, 1.3vw, 22px) * -1); inset-inline: calc(clamp(7px, 0.8vw, 13px) * -1); background: ${CASTINGS("clamp(24px, 2.4vw, 40px)", "clamp(20px, 2vw, 34px)")}; pointer-events: none; }
.dr__name { display: grid; place-items: center; min-block-size: clamp(86px, 8.4vw, 140px); padding: 10px clamp(18px, 2.2vw, 36px); border-block-end: 4px solid ${mix("var(--p)", 62, "#000")}; ${BLACK} font-size: 20px; line-height: 1.4; text-align: center; text-wrap: balance; overflow-wrap: anywhere; }
.dr__leaf { --rib: clamp(44px, 4.4vw, 74px); position: relative; display: grid; place-items: center; padding: clamp(18px, 2vw, 34px) 0 clamp(34px, 3.6vw, 60px); background:
  ${rod("9%")}, ${rod("39%")}, ${rod("61%")}, ${rod("91%")},
  linear-gradient(90deg, transparent calc(50% - 3px), ${mix("var(--p)", 40, "#000")} 0 calc(50% + 3px), transparent 0),
  ${RIBS("180deg", 0.2)}; }
.dr__leaf::before, .dr__leaf::after { content: ""; position: absolute; inset-block-end: clamp(13px, 1.4vw, 24px); inline-size: 26%; block-size: clamp(8px, 0.8vw, 13px); border-radius: 3px; background: linear-gradient(#f3f7f7 0 30%, #a9b8bb 0 74%, #62747a 0); }
.dr__leaf::before { inset-inline-start: 12%; }
.dr__leaf::after { inset-inline-end: 12%; }
.dr__plate { position: relative; z-index: 1; display: block; inline-size: min(78%, 260px); aspect-ratio: 1; padding: 6%; border-radius: 4px; background: ${HOLES("#8a9a9e", 12, 12)}, #fff; box-shadow: 0 0 0 4px ${mix("var(--p)", 62, "#000")}; transition: translate 0.25s ease; }
.dr__plate img { inline-size: 100%; block-size: 100%; object-fit: contain; mix-blend-mode: multiply; }
.dr__door:hover .dr__plate { translate: 0 -8px; }
@media (max-width: 699px) { .dr__item:last-child:nth-child(odd) .dr__plate { inline-size: min(52%, 220px); } }
@media (min-width: 700px) {
  .dr__item { flex-basis: 18%; }
  .dr__row--7 .dr__item { flex-basis: 24%; }
  .dr__row--6 .dr__item { flex-basis: 16%; }
  .dr__row--1 .dr__item, .dr__row--2 .dr__item, .dr__row--3 .dr__item { flex: 0 1 min(400px, 33.3%); }
  .dr__name { padding-inline: clamp(8px, 1.8vw, 30px); font-size: clamp(17px, 1.85vw, 32px); }
}`,
    schema: { name: bi("الأقسام على أبواب حاويات", "Categories on container doors"), settings: [HEADING, categoriesSetting(6), ...PAINT_SETTINGS] },
  };
}

// ── Safety gear ─────────────────────────────────────────────────────────────

/** Safety gear as mandatory signs: a teal disc over a teal name plate, the heading filling what the last row leaves free. */
export function signBoard(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
{%- assign over = s.items.size | modulo: 4 -%}{%- assign free = 4 | minus: over -%}
<section class="sb{% if s.heading.size > 26 %} sb--long{% endif %}" dir="{{ shop.dir }}">
<div class="sb__grid"><div class="sb__head sb__head--{{ free }}">${H2}${allLink("sb__all")}</div>
<ul class="sb__list">{%- for p in s.items -%}<li class="sb__sign"${MO.item}><a class="sb__link" href="{{ p.url }}"><span class="sb__disc"><span>${photo("(min-width: 900px) 17vw, 34vw")}</span></span><span class="sb__name">{{ p.title }}</span></a><div class="sb__foot">${cost("sb__cost")}${ADD("sb__add")}</div></li>{%- endfor -%}</ul></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.sb { box-sizing: border-box; padding-block: clamp(34px, 4.2vw, 76px) clamp(40px, 4.8vw, 88px); padding-inline: ${GUTTER}; background: ${ORANGE}; color: ${INK}; }
.sb *, .sb *::before, .sb *::after { box-sizing: border-box; }
.sb__grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(10px, 1.3vw, 22px); }
.sb__head { grid-column: 1 / -1; display: grid; justify-items: start; align-content: center; gap: 18px; padding-block-end: 8px; }
${H2_CSS("sb", INK, "44px", "40px")}
${PLATE_CSS("sb__all", INK, FOG)}
${ARROW_CSS}
.sb__list { display: contents; list-style: none; }
.sb__sign { display: flex; flex-direction: column; min-inline-size: 0; padding: clamp(9px, 0.9vw, 16px); border-radius: clamp(10px, 1vw, 18px); background: #fff; box-shadow: inset 0 0 0 3px ${TEAL}, 0 5px 0 ${mix(ORANGE, 74, "#000")}; }
.sb__link { display: flex; flex: 1; flex-direction: column; gap: clamp(9px, 0.9vw, 16px); color: inherit; text-decoration: none; }
.sb__disc { display: block; inline-size: 90%; margin: 5% auto 0; aspect-ratio: 1; padding: 6.5%; border-radius: 50%; background: ${TEAL}; }
.sb__disc > span { display: block; overflow: hidden; inline-size: 100%; block-size: 100%; padding: 12%; border-radius: 50%; background: #fff; }
.sb__disc img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: scale 0.3s ease; }
.sb__link:hover img { scale: 1.08; }
.sb__name { display: grid; flex: 1; place-items: center; min-block-size: 64px; padding: 7px 8px; border-radius: 5px; background: ${TEAL}; color: ${ON_TEAL}; font-size: 17px; font-weight: 700; line-height: 1.45; text-align: center; text-wrap: balance; overflow-wrap: anywhere; }
.sb__foot { display: flex; align-items: center; justify-content: space-between; gap: 4px 8px; padding: clamp(8px, 0.8vw, 14px) 4px 0; }
${COST_CSS("sb__cost", "clamp(26px, 2.5vw, 44px)")}
.sb__cost { flex: 1; min-inline-size: 0; }
${BLOCK_CSS("sb__add", ORANGE, INK)}
@media (max-width: 380px) { .sb__cost { display: grid; } }
@media (max-width: 699px) {
  .sb__sign:last-child:nth-child(odd) { grid-column: 1 / -1; }
  .sb__sign:last-child:nth-child(odd) .sb__link { flex-direction: row; align-items: stretch; }
  .sb__sign:last-child:nth-child(odd) .sb__disc { flex: none; inline-size: 44%; margin: 0; }
  .sb__sign:last-child:nth-child(odd) .sb__name { font-size: 19px; }
}
@media (min-width: 700px) {
  .sb h2 { font-size: clamp(34px, 5vw, 73px); }
  .sb[dir="ltr"] h2 { font-size: clamp(30px, 4.3vw, 62px); }
  .sb--long[dir] h2 { font-size: clamp(22px, 2.7vw, 42px); }
  .sb__grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .sb__head { gap: clamp(16px, 2vw, 28px); padding: 0; }
  .sb__all { padding-inline: clamp(14px, 2vw, 28px); }
  .sb__head--1 { grid-column: span 1; }
  .sb__head--2 { grid-column: span 2; }
  .sb__head--3 { grid-column: span 3; }
  .sb__head--4 { padding-block-end: 20px; }
  .sb__name { font-size: clamp(16px, 1.45vw, 24px); }
}`,
    schema: {
      name: bi("منتجات على لوحات إلزام", "Products on mandatory signs"),
      settings: [HEADING, ALL, linkSetting(), productsSetting(7, { category: 4 }), ...BUY_SETTINGS],
    },
  };
}

// ── The yard (signature) ────────────────────────────────────────────────────

/**
 * Where each product of a yard of 1 to 12 stands on a computer, in list order
 * (top row first): row, column, and 2 for a container two columns long. The
 * last column is always the tallest, so the first row's other columns are sky
 * for the heading, and the steps under it are sky too.
 */
const YARD = [
  "132", "131 141", "141 212 232", "141 212 231 241", "141 211 221 231 241", "141 231 241 312 331 341", "141 231 241 311 321 331 341",
  "141 221 231 241 311 321 331 341", "141 211 221 231 241 311 321 331 341", "141 231 241 321 331 341 411 421 431 441",
  "141 231 241 311 321 331 341 411 421 431 441", "141 221 231 241 311 321 331 341 411 421 431 441",
];
/** The place of the link: the free step of the second row, when there is one. */
const YARD_STEP = [6, 7, 8, 10, 11, 12];
const YARD_CSS = YARD.map((spots, i) =>
  spots.split(" ").map((spot, k) => `.yd--${i + 1} .yd__box:nth-child(${k + 1}) { grid-area: ${spot[0]} / ${spot[1]} / auto / span ${spot[2]}; }`).join("\n  "),
).join("\n  ");

/** The signature: the newest products in open containers stacked in uneven columns, the tallest still on the crane, the heading in the sky above the low ones. */
export function theYard(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
{%- assign even = s.items.size | modulo: 2 -%}
{%- assign long = false -%}{%- if s.heading.size > 24 -%}{%- assign long = true -%}{%- endif -%}{%- assign words = s.heading | split: " " -%}{%- for w in words -%}{%- if w.size > 9 -%}{%- assign long = true -%}{%- endif -%}{%- endfor -%}
<section class="yd yd--{{ s.items.size | at_most: 12 }}{% if even == 0 %} yd--even{% endif %}{% if long %} yd--long{% endif %}" dir="{{ shop.dir }}" ${PAINT_VARS}>
<div class="yd__grid">${CRANES("yd__far", 1500)}<div class="yd__head">${H2}</div>
{%- if s.button != blank and s.link != blank -%}<div class="yd__step">${allLink("yd__all")}</div>{%- endif -%}
<ul class="yd__list">{%- for p in s.items -%}<li class="yd__box"${MO.item}><a class="yd__link" href="{{ p.url }}"><span class="yd__room">${photo("(min-width: 900px) 22vw, 42vw")}</span><span class="yd__name">{{ p.title }}</span></a><div class="yd__foot">${cost("yd__cost")}${ADD("yd__add")}</div></li>{%- endfor -%}</ul></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.yd { position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; padding-block-end: clamp(34px, 4vw, 70px); background: linear-gradient(${STEEL}, ${mix(STEEL, 46, "#fff")}); color: ${INK}; }
.yd *, .yd *::before, .yd *::after { box-sizing: border-box; }
.yd__grid { position: relative; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px; padding-block: clamp(28px, 6vw, 96px) 0; padding-inline: 14px; }
.yd::after { content: ""; position: absolute; z-index: -1; inset-inline: 0; inset-block-end: 0; block-size: clamp(34px, 4vw, 70px); border-block-start: clamp(8px, 0.8vw, 14px) solid ${mix(INK, 74, STEEL)}; background: ${INK}; }
${CRANES_CSS("yd__far", mix(STEEL, 80, TEAL))}
[dir="rtl"] .yd__far { transform: scaleX(-1); }
.yd__head { grid-column: 1 / -1; }
${H2_CSS("yd", TEAL, "clamp(54px, 8.6vw, 134px)", "clamp(48px, 7.4vw, 108px)")}
.yd__step { align-self: end; padding-block-end: clamp(16px, 2vw, 34px); }
${PLATE_CSS("yd__all")}
${ARROW_CSS}
.yd__list { display: contents; list-style: none; }
${PAINTS(".yd__box")}
.yd__box { position: relative; display: flex; flex-direction: column; min-inline-size: 0; padding: clamp(11px, 1.1vw, 20px) clamp(9px, 1vw, 18px) clamp(14px, 1.3vw, 22px); background: linear-gradient(${mix("var(--p)", 84, "#000")} clamp(11px, 1.1vw, 20px), transparent 0), linear-gradient(transparent calc(100% - 8px), ${mix("var(--p)", 72, "#000")} 0), var(--p); color: var(--t); }
.yd__box::after { content: ""; position: absolute; inset: 0; background: ${CASTINGS("clamp(17px, 1.7vw, 29px)", "clamp(16px, 1.6vw, 27px)")}; pointer-events: none; }
.yd__box:first-child::before { content: ""; position: absolute; inset-block-end: 100%; inset-inline: 7px; block-size: 200px; background: linear-gradient(${INK}, ${INK}) 0 0 / 4px 100% no-repeat, linear-gradient(${INK}, ${INK}) 100% 0 / 4px 100% no-repeat; }
.yd__link { display: flex; flex: 1; flex-direction: column; color: inherit; text-decoration: none; }
/* The two leaves swing out towards us at the sides of a white room. */
.yd__room { --rib: clamp(22px, 2.2vw, 38px); position: relative; isolation: isolate; display: block; flex: 1; min-block-size: 38vw; margin-block-start: clamp(4px, 0.5vw, 9px); background: linear-gradient(transparent 70%, #dde5e6 0), linear-gradient(90deg, #c9d5d7 14%, #fff 0 86%, #c9d5d7 0); }
.yd__room::before, .yd__room::after { content: ""; position: absolute; inset-block: 0; inline-size: 11.5%; background: ${RIBS("180deg", 0.3)}, ${mix("var(--p)", 90, "#000")}; }
.yd__room::before { inset-inline-start: 0; clip-path: polygon(0 0, 100% 5%, 100% 95%, 0 100%); }
.yd__room::after { inset-inline-end: 0; clip-path: polygon(0 5%, 100% 0, 100% 100%, 0 95%); }
[dir="rtl"] .yd__room::before { clip-path: polygon(0 5%, 100% 0, 100% 100%, 0 95%); }
[dir="rtl"] .yd__room::after { clip-path: polygon(0 0, 100% 5%, 100% 95%, 0 100%); }
.yd__room img { position: absolute; inset-block: 4%; inset-inline: 13%; inline-size: 74%; block-size: 92%; object-fit: contain; ${CUTOUT} transition: scale 0.3s ease; }
.yd__link:hover img { scale: 1.06; }
.yd__name { padding: 11px 4px 0; font-size: 17px; font-weight: 700; line-height: 1.45; text-wrap: balance; overflow-wrap: anywhere; }
.yd__foot { position: relative; z-index: 1; display: flex; align-items: center; justify-content: space-between; gap: 4px 8px; padding: 8px 4px 0; }
${COST_CSS("yd__cost", "clamp(25px, 2.5vw, 44px)")}
.yd__cost { flex: 1; min-inline-size: 0; }
${BLOCK_CSS("yd__add", "var(--a)", "var(--ai)")}
@media (max-width: 1023px) { .yd__cost { display: grid; } }
@media (max-width: 699px) {
  .yd__grid { padding-block-start: 44px; }
  .yd__far { inline-size: 150vw; inset-block-start: calc(44px + 32vw); inset-inline-start: -9vw; }
  .yd__far g + g { display: none; }
  .yd--long .yd__far { inset-block-start: calc(44px + 44vw); }
  .yd__head { grid-area: 1 / 1; padding-block-end: 100px; }
  .yd[dir] h2 { font-size: 11.2vw; }
  .yd[dir="ltr"] h2 { font-size: 10.6vw; }
  .yd--long[dir] h2 { font-size: 11vw; }
  .yd__step { z-index: 1; grid-area: 1 / 1; align-self: end; padding: 0 10px 18px 0; padding-inline: 0 10px; }
  .yd__all { gap: 8px; padding-inline: 14px; font-size: 17px; }
  .yd__box:first-child { grid-area: 1 / 2; }
  .yd--long .yd__head { grid-area: 1 / 1 / auto / span 2; padding-block-end: 16px; }
  .yd--long .yd__step { grid-area: 2 / 1; align-self: center; }
  .yd--long .yd__box:first-child { grid-area: 2 / 2; }
  .yd--long .yd__box:first-child::before { block-size: 12px; }
  .yd--even .yd__box:last-child { grid-column: 1 / -1; }
  .yd--even .yd__box:last-child .yd__room { min-block-size: 44vw; }
}
@media (min-width: 700px) {
  .yd__grid { grid-template-columns: repeat(4, minmax(0, 1fr)); padding-inline: ${GUTTER}; }
  .yd__head { grid-area: 1 / 1 / auto / span 3; padding-inline-end: 3vw; }
  .yd__far { inline-size: min(62vw, 960px); inset-block-start: clamp(120px, 17vw, 276px); inset-inline-start: calc(${GUTTER} - 40px); }
  .yd--long[dir] h2 { font-size: clamp(36px, 5vw, 78px); }
  .yd--long .yd__far { inset-block-start: clamp(170px, 21vw, 350px); }
  .yd--1 .yd__head, .yd--2 .yd__head { grid-column: 1 / span 2; }
  .yd--1 .yd__far, .yd--2 .yd__far { display: none; }
  .yd__step { grid-area: 1 / 1 / auto / span 2; }
  ${YARD_STEP.map((n) => `.yd--${n} .yd__step`).join(", ")} { grid-row: 2; align-self: start; padding-block-start: 10px; }
  ${YARD_CSS}
  .yd__room { min-block-size: clamp(170px, 17vw, 300px); }
  .yd__name { font-size: clamp(16px, 1.5vw, 24px); }
}`,
    schema: {
      name: bi("منتجات في حاويات مرصوصة", "Products in stacked containers"),
      settings: [HEADING, ALL, linkSetting(), productsSetting(7), ...PAINT_SETTINGS, ...BUY_SETTINGS],
    },
  };
}

// ── Machines ────────────────────────────────────────────────────────────────

const WOOD_SETTING = colour("wood", "لون الخشب", "Wood colour", "#dcae74");
const DARK_WOOD = mix("var(--wood)", 76, "#3a1f08");
/** A pallet seen from its side: two boards and three blocks between them. */
const PALLET = `linear-gradient(var(--wood), var(--wood)) 0 0 / 100% 27% no-repeat, linear-gradient(var(--wood), var(--wood)) 0 100% / 100% 21% no-repeat, linear-gradient(90deg, ${DARK_WOOD} 0 15%, transparent 0 42.5%, ${DARK_WOOD} 0 57.5%, transparent 0 85%, ${DARK_WOOD} 0)`;

/** Machines in open wooden crates of different heights, each on its pallet along the dark quay. */
export function woodenCrates(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
{%- assign n = s.items.size -%}{%- assign cols = n -%}{%- if n > 5 -%}{%- assign cols = 4 -%}{%- endif -%}{%- if n == 6 or n == 9 -%}{%- assign cols = 3 -%}{%- endif -%}{%- if n == 10 -%}{%- assign cols = 5 -%}{%- endif -%}
<section class="wc wc--{{ n | at_most: 4 }}" dir="{{ shop.dir }}" style="--wood: {{ s.wood }}; --n: {{ cols }}">
<div class="wc__head">${H2}${allLink("wc__all")}</div>
<ul class="wc__list">{%- for p in s.items -%}<li class="wc__item"${MO.item}><div class="wc__crate"><a class="wc__link" href="{{ p.url }}"><span class="wc__photo">${photo("(min-width: 900px) 26vw, 66vw")}</span><span class="wc__name">{{ p.title }}</span></a><div class="wc__foot">${cost("wc__cost")}${buy("wc__add")}</div></div><i class="wc__pallet" aria-hidden="true"></i></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.wc { box-sizing: border-box; overflow: hidden; padding-block: clamp(30px, 4vw, 74px) clamp(30px, 3.4vw, 60px); background: linear-gradient(transparent calc(100% - clamp(48px, 5vw, 90px)), ${mix(INK, 76, STEEL)} 0), ${INK}; color: ${FOG}; }
.wc *, .wc *::before, .wc *::after { box-sizing: border-box; }
.wc__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px 30px; padding-inline: ${GUTTER}; }
${H2_CSS("wc", FOG, "clamp(40px, 5vw, 73px)", "clamp(38px, 4vw, 60px)")}
${PLATE_CSS("wc__all")}
${ARROW_CSS}
.wc__list { ${RAIL} align-items: flex-end; gap: 14px; margin: 0; padding: 26px 18px 0; list-style: none; scroll-padding-inline: 18px; }
.wc__list::-webkit-scrollbar { display: none; }
.wc__item { flex: 0 0 min(66vw, 320px); min-inline-size: 0; scroll-snap-align: start; }
.wc__crate { padding: 12px 14px 14px; border-block-start: 15px solid ${DARK_WOOD}; background: linear-gradient(90deg, ${DARK_WOOD} 0 14px, transparent 0 calc(100% - 14px), ${DARK_WOOD} 0), var(--wood); color: ${INK}; }
.wc__link { display: grid; color: inherit; text-decoration: none; }
.wc__photo { --h: 1.06; display: block; margin-inline: 0; aspect-ratio: var(--h); padding: 5%; background: #fff; }
.wc__item:nth-child(4n+2) .wc__photo { --h: 0.84; }
.wc__item:nth-child(4n+3) .wc__photo { --h: 0.95; }
.wc__item:nth-child(4n) .wc__photo { --h: 1.2; }
.wc__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: scale 0.3s ease; }
.wc__link:hover img { scale: 1.05; }
.wc__name { padding: 12px 10px 11px; ${BLACK} font-size: 22px; line-height: 1.45; text-wrap: balance; overflow-wrap: anywhere; }
.wc__foot { display: grid; gap: 12px; padding: 9px 10px 0; border-block-start: 3px solid ${mix("var(--wood)", 80, "#3a1f08")}; }
${COST_CSS("wc__cost", "clamp(34px, 3vw, 52px)")}
${PLATE_CSS("wc__add", INK, FOG)}
.wc__add { inline-size: 100%; padding-inline: 14px; }
.wc__pallet { display: block; block-size: 38px; margin-block-start: 3px; margin-inline: -5px; background: ${PALLET}; }
@media (max-width: 899px) { .wc--1 .wc__item { flex-basis: 100%; } .wc--1 .wc__pallet { margin-inline: 0; } }
@media (min-width: 900px) {
  .wc__list { flex-wrap: wrap; justify-content: center; overflow: visible; gap: 44px clamp(16px, 1.9vw, 32px); padding: clamp(26px, 3vw, 54px) ${GUTTER} 0; }
  .wc__item { flex: 0 1 calc((100% - (var(--n) - 1) * clamp(16px, 1.9vw, 32px)) / var(--n)); max-inline-size: 460px; }
  .wc__name { font-size: clamp(20px, 1.75vw, 30px); }
}`,
    schema: {
      name: bi("آلات في صناديق خشبية", "Machines in wooden crates"),
      settings: [HEADING, ALL, linkSetting(), productsSetting(4, { category: 1 }), WOOD_SETTING, ...BUY_SETTINGS],
    },
  };
}

// ── The forklift ────────────────────────────────────────────────────────────

/** A forklift drives into the page with the first product on its forks; the others wait on steel plates beside it. */
export function forklift(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="fk{% if s.items.size == 1 %} fk--one{% elsif s.items.size > 5 %} fk--many{% endif %}{% if s.truck == blank %} fk--bare{% endif %}" dir="{{ shop.dir }}" style="--wood: {{ s.wood }}">
<div class="fk__head">${H2}${allLink("fk__all")}</div>
{%- for p in s.items limit: 1 -%}<div class="fk__scene">${picture("truck", "fk__truck", "(min-width: 900px) 74vw, 190vw")}<div class="fk__load"><a class="fk__shot" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 24vw, 50vw")}</a><i class="fk__pallet" aria-hidden="true"></i></div></div>
<div class="fk__quay"><div class="fk__sale"><a class="fk__first" href="{{ p.url }}">{{ p.title }}</a>${cost("fk__big")}${buy("fk__buy")}</div></div>{%- endfor -%}
{%- if s.items.size > 1 -%}<ul class="fk__list">{%- for p in s.items offset: 1 -%}<li class="fk__item"${MO.item}><a class="fk__link" href="{{ p.url }}"><span class="fk__photo">${photo("(min-width: 900px) 10vw, 28vw")}</span><span class="fk__name">{{ p.title }}</span></a><div class="fk__foot">${cost("fk__cost")}${ADD("fk__add")}</div></li>{%- endfor -%}</ul>{%- endif -%}
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.fk { --u: min(1vw, 17px); position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: ${FOG}; color: ${INK}; }
.fk *, .fk *::before, .fk *::after { box-sizing: border-box; }
.fk__head { display: grid; justify-items: start; gap: 18px; }
${H2_CSS("fk", TEAL, "clamp(40px, 4.7vw, 80px)", "clamp(38px, 4.4vw, 76px)")}
${PLATE_CSS("fk__all")}
${ARROW_CSS}
.fk__scene { position: relative; }
.fk__truck { position: absolute; max-inline-size: none; block-size: auto; inset-block-end: 0; }
[dir="ltr"] .fk__truck { transform: scaleX(-1); }
.fk__load { position: absolute; }
.fk__shot { display: block; aspect-ratio: 1; background: ${FOG}; isolation: isolate; }
.fk__shot img { inline-size: 100%; block-size: 100%; object-fit: contain; object-position: 50% 100%; ${CUTOUT} }
.fk__pallet { position: relative; display: block; margin-block-start: -9%; background: ${PALLET}; }
.fk__quay { position: relative; background: linear-gradient(${mix(TEAL, 70, STEEL)} 0 8px, ${TEAL} 0); color: #fff; }
.fk__first { display: inline-flex; align-items: center; min-block-size: 44px; color: inherit; ${BLACK} line-height: 1.4; text-decoration: none; text-wrap: balance; overflow-wrap: anywhere; }
${COST_CSS("fk__big", "clamp(38px, 3.6vw, 62px)")}
${PLATE_CSS("fk__buy")}
.fk__list { display: grid; margin: 0; padding: 0; list-style: none; }
.fk__item { --p: ${STEEL}; position: relative; display: flex; align-items: center; justify-content: space-between; gap: 10px; min-inline-size: 0; border-radius: 3px; background: #fff; box-shadow: 0 4px 0 ${mix(STEEL, 74, TEAL)}; }
.fk__item::after { content: ""; position: absolute; inset: 0; border-radius: inherit; background: ${CASTINGS("20px", "18px", mix(STEEL, 70, TEAL))}; pointer-events: none; }
.fk__link { display: grid; flex: 1; align-items: center; min-inline-size: 0; color: inherit; text-decoration: none; }
.fk__photo { display: block; aspect-ratio: 1; }
.fk__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: scale 0.3s ease; }
.fk__link:hover img { scale: 1.07; }
.fk__name { font-weight: 700; line-height: 1.45; text-wrap: balance; overflow-wrap: anywhere; }
${COST_CSS("fk__cost", "clamp(26px, 2.5vw, 42px)")}
.fk__cost { color: ${TEAL}; }
${BLOCK_CSS("fk__add", ORANGE, INK)}
@media (max-width: 899px) {
  .fk { padding-block-start: 32px; }
  .fk__head { padding-inline: ${PAD}; }
  .fk { --v: min(1vw, 6.4px); }
  .fk__scene { block-size: calc(var(--v) * 104); margin-block-start: 10px; }
  .fk__truck { inline-size: calc(var(--v) * 188); inset-inline-start: calc(var(--v) * -94); }
  .fk__load { inline-size: calc(var(--v) * 50); inset-inline-start: calc(var(--v) * 47); inset-block-end: calc(var(--v) * 6.6); }
  .fk__pallet { block-size: calc(var(--v) * 13); }
  .fk__sale { display: grid; gap: 8px; padding: 26px ${PAD} 26px; }
  .fk__first { font-size: 27px; }
  .fk__buy { inline-size: 100%; margin-block-start: 6px; }
  .fk__list { gap: 12px; padding: 14px 12px 34px; background: ${TEAL}; }
  .fk--one .fk__quay { padding-block-end: 10px; }
  .fk__item { padding-block: 10px; padding-inline: 10px 16px; }
  .fk__link { grid-template-columns: min(27vw, 130px) minmax(0, 1fr); gap: 10px; }
  .fk__name { font-size: 17px; }
  .fk__foot { display: grid; justify-items: end; gap: 6px; }
  .fk__cost { justify-content: flex-end; max-inline-size: 122px; }
}
@media (min-width: 900px) and (max-width: 1239px) { .fk__list .fk__foot { flex-direction: column; align-items: flex-end; gap: 6px; } }
@media (min-width: 900px) {
  .fk { display: grid; grid-template-columns: calc(var(--u) * 53) minmax(0, 1fr) calc(${GUTTER} - var(--u) * 3); grid-template-rows: auto minmax(0, 1fr) auto; column-gap: calc(var(--u) * 3); padding-block-start: clamp(34px, 4vw, 70px); }
  .fk__head { grid-area: 1 / 2; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; }
  .fk__scene { grid-area: 1 / 1 / span 2 / auto; align-self: end; block-size: calc(var(--u) * 41); }
  .fk__truck { inline-size: calc(var(--u) * 74); inset-inline-end: 3%; }
  .fk__load { inline-size: calc(var(--u) * 21.4); inset-inline-end: 0; inset-block-end: calc(var(--u) * 2.5); }
  .fk__pallet { block-size: calc(var(--u) * 5); }
  .fk__list { grid-area: 2 / 2; align-content: center; gap: 14px; padding-block: 24px 30px; }
  .fk__quay { grid-area: 3 / 1 / auto / -1; }
  .fk__sale { display: flex; align-items: center; gap: 14px 40px; padding-block: 26px 24px; padding-inline: ${GUTTER}; }
  .fk__first { font-size: clamp(24px, 2.5vw, 42px); }
  .fk__item { padding-block: 12px; padding-inline: 18px 26px; }
  .fk__link { grid-template-columns: clamp(92px, 8vw, 136px) minmax(0, 1fr); gap: 18px; }
  .fk__name { font-size: clamp(18px, 1.45vw, 25px); }
  .fk__foot { display: flex; align-items: center; gap: 18px; }
  .fk--one .fk__head, .fk--many .fk__head { grid-row: 1 / span 2; align-self: center; align-content: center; justify-content: flex-start; }
  .fk--many .fk__list { grid-area: 4 / 1 / auto / -1; display: flex; flex-wrap: wrap; padding-block: 26px 44px; padding-inline: ${GUTTER}; background: ${TEAL}; }
  .fk--many .fk__item { flex: 1 1 30%; flex-wrap: wrap; gap: 0 14px; }
  .fk--many .fk__link { flex: 1 1 260px; }
  .fk--many .fk__foot { flex: 1 0 auto; justify-content: flex-end; }
}`,
    schema: {
      name: bi("منتج على رافعة شوكية", "A product on a forklift"),
      settings: [HEADING, ALL, linkSetting(), photoSetting("truck", "رافعة شوكية بخلفية شفافة، وجهها إلى اليسار", "Forklift with a transparent background, facing left"), productsSetting(4, { category: 3 }), WOOD_SETTING, ...BUY_SETTINGS],
    },
  };
}

// ── Newsletter, header and footer ───────────────────────────────────────────

/**
 * The kit newsletter inside an open container: on a computer the yard's photo
 * is scaled until the opening of its middle container (29.4% of its width) is
 * exactly the form's panel; on a phone it is a strip above the form.
 */
export function containerNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    markup: base.markup.replace("(min-width: 900px) 50vw, 100vw", "(min-width: 900px) 160vw, 200vw"),
    css: `${base.css}
.nl.nl--banner { position: relative; overflow: hidden; background: ${TEAL}; color: ${INK}; }
.nl.nl--banner .nl__inner { display: block; max-inline-size: none; min-block-size: 0; padding: 0; }
.nl.nl--banner .nl__media { position: relative; inset: auto; overflow: hidden; block-size: 58vw; aspect-ratio: auto; border-radius: 0; background: none; }
.nl.nl--banner .nl__media img { position: absolute; inset-block-start: 50%; inset-inline-start: 50%; inline-size: 190vw; max-inline-size: none; block-size: auto; margin-block-start: -53.4vw; margin-inline-start: -95vw; }
.nl.nl--banner .nl__card { position: relative; inline-size: auto; margin: 0; padding: 26px 20px 34px; border-radius: 0; background: ${FOG}; box-shadow: none; }
.nl.nl--banner .nl__title { max-inline-size: none; color: ${TEAL}; ${BLACK} font-size: clamp(46px, 4.4vw, 74px); line-height: 1.3; }
.nl.nl--banner[dir="ltr"] .nl__title { line-height: 1.08; }
.nl.nl--banner .nl__line { color: ${INK}; font-size: clamp(17px, 1.3vw, 20px); font-weight: 700; }
.nl.nl--banner .nl__form { inline-size: 100%; }
.nl.nl--banner .nl__form label { font-size: 16px; }
.nl.nl--banner .nl__form input:not([type="checkbox"]) { min-block-size: 50px; background: #fff; font-size: 17px; }
@media (min-width: 700px) {
  .nl.nl--banner.nl--has-media .nl__inner { --w: clamp(560px, 48vw, 820px); display: grid; place-items: center; padding-block: clamp(70px, 8vw, 150px); }
  .nl.nl--banner.nl--has-media .nl__media { position: absolute; inset: 0; block-size: auto; }
  .nl.nl--banner.nl--has-media .nl__media img { --i: calc(var(--w) * 3.4); inline-size: var(--i); margin-block-start: calc(var(--i) * -0.288); margin-inline-start: calc(var(--i) * -0.503); }
  .nl.nl--banner .nl__card { inline-size: var(--w, 640px); min-block-size: calc(var(--w, 640px) * 0.7); justify-content: center; gap: 6px; margin-inline: auto; padding: 26px clamp(30px, 3.4vw, 60px); }
}`,
  };
}

/** The header: the crane's lattice girder hangs under it, in the sky, and the hero's load runs along it. */
export function girderHeader(): KitSection {
  const base = headerBand();
  const brace = (corner: string) => `linear-gradient(to ${corner}, transparent calc(50% - 1.5px), ${INK} 0 calc(50% + 1.5px), transparent 0) 0 6px / 24px 17px repeat-x`;
  return {
    ...base,
    markup: base.markup.replace('class="hb__brand"', 'class="hb__brand{% assign brand = s.logo_text | default: shop.name %}{% if brand.size > 14 %} hb__brand--l{% endif %}"'),
    css: `${base.css}
.hb .hb__note { font-size: 15px; }
.hb .hb__shell { padding-block-end: 29px; background: linear-gradient(${TEAL} calc(100% - 29px), ${FOG} 0); }
.hb .hb__shell::after { content: ""; position: absolute; inset-inline: 0; inset-block-end: 0; block-size: 29px; background: linear-gradient(${ORANGE}, ${ORANGE}) 0 0 / 100% 7px no-repeat, linear-gradient(${ORANGE}, ${ORANGE}) 0 22px / 100% 7px no-repeat, repeating-linear-gradient(90deg, ${INK} 0 3px, transparent 0 24px) 0 0 / 100% 100%, ${brace("top right")}, ${brace("top left")}; }
.hb .hb__brand { gap: clamp(8px, 1vw, 12px); }
.hb .hb__brand::before { content: ""; flex: none; inline-size: clamp(38px, 3.6vw, 50px); block-size: clamp(28px, 2.5vw, 34px); background: linear-gradient(${INK}, ${INK}) 0 0 / 100% 5px no-repeat, linear-gradient(${INK}, ${INK}) 0 100% / 100% 5px no-repeat, linear-gradient(${INK}, ${INK}) 0 0 / 5px 100% no-repeat, linear-gradient(${INK}, ${INK}) 100% 0 / 5px 100% no-repeat, repeating-linear-gradient(90deg, ${ORANGE} 0 6px, ${mix(ORANGE, 72, "#000")} 0 9px); }
.hb .hb__brand:has(.hb__logo)::before { content: none; }
.hb .hb__name { font-size: clamp(26px, 2.6vw, 42px); font-weight: 900; }
.hb .hb__brand--l .hb__name { font-size: clamp(17px, 1.7vw, 28px); overflow-wrap: break-word; }
@media (max-width: 699px) { .hb .hb__brand--l::before { content: none; } }
.hb .hb__cart { margin-inline-start: 8px; border-radius: 4px; background: ${ORANGE}; color: ${INK}; }
.hb .hb__count { background: ${INK}; color: ${FOG}; }
.hb .hb__mcat { font-size: 21px; font-weight: 900; }
.hb .hb__panel { inset-block-start: calc(100% - 29px); }`,
  };
}

/** The footer: one long container at night, its castings on the corners and the shop's name painted over the ribs. */
export function nightFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    markup: base.markup.replace('class="fb__big"', 'class="fb__big{% assign big = s.logo_text | default: shop.name %}{% if big.size > 22 %} fb__big--wrap{% elsif big.size > 14 %} fb__big--xl{% elsif big.size > 7 %} fb__big--l{% endif %}"'),
    css: `${base.css}
.fb.fb { --p: ${INK}; --rib: clamp(34px, 3.4vw, 58px); isolation: isolate; border-block-start: clamp(12px, 1.2vw, 20px) solid ${mix(INK, 82, STEEL)}; }
.fb.fb::after { content: ""; position: absolute; z-index: -1; inset: 0; background: ${CASTINGS("clamp(30px, 3vw, 52px)", "clamp(26px, 2.6vw, 44px)", mix(INK, 74, STEEL))}, ${RIBS("90deg", 0.13)}; }
.fb .fb__name { color: #fff; font-size: clamp(38px, 3.6vw, 58px); font-weight: 900; }
.fb .fb__h { inline-size: fit-content; padding: 3px 14px 5px; border-radius: 4px; background: ${ORANGE}; color: ${INK}; font-size: 19px; font-weight: 900; }
.fb .fb__about { font-size: 18px; font-weight: 700; }
.fb .fb__big { margin-block-start: 0; color: ${TEAL}; font-weight: 900; font-size: clamp(96px, 27vw, 430px); line-height: 1.24; }
.fb[dir="ltr"] .fb__big { font-size: clamp(84px, 24vw, 370px); }
.fb .fb__big.fb__big--l { font-size: clamp(48px, 13vw, 210px); }
.fb .fb__big.fb__big--xl { font-size: clamp(24px, 6.6vw, 110px); }
.fb .fb__big.fb__big--wrap { font-size: clamp(38px, 7.6vw, 120px); line-height: 1.2; white-space: normal; text-wrap: balance; }
@media (max-width: 699px) { .fb .fb__big.fb__big--wrap { display: none; } }`,
  };
}
