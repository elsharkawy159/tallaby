/**
 * Nabda's own sections: the wall of boxes in a sneaker shop. A shoe that jumps
 * out of its open box, a staircase of boxes that are products (the signature),
 * leaning category panels under a tape of names, very wide running cards, an
 * open box beside its lid, and end labels. A price always stands on a white
 * sticker with a bar code. Every list is the store's own; an empty one draws
 * nothing. Logical CSS, no script. No React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, CUTOUT, linkSetting, markedBrand, marqueeCss, mix, MO, moWords, PAD, photo, photoSetting, picture, PLUS,
  productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

const INK = "var(--sf-ink)";
const PAGE = "var(--sf-paper)";
const KNIT = "var(--sf-shelf)";
const MINT = "var(--sf-sun)";
const BRAND = "var(--sf-brand)";
const ON_BRAND = "var(--sf-brand-ink)";
const HEEL = "var(--heel)";
const WALL = "var(--wall)";

/** The box colours beside mint and off-white, as section settings. */
const COLORS = [
  { id: "heel", type: "color", label: bi("لون العلبة الأولى", "First box colour"), default: "#f04a26" },
  { id: "wall", type: "color", label: bi("لون الجدار", "Wall colour"), default: "#c9c4dd" },
];
const VARS = `style="--heel: {{ s.heel }}; --wall: {{ s.wall }}"`;

/** `--u` is one unit of a computer layout: a hundredth of the page, up to a wide screen. `--lean` tilts letters and panels towards the reading direction. */
const ROOT = (cls: string) => `
.${cls} { --u: min(1vw, 18.4px); --lean: -9deg; --flip: 1; position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; color: ${INK}; }
[dir="rtl"].${cls} { --lean: 9deg; --flip: -1; }
.${cls} *, .${cls} *::before, .${cls} *::after { box-sizing: border-box; }
ul { margin: 0; padding: 0; list-style: none; }`;

/** Closed boxes on a wall: their seams and lid lines. */
const BOXES = (percent: number) => {
  const line = mix(INK, percent);
  return `linear-gradient(${line} 0 3px, transparent 3px 26px, ${line} 26px 28px, transparent 28px) 0 0 / 100% 128px, linear-gradient(90deg, ${line} 0 3px, transparent 3px) 0 0 / 250px 128px`;
};
/** The label's bar code: dark bars as [start, end] in a 68px tile. */
const BARS = `linear-gradient(90deg, ${([[0, 3], [5, 6], [9, 13], [15, 16], [18, 20], [24, 25], [27, 31], [34, 35], [37, 40], [43, 44], [46, 47], [50, 54], [57, 58], [60, 62]] as const)
  .map(([start, end], i, all) => `currentColor ${start}px ${end}px, transparent ${end}px ${all[i + 1]?.[0] ?? 68}px`)
  .join(", ")}) 0 0 / 68px 100%`;
/** A box seen from the front: its colour in `--c`, a lid that overhangs it and the lid's shadow. */
const BOX_CSS = (sel: string, lid = "26px") => `
${sel} { position: relative; background: var(--c); }
${sel}::before { content: ""; position: absolute; z-index: 1; inset-block-start: 0; inset-inline: -5px; block-size: ${lid}; border-radius: 3px; background: color-mix(in srgb, var(--c) 84%, #fff); box-shadow: 0 5px 0 ${mix(INK, 24)}; }`;
/** Three speed streaks. */
const STREAKS = (a: string, b: string, c: string) =>
  [[a, "100% 0", "82%"], [b, "100% 50%", "100%"], [c, "100% 100%", "58%"]].map(([color, at, long]) => `linear-gradient(${color} 0 0) ${at} / ${long} 24% no-repeat`).join(", ");

