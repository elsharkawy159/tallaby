/**
 * Sharbat's own sections: a Cairo sweet shop seen from above. Half a kunafa
 * tray inside a star rosette (hero), categories as star-and-cross tiles,
 * products in big copper trays laid in a brick pattern on marble (the
 * signature), brass scales over a marble slab, a baklava pyramid beside its
 * slices, products in open boxes. The eight-pointed star, the copper and the
 * brass are drawn once here, mixed from the theme's tokens. Every list is the
 * store's own; an empty one draws nothing. Logical CSS, no script. No React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, CUTOUT, GUTTER, linkSetting, mix, MO, moWords, PAD, photo, photoSetting, picture, PLUS,
  productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

const INK = "var(--sf-ink)";
const SUN = "var(--sf-sun)";
const HONEY = "var(--sf-shelf)";
const COPPER = "var(--sf-brand)";
const COPPER_LIGHT = mix(COPPER, 46, "#ffd9b5");
const COPPER_DARK = mix(COPPER, 74, "#200600");
const BRASS = `linear-gradient(115deg, ${mix(SUN, 76, "#5a3500")}, ${mix(SUN, 46, "#fff")} 24%, ${mix(SUN, 88, "#5a3500")} 52%, ${mix(SUN, 40, "#fff")} 76%, ${mix(SUN, 80, "#5a3500")})`;
/** Grey-green veins, for a band of the page's colour. */
const MARBLE = `linear-gradient(118deg, transparent 30%, ${mix(INK, 7)} 30.4%, transparent 31% 61%, ${mix(INK, 5)} 61.3%, transparent 61.8%), linear-gradient(71deg, transparent 44%, ${mix(INK, 6)} 44.3%, transparent 44.8% 78%, ${mix(INK, 5)} 78.4%, transparent 78.8%)`;

/** The eight-pointed star (the device) as a clip. */
const STAR =
  "clip-path: polygon(50% 0, 64.64% 14.64%, 85.36% 14.64%, 85.36% 35.36%, 100% 50%, 85.36% 64.64%, 85.36% 85.36%, 64.64% 85.36%, 50% 100%, 35.36% 85.36%, 14.64% 85.36%, 14.64% 64.64%, 0 50%, 14.64% 35.36%, 14.64% 14.64%, 35.36% 14.64%);";

/** The star as a line pattern: two crossed squares in every cell, `cols` by `rows`. */
const LATTICE = (cls: string, cols: number, rows: number) => {
  const [w, h] = [cols * 100, rows * 100];
  const lines: string[] = [];
  for (let c = 50; c < w + h; c += 100) {
    const [x1, x2] = [Math.max(0, c - h), Math.min(w, c)];
    lines.push(`M${x1} ${c - x1}L${x2} ${c - x2}`, `M${w - x1} ${c - x1}L${w - x2} ${c - x2}`);
  }
  const sides: string[] = [];
  for (let r = 0; r < rows; r++) for (const at of [14.6, 85.4]) sides.push(`M14.6 ${(r * 100 + at).toFixed(1)}H${w}`);
  for (let c = 0; c < cols; c++) for (const at of [14.6, 85.4]) sides.push(`M${(c * 100 + at).toFixed(1)} 14.6V${h}`);
  return `<svg class="${cls}" viewBox="0 0 ${w} ${h}" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="${lines.join("")}"/><path class="${cls}-sides" d="${sides.join("")}"/></svg>`;
};
const LATTICE_CSS = (cls: string) => `.${cls}-sides { stroke-dasharray: 70.8 29.2; }`;

/** The rosette: an eight-pointed star whose sides touch a tray 59% of its size, inside a sixteen-pointed one. */
const ROSETTE = (cls: string) => {
  const at = (radius: number, degrees: number) => `${(radius * Math.cos((degrees * Math.PI) / 180)).toFixed(1)} ${(radius * Math.sin((degrees * Math.PI) / 180)).toFixed(1)}`;
  const square = (radius: number, turn: number) => `M${[0, 90, 180, 270].map((side) => at(radius, turn + side)).join("L")}Z`;
  return `<svg class="${cls}" viewBox="-100 -100 200 200" fill="none" stroke="currentColor" stroke-width="0.55" aria-hidden="true"><path stroke-width="0.9" d="${square(84, 0)}${square(84, 45)}"/><path d="${[0, 22.5, 45, 67.5].map((turn) => square(98, turn)).join("")}"/><circle cx="0" cy="0" r="98.5"/><circle cx="0" cy="0" r="61"/></svg>`;
};

