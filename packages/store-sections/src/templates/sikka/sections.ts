/**
 * Sikka's own sections: a drive at the blue hour. A car whose headlights reach
 * the heading, categories on an overhead gantry, products along a winding road
 * (the signature), a windscreen, the car's inside and outside, a warning
 * triangle and a car park. Every list is the store's own; an empty one draws
 * nothing. Logical CSS, no script. No React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, CUTOUT, GUTTER, linkSetting, mix, MO, moWords, PAD, photo, photoSetting, picture, PLUS,
  productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

/** The blue-hour sky, a colour of the section (`style` on its tag). */
const SKY_SETTING = { id: "sky", type: "color", label: bi("لون السماء", "Sky colour"), default: "#8fb1d6" };
const SKY = `style="--sky: {{ s.sky }}"`;
/** Asphalt grit, drawn over a band's colour. */
const GRIT = (over: string) =>
  `radial-gradient(circle at 24% 34%, ${mix(over, 13)} 1px, transparent 1.6px) 0 0 / 23px 19px, radial-gradient(circle at 68% 62%, ${mix(over, 9)} 1.2px, transparent 1.8px) 0 0 / 37px 41px`;
/** A row of lane dashes (the device). */
const DASHES = (on: string, dash = 64, gap = 44) => `repeating-linear-gradient(90deg, ${on} 0 ${dash}px, transparent ${dash}px ${dash + gap}px)`;

/** A bolted number plate: white, an ink frame inside its edge, an amber end with two bolts. `end` is the amber end's width in px. */
const PLATE = (sel: string, end: number) => `
${sel} { position: relative; isolation: isolate; overflow: hidden; border: 3px solid #fff; border-radius: 14px; background: #fff; box-shadow: inset 0 0 0 3px var(--sf-ink), 0 10px 22px -8px rgb(10 14 22 / 0.55); color: var(--sf-ink); }
${sel}::before { content: ""; position: absolute; z-index: -1; inset-block: 3px; inset-inline-start: 3px; inline-size: ${end}px; border-inline-end: 3px solid var(--sf-ink); background: radial-gradient(circle, var(--sf-ink) 2.6px, transparent 3.2px) 50% 8px / 8px 8px no-repeat, radial-gradient(circle, var(--sf-ink) 2.6px, transparent 3.2px) 50% calc(100% - 8px) / 8px 8px no-repeat, var(--sf-sun); }`;