/** The amount alone in very large figures, its currency small beside it. */
const cost = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const COST_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1; }
.${cls} b { font-family: var(--sf-font-heading); font-size: ${size}; font-weight: 900; line-height: 1; font-variant-numeric: tabular-nums; }
.${cls} small { font-size: 13px; font-weight: 700; }
.${cls} s { font-size: 14px; }`;

/** Two colours of a control: its background and its text. */
type Pair = readonly [bg: string, ink: string];
const ON_INK: Pair = [INK, "#fff"];
const ON_MINT: Pair = [MINT, INK];
const ON_WHITE: Pair = ["#fff", INK];
const HOT: Pair = [BRAND, ON_BRAND];

const ADD_CSS = (cls: string, [bg, ink]: Pair, [hoverBg, hoverInk]: Pair) => `
.${cls} { display: grid; flex: none; place-items: center; min-inline-size: 46px; min-block-size: 46px; border-radius: 4px; background: ${bg}; color: ${ink}; }
.${cls} svg { stroke-width: 3; }
.${cls}:hover { background: ${hoverBg}; color: ${hoverInk}; }
.${cls}.is-sold { padding-inline: 4px; background: none; color: inherit; font-size: 13px; font-weight: 700; }`;
/** The leaning button: its plate leans, its words stand. */
const BTN_CSS = (cls: string, [bg, ink]: Pair, [hoverBg, hoverInk]: Pair) => `
.${cls} { position: relative; isolation: isolate; display: inline-flex; align-items: center; justify-content: center; gap: 14px; min-block-size: 54px; padding-inline: 26px; color: ${ink}; font-size: 18px; font-weight: 700; text-decoration: none; }
.${cls}::before { content: ""; position: absolute; z-index: -1; inset: 0; border-radius: 4px; background: ${bg}; transform: skewX(var(--lean)); }
.${cls}:hover { color: ${hoverInk}; }
.${cls}:hover::before { background: ${hoverBg}; }`;

/** Headings lean forward. The wrapper leans, so an entrance can still move the heading itself. */
const TITLE_CSS = (cls: string, size = "clamp(52px, 8.4vw, 156px)", latin = "clamp(38px, 6.4vw, 118px)") => `
.${cls} h2 { color: inherit; font-size: ${size}; font-weight: 900; line-height: 0.98; }
[dir="ltr"].${cls} h2 { font-size: ${latin}; line-height: 1; }
.${cls}__title { transform: skewX(var(--lean)); transform-origin: 0 100%; }`;
const HEADING = T("heading", "العنوان", "Heading");
const ALL = T("button", "نص رابط عرض الكل", "View-all text", ["كل المنتجات", "All products"]);
const title = (cls: string) => `{%- if s.heading != blank -%}<div class="${cls}__title"><h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2></div>{%- endif -%}`;
const allLink = (cls: string) => `{%- if s.button != blank and s.link != blank -%}<a class="${cls}" href="{{ s.link }}" data-setting="button"><span>{{ s.button }}</span>${ARROW}</a>{%- endif -%}`;
const head = (cls: string) => `<div class="${cls}__head">${title(cls)}${allLink(`${cls}__all`)}</div>`;
const HEAD_CSS = (cls: string, button: Pair, hover: Pair) => `
.${cls}__head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 16px 32px; padding-inline: ${PAD}; }
${TITLE_CSS(cls)}
${BTN_CSS(`${cls}__all`, button, hover)}
${ARROW_CSS}`;
const EASE = "transition: transform 0.35s cubic-bezier(0.2, 0.7, 0.2, 1);";
const STILL = (sel: string) => `@media (prefers-reduced-motion: reduce) { ${sel} { transition: none; } }`;

/** The shoe leaves its open box between the heading's two halves; the box carries a product's label, three more models stand beside it. */
export function flyingHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
<section class="nh" dir="{{ shop.dir }}" data-sf-scroll="track" aria-label="${tr("الرئيسية", "Hero")}" ${VARS}>
<div class="nh__in{% if s.items.size > 1 %} has-jump{% endif %}"><div class="nh__stage">
<h1><span class="nh__a" data-setting="heading"${MO.head}>${moWords("s.heading")}</span> <span class="nh__b" data-setting="heading_end"${MO.head}>${moWords("s.heading_end")}</span></h1>
<div class="nh__fly"><span class="nh__streaks" aria-hidden="true"></span>${picture("image", "nh__shoe", "(min-width: 900px) 62vw, 108vw", { eager: true, alt: "image_alt" })}</div>
<div class="nh__box"><span class="nh__lid" aria-hidden="true"></span><span class="nh__tissue" aria-hidden="true"></span>
<div class="nh__front">{%- for p in s.items limit: 1 -%}<div class="nh__label"><a class="nh__name" href="{{ p.url }}">{{ p.title }}</a>${cost("nh__price")}<span class="nh__bars" aria-hidden="true"></span>${buy("nh__add", { bare: true, icon: PLUS })}</div>{%- endfor -%}</div></div>
<div class="nh__go">{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}${allLink("nh__btn")}</div>
</div>
{%- if s.items.size > 1 -%}<ul class="nh__jump">{%- for p in s.items offset: 1 limit: 3 -%}<li class="nh__end"><a href="{{ p.url }}"><span class="nh__pic">${photo("(min-width: 900px) 14vw, 32vw", { eager: true })}</span><span class="nh__no">{{ p.title }}</span>${cost("nh__sum")}</a></li>{%- endfor -%}</ul>{%- endif -%}
</div></section>`,
    css: `${BASE_CSS}
${ROOT("nh")}
.nh { background: ${BOXES(7)}, ${WALL}; }
.nh h1 { font-weight: 900; line-height: 0.9; }
.nh__a, .nh__b { display: block; }
.nh__fly { position: relative; z-index: 3; pointer-events: none; transform: scaleX(var(--flip)) translate(calc((var(--sf-progress, 0.5) - 0.5) * 90px), calc((var(--sf-progress, 0.5) - 0.5) * -60px)); }
.nh__shoe { position: relative; inline-size: 100%; block-size: auto; filter: drop-shadow(0 26px 18px ${mix(INK, 34)}); }
.nh__streaks { position: absolute; inset-block: 34% 26%; inset-inline: -26% auto; inline-size: 62%; background: ${STREAKS("#fff", HEEL, MINT)}; transform: rotate(-9deg) skewX(-40deg); }
[dir="rtl"] .nh__streaks { inset-inline: auto -26%; }
.nh__box { --c: ${HEEL}; position: relative; }
.nh__lid { position: absolute; z-index: -1; border-radius: 4px; background: linear-gradient(${mix(INK, 20)} 0 0) 0 100% / 100% 7px no-repeat, color-mix(in srgb, var(--c) 84%, #fff); }
.nh__tissue { position: absolute; inset-inline: 2%; inset-block-end: 98%; background: linear-gradient(100deg, #fff 30%, #e6e3ee 31% 44%, #fff 45% 68%, #dedaea 69% 80%, #fff 81%); clip-path: polygon(0 100%, 3% 48%, 11% 66%, 17% 14%, 27% 52%, 34% 26%, 45% 60%, 53% 8%, 62% 46%, 71% 20%, 80% 58%, 89% 4%, 95% 50%, 100% 30%, 100% 100%); }
.nh__front { position: relative; z-index: 4; display: grid; block-size: 100%; border-radius: 0 0 4px 4px; background: linear-gradient(${mix(INK, 26)}, transparent 12px), var(--c); box-shadow: 0 18px 20px -10px ${mix(INK, 45)}; }
.nh__label { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; border-radius: 4px; background: #fff; }
.nh__name { display: flex; align-items: center; min-block-size: 44px; font-weight: 700; line-height: 1.3; text-decoration: none; }
.nh__name:hover { color: ${BRAND}; }
.nh__bars { display: block; block-size: 100%; min-block-size: 30px; background: ${BARS}; }
${COST_CSS("nh__price", "clamp(34px, calc(var(--u) * 4.6), 84px)")}
${ADD_CSS("nh__add", ON_INK, HOT)}
${BTN_CSS("nh__btn", ON_INK, HOT)}
.nh__jump { position: relative; z-index: 5; }
.nh__end a { display: flex; flex-direction: column; block-size: 100%; background: #fff; text-decoration: none; }
.nh__end:nth-child(1) { --c: ${MINT}; }
.nh__end:nth-child(2) { --c: ${HEEL}; }
.nh__end:nth-child(3) { --c: ${KNIT}; }
.nh__pic { display: block; flex: 1; min-block-size: 0; overflow: hidden; border-block-start: 14px solid var(--c); }
.nh__pic img { inline-size: 100%; block-size: 100%; object-fit: contain; ${EASE} }
.nh__end a:hover img { transform: scale(1.1) rotate(-5deg); }
.nh__no { font-weight: 700; line-height: 1.25; }
${COST_CSS("nh__sum", "clamp(20px, calc(var(--u) * 1.9), 34px)")}
${ARROW_CSS}
@media (max-width: 899px) {
  .nh__stage { padding: 14px ${PAD} 0; }
  .nh h1 { font-size: clamp(50px, 16.8vw, 148px); transform: skewX(var(--lean)); transform-origin: 0 100%; }
  [dir="ltr"].nh h1 { font-size: clamp(44px, 13.6vw, 112px); line-height: 0.98; }
  .nh__b { text-align: end; }
  [dir="rtl"] .nh__b { margin-block-start: 0.16em; }
  .nh__fly { margin: -16px -7vw 0; }
  .nh__box { margin-block-start: -7vw; }
  .nh__front { padding: 16px; }
  .nh__label { gap: 0 12px; padding: 4px 12px 10px; }
  .nh__name { grid-column: 1 / -1; min-block-size: 44px; font-size: 16px; }
  .nh__bars { display: none; }
  .nh__tissue { block-size: 15vw; }
  .nh__lid { inline-size: 86%; block-size: 44px; inset-block-end: 82%; inset-inline-start: -9%; transform: rotate(calc(var(--flip) * -27deg)); }
  .nh__go p { display: none; }
  .nh__btn { display: flex; min-block-size: 58px; margin-block: 14px 18px; }
  .nh__jump { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 3px; }
  .nh__pic { flex: none; aspect-ratio: 1.15; }
  .nh__no { padding: 4px 8px 0; font-size: 14px; }
  .nh__sum { flex: 1; align-content: end; padding: 6px 8px 10px; }
}
@media (min-width: 900px) {
  .nh__in { display: grid; grid-template-rows: minmax(0, 1fr); grid-template-columns: minmax(0, 1fr); block-size: calc(var(--u) * 50); max-inline-size: 1840px; margin-inline: auto; }
  .nh__in.has-jump { grid-template-columns: minmax(0, 1fr) calc(var(--u) * 13); }
  .nh__stage { position: relative; }
  .nh h1 { font-size: calc(var(--u) * 11); }
  [dir="ltr"].nh h1 { font-size: calc(var(--u) * 8.2); }
  .nh__a, .nh__b { position: absolute; z-index: 1; white-space: nowrap; transform: skewX(var(--lean)); }
  .nh__a { inset-block-start: calc(var(--u) * 1.2); inset-inline-start: ${PAD}; }
  .nh__b { z-index: 4; inset-block-start: calc(var(--u) * 30.6); inset-inline-end: calc(var(--u) * 2.6); }
  [dir="rtl"] .nh__b { font-size: calc(var(--u) * 10.4); }
  .nh__fly { position: absolute; inset-block-start: calc(var(--u) * 6.6); inset-inline-start: calc(var(--u) * 10.5); inline-size: calc(var(--u) * 62); }
  .nh__box { position: absolute; inset-block-end: calc(var(--u) * 2.4); inset-inline-start: ${PAD}; inline-size: calc(var(--u) * 29); block-size: calc(var(--u) * 13.4); }
  .nh__front { padding: calc(var(--u) * 1.8) calc(var(--u) * 1.6); }
  .nh__label { grid-template-columns: auto minmax(0, 1fr) auto; gap: 4px calc(var(--u) * 1.4); padding: calc(var(--u) * 0.7) calc(var(--u) * 1.3) calc(var(--u) * 1); }
  .nh__name { grid-column: 1 / -1; font-size: calc(var(--u) * 1.5); }
  [dir="ltr"] .nh__price b { font-size: calc(var(--u) * 3.9); }
  .nh__label { grid-template-columns: auto minmax(0, 1fr) auto; }
  .nh__add { inline-size: calc(var(--u) * 4.4); block-size: calc(var(--u) * 4.4); }
  .nh__tissue { block-size: calc(var(--u) * 7); }
  .nh__lid { inline-size: calc(var(--u) * 34); block-size: calc(var(--u) * 5); inset-block-end: 104%; inset-inline-start: calc(var(--u) * -7); transform: rotate(calc(var(--flip) * -38deg)); }
  .nh__go { position: absolute; z-index: 5; inset-block-end: calc(var(--u) * 2.4); inset-inline-end: calc(var(--u) * 2.6); display: flex; align-items: center; gap: calc(var(--u) * 2); }
  .nh__go p { max-inline-size: 19em; font-size: clamp(15px, calc(var(--u) * 1.25), 22px); font-weight: 500; line-height: 1.5; }
  .nh__btn { flex: none; min-block-size: calc(var(--u) * 5); padding-inline: calc(var(--u) * 2.6); font-size: clamp(17px, calc(var(--u) * 1.5), 26px); }
  .nh__jump { display: grid; grid-template-rows: repeat(3, minmax(0, 1fr)); gap: 3px; border-inline-start: 3px solid ${INK}; background: ${INK}; }
  .nh__no { padding: 0 12px; font-size: clamp(13px, var(--u), 17px); }
  .nh__sum { padding: 4px 12px 10px; }
}
@media (prefers-reduced-motion: reduce) { .nh__fly { transform: scaleX(var(--flip)); } .nh__pic img { transition: none; } }`,
    schema: {
      name: bi("هيرو حذاء يخرج من علبته", "Hero, a shoe leaving its box"),
      settings: [
        T("heading", "العنوان، النصف الأول", "Heading, first half", ["أحذية جديدة", "New shoes"]),
        T("heading_end", "العنوان، النصف الثاني", "Heading, second half"),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "صورة الحذاء (بخلفية شفافة، ومقدمته إلى اليمين)", "Photo of the shoe (transparent background, toe to the right)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(4, { source: "featured", label: ["ملصق العلبة وثلاثة أحذية", "The box label and three more"] }),
        ...COLORS, ...BUY_SETTINGS,
      ],
    },
  };
}