/** A price: the amount large, the currency small beside it. */
const amount = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const AMOUNT_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1.1; }
.${cls} b { font-family: var(--sf-font-heading); font-size: ${size}; font-weight: 700; line-height: 1.1; }
.${cls} small { font-size: 13px; font-weight: 700; }
.${cls} s { font-size: 15px; }`;

/** The add button is a small star that turns. */
const STAR_BUTTON = (cls: string, back = COPPER, ink = "var(--sf-brand-ink)") => `
.${cls} { display: grid; flex: none; place-items: center; inline-size: 56px; block-size: 56px; background: ${back}; color: ${ink}; ${STAR} transition: rotate 0.45s ease, background 0.25s ease; }
.${cls}:hover { rotate: 45deg; background: ${INK}; color: ${SUN}; }
.${cls}.is-sold { inline-size: auto; background: none; color: inherit; clip-path: none; rotate: none; font-size: 13px; font-weight: 700; }`;

/** A button with pointed ends, like a brass key plate. */
const BTN = (cls: string, back = SUN, ink = INK) => `
.${cls} { display: inline-flex; align-items: center; justify-content: center; gap: 12px; min-block-size: 54px; padding-inline: 34px; background: ${back}; color: ${ink}; font-size: 18px; font-weight: 700; text-decoration: none; white-space: nowrap; clip-path: polygon(14px 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 14px 100%, 0 50%); transition: background 0.25s ease; }
.${cls}:hover { background: #fff; color: ${INK}; }
${ARROW_CSS}`;

const HEADING = `{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}`;
const MORE = (cls: string) => `{%- if s.button != blank and s.link != blank -%}<a class="${cls}" href="{{ s.link }}" data-setting="button"><span>{{ s.button }}</span>${ARROW}</a>{%- endif -%}`;
const HEAD_SETTINGS = [T("heading", "العنوان", "Heading"), T("button", "نص رابط عرض الكل", "View-all text", ["كل الأصناف", "All sweets"]), linkSetting()];
const H2 = "font-size: clamp(50px, 8vw, 132px); font-weight: 700; line-height: 1.12;";

/** Half a tray at the page's end edge, turning with scroll inside its rosette; the heading in saffron, a star seal with the price. */
export function halfMoonHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}{%- assign long = s.heading | size -%}
<section class="qh{% if long > 26 %} qh--long{% endif %}{% unless s.image %} qh--bare{% endunless %}" dir="{{ shop.dir }}" data-sf-scroll="track" aria-label="${tr("الرئيسية", "Hero")}">
${LATTICE("qh__lattice", 14, 9)}
<div class="qh__in"><div class="qh__copy">
<h1 data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>
{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="qh__btn" href="{{ s.link }}" data-setting="button"><span>{{ s.button }}</span>${ARROW}</a>{%- endif -%}
</div>
<div class="qh__moon">{%- if s.image -%}${ROSETTE("qh__rose")}<div class="qh__turn">${picture("image", "qh__tray", "(min-width: 900px) 66vw, 130vw", { eager: true, alt: "image_alt" })}</div>{%- endif -%}
{%- for p in s.items limit: 1 -%}<a class="qh__seal" href="{{ p.url }}"><span class="qh__name">{{ p.title }}</span>${amount("qh__price")}</a>{%- endfor -%}</div>
</div></section>`,
    css: `${BASE_CSS}
.qh { position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: radial-gradient(circle at 50% 40%, ${mix(INK, 86, "#3f9a6d")}, ${INK} 62%); color: #fff; }
.qh * { box-sizing: border-box; }
.qh__lattice { position: absolute; z-index: -1; inset-block-start: 0; inset-inline-start: 0; inline-size: max(100%, 1300px); max-inline-size: none; color: ${SUN}; opacity: 0.1; }
${LATTICE_CSS("qh__lattice")}
.qh__in { position: relative; max-inline-size: 1760px; margin-inline: auto; }
.qh h1 { position: relative; z-index: 2; color: ${SUN}; font-weight: 700; line-height: 1.08; }
.qh p { position: relative; z-index: 2; font-size: clamp(18px, 1.55vw, 24px); font-weight: 500; }
${BTN("qh__btn")}
.qh__btn { z-index: 4; min-block-size: 64px; padding-inline: 44px; font-size: 21px; }
.qh__moon { --d: 50vw; inline-size: var(--d); aspect-ratio: 1; }
.qh__rose { position: absolute; inset: -34%; inline-size: 168%; block-size: 168%; max-inline-size: none; color: ${SUN}; opacity: 0.72; rotate: calc((var(--sf-progress, 0.5) - 0.5) * -60deg); }
.qh__turn { position: absolute; inset: 0; transform: rotate(calc((var(--sf-progress, 0.5) - 0.5) * var(--way, 44deg))); }
.qh[dir="ltr"] .qh__turn { --way: -44deg; }
.qh__tray { position: absolute; inset-block-start: 0; inset-inline-end: 0; inline-size: 121%; max-inline-size: none; block-size: auto; filter: drop-shadow(0 26px 30px rgb(0 14 8 / 0.55)); }
.qh[dir="ltr"] .qh__tray { transform: scaleX(-1); }
.qh__seal { position: absolute; z-index: 3; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; inline-size: var(--z); block-size: var(--z); padding: calc(var(--z) * 0.15); background: ${SUN}; color: ${INK}; text-align: center; text-decoration: none; ${STAR} transition: rotate 0.5s ease, background 0.25s ease; }
.qh__seal:hover { background: #fff; }
.qh__name { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; font-weight: 700; line-height: 1.35; }
${AMOUNT_CSS("qh__price", "clamp(38px, 3.9vw, 66px)")}
.qh__price { justify-content: center; }
@media (min-width: 900px) {
  .qh__in { display: flex; align-items: center; min-block-size: clamp(580px, 53vw, 900px); padding: 40px ${PAD}; }
  .qh__copy { display: flex; flex-direction: column; align-items: start; gap: clamp(16px, 1.8vw, 30px); inline-size: 54%; }
  .qh h1 { font-size: clamp(90px, 12.6vw, 212px); line-height: 1.03; }
  .qh--long h1 { font-size: clamp(60px, 7.4vw, 124px); }
  .qh__moon { --d: 54vw; position: absolute; inset-block-start: 50%; inset-inline-end: calc(var(--d) * -0.33); translate: 0 -50%; }
  .qh__seal { inset-block-end: -1%; inset-inline-end: 86%; --z: clamp(200px, 18vw, 300px); font-size: clamp(14px, 1.2vw, 19px); }
  .qh--bare .qh__seal { inset-inline-end: 60%; inset-block-end: 30%; }
}
@media (max-width: 899px) {
  .qh__in { display: flex; flex-direction: column; padding: 12px 18px 22px; }
  .qh__copy { display: contents; }
  .qh h1 { font-size: clamp(62px, 19vw, 150px); line-height: 1.04; }
  .qh--long h1 { font-size: clamp(46px, 13vw, 100px); }
  .qh p { margin-block-start: 6px; font-size: 17px; }
  .qh__moon { --d: 102vw; position: relative; margin-block-start: 8px; margin-inline-start: 36vw; }
  .qh__btn { position: relative; order: 3; margin-block-start: -21vw; }
  .qh__seal { inset-block-start: 6%; inset-inline-end: 93%; --z: 46vw; font-size: 14px; }
  .qh--bare .qh__moon { --d: 44vw; margin: 12px auto 24vw; }
  .qh--bare .qh__seal { inset: 0; }
}
@media (prefers-reduced-motion: reduce) { .qh__rose { rotate: none; } .qh__turn { transform: none; } }`,
    schema: {
      name: bi("هيرو نصف الصينية", "Hero, half a tray"),
      settings: [
        T("heading", "العنوان", "Heading", ["صواني الحلويات", "Trays of sweets"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "صورة صينية من أعلى (بخلفية شفافة)", "Tray photo from above (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(1, { source: "featured", label: ["منتج نجمة السعر", "Price star product"] }),
      ],
    },
  };
}

/** Categories in star-and-cross tiles: the stars touch at their points, and the crosses appear between them. */
export function starTiles(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}{%- assign n = s.categories.size -%}
{%- if n > 0 -%}{%- assign rest = n | modulo: 3 -%}{%- assign filler = false -%}{%- if n > 4 and rest == 2 and s.button != blank and s.link != blank -%}{%- assign filler = true -%}{%- endif -%}
<section class="qc" dir="{{ shop.dir }}"><div class="qc__head">${HEADING}{%- unless filler -%}${MORE("qc__all")}{%- endunless -%}</div>
<ul class="qc__list qc__list--{{ n | at_most: 5 }}">{%- for c in s.categories -%}<li class="qc__tile"${MO.item}><a class="qc__star" href="{{ c.url }}"><span class="qc__photo">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 17vw, 34vw">{%- endif -%}</span><b>{{ c.title }}</b></a></li>{%- endfor -%}
{%- if filler -%}<li class="qc__tile"><a class="qc__star qc__star--all" href="{{ s.link }}" data-setting="button"><b>{{ s.button }}</b>${ARROW}</a></li>{%- endif -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.qc { box-sizing: border-box; overflow: hidden; background: ${COPPER}; color: var(--sf-brand-ink); }
.qc *, .qc *::before, .qc *::after { box-sizing: border-box; }
.qc__head { display: flex; flex-direction: column; align-items: start; gap: 24px; padding: clamp(28px, 4vw, 60px) ${PAD} clamp(20px, 3vw, 40px); }
.qc h2 { color: ${HONEY}; font-size: clamp(60px, 8.6vw, 148px); font-weight: 700; line-height: 1.06; }
${BTN("qc__all")}
.qc__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 0; padding: 0; background: ${mix(INK, 88, "#000")}; list-style: none; }
.qc__tile { position: relative; aspect-ratio: 1; }
.qc__tile::after { content: ""; position: absolute; z-index: 1; inset-block-start: -9%; inset-inline-start: -9%; inline-size: 18%; aspect-ratio: 1; background: ${COPPER_LIGHT}; ${STAR} }
.qc__star { position: absolute; inset: 0.5%; display: flex; flex-direction: column; align-items: center; padding-block-start: 18%; background: ${COPPER_LIGHT}; color: ${INK}; text-align: center; text-decoration: none; ${STAR} transition: background 0.3s ease; }
.qc__star::before { content: ""; position: absolute; inset: 4.5%; background: #fff; ${STAR} }
.qc__star > * { position: relative; flex: none; }
.qc__tile:nth-child(4n + 2) .qc__star, .qc__tile:nth-child(4n + 3) .qc__star { background: ${SUN}; }
.qc__star:hover { background: ${HONEY}; }
.qc__photo { display: block; overflow: hidden; inline-size: 56%; aspect-ratio: 1 / 0.74; ${CUTOUT} }
.qc__photo img { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; object-fit: cover; transition: transform 0.5s ease; }
.qc__star:hover img { transform: scale(1.08) rotate(-4deg); }
.qc__star b { display: grid; place-items: center; min-block-size: 2.3em; max-inline-size: 62%; font-family: var(--sf-font-heading); font-size: clamp(17px, 1.75vw, 29px); font-weight: 700; line-height: 1.15; }
.qc .qc__star--all { justify-content: center; padding: 0; }
.qc a:focus-visible { outline-offset: -40px; }
.qc__tile:only-child { grid-column: 1 / -1; }
@media (min-width: 900px) {
  .qc { display: grid; grid-template-columns: minmax(0, 0.62fr) minmax(0, 1fr); }
  .qc__head { justify-content: center; padding-inline: ${GUTTER} 0; }
  .qc__list { grid-template-columns: repeat(3, minmax(0, 1fr)); align-content: center; justify-content: center; }
  .qc__list--1 { grid-template-columns: minmax(0, 520px); }
  .qc__list--2, .qc__list--4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}`,
    schema: { name: bi("أقسام في نجوم ثمانية", "Categories in star tiles"), settings: [...HEAD_SETTINGS, categoriesSetting(6)] },
  };
}

/** The trays (the signature): every product in its own copper tray, three then two, side by side on the marble, a brass plaque on the rim. */
export function copperTrays(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="qt" dir="{{ shop.dir }}"><div class="qt__in">
<div class="qt__head">${HEADING}${MORE("qt__all")}</div>
<ul class="qt__list{% if s.items.size < 3 %} qt__list--few{% endif %}">{%- for p in s.items -%}<li class="qt__item"${MO.item}>
<a class="qt__tray" href="{{ p.url }}" tabindex="-1" aria-hidden="true"><span class="qt__bed">${photo("(min-width: 900px) 28vw, 46vw")}</span></a>
<div class="qt__plaque"><a class="qt__name" href="{{ p.url }}">{{ p.title }}</a><span class="qt__row">${amount("qt__price")}${buy("qt__add", { bare: true, icon: PLUS })}</span></div></li>{%- endfor -%}</ul>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.qt { box-sizing: border-box; overflow: hidden; background: ${MARBLE}, var(--sf-paper); color: ${INK}; }
.qt *, .qt *::before, .qt *::after { box-sizing: border-box; }
.qt__in { max-inline-size: 1560px; margin-inline: auto; padding: clamp(34px, 4.4vw, 72px) clamp(6px, 2.4vw, 40px) clamp(40px, 5vw, 84px); }
.qt__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 28px; margin-block-end: clamp(16px, 2vw, 32px); padding-inline: clamp(12px, 2vw, 30px); }
.qt h2 { ${H2} }
${BTN("qt__all", INK, "#fff")}
.qt__all:hover { background: ${SUN}; }
.qt__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 4px; margin: 0; padding: 0; list-style: none; }
.qt__item { position: relative; display: flex; flex-direction: column; min-inline-size: 0; }
.qt__tray { position: relative; display: block; aspect-ratio: 1; padding: 5.2%; border-radius: 50%; background: radial-gradient(closest-side, transparent 91.5%, rgb(40 8 0 / 0.42) 92.2%, transparent 94%), conic-gradient(from 24deg, ${COPPER_DARK}, ${COPPER_LIGHT} 9%, ${COPPER} 19%, ${COPPER_LIGHT} 33%, ${COPPER_DARK} 46%, ${COPPER} 55%, ${COPPER_LIGHT} 66%, ${COPPER} 79%, ${COPPER_LIGHT} 90%, ${COPPER_DARK}); box-shadow: 0 26px 34px -18px rgb(20 40 20 / 0.6), 0 5px 0 ${COPPER_DARK}; }
.qt__bed { position: relative; isolation: isolate; display: block; overflow: hidden; inline-size: 100%; block-size: 100%; border-radius: 50%; background: radial-gradient(circle at 50% 42%, #fff6df, ${HONEY} 52%, ${mix(SUN, 52, "#fff")}); box-shadow: inset 0 0 0 3px ${COPPER_DARK}; }
.qt__item:nth-child(3n + 2) .qt__bed { background: radial-gradient(circle at 50% 42%, #fff, #e0edc4 56%, #a9cb74); }
.qt__bed img { inline-size: 100%; block-size: 100%; object-fit: contain; scale: 1.06; ${CUTOUT} transition: rotate 0.8s ease, scale 0.8s ease; }
.qt__item:hover .qt__bed img { rotate: 9deg; scale: 1.13; }
.qt__plaque { position: relative; z-index: 1; display: flex; flex: 1; flex-direction: column; inline-size: 92%; margin: -13% auto 0; padding: 8px 14px; background: ${BRASS}; color: ${INK}; clip-path: polygon(12px 0, calc(100% - 12px) 0, calc(100% - 12px) 6px, 100% 6px, 100% calc(100% - 6px), calc(100% - 12px) calc(100% - 6px), calc(100% - 12px) 100%, 12px 100%, 12px calc(100% - 6px), 0 calc(100% - 6px), 0 6px, 12px 6px); }
.qt__name { display: flex; flex: 1; align-items: center; min-block-size: 44px; font-family: var(--sf-font-heading); font-size: clamp(18px, 1.75vw, 27px); font-weight: 700; line-height: 1.2; text-decoration: none; }
.qt__name:hover { text-decoration: underline; }
.qt__row { display: flex; align-items: center; justify-content: space-between; gap: 4px; }
${AMOUNT_CSS("qt__price", "clamp(31px, 3.2vw, 50px)")}
${STAR_BUTTON("qt__add", INK, SUN)}
.qt__add:hover { background: ${COPPER}; color: #fff; }
@media (max-width: 899px) {
  .qt__list:not(.qt__list--few) { padding-block-end: 80px; }
  .qt__list:not(.qt__list--few) .qt__item:nth-child(2n) { inset-block-start: 80px; }
  .qt__price { gap: 0 3px; }
  .qt__price small { font-size: 11px; }
  .qt__add { inline-size: 48px; block-size: 48px; margin-inline-end: -4px; }
  .qt__item:only-child { grid-column: 1 / -1; }
}
@media (min-width: 900px) {
  .qt__list { grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 0; }
  .qt__item { grid-column: span 2; padding-inline: 1.5%; }
  .qt__item:nth-child(5n + 4) { grid-column: 2 / span 2; }
  .qt__item:nth-child(n + 4) { margin-block-start: -4.2%; }
  .qt__plaque { flex: none; inline-size: 66%; margin-block-start: -19%; padding: 10px 24px 8px; }
  .qt__list--few { display: flex; justify-content: center; }
  .qt__list--few .qt__item { flex: 0 1 460px; }
}`,
    schema: { name: bi("الصواني النحاسية", "Copper trays"), settings: [...HEAD_SETTINGS, productsSetting(8), ...BUY_SETTINGS] },
  };
}