/** The price: the amount in the heading face, the currency small beside it. */
const amount = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const AMOUNT_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1; }
.${cls} b { font-family: var(--sf-font-heading); font-size: ${size}; font-weight: 800; line-height: 1.1; }
.${cls} small { font-size: 13px; font-weight: 700; }
.${cls} s { font-size: 15px; font-weight: 600; }`;

/** Two colours of a control: its background and its text. */
type Pair = readonly [bg: string, ink: string];
const RED: Pair = ["var(--sf-brand)", "var(--sf-brand-ink)"];
const INK: Pair = ["var(--sf-ink)", "var(--sf-paper)"];
const AMBER: Pair = ["var(--sf-sun)", "var(--sf-ink)"];
const LIGHT: Pair = ["var(--sf-paper)", "var(--sf-ink)"];

const ADD_CSS = (cls: string, [bg, ink]: Pair, [hoverBg, hoverInk]: Pair) => `
.${cls} { display: grid; flex: none; place-items: center; min-inline-size: 48px; min-block-size: 48px; border-radius: 10px; background: ${bg}; color: ${ink}; }
.${cls} svg { stroke-width: 3.2; }
.${cls}:hover { background: ${hoverBg}; color: ${hoverInk}; }
.${cls}.is-sold { padding-inline: 8px; background: none; color: inherit; font-size: 13px; font-weight: 700; }`;
const BTN_CSS = (cls: string, [bg, ink]: Pair, [hoverBg, hoverInk]: Pair) => `
.${cls} { display: inline-flex; align-items: center; justify-content: center; gap: 14px; min-block-size: 58px; padding-inline: 26px; border-radius: var(--sf-radius); background: ${bg}; color: ${ink}; font-size: 19px; font-weight: 700; text-decoration: none; }
.${cls}:hover { background: ${hoverBg}; color: ${hoverInk}; }`;

const HEADING = T("heading", "العنوان", "Heading");
const ALL = T("button", "نص رابط عرض الكل", "View-all text", ["كل المنتجات", "All products"]);
const H2 = `{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}`;
const allLink = (cls: string) => `{%- if s.button != blank and s.link != blank -%}<a class="${cls}" href="{{ s.link }}" data-setting="button"><span>{{ s.button }}</span>${ARROW}</a>{%- endif -%}`;

/** The car lights the heading; featured products are pinned to it on number plates: over the windscreen, at the lamp, at the wheel. */
export function headlightsHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
<section class="kh" dir="{{ shop.dir }}" ${SKY} data-sf-scroll="track" aria-label="${tr("الرئيسية", "Hero")}">
<div class="kh__sky" aria-hidden="true"></div>
<div class="kh__road" aria-hidden="true"><span class="kh__lane"></span></div>
<div class="kh__in">
<h1 data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>
<div class="kh__stage"><div class="kh__car">${picture("image", "kh__img", "(min-width: 900px) 62vw, 112vw", { eager: true, alt: "image_alt" })}
{%- if s.image -%}<span class="kh__beam kh__beam--1" aria-hidden="true"></span><span class="kh__beam kh__beam--2" aria-hidden="true"></span>{%- endif -%}</div>
{%- if s.items.size > 0 -%}<ul class="kh__pins">{%- for p in s.items limit: 3 -%}<li class="kh__pin"><span class="kh__plate"><a class="kh__link" href="{{ p.url }}"><span class="kh__photo">${photo("90px", { eager: true })}</span><span class="kh__text"><span class="kh__name">{{ p.title }}</span>${amount("kh__price")}</span></a>${buy("kh__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul>{%- endif -%}</div>
<div class="kh__foot">{%- if s.button != blank and s.link != blank -%}<a class="kh__btn" href="{{ s.link }}" data-setting="button"><span>{{ s.button }}</span>${ARROW}</a>{%- endif -%}
{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}</div>
</div></section>`,
    css: `${BASE_CSS}
.kh { position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: var(--sf-ink); color: var(--sf-paper); }
.kh * { box-sizing: border-box; }
.kh__sky { position: absolute; z-index: -3; inset-inline: 0; inset-block: 0 34%; background: linear-gradient(transparent 60%, ${mix("var(--sky)", 38)}); }
.kh__sky::before { content: ""; position: absolute; inset-block: -10% -30%; inset-inline: 30% -20%; background: radial-gradient(closest-side, #f3f7fc 8%, var(--sky) 40%, ${mix("var(--sky)", 34)} 72%, transparent); }
.kh__sky::after { content: ""; position: absolute; inset-inline: 0; inset-block-end: 0; block-size: 64px; background: radial-gradient(circle at 30% 60%, var(--sf-sun) 3px, transparent 9px) 0 0 / 167px 64px, radial-gradient(circle at 70% 36%, ${mix("var(--sf-brand)", 70, "#fff")} 3px, transparent 8px) 40px 0 / 223px 64px, radial-gradient(circle at 50% 74%, #fff 2px, transparent 7px) 90px 0 / 311px 64px; opacity: 0.7; }
.kh__road { position: absolute; z-index: -2; inset-inline: 0; inset-block: 66% 0; overflow: hidden; background: linear-gradient(${mix("var(--sf-ink)", 74, "var(--sky)")}, var(--sf-ink) 74%); }
.kh__lane { position: absolute; inset-inline: -70%; inset-block-end: 0; block-size: 900px; transform: perspective(520px) rotateX(70deg); transform-origin: 50% 100%; background: linear-gradient(#fff 0 0) 36% 0 / 18px 100% no-repeat, linear-gradient(#fff 0 0) 64% 0 / 18px 100% no-repeat, repeating-linear-gradient(var(--sf-sun) 0 120px, transparent 0 210px) 50% calc(var(--sf-progress, 0.5) * 840px) / 26px 210px repeat-y; }
.kh h1 { color: inherit; font-weight: 800; line-height: 1.12; text-shadow: 0 0 60px rgb(255 240 200 / 0.35); }
[dir="rtl"].kh h1 { line-height: 1.24; }
.kh__stage { position: relative; }
.kh__car { position: relative; isolation: isolate; direction: ltr; }
[dir="ltr"] .kh__car { transform: scaleX(-1); }
.kh__img { inline-size: 100%; filter: drop-shadow(0 26px 16px rgb(0 0 0 / 0.7)); }
.kh__beam { position: absolute; z-index: 1; filter: blur(12px); pointer-events: none; transform-origin: 0 50%; }
.kh__beam::before { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, rgb(255 247 222 / 0.85), rgb(255 226 150 / 0.34) 30%, rgb(255 214 120 / 0.12) 72%, transparent); clip-path: polygon(0 47%, 100% 0, 100% 100%, 0 53%); }
.kh__beam--1 { inset-inline-start: 96%; inset-block-start: 3%; inline-size: 110%; block-size: 80%; transform: rotate(-9deg); }
.kh__beam--2 { inset-inline-start: 56%; inset-block-start: 18%; inline-size: 130%; block-size: 60%; transform: rotate(8deg); opacity: 0.7; z-index: -1; }
.kh__pins { margin: 0; padding: 0; list-style: none; }
.kh__pin { position: absolute; z-index: 2; }
.kh__pin::before { content: ""; position: absolute; inset-inline-start: 34px; inline-size: 3px; block-size: var(--line); background: var(--sf-sun); }
.kh__pin::after { content: ""; position: absolute; inset-inline-start: 26px; inline-size: 19px; block-size: 19px; border: 4px solid var(--sf-sun); border-radius: 50%; background: var(--sf-brand); box-shadow: 0 0 0 5px ${mix("var(--sf-sun)", 35)}; }
.kh__pin:nth-child(1)::before { inset-block-start: 100%; }
.kh__pin:nth-child(1)::after { inset-block-start: calc(100% + var(--line) - 6px); }
.kh__pin:nth-child(n + 2)::before { inset-block-end: 100%; }
.kh__pin:nth-child(n + 2)::after { inset-block-end: calc(100% + var(--line) - 6px); }
${PLATE(".kh__plate", 14)}
.kh__plate { display: flex; align-items: center; gap: 8px; padding: 7px; padding-inline-start: 24px; }
.kh__link { display: flex; align-items: center; gap: 8px; min-block-size: 48px; text-decoration: none; }
.kh__photo { flex: none; inline-size: clamp(50px, 5vw, 78px); aspect-ratio: 1; }
.kh__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; }
.kh__text { display: grid; }
.kh__name { max-inline-size: 11em; font-size: clamp(13px, 1.05vw, 16px); font-weight: 700; line-height: 1.3; }
${AMOUNT_CSS("kh__price", "clamp(22px, 2vw, 32px)")}
${ADD_CSS("kh__add", RED, INK)}
${BTN_CSS("kh__btn", AMBER, LIGHT)}
.kh__btn { min-block-size: 64px; padding-inline: 34px; font-size: 21px; }
.kh__foot p { font-size: clamp(17px, 1.45vw, 21px); font-weight: 600; }
.kh a:focus-visible { outline-color: currentColor; }
${ARROW_CSS}
@media (max-width: 899px) {
  .kh__in { display: grid; padding: 22px ${PAD} 26px; }
  .kh h1 { font-size: clamp(46px, 13.4vw, 104px); }
  .kh__sky { inset-block-end: 40%; }
  .kh__sky::before { inset-inline: -20%; inset-block: 20% -30%; }
  .kh__road { inset-block-start: 60%; }
  .kh__stage { margin-block: 92px 62px; margin-inline: -7vw -16vw; }
  .kh__pin { --line: 40px; }
  .kh__pin:nth-child(1) { inset-block-end: calc(100% - 6px); inset-inline-end: 21vw; }
  .kh__pin:nth-child(2) { --line: 26vw; inset-block-start: 84%; inset-inline-start: 9vw; }
  .kh__pin:nth-child(2)::before { inset-inline-start: min(34px + 38vw, 100% - 40px); }
  .kh__pin:nth-child(2)::after { inset-inline-start: min(26px + 38vw, 100% - 48px); }
  .kh__pin:nth-child(3) { display: none; }
  .kh__foot p { display: none; }
  .kh__btn { inline-size: 100%; }
}
@media (min-width: 900px) {
  .kh__in { display: grid; grid-template-columns: minmax(0, 40fr) minmax(0, 60fr); grid-template-rows: 1fr auto; min-block-size: clamp(640px, 52vw, 900px); padding-inline-start: ${GUTTER}; }
  .kh h1 { position: relative; z-index: 2; align-self: end; margin-inline-end: -3vw; font-size: clamp(64px, 8.4vw, 150px); }
  .kh__stage { grid-column: 2; grid-row: 1 / span 2; align-self: end; margin-block: 0 5.4vw; margin-inline: 1vw -3vw; }
  .kh__foot { position: relative; z-index: 2; display: grid; justify-items: start; gap: 18px; padding-block: 28px clamp(48px, 6vw, 104px); }
  .kh__foot p { max-inline-size: 19em; }
  .kh__pin { --line: 4.4vw; }
  .kh__pin:nth-child(1) { inset-block-end: 94%; inset-inline-start: 38%; }
  .kh__pin:nth-child(2) { --line: 13vw; inset-block-start: 84%; inset-inline-start: 1%; }
  .kh__pin:nth-child(3) { --line: 3.4vw; inset-block-start: 91%; inset-inline-start: 58%; }
}`,
    schema: {
      name: bi("هيرو السيارة والمصابيح", "Hero, car and headlights"),
      settings: [
        T("heading", "العنوان", "Heading", ["جديد لسيارتك", "New for your car"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "صورة سيارة تتجه يمينًا (بخلفية شفافة)", "Photo of a car facing right (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(3, { source: "featured", label: ["منتجات مثبتة على السيارة", "Products pinned to the car"] }),
        SKY_SETTING,
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** Categories as signs hanging from an overhead gantry; its lanes merge into the road of the next section. */
export function gantry(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="kg" dir="{{ shop.dir }}" ${SKY}>
${H2}
<div class="kg__rig"><span class="kg__truss" aria-hidden="true"></span>
<ul class="kg__list" data-sf-rail>{%- for c in s.categories -%}<li class="kg__item"${MO.item}><a class="kg__sign" href="{{ c.url }}"><b>{{ c.title }}</b><span class="kg__photo">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 17vw, 56vw">{%- endif -%}</span><svg class="kg__down" viewBox="0 0 60 44" aria-hidden="true"><path fill="currentColor" d="M22 0h16v18h20L30 44 2 18h20Z"/></svg></a></li>{%- endfor -%}</ul></div>
<svg class="kg__merge" viewBox="0 0 100 16" aria-hidden="true"><path class="kg__tar" d="M0 0H100C99 9 55 6 55 16.1H45C45 6 1 9 0 0Z"/><path class="kg__mark" d="M20 0C22 7 47 6 48.2 14M40 0C41 6 49 7 49.6 14M60 0C59 6 51 7 50.4 14M80 0C78 7 53 6 51.8 14"/></svg>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.kg { box-sizing: border-box; overflow: hidden; background: linear-gradient(${mix("var(--sky)", 34, "#fff")}, var(--sky) 72%); color: var(--sf-ink); }
.kg * { box-sizing: border-box; }
.kg h2 { padding: clamp(30px, 3.6vw, 60px) ${PAD} clamp(18px, 2.2vw, 36px); font-size: clamp(50px, 8.4vw, 148px); font-weight: 800; line-height: 1.12; text-align: center; }
[dir="rtl"].kg h2 { line-height: 1.24; }
.kg__rig { position: relative; }
.kg__truss { position: absolute; z-index: 1; inset-inline: 0; inset-block-start: 0; block-size: clamp(34px, 3.4vw, 54px); border-block: 7px solid var(--sf-ink); background: repeating-linear-gradient(58deg, transparent 0 17px, var(--sf-ink) 17px 21px), repeating-linear-gradient(-58deg, transparent 0 17px, var(--sf-ink) 17px 21px), ${mix("var(--sf-paper)", 70)}; }
.kg__list { ${RAIL} position: relative; z-index: 2; gap: 14px; margin: 0; padding: clamp(46px, 4.8vw, 78px) ${PAD} 24px; list-style: none; scroll-padding-inline: ${PAD}; }
.kg__list::-webkit-scrollbar { display: none; }
.kg__item { position: relative; display: flex; flex: 0 0 56%; min-inline-size: 0; scroll-snap-align: start; }
.kg__item::before { content: ""; position: absolute; inset-inline: 22%; inset-block: -46px auto; block-size: 48px; border-inline: 9px solid var(--sf-ink); }
.kg__sign { position: relative; display: flex; flex: 1; flex-direction: column; align-items: center; gap: 12px; padding: 16px 16px 12px; border: 5px solid var(--sf-ink); border-radius: 20px; background: var(--sf-brand); box-shadow: inset 0 0 0 4px #fff, 0 22px 26px -14px rgb(10 20 40 / 0.6); color: var(--sf-brand-ink); text-align: center; text-decoration: none; transform-origin: 50% -40px; transition: transform 0.35s ease; }
.kg__item:nth-child(2n) .kg__sign { background: var(--sf-ink); color: var(--sf-paper); }
.kg__sign b { display: grid; align-items: center; min-block-size: 2.5em; font-family: var(--sf-font-heading); font-size: clamp(22px, 1.9vw, 32px); font-weight: 700; line-height: 1.25; }
.kg__photo { isolation: isolate; display: block; inline-size: 100%; aspect-ratio: 1; border-radius: 10px; background: #fff; }
.kg__photo img { inline-size: 100%; block-size: 100%; padding: 4%; object-fit: contain; ${CUTOUT} }
.kg__down { inline-size: clamp(40px, 3.4vw, 56px); block-size: auto; color: var(--sf-sun); transition: transform 0.3s ease; }
.kg__sign:hover { transform: rotate(1.6deg); }
.kg__sign:hover .kg__down { transform: translateY(5px) scale(1.12); }
.kg__merge { display: block; inline-size: 100%; block-size: auto; margin-block-end: -1px; }
.kg__tar { fill: var(--sf-ink); }
.kg__mark { fill: none; stroke: #fff; stroke-width: 0.4; stroke-dasharray: 2.2 1.5; }
@media (min-width: 900px) { .kg__list { max-inline-size: 1720px; margin-inline: auto; gap: clamp(14px, 1.6vw, 28px); overflow: visible; } .kg__item { flex: 1 1 0; max-inline-size: 360px; } }
@media (prefers-reduced-motion: reduce) { .kg__sign, .kg__down { transition: none; } }`,
    schema: { name: bi("لوحات فوق الطريق", "Signs over the road"), settings: [HEADING, categoriesSetting(5), SKY_SETTING] },
  };
}

/**
 * One stop's stretch of road, half a wave of `amp` in a box 100 wide and `tall` high: it crosses the middle at the
 * same slant above and below, so any number of stops join up. The first one starts straight, under the
 * gantry; the last one runs on under the next section.
 */
type Stretch = "first" | "middle" | "last";
const bend = (tall: number, amp: number, at: Stretch): string => {
  const [x, y, slant] = [50 + (4 * amp) / 3, (4 * tall) / (3 * Math.PI), (Math.PI * amp) / tall].map((n) => Math.round(n * 100) / 100) as [number, number, number];
  const tail = at === "last" ? 8 : 1;
  return `${at === "first" ? `M50 -0.2C50 ${tall * 0.2}` : `M${50 - slant} -1L50 0C${x} ${y}`} ${x} ${tall - y} 50 ${tall}L${50 - slant * tail} ${tall + tail}`;
};
const lane = (at: Stretch) =>
  ([["wide", 26, 13], ["slim", 84, 33]] as const)
    .map(([size, tall, amp]) => `<svg class="kr__lane kr__lane--${size}" viewBox="0 0 100 ${tall}" aria-hidden="true">${["tar", "line", "in", "dash"].map((layer) => `<path class="kr__${layer}" d="${bend(tall, amp, at)}"/>`).join("")}</svg>`)
    .join("");

/** The road (the signature): products on alternate sides of one winding road whose dashes keep moving. */
export function theRoad(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="kr" dir="{{ shop.dir }}" ${SKY}>
<div class="kr__row kr__row--head">${lane("first")}<div class="kr__head">${H2}${allLink("kr__all")}</div></div>
<ul class="kr__list">{%- for p in s.items -%}<li class="kr__row">{%- if forloop.last -%}${lane("last")}{%- else -%}${lane("middle")}{%- endif -%}<div class="kr__stop"><a class="kr__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 27vw, 58vw")}</a>
<div class="kr__plate"><a class="kr__name" href="{{ p.url }}">{{ p.title }}</a><span class="kr__foot">${amount("kr__price")}${buy("kr__add", { bare: true, icon: PLUS })}</span></div></div></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.kr { --row: 26vw; box-sizing: border-box; isolation: isolate; overflow: hidden; background: var(--sky); color: var(--sf-ink); }
.kr * { box-sizing: border-box; }
.kr__list { margin: 0; padding: 0; list-style: none; }
.kr__row { position: relative; display: flex; align-items: center; block-size: var(--row); }
.kr__lane { position: absolute; z-index: -1; inset: 0; inline-size: 100%; block-size: 100%; overflow: visible; }
.kr__list .kr__row:nth-child(odd) .kr__lane, [dir="rtl"] .kr__lane { transform: scaleX(-1); }
[dir="rtl"] .kr__list .kr__row:nth-child(odd) .kr__lane { transform: none; }
.kr__lane path { fill: none; }
.kr__tar { stroke: var(--sf-ink); stroke-width: 10; }
.kr__line { stroke: #fff; stroke-width: 8.7; }
.kr__in { stroke: var(--sf-ink); stroke-width: 8.1; }
.kr__dash { stroke: var(--sf-sun); stroke-width: 0.8; stroke-dasharray: 2.6 1.7; animation: kr-go 1.6s linear infinite; }
@keyframes kr-go { to { stroke-dashoffset: -4.3; } }
.kr__head { position: relative; display: grid; justify-items: start; gap: 20px; inline-size: 62%; padding-inline-start: ${GUTTER}; }
.kr h2 { font-size: clamp(50px, 7.4vw, 132px); font-weight: 800; line-height: 1.12; }
[dir="rtl"].kr h2 { line-height: 1.24; }
${BTN_CSS("kr__all", RED, INK)}
.kr__stop { position: relative; display: flex; align-items: center; }
.kr__photo { flex: none; aspect-ratio: 1; background: radial-gradient(closest-side, #fff 54%, transparent); }
.kr__photo img { inline-size: 100%; block-size: 100%; padding: 6%; object-fit: contain; ${CUTOUT} transition: transform 0.4s ease; }
.kr__stop:hover .kr__photo img { transform: scale(1.06); }
${PLATE(".kr__plate", 22)}
.kr__plate { display: grid; gap: 4px; padding: 14px 16px; padding-inline-start: 40px; }
.kr__name { display: inline-flex; align-items: center; min-block-size: 44px; font-size: clamp(18px, 1.55vw, 24px); font-weight: 700; line-height: 1.3; text-decoration: none; }
.kr__name:hover { color: var(--sf-brand); }
.kr__foot { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
${AMOUNT_CSS("kr__price", "clamp(34px, 3.6vw, 60px)")}
${ADD_CSS("kr__add", RED, INK)}
${ARROW_CSS}
@media (max-width: 899px) {
  .kr { --row: 84vw; }
  .kr__lane--wide { display: none; }
  .kr__stop { inline-size: 66%; flex-direction: column; }
  .kr__photo { inline-size: 62vw; margin-block: -2vw -10vw; }
  .kr__plate { inline-size: 100%; }
  .kr__row:nth-child(even) .kr__stop { margin-inline-start: 14px; }
  .kr__row:nth-child(odd) .kr__stop { margin-inline: auto 14px; }
  .kr__head { inline-size: 64%; padding-block-start: 16vw; padding-inline-start: ${PAD}; }
  .kr h2 { font-size: clamp(38px, 10.8vw, 84px); }
}
@media (min-width: 900px) {
  .kr__lane--slim { display: none; }
  .kr__photo { inline-size: 28vw; margin-block: -1.5vw; }
  .kr__stop { inline-size: 66%; padding-inline-start: 3vw; }
  .kr__row:nth-child(odd) .kr__stop { margin-inline-start: auto; justify-content: end; padding-inline: 0 3vw; }
  .kr__row:nth-child(odd) .kr__photo { order: 2; }
  .kr__plate { min-inline-size: clamp(230px, 20vw, 330px); max-inline-size: 26vw; margin-inline: -1.6vw; }
}
@media (prefers-reduced-motion: reduce) { .kr__dash { animation: none; } .kr__photo img { transition: none; } }`,
    schema: { name: bi("الطريق", "The road"), settings: [HEADING, ALL, linkSetting(), productsSetting(5), SKY_SETTING, ...BUY_SETTINGS] },
  };
}

/** The view through the windscreen: one category stands on the dashboard. */
export function windscreen(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="kw" dir="{{ shop.dir }}">${picture("image", "kw__scene", "100vw", { alt: "image_alt" })}
<div class="kw__in"><div class="kw__head">${H2}${allLink("kw__all")}</div>
<ul class="kw__list" data-sf-rail>{%- for p in s.items limit: 8 -%}<li class="kw__card"${MO.item}><a class="kw__link" href="{{ p.url }}"><span class="kw__photo">${photo("(min-width: 900px) 22vw, 58vw")}</span><span class="kw__name">{{ p.title }}</span></a><span class="kw__foot">${amount("kw__price")}${buy("kw__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.kw { position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: var(--sf-ink); color: var(--sf-paper); }
.kw * { box-sizing: border-box; }
.kw__scene { position: absolute; z-index: -1; inset-inline: 0; inset-block-start: 0; inline-size: 100%; object-fit: cover; }
.kw__in { max-inline-size: 1720px; margin-inline: auto; }
.kw__head { display: grid; justify-items: start; gap: 20px; }
.kw h2 { color: inherit; font-weight: 800; line-height: 1.12; text-shadow: 0 4px 30px rgb(0 0 0 / 0.6); }
[dir="rtl"].kw h2 { line-height: 1.24; }
${BTN_CSS("kw__all", AMBER, LIGHT)}
.kw__list { ${RAIL} gap: 14px; margin: 0; padding: 0 ${PAD} 34px; list-style: none; scroll-padding-inline: ${PAD}; }
.kw__list::-webkit-scrollbar { display: none; }
.kw__card { display: flex; flex: 0 0 62%; flex-direction: column; justify-content: space-between; overflow: hidden; min-inline-size: 0; border-radius: 26px 26px 14px 14px; background: #fff; box-shadow: 0 24px 34px -12px rgb(0 0 0 / 0.8); color: var(--sf-ink); scroll-snap-align: start; }
.kw__link { display: block; text-decoration: none; }
.kw__photo { display: block; overflow: hidden; aspect-ratio: 1; }
.kw__photo img { inline-size: 100%; block-size: 100%; padding: 5%; object-fit: contain; transition: transform 0.4s ease; }
.kw__link:hover img { transform: scale(1.07); }
.kw__name { display: block; padding: 0 18px 12px; font-size: clamp(18px, 1.45vw, 23px); font-weight: 700; line-height: 1.3; }
.kw__foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-block-size: 72px; padding: 10px 12px; padding-inline-start: 18px; background: var(--sf-sun); }
${AMOUNT_CSS("kw__price", "clamp(32px, 2.9vw, 48px)")}
${ADD_CSS("kw__add", INK, RED)}
.kw__head a:focus-visible { outline-color: currentColor; }
${ARROW_CSS}
@media (max-width: 899px) {
  .kw__scene { block-size: 92vw; object-position: 34% 50%; mask-image: linear-gradient(#000 62%, transparent); }
  .kw__in { padding-block-start: 62vw; }
  .kw__head { padding: 0 ${PAD} 24px; }
  .kw h2 { font-size: clamp(46px, 13vw, 100px); }
}
@media (min-width: 900px) {
  .kw__scene { inset-inline-start: 0; inset-inline-end: auto; inline-size: 62%; block-size: 100%; object-position: 50% 30%; mask-image: linear-gradient(90deg, #000 62%, transparent); }
  [dir="rtl"] .kw__scene { inset-inline-start: auto; inset-inline-end: 0; }
  .kw__head { inline-size: 56%; padding: clamp(56px, 6vw, 110px) ${PAD} 0; }
  [dir="ltr"] .kw__head { margin-inline-start: 42%; }
  .kw h2 { font-size: clamp(60px, 7.2vw, 128px); }
  .kw__list { gap: clamp(14px, 1.6vw, 28px); margin-block-start: clamp(70px, 9vw, 170px); padding-block-end: clamp(36px, 4vw, 72px); }
  .kw__card { flex: 0 0 calc((100% - 3 * clamp(14px, 1.6vw, 28px)) / 4); }
}
@media (prefers-reduced-motion: reduce) { .kw__photo img { transition: none; } }`,
    schema: {
      name: bi("خلف الزجاج الأمامي", "Behind the windscreen"),
      settings: [
        HEADING, ALL, linkSetting(),
        photoSetting("image", "صورة لوحة القيادة", "Photo of the dashboard"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(4, { category: 1 }),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** Inside and outside the car: two photos meet on a slanted seam, each with a category on plates. */
export function twoSides(): KitSection {
  const side = (n: number) => `{%- if s.items_${n}.size > 0 -%}<div class="kd__side kd__side--${n}">${picture(`image_${n}`, "kd__scene", "(min-width: 900px) 56vw, 100vw", { alt: `image_${n}_alt` })}
{%- if s.title_${n} != blank -%}<h2 data-setting="title_${n}"${MO.head}>${moWords(`s.title_${n}`)}</h2>{%- endif -%}
<ul class="kd__list">{%- for p in s.items_${n} limit: 4 -%}<li class="kd__plate"${MO.item}><a class="kd__link" href="{{ p.url }}"><span class="kd__photo">${photo("(min-width: 900px) 11vw, 32vw")}</span><span class="kd__name">{{ p.title }}</span></a><span class="kd__foot">${amount("kd__price")}${buy("kd__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul></div>{%- endif -%}`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items_1.size > 0 or s.items_2.size > 0 -%}
<section class="kd{% if s.items_1.size > 0 and s.items_2.size > 0 %} kd--both{% endif %}" dir="{{ shop.dir }}">${side(1)}${side(2)}</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.kd { --cut: 7vw; box-sizing: border-box; display: grid; overflow: hidden; background: var(--sf-sun); }
.kd * { box-sizing: border-box; }
.kd__side { position: relative; isolation: isolate; display: flex; flex-direction: column; justify-content: space-between; gap: clamp(130px, 24vw, 420px); min-inline-size: 0; padding: clamp(28px, 3.6vw, 64px) ${PAD}; background: var(--sf-ink); color: var(--sf-paper); }
.kd__side--2 { background: var(--sf-shelf); color: var(--sf-ink); }
.kd__scene { position: absolute; z-index: -2; inset: 0; inline-size: 100%; block-size: 100%; object-fit: cover; }
.kd__side::after { content: ""; position: absolute; z-index: -1; inset: 0; background: linear-gradient(${mix("var(--sf-ink)", 82)}, transparent 46%); }
.kd__side--2::after { background: linear-gradient(${mix("var(--sf-paper)", 74)}, transparent 40%); }
.kd h2 { color: inherit; font-size: clamp(56px, 7.6vw, 136px); font-weight: 800; line-height: 1.1; }
.kd__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin: 0; padding: 0; list-style: none; }
${PLATE(".kd__plate", 14)}
.kd__plate { display: flex; flex-direction: column; justify-content: space-between; gap: 6px; padding: 10px; padding-inline-start: 26px; }
.kd__link { display: grid; gap: 4px; text-decoration: none; }
.kd__photo { display: block; inline-size: 100%; aspect-ratio: 1.2; }
.kd__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.35s ease; }
.kd__link:hover img { transform: scale(1.08); }
.kd__name { font-size: clamp(16px, 1.2vw, 19px); font-weight: 700; line-height: 1.3; }
.kd__foot { display: flex; align-items: center; justify-content: space-between; gap: 4px; }
${AMOUNT_CSS("kd__price", "clamp(26px, 2.1vw, 36px)")}
${ADD_CSS("kd__add", RED, INK)}
@media (min-width: 900px) {
  .kd--both { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .kd--both .kd__side--1 { padding-inline-end: calc(var(--cut) + 10px); margin-inline-end: calc(var(--cut) / -2 + 8px); clip-path: polygon(0 0, 100% 0, calc(100% - var(--cut)) 100%, 0 100%); }
  .kd--both .kd__side--2 { padding-inline-start: calc(var(--cut) + 10px); margin-inline-start: calc(var(--cut) / -2 + 8px); clip-path: polygon(var(--cut) 0, 100% 0, 100% 100%, 0 100%); }
  .kd--both[dir="rtl"] .kd__side--1 { clip-path: polygon(0 0, 100% 0, 100% 100%, var(--cut) 100%); }
  .kd--both[dir="rtl"] .kd__side--2 { clip-path: polygon(0 0, calc(100% - var(--cut)) 0, 100% 100%, 0 100%); }
}
@media (prefers-reduced-motion: reduce) { .kd__photo img { transition: none; } }`,
    schema: {
      name: bi("داخل السيارة وخارجها", "Inside and outside"),
      settings: [
        ...[1, 2].flatMap((n) => [
          T(`title_${n}`, `عنوان الجهة ${n}`, `Side ${n} title`),
          photoSetting(`image_${n}`, `صورة الجهة ${n}`, `Side ${n} photo`),
          T(`image_${n}_alt`, `وصف صورة الجهة ${n}`, `Side ${n} photo description`),
          productsSetting(4, { id: `items_${n}`, category: n * 2, label: [`منتجات الجهة ${n}`, `Side ${n} products`] }),
        ]),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** A warning triangle on tail-light red: a category's first product inside it, the others on chevron boards. */
export function warningTriangle(): KitSection {
  const glow = (x: number) => `radial-gradient(70% 90% at ${x}% 60%, ${mix("var(--sf-brand)", 82, "#ff4a3d")}, var(--sf-brand) 70%)`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="ke" dir="{{ shop.dir }}"><div class="ke__light" aria-hidden="true"></div><div class="ke__in">
{%- for p in s.items limit: 1 -%}<div class="ke__big"><a class="ke__tri" href="{{ p.url }}" tabindex="-1" aria-hidden="true"${MO.media}><svg viewBox="0 0 200 178" aria-hidden="true"><path class="ke__rim" d="M100 13 188 165H12Z"/><path class="ke__face" d="M100 45 160 149H40Z"/></svg><span class="ke__shot">${photo("(min-width: 900px) 26vw, 52vw")}</span></a>
<div class="ke__tag"><a class="ke__name" href="{{ p.url }}">{{ p.title }}</a>${amount("ke__price")}${buy("ke__add", { bare: true, icon: PLUS })}</div></div>{%- endfor -%}
<div class="ke__side">${H2}${allLink("ke__all")}
{%- if s.items.size > 1 -%}<ul class="ke__list">{%- for p in s.items offset: 1 limit: 5 -%}<li class="ke__row"${MO.item}><a class="ke__link" href="{{ p.url }}"><span class="ke__photo">${photo("110px")}</span><span class="ke__title">{{ p.title }}</span>${amount("ke__cost")}</a>${buy("ke__add", { bare: true, icon: PLUS })}</li>{%- endfor -%}</ul>{%- endif -%}</div>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.ke { box-sizing: border-box; overflow: hidden; background: ${glow(26)}; color: var(--sf-brand-ink); }
[dir="rtl"].ke { background: ${glow(74)}; }
.ke * { box-sizing: border-box; }
.ke__light { block-size: clamp(26px, 2.6vw, 42px); border-block: 6px solid var(--sf-ink); background: repeating-linear-gradient(90deg, #ff6a5c 0 16px, var(--sf-brand) 16px 22px); box-shadow: 0 0 60px 14px rgb(255 90 70 / 0.65); }
.ke__in { display: grid; gap: 26px; max-inline-size: 1720px; margin-inline: auto; padding: clamp(30px, 4vw, 70px) ${PAD} clamp(36px, 4.6vw, 80px); }
.ke__big { position: relative; }
.ke__tri { position: relative; display: block; }
.ke__tri svg { display: block; inline-size: 100%; block-size: auto; filter: drop-shadow(0 26px 24px rgb(40 0 4 / 0.5)); }
.ke__rim { fill: var(--sf-ink); stroke: var(--sf-ink); stroke-width: 22; stroke-linejoin: round; }
.ke__face { fill: #fff; stroke: #fff; stroke-width: 26; stroke-linejoin: round; }
.ke__shot { position: absolute; inset-inline: 27.5%; inset-block-end: 10%; aspect-ratio: 1; }
.ke__shot img { inline-size: 100%; block-size: 100%; object-fit: contain; object-position: 50% 100%; ${CUTOUT} transition: transform 0.4s ease; }
.ke__tri:hover img { transform: scale(1.05); }
${PLATE(".ke__tag", 22)}
.ke__tag { display: flex; align-items: center; gap: 4px 18px; inline-size: fit-content; max-inline-size: 100%; margin: -14px auto 0; padding: 10px 14px; padding-inline-start: 42px; }
.ke__name { display: inline-flex; align-items: center; min-block-size: 44px; font-size: clamp(18px, 1.5vw, 24px); font-weight: 700; text-decoration: none; }
${AMOUNT_CSS("ke__price", "clamp(36px, 3.6vw, 60px)")}
.ke h2 { color: inherit; font-size: clamp(56px, 8vw, 142px); font-weight: 800; line-height: 1.1; }
[dir="rtl"].ke h2 { line-height: 1.24; }
${BTN_CSS("ke__all", AMBER, LIGHT)}
.ke__all { margin-block-start: 20px; }
.ke__list { display: grid; gap: 10px; margin: clamp(20px, 2.2vw, 36px) 0 0; padding: 0; list-style: none; }
.ke__row { --tip: 26px; display: flex; align-items: center; gap: 12px; min-block-size: 92px; padding: 8px 12px; padding-inline-end: calc(var(--tip) + 14px); background: #fff; color: var(--sf-ink); clip-path: polygon(0 0, calc(100% - var(--tip)) 0, 100% 50%, calc(100% - var(--tip)) 100%, 0 100%); }
[dir="rtl"] .ke__row { clip-path: polygon(var(--tip) 0, 100% 0, 100% 100%, var(--tip) 100%, 0 50%); }
.ke__link { display: flex; flex: 1; align-items: center; gap: 4px 14px; min-inline-size: 0; text-decoration: none; }
.ke__photo { flex: none; inline-size: clamp(70px, 6vw, 96px); aspect-ratio: 1; }
.ke__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; }
.ke__title { flex: 1; font-size: clamp(17px, 1.5vw, 24px); font-weight: 700; line-height: 1.3; }
.ke__link:hover .ke__title { color: var(--sf-brand); }
${AMOUNT_CSS("ke__cost", "clamp(26px, 2.6vw, 42px)")}
${ADD_CSS("ke__add", INK, AMBER)}
.ke__side > a:focus-visible { outline-color: currentColor; }
.ke__row a:focus-visible { outline-offset: -3px; }
${ARROW_CSS}
@media (max-width: 899px) { .ke__price { flex: none; } .ke__price b { font-size: 30px; } .ke__link { display: grid; grid-template-columns: 70px minmax(0, 1fr); } .ke__photo { grid-row: span 2; } .ke__title { align-self: end; } .ke__cost { align-self: start; } }
@media (min-width: 900px) { .ke__in { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: center; gap: clamp(24px, 3vw, 56px); } .ke__big { margin-inline-start: -2vw; } }
@media (prefers-reduced-motion: reduce) { .ke__shot img { transition: none; } }`,
    schema: { name: bi("مثلث التحذير", "Warning triangle"), settings: [HEADING, ALL, linkSetting(), productsSetting(6, { category: 3 }), ...BUY_SETTINGS] },
  };
}

/** The car park seen from above: each product in its painted bay, two rows facing one aisle. */
export function carPark(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="kp" dir="{{ shop.dir }}">
<div class="kp__head">${H2}${allLink("kp__all")}</div>
<ul class="kp__lot{% if s.items.size > 5 %} kp__lot--two{% endif %}">{%- for p in s.items limit: 10 -%}<li class="kp__bay"><a class="kp__link" href="{{ p.url }}"><span class="kp__photo">${photo("(min-width: 900px) 19vw, 44vw")}</span><span class="kp__name">{{ p.title }}</span></a><span class="kp__foot">${amount("kp__price")}${buy("kp__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.kp { --line: 9px; --aisle: 40px; --end: 34px; box-sizing: border-box; overflow: hidden; background: ${GRIT("var(--sf-ink)")}, var(--sf-paper); color: var(--sf-ink); }
.kp * { box-sizing: border-box; }
.kp__head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 16px 30px; padding: clamp(32px, 4.2vw, 70px) ${GUTTER} clamp(20px, 2.4vw, 40px); }
.kp h2 { max-inline-size: 11em; font-size: clamp(46px, 6.8vw, 120px); font-weight: 800; line-height: 1.12; }
[dir="rtl"].kp h2 { line-height: 1.24; }
${BTN_CSS("kp__all", INK, RED)}
.kp__lot { position: relative; display: grid; margin: 0; padding: 0 0 var(--end); list-style: none; }
.kp__lot::before { content: ""; position: absolute; }
.kp__bay { isolation: isolate; display: flex; flex-direction: column; justify-content: space-between; min-inline-size: 0; background: var(--sf-paper); }
.kp__link { display: block; text-decoration: none; }
.kp__photo { display: block; aspect-ratio: 1; ${CUTOUT} }
.kp__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.45s ease; }
.kp__name { display: block; font-size: clamp(17px, 1.35vw, 21px); font-weight: 700; line-height: 1.3; }
.kp__foot { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-block-start: 6px; }
${AMOUNT_CSS("kp__price", "clamp(30px, 3.1vw, 52px)")}
${ADD_CSS("kp__add", RED, INK)}
${ARROW_CSS}
@media (max-width: 899px) {
  .kp__lot { grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: var(--aisle); }
  .kp__lot::before { inset-block: 0 var(--end); inset-inline-start: calc(50% - 4px); inline-size: 8px; background: repeating-linear-gradient(var(--sf-ink) 0 38px, transparent 38px 64px); }
  .kp__bay { margin-block-start: calc(var(--line) * -1); padding: 8px 12px 14px; border-block: var(--line) solid var(--sf-sun); }
  .kp__bay:nth-child(odd) { border-inline-start: var(--line) solid var(--sf-sun); }
  .kp__bay:nth-child(even) { border-inline-end: var(--line) solid var(--sf-sun); }
}
@media (min-width: 900px) {
  .kp { --aisle: clamp(84px, 8vw, 130px); --end: clamp(40px, 5vw, 84px); }
  .kp__lot { grid-template-columns: repeat(5, minmax(0, 1fr)); max-inline-size: 1840px; margin-inline: auto; padding-inline: ${PAD}; }
  .kp__lot--two { grid-auto-rows: 1fr; row-gap: var(--aisle); }
  .kp__lot--two::before { inset-inline: 0; inset-block-start: calc((100% - var(--end)) / 2 - 6px); block-size: 12px; background: ${DASHES("var(--sf-ink)", 70, 46)}; }
  .kp__bay { margin-inline-start: calc(var(--line) * -1); padding: 14px clamp(10px, 1.2vw, 22px); border-inline: var(--line) solid var(--sf-sun); }
  .kp__bay:nth-child(-n + 5) { border-block-start: var(--line) solid var(--sf-sun); }
  .kp__bay:nth-child(n + 6) { border-block-end: var(--line) solid var(--sf-sun); }
  .kp__bay:hover .kp__photo img { transform: translateY(8px) scale(1.04); }
  .kp__bay:nth-child(n + 6):hover .kp__photo img { transform: translateY(-8px) scale(1.04); }
}
@media (prefers-reduced-motion: reduce) { .kp__photo img { transition: none; } }`,
    schema: { name: bi("موقف السيارات", "The car park"), settings: [HEADING, ALL, linkSetting(), productsSetting(10, { source: "best-sellers" }), ...BUY_SETTINGS] },
  };
}

/** The kit newsletter on a number plate bolted over a headlight. */
export function plateNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl.nl--tone-page { background: var(--sf-ink); }
.nl.nl--banner .nl__inner { max-inline-size: none; padding: 0; }
.nl.nl--banner .nl__media { border-radius: 0; }
${PLATE(".nl.nl--banner .nl__card", 34)}
.nl.nl--banner .nl__card { align-items: stretch; gap: 20px; border-radius: 26px; padding: clamp(26px, 3.2vw, 52px); padding-inline-start: calc(clamp(20px, 3.2vw, 52px) + 34px); text-align: start; }
.nl .nl__copy { align-items: flex-start; text-align: start; }
.nl.nl--banner .nl__title { font-size: clamp(42px, 6vw, 104px); font-weight: 800; line-height: 1.12; }
.nl.nl--banner .nl__line { color: var(--sf-ink); font-size: clamp(18px, 1.5vw, 22px); font-weight: 600; }
.nl.nl--banner[dir="rtl"] .nl__title { line-height: 1.26; }
.nl .nl__form { inline-size: 100%; margin: 0; }
@media (max-width: 699px) { .nl.nl--banner .nl__media { aspect-ratio: 1.2; } .nl.nl--banner .nl__card { margin: -70px 14px 34px; } }
@media (min-width: 700px) {
  .nl.nl--banner .nl__inner { place-items: center start; min-block-size: clamp(540px, 46vw, 820px); padding-inline: ${GUTTER}; }
  .nl.nl--banner[dir="rtl"] .nl__inner { justify-items: end; }
  .nl.nl--banner .nl__media { inset: 0; }
  .nl .nl__media img { object-position: 50% 58%; }
  .nl.nl--banner .nl__card { inline-size: min(100%, 46rem); border-radius: 26px; }
}`,
  };
}

/** The kit header on asphalt, the store's name on a number plate. */
export function plateHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    css: `${base.css}
${PLATE(".hb .hb__brand", 16)}
.hb .hb__brand { min-block-size: 50px; margin-block: 8px; padding-inline: 32px 16px; }
@media (max-width: 959px) { .hb .hb__brand { justify-self: center; } }
.hb .hb__name { font-size: clamp(22px, 2.1vw, 32px); font-weight: 800; line-height: 1.2; }
.hb .hb__logo { block-size: 36px; }
.hb .hb__note { background: var(--sf-sun); color: var(--sf-ink); }
.hb .hb__link, .hb .hb__icon, .hb summary { border-radius: 10px; }
.hb .hb__link:hover { background: var(--sf-sun); color: var(--sf-ink); }
.hb .hb__cart { background: var(--sf-brand); color: var(--sf-brand-ink); }`,
  };
}

/** The kit footer as the road's end: lane dashes over it, the store's name on a plate as wide as the page. */
export function plateFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb.fb::before { content: ""; display: block; block-size: 46px; border-block-start: 6px solid #fff; background: ${DASHES("var(--sf-sun)")} 0 100% / 100% 12px no-repeat; }
.fb.fb--ink { background: ${GRIT("var(--sf-paper)")}, var(--sf-ink); }
.fb .fb__name { font-weight: 800; }
.fb .fb__link:hover { color: var(--sf-sun); }
${PLATE(".fb .fb__big", 60)}
.fb .fb__big { margin-block: clamp(26px, 3.4vw, 52px); padding-inline: 74px 14px; border-width: 8px; border-radius: 34px; color: var(--sf-ink); font-size: clamp(84px, 16vw, 260px); font-weight: 800; line-height: 1.3; }`,
  };
}