/** The wall's five columns: how many boxes stand under each, and which product the first of them is. */
const STEPS = { under: "0,0,1,2,3", first: "5,5,5,6,8" } as const;

/** The box wall (the signature): a staircase of boxes. A shoe stands on top of each column; the boxes under it are products too, or carry a size. */
export function boxWall(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
{%- assign under = "${STEPS.under}" | split: "," -%}{%- assign first = "${STEPS.first}" | split: "," -%}{%- assign sizes = s.sizes | split: "," -%}
<section class="nw{% if s.items.size > 3 %} nw--stairs{% endif %}" dir="{{ shop.dir }}" ${VARS}>${head("nw")}
<ul class="nw__wall">{%- for p in s.items limit: 5 -%}
{%- assign at = forloop.index0 -%}{%- assign left = under[at] | plus: 0 -%}{%- assign start = first[at] | plus: 0 -%}
<li class="nw__col"><a class="nw__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 20vw, 50vw")}</a>
<div class="nw__box"><div class="nw__label"><a class="nw__name" href="{{ p.url }}">{{ p.title }}</a>${cost("nw__price")}<span class="nw__row"><span class="nw__bars" aria-hidden="true"></span>${buy("nw__add", { bare: true, icon: PLUS })}</span></div></div>
{%- if left > 0 -%}{%- for p in s.items offset: start limit: left -%}{%- assign left = left | minus: 1 -%}<div class="nw__box nw__box--low"><div class="nw__label"><a class="nw__thumb" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("90px")}</a><a class="nw__name" href="{{ p.url }}">{{ p.title }}</a>${cost("nw__price")}${buy("nw__add", { bare: true, icon: PLUS })}</div></div>{%- endfor -%}{%- endif -%}
{%- if left > 0 -%}{%- for k in (1..left) -%}{%- assign no = at | plus: k | modulo: sizes.size -%}<div class="nw__box nw__box--low nw__box--size" aria-hidden="true"><b>{{ sizes[no] | strip }}</b><span class="nw__bars"></span></div>{%- endfor -%}{%- endif -%}
</li>{%- endfor -%}</ul>
<span class="nw__floor" aria-hidden="true"></span></section>
{%- endif -%}`,
    css: `${BASE_CSS}