/** The scales: two products in the pans of a beam that tips with scroll, the rest on the marble slab under it. */
export function scales(): KitSection {
  const chains = `<svg class="qs__chains" viewBox="0 0 200 112" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M100 3L6 112M100 3L194 112"/><circle cx="100" cy="5" r="4"/></svg>`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="qs" dir="{{ shop.dir }}" data-sf-scroll="track">
<div class="qs__head">${HEADING}</div>
<div class="qs__scale{% if s.items.size == 1 %} qs__scale--one{% endif %}"><span class="qs__post" aria-hidden="true"></span><span class="qs__beam" aria-hidden="true"></span><span class="qs__pivot" aria-hidden="true"></span>
{%- for p in s.items limit: 2 -%}<div class="qs__pan"><a class="qs__heap" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 26vw, 44vw")}</a>${chains}<span class="qs__bowl" aria-hidden="true"></span>
<a class="qs__name" href="{{ p.url }}">{{ p.title }}</a><span class="qs__row">${amount("qs__price")}${buy("qs__add", { bare: true, icon: PLUS })}</span></div>{%- endfor -%}</div>
<div class="qs__slab">
{%- for p in s.items offset: 2 -%}{%- if forloop.first -%}<ul class="qs__list">{%- endif -%}<li class="qs__item"${MO.item}><a class="qs__link" href="{{ p.url }}"><span class="qs__photo">${photo("110px")}</span><b class="qs__title">{{ p.title }}</b>${amount("qs__cost")}</a>${buy("qs__add", { bare: true, icon: PLUS })}</li>{%- if forloop.last -%}</ul>{%- endif -%}{%- endfor -%}
${MORE("qs__all")}</div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.qs { --tip: calc((var(--sf-progress, 0.5) - 0.25) * 8deg); --drop: calc((var(--sf-progress, 0.5) - 0.25) * 3.8vw); box-sizing: border-box; overflow: hidden; background: ${HONEY}; color: ${INK}; }
.qs *, .qs *::before, .qs *::after { box-sizing: border-box; }
.qs__head { padding: clamp(30px, 3.6vw, 60px) ${PAD} 0; text-align: center; }
.qs h2 { ${H2} }
.qs__scale { position: relative; display: flex; justify-content: space-between; max-inline-size: 1240px; margin: clamp(26px, 2.6vw, 44px) auto 0; padding-inline: clamp(4px, 2vw, 32px); }
.qs__beam { position: absolute; z-index: 1; inset-block-start: 0; inset-inline: 23%; block-size: clamp(10px, 1.1vw, 16px); border-radius: 9px; background: ${INK}; transform: rotate(var(--tip)); }
[dir="rtl"] .qs__beam { transform: rotate(calc(var(--tip) * -1)); }
.qs__post { position: absolute; inset-block: 0; inset-inline-start: calc(50% - 6px); inline-size: 12px; background: ${INK}; }
.qs__pivot { position: absolute; z-index: 2; inset-block-start: clamp(-26px, -1.8vw, -18px); inset-inline-start: calc(50% - clamp(24px, 2.4vw, 35px)); inline-size: clamp(48px, 4.8vw, 70px); aspect-ratio: 1; background: ${COPPER}; ${STAR} }
.qs__pan { position: relative; display: flex; flex-direction: column; align-items: center; inline-size: 44%; padding-block: 6px 34px; transform: translateY(calc(var(--drop) * -1)); }
.qs__pan ~ .qs__pan { transform: translateY(var(--drop)); }
.qs__scale--one { justify-content: center; }
.qs__scale--one .qs__pan { transform: none; }
.qs__scale--one :is(.qs__beam, .qs__post, .qs__pivot) { display: none; }
.qs__chains { position: relative; display: block; inline-size: 100%; block-size: auto; pointer-events: none; }
.qs__heap { isolation: isolate; position: absolute; inset-block-start: 6px; inset-inline: 9%; display: block; aspect-ratio: 1; background: ${HONEY}; clip-path: inset(3px); }
.qs__heap img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} transition: transform 0.4s ease; }
.qs__pan:hover .qs__heap img { transform: scale(1.05); }
.qs__bowl { position: relative; z-index: 1; display: block; flex: none; inline-size: 96%; block-size: clamp(46px, 7vw, 104px); border-radius: 6px 6px 50% 50% / 6px 6px 100% 100%; background: linear-gradient(rgb(255 255 255 / 0.65), transparent 9%), linear-gradient(90deg, ${COPPER_DARK}, ${COPPER_LIGHT} 26%, ${COPPER} 52%, ${COPPER_LIGHT} 78%, ${COPPER_DARK}); }
.qs__name { display: flex; align-items: center; min-block-size: 44px; margin-block-start: 10px; font-family: var(--sf-font-heading); font-size: clamp(21px, 2.7vw, 42px); font-weight: 700; line-height: 1.15; text-align: center; text-decoration: none; }
.qs__row { display: flex; align-items: center; justify-content: center; gap: clamp(6px, 1.4vw, 20px); }
${AMOUNT_CSS("qs__price", "clamp(38px, 5.6vw, 88px)")}
${STAR_BUTTON("qs__add")}
.qs__slab { position: relative; padding: clamp(18px, 2.4vw, 38px) ${GUTTER} clamp(28px, 3.4vw, 54px); border-block-start: 12px solid ${INK}; background: ${SUN}; text-align: center; }
.qs__list { display: grid; margin: 0; padding: 0; list-style: none; text-align: start; }
.qs__item { display: flex; align-items: center; gap: 12px; padding-block: 10px; border-block-end: 2px solid ${mix(INK, 30)}; }
.qs__link { display: grid; flex: 1; grid-template-columns: 88px minmax(0, 1fr); align-items: center; gap: 0 14px; min-inline-size: 0; text-decoration: none; }
.qs__photo { display: grid; grid-row: span 2; place-items: center; inline-size: 88px; aspect-ratio: 1; background: #fff; ${STAR} }
.qs__photo img { inline-size: 82%; block-size: 82%; object-fit: contain; transition: transform 0.4s ease; }
.qs__link:hover img { transform: scale(1.14); }
.qs__title { align-self: end; font-family: var(--sf-font-heading); font-size: clamp(21px, 2vw, 32px); font-weight: 700; line-height: 1.25; }
${AMOUNT_CSS("qs__cost", "clamp(28px, 2.7vw, 42px)")}
.qs__cost { align-self: start; }
${BTN("qs__all", INK, "#fff")}
.qs__all { margin-block-start: clamp(18px, 2.2vw, 34px); }
.qs__all:hover { background: ${COPPER}; color: var(--sf-brand-ink); }
@media (min-width: 900px) {
  .qs__beam { inset-inline: 19%; }
  .qs__pan { inline-size: 36%; }
  .qs__list { grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: clamp(36px, 5vw, 84px); }
  .qs__link { grid-template-columns: 104px minmax(0, 1fr) auto; }
  .qs__photo { grid-row: auto; inline-size: 104px; }
  .qs__title, .qs__cost { align-self: center; }
}
@media (prefers-reduced-motion: reduce) { .qs { --tip: 1deg; --drop: 0.5vw; } }`,
    schema: { name: bi("الميزان النحاسي", "Brass scales"), settings: [...HEAD_SETTINGS, productsSetting(10, { source: "best-sellers" }), ...BUY_SETTINGS] },
  };
}

/** The pyramid over its rosette, and its sweets as slices: a photo on top, layers of pastry and pistachio under it. */
export function pyramid(): KitSection {
  const [crust, leaf, light] = [mix(SUN, 58, COPPER), mix(SUN, 76, COPPER), mix(SUN, 60, "#fff")];
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="qp" dir="{{ shop.dir }}">
<div class="qp__stage">${ROSETTE("qp__rose")}${picture("image", "qp__img", "(min-width: 900px) 48vw, 96vw", { alt: "image_alt" })}</div>
<div class="qp__side"><div class="qp__head">${HEADING}${MORE("qp__all")}</div>
<ul class="qp__list" data-sf-rail>{%- for p in s.items -%}<li class="qp__slice"${MO.item}><a class="qp__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 17vw, 62vw")}</a><span class="qp__layers" aria-hidden="true"></span>
<div class="qp__base"><a class="qp__name" href="{{ p.url }}">{{ p.title }}</a>${amount("qp__price")}${buy("qp__buy", { icon: PLUS })}</div></li>{%- endfor -%}</ul></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.qp { box-sizing: border-box; overflow: hidden; background: ${INK}; color: #fff; }
.qp * { box-sizing: border-box; }
.qp__stage { position: relative; display: grid; place-items: center; }
.qp__rose { position: absolute; inset-block-start: 50%; inset-inline-start: -25%; inline-size: 150%; max-inline-size: none; block-size: auto; translate: 0 -50%; color: ${SUN}; opacity: 0.6; }
.qp__img { position: relative; inline-size: 100%; block-size: auto; filter: drop-shadow(0 34px 34px rgb(0 10 6 / 0.6)); }
.qp__side { position: relative; z-index: 1; min-inline-size: 0; }
.qp__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px 28px; padding-inline: ${PAD}; }
.qp h2 { color: ${SUN}; ${H2} }
${BTN("qp__all")}
.qp__list { ${RAIL} gap: 14px; margin: clamp(18px, 2vw, 32px) 0 0; padding: 0 ${PAD}; list-style: none; scroll-padding-inline: ${PAD}; }
.qp__list::-webkit-scrollbar { display: none; }
.qp__slice { display: flex; flex: 0 0 66%; flex-direction: column; min-inline-size: 0; scroll-snap-align: start; background: ${HONEY}; color: ${INK}; }
.qp__photo { isolation: isolate; display: block; aspect-ratio: 1; padding: 4%; background: radial-gradient(circle, #fff, ${HONEY} 74%); }
.qp__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} transition: transform 0.5s ease; }
.qp__slice:hover img { transform: scale(1.07); }
.qp__layers { display: block; flex: none; block-size: 62px; background: linear-gradient(${crust} 0 8px, ${light} 0 11px, ${leaf} 0 16px, ${light} 0 19px, ${leaf} 0 24px, #7fa838 0 32px, #5f8a26 0 38px, ${light} 0 41px, ${leaf} 0 46px, ${light} 0 49px, ${crust} 0); }
.qp__base { display: flex; flex: 1; flex-direction: column; align-items: start; gap: 6px; padding: 10px 16px 16px; background: #fff; }
.qp__name { display: flex; flex: 1; align-items: center; min-block-size: 44px; font-family: var(--sf-font-heading); font-size: clamp(22px, 1.8vw, 28px); font-weight: 700; line-height: 1.2; text-decoration: none; }
.qp__name:hover { color: ${COPPER}; }
${AMOUNT_CSS("qp__price", "clamp(38px, 3.6vw, 56px)")}
.qp__price { color: ${COPPER}; }
.qp__buy { display: flex; align-items: center; justify-content: center; gap: 8px; inline-size: 100%; min-block-size: 50px; margin-block-start: 6px; padding-inline: 8px; background: ${INK}; color: #fff; font-weight: 700; text-align: center; text-decoration: none; transition: background 0.25s ease; }
.qp__buy:hover { background: ${COPPER}; color: var(--sf-brand-ink); }
.qp__buy.is-sold { background: none; color: var(--sf-muted); }
.qp a:focus-visible { outline-color: ${SUN}; }
@media (max-width: 899px) {
  .qp { display: flex; flex-direction: column; padding-block: 26px 40px; }
  .qp__side { display: contents; }
  .qp__head { position: relative; z-index: 1; order: -1; }
  .qp__stage { padding-inline: 14px; }
  .qp__list { position: relative; margin-block-start: -5vw; }
  .qp__rose { opacity: 0.34; }
}
@media (min-width: 900px) {
  .qp { display: grid; grid-template-columns: minmax(0, 1.14fr) minmax(0, 1fr); align-items: center; min-block-size: clamp(620px, 56vw, 900px); }
  .qp__stage { order: 2; padding-inline-end: 3%; }
  .qp__side { padding-block: clamp(36px, 4vw, 70px); }
  .qp__head, .qp__list { padding-inline: ${GUTTER} 0; }
  .qp__list { overflow: visible; }
  .qp__slice { flex: 1 1 0; max-inline-size: 330px; }
}`,
    schema: {
      name: bi("هرم البقلاوة", "Baklava pyramid"),
      settings: [
        ...HEAD_SETTINGS, photoSetting("image", "صورة كبيرة (بخلفية شفافة)", "Large photo (transparent background)"), T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(3, { category: 2 }), ...BUY_SETTINGS,
      ],
    },
  };
}