${ROOT("nw")}
.nw { padding-block-start: clamp(34px, 4.4vw, 80px); background: ${BOXES(5)}, ${PAGE}; }
${HEAD_CSS("nw", HOT, ON_INK)}
.nw__wall { display: flex; align-items: end; justify-content: center; max-inline-size: 1840px; margin-inline: auto; padding-inline: 5px; }
.nw__col { --c: ${HEEL}; display: flex; flex: 0 1 20%; flex-direction: column; min-inline-size: 0; }
.nw__col:nth-child(2), .nw__col:nth-child(5) { --c: ${MINT}; }
.nw__col:nth-child(3) { --c: ${KNIT}; }
.nw__col:nth-child(4) { --c: ${WALL}; }
.nw__photo { position: relative; z-index: 2; display: block; margin-block-end: calc(var(--u) * -1.9); ${CUTOUT} }
.nw__photo img { inline-size: 100%; aspect-ratio: 1.12; object-fit: contain; object-position: 50% 100%; ${EASE} }
.nw__col:hover .nw__photo img { transform: translateY(-14px) rotate(-4deg); }
${BOX_CSS(".nw__box")}
.nw__box { padding: 42px 14px 16px; border-inline-end: 2px solid ${mix(INK, 22)}; border-block-end: 3px solid ${mix(INK, 34)}; }
.nw__box--low:nth-of-type(2) { --c: ${WALL}; }
.nw__box--low:nth-of-type(3), .nw__col:nth-child(3) .nw__box--low { --c: ${HEEL}; }
.nw__box--low:nth-of-type(4) { --c: ${KNIT}; }
.nw__col:nth-child(4) .nw__box--low:nth-of-type(2) { --c: ${MINT}; }
.nw__label { display: flex; flex-direction: column; gap: 4px; padding: 6px 12px 12px; border-radius: 4px; background: #fff; }
.nw__name { display: flex; align-items: center; min-block-size: 46px; font-size: clamp(16px, calc(var(--u) * 1.25), 21px); font-weight: 700; line-height: 1.25; text-decoration: none; }
.nw__name:hover { color: ${BRAND}; }
${COST_CSS("nw__price", "clamp(34px, calc(var(--u) * 3.8), 70px)")}
.nw__row { display: flex; align-items: center; gap: 12px; margin-block-start: 6px; }
.nw__bars { flex: 1; block-size: 34px; background: ${BARS}; }
${ADD_CSS("nw__add", HOT, ON_INK)}
.nw__box--low .nw__label { display: grid; grid-template-columns: 62px minmax(0, 1fr) auto; align-items: center; gap: 0 10px; padding: 4px 6px; }
.nw__box--low .nw__name { grid-column: 2 / -1; min-block-size: 44px; font-size: clamp(14px, calc(var(--u) * 1.05), 17px); }
.nw__thumb { grid-row: 1 / span 2; }
.nw__thumb img { inline-size: 100%; aspect-ratio: 1; object-fit: contain; }
.nw__box--low .nw__price b { font-size: clamp(26px, calc(var(--u) * 2.1), 38px); }
[dir="ltr"] .nw__box--low .nw__price b { font-size: clamp(22px, calc(var(--u) * 1.75), 32px); }
.nw__box--size { display: flex; align-items: end; justify-content: space-between; min-block-size: 132px; }
.nw__box--size b { font-family: var(--sf-font-heading); font-size: 78px; font-weight: 900; line-height: 0.8; }
.nw__box--size .nw__bars { flex: none; inline-size: 68px; }
.nw__floor { display: block; block-size: clamp(18px, 2vw, 34px); border-block-start: 5px solid ${INK}; background: ${WALL}; }
@media (max-width: 899px) {
  .nw__wall { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin-block-start: 6px; }
  .nw__col:nth-child(n + 3) .nw__photo { margin-block-start: 14px; }
  .nw__photo { margin-block-end: -10px; }
  .nw__box { padding: 38px 8px 10px; }
  .nw__label { padding: 4px 10px 10px; }
  .nw__box--low .nw__label { grid-template-columns: minmax(0, 1fr) auto; gap: 0 4px; padding-inline: 8px 6px; }
  .nw__box--low .nw__name { grid-column: 1 / -1; }
  .nw__box--low .nw__thumb { display: none; }
  .nw__col:last-child:nth-child(odd) { grid-column: 1 / -1; }
  .nw__col:last-child:nth-child(odd) .nw__photo img { aspect-ratio: 1.5; }
  .nw__col:last-child:nth-child(odd) .nw__box--low .nw__label { grid-template-columns: 76px minmax(0, 1fr) auto; gap: 0 12px; }
  .nw__col:last-child:nth-child(odd) .nw__box--low .nw__name { grid-column: 2 / -1; }
  .nw__col:last-child:nth-child(odd) .nw__thumb { display: block; }
}
@media (min-width: 900px) {
  .nw--stairs { padding-block-start: calc(var(--u) * 3); }
  .nw--stairs .nw__head { position: absolute; z-index: 1; inset-block-start: clamp(34px, 4.4vw, 80px); inset-inline-start: max(0px, calc((100% - 1840px) / 2)); flex-direction: column; align-items: start; gap: calc(var(--u) * 1.6); }
  .nw--stairs h2 { max-inline-size: calc(var(--u) * 58); font-size: calc(var(--u) * 9.6); }
  [dir="ltr"].nw--stairs h2 { font-size: calc(var(--u) * 8.6); }
}
@media (min-width: 900px) and (max-width: 1239px) {
  .nw__box { padding-inline: 8px; }
  .nw__box--low .nw__thumb { display: none; }
  .nw__box--low .nw__label { grid-template-columns: minmax(0, 1fr) auto; gap: 0 4px; }
  .nw__box--low .nw__name { grid-column: 1 / -1; }
}
${STILL(".nw__photo img")}`,
    schema: {
      name: bi("جدار علب الأحذية", "The box wall"),
      settings: [HEADING, ALL, linkSetting(), productsSetting(11), T("sizes", "أرقام على العلب الفارغة (بينها فاصلة)", "Numbers on the empty boxes (comma between)", ["40,41,42,43,44", "40,41,42,43,44"]), ...COLORS, ...BUY_SETTINGS],
    },
  };
}

/** Categories as tall leaning panels, each with a shoe that breaks its top edge, under a tape of their names. */
export function leaningPanels(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="nk" dir="{{ shop.dir }}" ${VARS}>
${title("nk")}
<ul class="nk__list">{%- for c in s.categories -%}<li class="nk__item"><a class="nk__panel" href="{{ c.url }}">{%- if c.image -%}<img class="nk__img" src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 24vw, 52vw">{%- endif -%}<b class="nk__name">{{ c.title }}</b><span class="nk__go">${ARROW}</span></a></li>{%- endfor -%}</ul>
<div class="nk__tape" aria-hidden="true"><div class="nk__tape__run">{%- for i in (1..2) -%}<div class="nk__set">{%- for j in (1..3) -%}{%- for c in s.categories -%}<span class="nk__word">{{ c.title }}</span>{%- endfor -%}{%- endfor -%}</div>{%- endfor -%}</div></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
${ROOT("nk")}
.nk { padding-block-start: clamp(34px, 4.6vw, 84px); background: linear-gradient(${BRAND} 0 0) 0 100% / 100% clamp(30px, 5vw, 90px) no-repeat, ${KNIT}; }
${TITLE_CSS("nk")}
.nk__title { padding-inline: ${PAD}; }
.nk__list { display: grid; }
.nk__item { min-inline-size: 0; }
.nk__panel { position: relative; display: flex; flex-direction: column; align-items: start; justify-content: end; text-decoration: none; }
.nk__panel::before { content: ""; position: absolute; inset: 0; border-radius: 6px; background: linear-gradient(${mix("var(--c)", 9, "#fff")} 0 50%, ${mix(INK, 24, "var(--c)")} 50% calc(50% + 5px), var(--c) calc(50% + 5px)); transform: skewX(var(--lean)); }
.nk__item { --c: ${MINT}; }
.nk__item:nth-child(3n + 2) { --c: ${WALL}; }
.nk__item:nth-child(3n) { --c: ${mix(HEEL, 78, "#fff")}; }
.nk__img { position: absolute; inline-size: auto; aspect-ratio: 1; object-fit: contain; ${CUTOUT} ${EASE} }
.nk__name, .nk__go { position: relative; }
.nk__name { font-family: var(--sf-font-heading); font-weight: 900; line-height: 1; }
.nk__go { display: grid; place-items: center; border-radius: 4px; background: ${INK}; color: #fff; }
.nk__panel:hover .nk__go { background: ${BRAND}; color: ${ON_BRAND}; }
.nk__panel:hover .nk__img { transform: translateY(-4%) rotate(-7deg) scale(1.06); }
${ARROW_CSS}
${marqueeCss("nk__tape", 46)}
.nk .nk__tape { position: relative; z-index: 2; inline-size: 104%; margin-inline: -2%; border-block: 4px solid ${INK}; background: ${MINT}; color: ${INK}; transform: rotate(-1.4deg); }
.nk__set { display: flex; }
.nk__word { display: inline-flex; align-items: center; padding-block: 0.16em 0.22em; font-family: var(--sf-font-heading); font-size: clamp(46px, 7vw, 128px); font-weight: 900; line-height: 1; white-space: nowrap; }
.nk__word::after { content: ""; inline-size: 1.1em; block-size: 0.42em; margin-inline: 0.36em; background: ${STREAKS(BRAND, INK, BRAND)}; transform: skewX(var(--lean)) scaleX(var(--flip)); }
@media (max-width: 899px) {
  .nk__list { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 58px 14px; padding: 66px 34px 44px; }
  .nk__panel { block-size: 158px; padding: 0 14px 14px; }
  .nk__img { inline-size: 46vw; max-inline-size: none; inset-block-end: 48px; inset-inline-start: -6vw; }
  .nk__name { font-size: clamp(22px, 5.8vw, 46px); }
  [dir="ltr"] .nk__name { font-size: clamp(20px, 5.5vw, 40px); }
  .nk__go { display: none; }
}
@media (min-width: 900px) {
  .nk__list { grid-auto-columns: minmax(0, 1fr); grid-auto-flow: column; gap: calc(var(--u) * 1.1); max-inline-size: 1840px; margin-inline: auto; padding: calc(var(--u) * 7.4) calc(var(--u) * 5) calc(var(--u) * 6); }
  .nk__panel { block-size: calc(var(--u) * 28); gap: calc(var(--u) * 1.2); padding: calc(var(--u) * 1.6) calc(var(--u) * 1.8); }
  .nk__img { inset-block-start: calc(var(--u) * -4.4); inset-inline-start: 50%; inline-size: calc(var(--u) * 17); max-inline-size: none; margin-inline-start: calc(var(--u) * -6.9); }
  .nk__name { font-size: calc(var(--u) * 2.5); }
  [dir="ltr"] .nk__name { font-size: calc(var(--u) * 1.95); }
  .nk__go { inline-size: 52px; block-size: 46px; }
}
${STILL(".nk__img")}`,
    schema: { name: bi("أقسام مائلة", "Leaning categories"), settings: [HEADING, categoriesSetting(6), ...COLORS] },
  };
}

/** One category on very wide cards, a single shoe each, streaks behind it and the price as large as a lap time. */
export function wideRail(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="nc" dir="{{ shop.dir }}" ${VARS}>${head("nc")}
<ul class="nc__rail" data-sf-rail>{%- for p in s.items limit: 6 -%}<li class="nc__card"><span class="nc__streaks" aria-hidden="true"></span><a class="nc__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 38vw, 84vw")}</a>
<div class="nc__words"><a class="nc__name" href="{{ p.url }}">{{ p.title }}</a>${cost("nc__price")}${buy("nc__buy", { icon: PLUS })}</div></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
${ROOT("nc")}
.nc { padding-block: clamp(44px, 6vw, 110px) clamp(36px, 4.6vw, 84px); background: ${BRAND}; color: ${ON_BRAND}; }
${HEAD_CSS("nc", ON_MINT, ON_WHITE)}
.nc__head a:focus-visible { outline-color: currentColor; }
.nc__rail { ${RAIL} gap: clamp(12px, 1.4vw, 26px); scroll-padding-inline: ${PAD}; }
.nc .nc__rail { margin-block-start: clamp(20px, 3vw, 52px); padding-inline: ${PAD}; }
.nc__rail::-webkit-scrollbar { display: none; }
.nc__card { position: relative; isolation: isolate; display: flex; flex: 0 0 auto; overflow: hidden; border-radius: 6px; background: ${KNIT}; color: ${INK}; scroll-snap-align: start; }
.nc__card:nth-child(3n + 2) { background: ${mix(MINT, 20, "#fff")}; }
.nc__card:nth-child(3n) { background: ${mix(WALL, 62, "#fff")}; }
.nc__photo { display: block; flex: none; }
.nc__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} ${EASE} }
.nc__card:hover .nc__photo img { transform: rotate(-7deg) scale(1.05); }
.nc__streaks { position: absolute; z-index: -1; background: ${STREAKS(INK, HEEL, INK)}; transform: scaleX(var(--flip)) skewX(-9deg); }
.nc__words { display: flex; flex: 1; flex-direction: column; min-inline-size: 0; }
.nc__name { display: flex; align-items: center; min-block-size: 44px; font-weight: 700; line-height: 1.2; text-decoration: none; }
.nc__name:hover { color: ${BRAND}; }
${COST_CSS("nc__price", "clamp(56px, calc(var(--u) * 7.8), 144px)")}
[dir="ltr"] .nc__price b { font-size: clamp(50px, calc(var(--u) * 6.4), 118px); }
.nc__price b { display: inline-block; transform: skewX(var(--lean)); }
${BTN_CSS("nc__buy", ON_INK, HOT)}
.nc__buy.is-sold { color: ${INK}; }
.nc__buy.is-sold::before { background: none; }
@media (max-width: 899px) {
  .nc__card { flex-basis: 84%; flex-direction: column; }
  .nc__photo { aspect-ratio: 1.34; }
  .nc__streaks { inset-block: 24% auto; inset-inline: -10% auto; inline-size: 24%; block-size: 60px; }
  .nc__words { gap: 6px; padding: 0 18px 20px; }
  .nc__name { font-size: 19px; }
  .nc__buy { margin-block-start: 8px; }
  .nc__card:only-child { flex-basis: 100%; }
}
@media (min-width: 900px) {
  .nc__card { flex-basis: calc(var(--u) * 70); align-items: center; block-size: calc(var(--u) * 31); }
  .nc__card:only-child { flex-basis: 100%; }
  .nc__photo { inline-size: calc(var(--u) * 36); block-size: 100%; margin-inline-start: calc(var(--u) * 5); }
  .nc__streaks { inset-block: 38%; inset-inline: calc(var(--u) * -4) auto; inline-size: calc(var(--u) * 11.5); }
  .nc__words { align-items: start; gap: calc(var(--u) * 1.5); padding-inline: calc(var(--u) * 2) calc(var(--u) * 3); }
  .nc__name { font-size: calc(var(--u) * 2.2); }
}
${STILL(".nc__photo img")}`,
    schema: { name: bi("كروت عريضة جدًا", "Very wide cards"), settings: [HEADING, ALL, linkSetting(), productsSetting(6, { category: 1 }), ...COLORS, ...BUY_SETTINGS] },
  };
}

/** An open box from above: products lie on its tissue paper, and the lid beside it carries the heading. */
export function openBox(): KitSection {
  const shade = (percent: number, into: string) => mix(MINT, percent, into);
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="no" dir="{{ shop.dir }}" ${VARS}><div class="no__in">
<div class="no__lid">${title("no")}<span class="no__bars" aria-hidden="true"></span>${allLink("no__all")}</div>
<ul class="no__box">{%- for p in s.items limit: 4 -%}<li class="no__pair"><a class="no__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 26vw, 44vw")}</a>
<div class="no__tag"><a class="no__name" href="{{ p.url }}">{{ p.title }}</a><span class="no__row">${cost("no__price")}${buy("no__add", { bare: true, icon: PLUS })}</span></div></li>{%- endfor -%}</ul>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
${ROOT("no")}
.no { background: ${BOXES(7)}, ${WALL}; }
${TITLE_CSS("no", "clamp(50px, 7.2vw, 132px)", "clamp(38px, 5vw, 92px)")}
.no__lid, .no .no__box { border: clamp(10px, 1.7vw, 30px) solid; border-radius: 5px; }
.no .no__lid { position: relative; z-index: 2; display: flex; flex-direction: column; align-items: start; border-color: ${shade(70, "#fff")} ${shade(88, INK)} ${shade(74, INK)} ${shade(90, "#fff")}; background: ${MINT}; box-shadow: 0 26px 34px -14px ${mix(INK, 48)}; }
.no__bars { inline-size: 136px; block-size: 46px; background: ${BARS}; }
${BTN_CSS("no__all", ON_INK, HOT)}
.no .no__box { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); border-color: ${shade(60, INK)} ${shade(82, INK)} ${MINT}; background: linear-gradient(118deg, transparent 0 22%, #ece9f3 22.2% 34%, transparent 34.2% 61%, #f0edf6 61.2% 70%, transparent 70.2%), linear-gradient(64deg, transparent 0 40%, #f3f1f8 40.2% 55%, transparent 55.2%), #fff; box-shadow: inset 0 16px 22px -8px ${mix(INK, 34)}, 0 26px 34px -14px ${mix(INK, 48)}; }
.no__pair { display: flex; flex-direction: column; min-inline-size: 0; }
.no__pair:only-child { grid-column: 1 / -1; }
.no__photo { display: block; flex: 1; }
.no__photo img { inline-size: 100%; aspect-ratio: 1.16; object-fit: contain; ${CUTOUT} ${EASE} }
.no__pair:hover img { transform: rotate(-6deg) scale(1.05); }
.no__tag { padding: 4px 12px 10px; border: 2px solid ${INK}; border-radius: 4px; background: #fff; }
.no__name { display: flex; align-items: center; min-block-size: 44px; font-size: clamp(15px, 1.25vw, 21px); font-weight: 700; line-height: 1.25; text-decoration: none; }
.no__name:hover { color: ${BRAND}; }
.no__row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
${COST_CSS("no__price", "clamp(27px, 3.3vw, 60px)")}
${ADD_CSS("no__add", ON_MINT, ON_INK)}
${ARROW_CSS}
@media (max-width: 899px) {
  .no__in { padding: 34px 14px 40px; }
  .no .no__lid { gap: 14px; margin: 0 10px -16px -4px; padding: 14px 14px 20px; transform: rotate(calc(var(--flip) * -2deg)); }
  .no__bars { display: none; }
  .no .no__box { gap: 10px 8px; padding: 34px 8px 10px; }
  .no__tag { padding-inline: 8px; }
  .no__price { flex-direction: column; }
}
@media (min-width: 900px) {
  .no__in { display: grid; grid-template-columns: minmax(0, 0.72fr) minmax(0, 1fr); align-items: center; max-inline-size: 1840px; margin-inline: auto; padding: calc(var(--u) * 4.6) ${PAD}; }
  .no .no__lid { gap: calc(var(--u) * 2.2); min-block-size: calc(var(--u) * 40); margin-inline-end: calc(var(--u) * -2.4); padding: calc(var(--u) * 2.6); transform: rotate(calc(var(--flip) * -4deg)); }
  .no__bars { margin-block-start: auto; }
  .no .no__box { gap: calc(var(--u) * 1.6); padding: calc(var(--u) * 1.4) calc(var(--u) * 1.6) calc(var(--u) * 1.6); padding-inline-start: calc(var(--u) * 3.4); }
  .no__photo img { aspect-ratio: 1.34; }
}
${STILL(".no__photo img")}`,
    schema: { name: bi("علبة مفتوحة وغطاؤها", "An open box and its lid"), settings: [HEADING, ALL, linkSetting(), productsSetting(4, { category: 2 }), ...COLORS, ...BUY_SETTINGS] },
  };
}