/** Products in open square boxes: the lid leans behind, a ribbon and a star seal on it. */
export function openBoxes(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="qb" dir="{{ shop.dir }}">
<div class="qb__head">${HEADING}${MORE("qb__all")}</div>
<ul class="qb__list" data-sf-rail>{%- for p in s.items -%}<li class="qb__item"${MO.item}><a class="qb__box" href="{{ p.url }}" tabindex="-1" aria-hidden="true"><span class="qb__lid"><span class="qb__star"></span></span><span class="qb__in">${photo("(min-width: 900px) 22vw, 70vw")}</span></a>
<div class="qb__label"><a class="qb__name" href="{{ p.url }}">{{ p.title }}</a><span class="qb__row">${amount("qb__price")}${buy("qb__add", { bare: true, icon: PLUS })}</span></div></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.qb { box-sizing: border-box; overflow: hidden; background: ${COPPER}; color: var(--sf-brand-ink); padding-block: clamp(34px, 4.4vw, 72px) clamp(40px, 5vw, 84px); }
.qb *, .qb *::before, .qb *::after { box-sizing: border-box; }
.qb__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 28px; padding-inline: ${GUTTER}; }
.qb h2 { color: ${HONEY}; ${H2} }
${BTN("qb__all")}
.qb__list { ${RAIL} gap: 26px; margin: 0; padding: 0 ${GUTTER}; list-style: none; scroll-padding-inline: ${PAD}; }
.qb__list::-webkit-scrollbar { display: none; }
.qb__item { display: flex; flex: 0 0 72%; flex-direction: column; min-inline-size: 0; padding-block-start: 27%; scroll-snap-align: start; }
.qb__box { position: relative; display: block; aspect-ratio: 1; }
.qb__lid { position: absolute; inset: 0; background: linear-gradient(90deg, transparent 43%, ${SUN} 0 57%, transparent 0), linear-gradient(rgb(255 255 255 / 0.12), transparent 40%), ${INK}; transform: translateY(-31%) rotate(-5deg); transform-origin: 50% 100%; box-shadow: 0 14px 24px -8px rgb(30 4 0 / 0.55); transition: transform 0.55s cubic-bezier(0.3, 1.4, 0.5, 1); }
.qb__item:nth-child(2n) .qb__lid { transform: translateY(-31%) rotate(4deg); }
.qb__item:hover .qb__lid { transform: translateY(-37%) rotate(0deg); }
.qb__star { position: absolute; inset-block-start: 5%; inset-inline-start: 39%; inline-size: 22%; aspect-ratio: 1; background: ${HONEY}; ${STAR} }
.qb__in { position: absolute; inset: 0; overflow: hidden; border: 12px solid ${INK}; border-block-end-width: 30px; background: #fff; box-shadow: 0 22px 26px -14px rgb(30 4 0 / 0.7); }
.qb__in::after { content: ""; position: absolute; inset: 0; box-shadow: inset 0 14px 18px -6px rgb(10 30 20 / 0.42), inset 0 0 0 3px ${SUN}; }
.qb__in img { inline-size: 100%; block-size: 100%; object-fit: contain; transform: scale(1.24); transition: transform 0.5s ease; }
.qb__item:hover .qb__in img { transform: scale(1.32); }
.qb__label { display: flex; flex: 1; flex-direction: column; padding-block-start: 12px; }
.qb__name { display: flex; flex: 1; align-items: center; min-block-size: 44px; font-family: var(--sf-font-heading); font-size: clamp(23px, 2vw, 31px); font-weight: 700; line-height: 1.2; text-decoration: none; }
.qb__name:hover { text-decoration: underline; }
.qb__row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
${AMOUNT_CSS("qb__price", "clamp(38px, 3.8vw, 60px)")}
.qb__price { color: ${HONEY}; }
${STAR_BUTTON("qb__add", SUN, INK)}
.qb a:focus-visible { outline-color: currentColor; }
@media (min-width: 900px) { .qb__list { gap: clamp(20px, 2.4vw, 38px); overflow: visible; justify-content: center; } .qb__item { flex: 1 1 0; max-inline-size: 360px; padding-block-start: 8.4%; } }
@media (prefers-reduced-motion: reduce) { .qb__lid { transition: none; } }`,
    schema: { name: bi("علب مفتوحة", "Open boxes"), settings: [...HEAD_SETTINGS, productsSetting(4, { category: 5 }), ...BUY_SETTINGS] },
  };
}

/** The kit newsletter with its photo in a star window. */
export function starWindow(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl.nl--tone-page { overflow: hidden; background: ${MARBLE}, var(--sf-paper); }
.nl.nl--photo .nl__inner { align-items: center; gap: clamp(20px, 4vw, 70px); max-inline-size: 1560px; padding-block: clamp(34px, 3.6vw, 60px); }
.nl .nl__media { position: relative; inline-size: min(100%, 680px); aspect-ratio: 1; margin-inline: auto; border-radius: 0; background: ${SUN}; ${STAR} }
.nl .nl__media img { position: absolute; inset: 2.6%; inline-size: 94.8%; block-size: 94.8%; object-position: 50% 100%; ${STAR} }
.nl .nl__copy { gap: 14px; }
.nl .nl__title { font-size: clamp(50px, 6.6vw, 112px); font-weight: 700; line-height: 1.12; }
.nl .nl__line { color: ${INK}; font-size: clamp(18px, 1.5vw, 22px); font-weight: 500; }
.nl .nl__form { inline-size: min(100%, 38rem); padding: 24px; border-block-start: 8px solid ${SUN}; background: #fff; }
.nl .nl__form button[type="submit"] { inline-size: 100%; min-block-size: 56px; font-size: 18px; }`,
  };
}