/** Best sellers as the labels on a stack of boxes, beside one tall photo. */
export function endLabels(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="nt" dir="{{ shop.dir }}" ${VARS}>
<div class="nt__scene">${picture("image", "nt__img", "(min-width: 900px) 40vw, 100vw", { alt: "image_alt" })}${head("nt")}</div>
<ul class="nt__list">{%- for p in s.items limit: 8 -%}<li class="nt__box"${MO.item}><div class="nt__label"><a class="nt__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 12vw, 30vw")}</a>
<a class="nt__name" href="{{ p.url }}">{{ p.title }}</a>${cost("nt__price")}${buy("nt__add", { bare: true, icon: PLUS })}</div></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
${ROOT("nt")}
.nt { background: ${KNIT}; }
.nt__scene { position: relative; isolation: isolate; display: flex; align-items: start; overflow: hidden; background: ${BRAND}; color: ${ON_BRAND}; }
.nt__img { position: absolute; z-index: -1; inset: 0; inline-size: 100%; block-size: 100%; object-fit: cover; }
${HEAD_CSS("nt", ON_MINT, ON_WHITE)}
.nt__head { flex-direction: column; align-items: start; }
.nt__scene a:focus-visible { outline-color: currentColor; }
.nt__box { --c: ${MINT}; display: flex; min-inline-size: 0; }
.nt__box:nth-child(4n + 2), .nt__box:nth-child(4n + 3) { --c: ${HEEL}; }
.nt__box:nth-child(8n + 5), .nt__box:nth-child(8n + 4) { --c: ${WALL}; }
${BOX_CSS(".nt__box", "18px")}
.nt__label { display: grid; flex: 1; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; min-inline-size: 0; border-radius: 4px; background: #fff; }
.nt__photo { grid-row: 1 / span 2; overflow: hidden; }
.nt__photo img { inline-size: 100%; aspect-ratio: 1; object-fit: contain; ${EASE} }
.nt__box:hover .nt__photo img { transform: scale(1.1) rotate(-5deg); }
.nt__name { grid-column: 2 / -1; display: flex; align-items: center; align-self: end; min-block-size: 44px; font-size: clamp(16px, 1.35vw, 22px); font-weight: 700; line-height: 1.25; text-decoration: none; }
.nt__name:hover { color: ${BRAND}; }
${COST_CSS("nt__price", "clamp(34px, 3.5vw, 64px)")}
.nt__price { align-self: start; }
[dir="ltr"] .nt__price b { font-size: clamp(32px, 2.8vw, 52px); }
${ADD_CSS("nt__add", ON_INK, HOT)}
@media (max-width: 899px) {
  .nt__scene { min-block-size: 124vw; padding-block-start: 30px; }
  .nt__img { object-position: 50% 100%; }
  .nt__head { gap: 14px; }
  .nt .nt__list { display: grid; padding: 0 5px; }
  .nt__box { padding: 28px 10px 10px; border-block-end: 3px solid ${mix(INK, 34)}; }
  .nt__label { gap: 0 10px; padding: 6px 10px 8px 8px; }
  .nt__photo { inline-size: 27vw; }
}
@media (min-width: 900px) {
  .nt { display: grid; grid-template-columns: 38% minmax(0, 1fr); }
  .nt__scene { padding-block-start: calc(var(--u) * 4); }
  .nt__head { gap: calc(var(--u) * 1.8); }
  .nt h2 { font-size: calc(var(--u) * 6.6); }
  [dir="ltr"].nt h2 { font-size: calc(var(--u) * 4.4); }
  .nt .nt__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-rows: minmax(calc(var(--u) * 14), auto); padding-inline: 5px; }
  .nt__box:last-child:nth-child(odd) { grid-column: 1 / -1; }
  .nt__scene { min-block-size: calc(var(--u) * 34); }
  .nt__box { padding: 32px calc(var(--u) * 1.1) calc(var(--u) * 1); border-inline-end: 2px solid ${mix(INK, 22)}; border-block-end: 3px solid ${mix(INK, 34)}; }
  .nt__label { gap: 0 calc(var(--u) * 1); padding: 6px calc(var(--u) * 1); }
  .nt__photo { inline-size: calc(var(--u) * 9.6); }
}
${STILL(".nt__photo img")}`,
    schema: {
      name: bi("ملصقات العلب", "End labels"),
      settings: [
        HEADING, ALL, linkSetting(), photoSetting("image", "صورة طويلة", "Tall photo"), T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(8, { source: "best-sellers" }), ...COLORS, ...BUY_SETTINGS,
      ],
    },
  };
}

/** The kit newsletter: a close photo beside a vermilion lid that carries the form on its sticker. */
export function lidNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl { --lean: -9deg; overflow: hidden; }
.nl[dir="rtl"] { --lean: 9deg; }
.nl.nl--tone-page { background: ${BRAND}; color: ${ON_BRAND}; }
.nl.nl--photo .nl__inner { max-inline-size: none; gap: 0; padding: 0; }
.nl.nl--photo .nl__media { border-radius: 0; }
.nl.nl--photo .nl__card { gap: 14px; }
.nl.nl--photo .nl__title { max-inline-size: 8em; color: inherit; font-size: clamp(52px, 7vw, 130px); font-weight: 900; line-height: 0.98; }
.nl.nl--photo[dir="ltr"] .nl__title { font-size: clamp(38px, 5vw, 92px); line-height: 1; }
.nl .nl__copy { transform: skewX(var(--lean)); transform-origin: 0 100%; }
.nl.nl--photo .nl__line { color: inherit; font-size: clamp(18px, 1.5vw, 24px); font-weight: 500; }
.nl.nl--photo .nl__form { inline-size: min(100%, 38rem); padding: clamp(16px, 1.8vw, 30px); border-radius: 5px; background: #fff; color: ${INK}; box-shadow: 0 7px 0 ${mix(INK, 30)}; }
.nl .nl__form::before { content: ""; display: block; block-size: 30px; margin-block-end: 14px; background: ${BARS}; }
.nl .nl__form button[type="submit"] { inline-size: 100%; min-block-size: 56px; background: ${INK}; color: #fff; font-size: 18px; }
@media (max-width: 899px) { .nl.nl--photo .nl__card { padding: 30px ${PAD} 40px; } .nl.nl--photo .nl__media { aspect-ratio: 1.25; } }
@media (min-width: 900px) { .nl.nl--photo .nl__card { padding: clamp(40px, 5vw, 96px) clamp(36px, 5vw, 96px); } .nl.nl--photo .nl__media { min-block-size: clamp(520px, 45vw, 840px); } }`,
  };
}

/** The kit header with three speed streaks behind the store's name. */
export function streakHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    markup: markedBrand(base.markup),
    css: `${base.css}
.hb { --lean: -9deg; --flip: 1; }
.hb[dir="rtl"] { --lean: 9deg; --flip: -1; }
.hb .hb__note { background: ${MINT}; color: ${INK}; }
.hb .hb__shell { border-block-end: 4px solid ${INK}; }
.hb .hb__brand { gap: 10px; justify-self: start; }
.hb .hb__brand--mark::before { content: ""; flex: none; inline-size: clamp(34px, 3.4vw, 54px); block-size: 24px; background: ${STREAKS(BRAND, INK, BRAND)}; transform: scaleX(var(--flip)) skewX(-30deg); }
.hb .hb__name { font-size: clamp(30px, 3vw, 46px); font-weight: 900; line-height: 1.1; transform: skewX(var(--lean)); }
.hb[dir="ltr"] .hb__name { font-size: clamp(25px, 2.3vw, 36px); }
.hb .hb__icon, .hb summary, .hb .hb__link { border-radius: 4px; }
.hb .hb__link:hover { background: ${MINT}; }
.hb .hb__cart { background: ${BRAND}; color: ${ON_BRAND}; }
.hb .hb__cart:hover { background: ${INK}; }
@media (min-width: 960px) and (max-width: 1239px) { .hb .hb__nav { flex-wrap: nowrap; } .hb .hb__link { padding-inline: 7px; font-size: 15px; } }`,
  };
}