/** The kit header in emerald, the store's name in saffron over a saffron line. */
export function brassHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    css: `${base.css}
.hb .hb__note { background: ${COPPER}; color: var(--sf-brand-ink); }
.hb .hb__shell { border-block-end: 3px solid ${SUN}; }
.hb .hb__name { color: ${SUN}; font-size: clamp(34px, 3.5vw, 54px); font-weight: 700; line-height: 1.3; }
.hb .hb__link { border-radius: 0; }
.hb .hb__link:hover { background: none; color: ${SUN}; }
.hb .hb__cart { background: ${SUN}; color: ${INK}; }`,
  };
}

/** The kit footer under a frieze of stars, the store's name as large as the page in saffron. */
export function starFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    markup: base.markup.replace('<div class="fb__in">', `<div class="qf" aria-hidden="true">${LATTICE("qf__lines", 20, 1)}</div><div class="fb__in">`),
    css: `${base.css}
.fb .qf { overflow: hidden; background: ${SUN}; color: ${INK}; }
.fb .qf__lines { display: block; inline-size: max(100%, 1100px); max-inline-size: none; }
.fb .qf__lines path { stroke-width: 6; }
${LATTICE_CSS("qf__lines")}
.fb .fb__name { color: ${SUN}; font-size: clamp(40px, 4vw, 62px); font-weight: 700; }
.fb .fb__h { color: ${SUN}; font-size: 25px; }
.fb .fb__big { color: ${SUN}; font-size: clamp(110px, 29vw, 480px); font-weight: 700; line-height: 1.3; }
.fb[dir="ltr"] .fb__big { font-size: clamp(88px, 24vw, 400px); }`,
  };
}