/** The kit footer as a closed mint box: a lid on top, a bar code, the store's name leaning across its front. */
export function boxFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb { --lean: -9deg; }
.fb[dir="rtl"] { --lean: 9deg; }
.fb.fb--shelf { --fb-bg: ${MINT}; --fb-ink: ${INK}; }
.fb.fb::before { content: ""; display: block; block-size: clamp(34px, 4vw, 68px); background: ${mix(MINT, 72, "#fff")}; box-shadow: 0 7px 0 ${mix(INK, 24)}; }
.fb .fb__name { font-weight: 900; transform: skewX(var(--lean)); }
.fb .fb__h { font-size: 24px; font-weight: 900; }
.fb[dir="ltr"] .fb__h { font-size: 19px; }
.fb .fb__big { margin-block: clamp(26px, 3vw, 54px) clamp(30px, 6vw, 100px); color: ${INK}; font-size: clamp(130px, 33vw, 560px); font-weight: 900; line-height: 0.95; transform: skewX(var(--lean)); }
.fb[dir="ltr"] .fb__big { font-size: clamp(82px, 22vw, 380px); line-height: 1; }
.fb .fb__base { position: relative; padding-block-start: 60px; border-block-start: 0; }
.fb .fb__base::before { content: ""; position: absolute; inset-block-start: 0; inset-inline: 0; block-size: 40px; background: ${BARS}; }`,
  };
}
