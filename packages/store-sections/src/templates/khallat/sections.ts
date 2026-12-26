/**
 * Khallat's own sections: a 1950s enamel kitchen. A mixer in front of a giant
 * speed dial, categories as recipe cards in their tin, products on one long
 * counter with a cupboard under each (the signature), slices popping out of a
 * toaster, a control panel of dials, coffee in mugs and an ironing board. The
 * mixer's braided cord hangs at the page's end side through every section and
 * is plugged in at the newsletter. Every list is the store's own; an empty one
 * draws nothing. Logical CSS, no script. No React here.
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
const SUN = "var(--sf-sun)";
const BRAND = "var(--sf-brand)";
const ON_BRAND = "var(--sf-brand-ink)";
const SHELF = "var(--sf-shelf)";
const PAPER = "var(--sf-paper)";
/** The coral enamel, a colour of the section (`style` on its tag). */
const CORAL_SETTING = { id: "coral", type: "color", label: bi("لون المينا", "Enamel colour"), default: "#ff8166" };
const CORAL_VAR = `style="--coral: {{ s.coral }}"`;
/** Ribbed chrome, the trim of an old diner counter. */
const CHROME = "repeating-linear-gradient(180deg, #fdfefc 0 2px, #cdd5d0 2px 4px, #8d9993 4px 6px)";
const STEEL = "linear-gradient(90deg, #8d9993, #f6f8f6 34%, #b4beb9 62%, #7f8b85)";

/** The amount in the heading face, the currency small beside it. */
const amount = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const AMOUNT_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1; }
.${cls} b { font-family: var(--sf-font-heading); font-size: ${size}; font-weight: 800; line-height: 1.1; }
.${cls} small { font-size: 13px; font-weight: 600; }
.${cls} s { font-size: 15px; font-weight: 500; }`;

/** Tick marks around a dial, drawn on a round element's own `::before`. */
const TICKS = (cls: string, step: number) => `
.${cls}::before { content: ""; position: absolute; inset: 0; border-radius: 50%; background: repeating-conic-gradient(from -1.6deg, ${INK} 0 3.2deg, transparent 0 ${step}deg); }`;
/** The add button is a small dial: it turns a quarter when pointed at. */
const ADD_CSS = (cls: string, face: string, ink: string, tick: string = INK) => `
.${cls} { position: relative; isolation: isolate; display: grid; flex: none; place-items: center; inline-size: 56px; aspect-ratio: 1; border-radius: 50%; color: ${ink}; text-decoration: none; }
.${cls}:not(.is-sold)::before { content: ""; position: absolute; z-index: -2; inset: 0; border-radius: 50%; background: repeating-conic-gradient(from -4deg, ${tick} 0 8deg, transparent 0 30deg); }
.${cls}:not(.is-sold)::after { content: ""; position: absolute; z-index: -1; inset: 6px; border-radius: 50%; background: ${face}; box-shadow: 0 3px 0 rgb(0 0 0 / 0.22); }
.${cls} svg { inline-size: 22px; block-size: 22px; stroke-width: 3.4; transition: rotate 0.35s cubic-bezier(0.3, 1.5, 0.6, 1); }
.${cls}:hover svg { rotate: 90deg; }
.${cls}.is-sold { inline-size: auto; aspect-ratio: auto; min-block-size: 44px; color: inherit; font-size: 13px; font-weight: 700; }`;
const ADD = (cls: string) => buy(cls, { bare: true, icon: PLUS });

const HEADING = T("heading", "العنوان", "Heading");
const ALL = T("button", "نص رابط عرض الكل", "View-all text", ["كل المنتجات", "All products"]);
const H2 = `{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}`;
/** Badge letters: a gap of the wall's colour, then a hard shadow. */
const BADGE = (wall: string, shade: string) => `text-shadow: 0.028em 0.028em 0 ${wall}, 0.066em 0.066em 0 ${shade};`;
const H2_CSS = (cls: string, color: string, wall: string, shade: string, size = "clamp(45px, 7.6vw, 134px)", sizeEn = "clamp(42px, 6.7vw, 116px)") => `
.${cls} h2 { color: ${color}; font-size: ${size}; font-weight: 800; line-height: 1.2; ${BADGE(wall, shade)} }
.${cls}[dir="ltr"] h2 { font-size: ${sizeEn}; line-height: 1.04; }`;
/** The view-all link is a plug: two prongs at its end. */
const plugLink = (cls: string) => `{%- if s.button != blank and s.link != blank -%}<a class="${cls}" href="{{ s.link }}" data-setting="button"><span>{{ s.button }}</span></a>{%- endif -%}`;
const PLUG_CSS = (cls: string, bg = INK, ink = "#fff") => `
.${cls} { position: relative; display: inline-flex; flex: none; align-items: center; min-block-size: 56px; margin-inline-end: 22px; padding: 6px 26px; border-radius: 16px; border-start-start-radius: 999px; border-end-start-radius: 999px; background: ${bg}; color: ${ink}; font-size: 18px; font-weight: 700; line-height: 1.3; text-decoration: none; }
.${cls}::before, .${cls}::after { content: ""; position: absolute; inset-inline-start: calc(100% + 3px); inline-size: 17px; block-size: 8px; border-radius: 2px; background: ${STEEL}; transition: inline-size 0.2s ease; }
.${cls}::before { inset-block-start: calc(50% - 15px); }
.${cls}::after { inset-block-start: calc(50% + 7px); }
.${cls}:hover::before, .${cls}:hover::after { inline-size: 8px; }`;
/** A section's top line: heading at the start, plug at the end. */
const HEAD_CSS = (cls: string) => `.${cls} { position: relative; z-index: 1; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 30px; padding-inline: ${GUTTER}; }`;

/** A braided cord along a path: a dark rim, red cloth and its cream thread. */
const strands = (d: string) => ["rim", "red", "dash"].map((layer) => `<path class="cord-${layer}" d="${d}"/>`).join("");
/** The cord down the end gutter: a loop at the section's top, then straight, so it meets the next section's. */
const CORD = `<span class="cord" aria-hidden="true"><svg class="cord__loop" viewBox="0 0 100 190" aria-hidden="true">${strands("M50 0C50 58 76 104 50 118C22 130 22 74 50 74C78 74 50 132 50 190")}</svg></span>`;
const CORD_PATHS = `.cord-rim, .cord-red, .cord-dash { fill: none; }
.cord-rim { stroke: ${INK}; stroke-width: 13; }
.cord-red { stroke: #d8402f; stroke-width: 9; }
.cord-dash { stroke: #fff2cf; stroke-width: 9; stroke-dasharray: 6 9; }`;
const CORD_CSS = `
.cord { --k: min(6.944vw, 122px); --t: calc(var(--k) * 0.13); position: absolute; z-index: 0; inset-block: 0; inset-inline-end: calc((${PAD} - var(--k)) / 2); inline-size: var(--k); pointer-events: none; }
.cord::after { content: ""; position: absolute; inset-block: calc(var(--k) * 1.89) 0; inset-inline-start: calc(50% - var(--t) / 2); inline-size: var(--t); border-inline: 2px solid ${INK}; background: repeating-linear-gradient(180deg, #fff2cf 0 6px, #d8402f 6px 15px); }
.cord__loop { display: block; inline-size: var(--k); block-size: calc(var(--k) * 1.9); }
${CORD_PATHS}
@media (max-width: 899px) { .cord { --k: 60px; --t: 8px; } .cord__loop { display: none; } .cord::after { inset-block-start: 0; border-inline-width: 1px; } }`;

/**
 * The dial hero: up to three words stand one per line like the settings of a
 * knob, the mixer stands on the counter in front of the knob itself, and a
 * kitchen timer shows the featured price.
 */
export function dialHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}{%- assign ws = s.heading | split: " " -%}
<section class="wh{% if ws.size <= 3 and s.heading.size <= 24 %} wh--words{% elsif s.heading.size > 34 %} wh--long{% endif %}" dir="{{ shop.dir }}" data-sf-scroll="track" ${CORAL_VAR} aria-label="${tr("الرئيسية", "Hero")}">
<div class="wh__in">
<div class="wh__dial" aria-hidden="true"><span class="wh__hand"></span></div>
<h1 class="wh__title" data-setting="heading"${MO.head}>{%- for w in ws -%}<span>{{ w }}</span> {% endfor -%}</h1>
<svg class="wh__cord" viewBox="0 0 200 260" aria-hidden="true">${strands("M-110 44H-20C30 44 44 10 100 16C156 22 180 70 180 130V262")}</svg>
<div class="wh__stage">${picture("image", "wh__img", "(min-width: 900px) 32vw, 74vw", { eager: true, alt: "image_alt" })}</div>
{%- for p in s.items limit: 1 -%}<article class="wh__timer"><a class="wh__face" href="{{ p.url }}"><span class="wh__name">{{ p.title }}</span>${amount("wh__price")}</a>${ADD("wh__add")}</article>{%- endfor -%}
<div class="wh__say">{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}${plugLink("wh__btn")}</div>
</div>
</section>`,
    css: `${BASE_CSS}
.wh { --u: min(1vw, 17.6px); --slab: calc(var(--u) * 2); --rib: calc(var(--u) * 1.7); position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: linear-gradient(0deg, ${SHELF} 0 var(--front), transparent 0), linear-gradient(0deg, transparent var(--front), ${INK} 0 calc(var(--front) + 3px), transparent 0), ${CHROME} 0 calc(100% - var(--front)) / 100% var(--rib) no-repeat, linear-gradient(0deg, transparent calc(var(--front) + var(--rib)), #fff 0 calc(var(--front) + var(--rib) + var(--slab)), transparent 0), ${SUN}; color: ${INK}; }
.wh * { box-sizing: border-box; }
.wh__in { position: relative; max-inline-size: calc(var(--u) * 100); margin-inline: auto; }
.wh__title { position: relative; z-index: 1; color: ${BRAND}; font-size: calc(var(--u) * 7.6); font-weight: 800; line-height: 1.16; ${BADGE(SUN, "#fff")} }
.wh--words .wh__title span { display: block; }
.wh--words .wh__title span:nth-child(2) { color: ${INK}; }
.wh__dial { position: absolute; z-index: -1; border-radius: 50%; aspect-ratio: 1; background: radial-gradient(closest-side, ${mix("var(--coral)", 82, "#fff")} 0 40%, var(--coral) 40.4% 73%, transparent 73.3%); clip-path: inset(0 -20% var(--under)); }
${TICKS("wh__dial", 9)}
.wh__dial::before { mask-image: radial-gradient(closest-side, transparent 80%, #000 80.5%); }
.wh__hand { position: absolute; inset: 0; transform: rotate(calc(-62deg + var(--sf-progress, 0.5) * 60deg)); }
[dir="rtl"] .wh__hand { transform: rotate(calc(62deg - var(--sf-progress, 0.5) * 60deg)); }
.wh__hand::after { content: ""; position: absolute; inset-block-start: 7%; inset-inline-start: 47.4%; inline-size: 5.2%; block-size: 27%; border-radius: 99px; background: ${BRAND}; box-shadow: 0 0 0 4px #fff; }
.wh__stage { position: absolute; z-index: 2; }
.wh__img { inline-size: 100%; block-size: auto; filter: drop-shadow(0 10px 8px rgb(27 43 32 / 0.34)); }
[dir="rtl"] .wh__img { transform: scaleX(-1); }
.wh__cord { position: absolute; z-index: 1; overflow: visible; inset-block-end: 0; }
[dir="rtl"] .wh__cord { transform: scaleX(-1); }
${CORD_PATHS}
.wh__timer { position: relative; z-index: 3; display: grid; place-items: center; border-radius: 50%; aspect-ratio: 1; background: #fff; box-shadow: 0 0 0 calc(var(--u) * 0.7) ${INK}, 0 calc(var(--u) * 1.6) calc(var(--u) * 1.4) rgb(27 43 32 / 0.4); }
${TICKS("wh__timer", 15)}
.wh__face { position: relative; display: grid; align-content: center; justify-items: center; gap: 4px; inline-size: 80%; aspect-ratio: 1; padding: 8% 6% 16%; border-radius: 50%; background: #fff; text-align: center; text-decoration: none; }
.wh__name { font-weight: 600; line-height: 1.3; }
${AMOUNT_CSS("wh__price", "calc(var(--u) * 4)")}
.wh .wh__price { flex-direction: column; align-items: center; color: ${BRAND}; }
${ADD_CSS("wh__add", BRAND, ON_BRAND, "transparent")}
.wh .wh__add { position: absolute; inset-block-end: -4%; inline-size: 64px; }
.wh__say p { font-weight: 600; }
${PLUG_CSS("wh__btn")}
.wh .wh__btn { min-block-size: 64px; font-size: 20px; }
@media (min-width: 900px) and (max-width: 1239px) { .wh .wh__face { padding-block: 0 20%; } .wh .wh__add { inline-size: 50px; inset-block-end: -8%; } }
@media (prefers-reduced-motion: reduce) { .wh .wh__hand { transform: rotate(-28deg); } .wh[dir="rtl"] .wh__hand { transform: rotate(28deg); } }
@media (max-width: 899px) {
  .wh { --front: 116px; --slab: 14px; --rib: 14px; }
  .wh__in { display: grid; grid-template-rows: calc(var(--u) * 139) auto; }
  .wh__title { padding: 2px 18px 0; font-size: calc(var(--u) * 13); }
  .wh--words .wh__title { font-size: calc(var(--u) * 20.5); line-height: 1.09; }
  .wh--words[dir="ltr"] .wh__title { padding-block-start: 10px; font-size: calc(var(--u) * 21); line-height: 0.94; }
  .wh--long .wh__title { font-size: calc(var(--u) * 10.4); }
  .wh__dial { --under: 23.6%; inline-size: calc(var(--u) * 108); inset-block-start: calc(var(--u) * 48); inset-inline-end: calc(var(--u) * -28); }
  .wh__hand::after { block-size: 17%; inset-block-start: 14%; }
  .wh__stage { inset-inline-end: calc(var(--u) * 5); inset-block-end: 122px; inline-size: calc(var(--u) * 60); }
  .wh__cord { inline-size: 136px; block-size: 177px; inset-inline-end: calc(${PAD} / 2 - 13.6px); }
  .wh__timer { position: absolute; inset-inline-start: 22px; inset-block-end: 34px; inline-size: 146px; }
  .wh__face { padding-block-end: 20%; }
  .wh__name { font-size: 13px; }
  .wh .wh__price b { font-size: 31px; }
  .wh .wh__add { inline-size: 56px; inset-block-end: -14px; }
  .wh__say { display: flex; align-items: center; justify-content: flex-end; min-block-size: var(--front); padding-inline: 176px 38px; }
  .wh__say p { display: none; }
  .wh .wh__btn { min-block-size: 56px; margin: 0; padding-inline: 16px 14px; font-size: 16px; }
}
@media (min-width: 900px) {
  .wh { --front: calc(var(--u) * 10); }
  .wh__in { block-size: calc(var(--u) * 53); }
  .wh__title { position: absolute; inset-block-start: calc(var(--u) * 2.4); inset-inline-start: calc(var(--u) * 4); max-inline-size: calc(var(--u) * 52); }
  .wh--words .wh__title { font-size: calc(var(--u) * 13.6); line-height: 0.98; inset-block-start: calc(var(--u) * 1.2); }
  .wh--words[dir="ltr"] .wh__title { inset-block-start: calc(var(--u) * 2); font-size: calc(var(--u) * 13); line-height: 0.92; }
  .wh--long .wh__title { font-size: calc(var(--u) * 5.8); }
  .wh__dial { --under: 25.4%; inline-size: calc(var(--u) * 52); inset-block-start: calc(var(--u) * 0.6); inset-inline-end: 0; }
  .wh__stage { inset-inline-end: calc(var(--u) * 9); inset-block-end: calc(var(--u) * 12.2); inline-size: calc(var(--u) * 31); }
  .wh__cord { inline-size: calc(var(--u) * 13.9); block-size: calc(var(--u) * 18.07); inset-inline-end: calc((100% - 100vw) / 2 + ${PAD} / 2 - var(--u) * 1.39); }
  .wh__timer { position: absolute; inset-inline-start: calc(var(--u) * 41.5); inset-block-end: calc(var(--u) * 4.4); inline-size: calc(var(--u) * 17); }
  .wh__name { font-size: max(12px, var(--u)); }
  .wh__say { position: absolute; inset-block-end: 0; inset-inline: calc(var(--u) * 4) auto; display: flex; align-items: center; gap: calc(var(--u) * 1.8); block-size: var(--front); inline-size: calc(var(--u) * 35.5); }
  .wh__say p { flex: 1; font-size: clamp(16px, 1.4vw, 23px); line-height: 1.5; }
}`,
    schema: {
      name: bi("هيرو المفتاح الدوّار", "Hero, the speed dial"),
      settings: [
        T("heading", "العنوان (ثلاث كلمات: كلمة في كل سطر)", "Heading (three words stand one per line)", ["أجهزة المطبخ", "Kitchen machines"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "صورة جهاز متجه إلى اليسار (بخلفية شفافة)", "Photo of an appliance facing left (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(1, { source: "featured", label: ["منتج المؤقّت", "Timer product"] }),
        CORAL_SETTING,
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** Categories as recipe cards standing in their enamel tin; the one pointed at is lifted out. */
export function recipeTin(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="wr" dir="{{ shop.dir }}" ${CORAL_VAR}>${CORD}
<div class="wr__head">${H2}</div>
<div class="wr__box"><ul class="wr__list" data-sf-rail>{%- for c in s.categories -%}<li class="wr__item"${MO.item}><a class="wr__card" href="{{ c.url }}"><span class="wr__tab" aria-hidden="true">{%- if c.products_count > 0 -%}{{ c.products_count }}{%- endif -%}</span><span class="wr__sheet"><b class="wr__name">{{ c.title }}</b><span class="wr__photo">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 15vw, 48vw">{%- endif -%}</span></span></a></li>{%- endfor -%}</ul>
<div class="wr__tin"><span class="wr__plate">${plugLink("wr__all")}</span></div></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.wr { --wall: ${mix(SUN, 48, "#fff")}; position: relative; box-sizing: border-box; overflow: hidden; background: var(--wall); color: ${INK}; padding-block: clamp(30px, 4vw, 70px) clamp(40px, 5vw, 88px); }
.wr * { box-sizing: border-box; }
${CORD_CSS}
${HEAD_CSS("wr__head")}
${H2_CSS("wr", BRAND, "var(--wall)", "#fff", "clamp(54px, 7.6vw, 134px)")}
.wr__box { position: relative; z-index: 1; margin-block-start: clamp(6px, 0.8vw, 14px); padding-inline: ${GUTTER}; }
.wr__list { display: flex; align-items: flex-end; margin: 0; padding: 0; list-style: none; }
.wr__item { --lift: 0px; --c: ${SUN}; position: relative; min-inline-size: 0; }
.wr__item:nth-child(3n + 2) { --c: ${SHELF}; }
.wr__item:nth-child(3n) { --c: var(--coral); }
.wr__card { display: block; text-decoration: none; transform: translateY(var(--lift)); transition: transform 0.35s cubic-bezier(0.3, 1.4, 0.6, 1); }
.wr__tab { display: block; inline-size: 40%; min-block-size: clamp(34px, 3.2vw, 56px); margin-inline-start: 6%; padding-block-start: 6px; border-radius: 14px 14px 0 0; background: var(--c); font-family: var(--sf-font-heading); font-size: clamp(20px, 2vw, 34px); font-weight: 800; line-height: 1.3; text-align: center; }
.wr__item:nth-child(3n + 2) .wr__tab { margin-inline-start: 30%; }
.wr__item:nth-child(3n) .wr__tab { margin-inline-start: 54%; }
.wr__sheet { display: block; overflow: hidden; border: clamp(6px, 0.6vw, 11px) solid var(--c); border-block-end: 0; border-radius: 16px 16px 0 0; background: #fff; box-shadow: 0 -6px 18px rgb(27 43 32 / 0.12); }
.wr__name { display: grid; align-content: center; min-block-size: clamp(64px, 6vw, 104px); padding: 6px 12px; border-block-end: 3px solid ${BRAND}; font-family: var(--sf-font-heading); font-size: clamp(23px, 2.1vw, 37px); font-weight: 800; line-height: 1.15; }
.wr__photo { display: block; aspect-ratio: 0.8; padding: 12px 10px clamp(56px, 4.6vw, 80px); background: repeating-linear-gradient(180deg, transparent 0 25px, #b9d9ec 25px 27px); }
.wr__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; border-radius: 6px; background: #fff; transition: transform 0.4s ease; }
.wr__card:hover img { transform: scale(1.07); }
.wr__tin { position: relative; z-index: 2; display: grid; place-items: center; block-size: clamp(96px, 9vw, 158px); margin-block-start: clamp(-64px, -3.6vw, -40px); margin-inline: calc(clamp(8px, 1.4vw, 24px) * -1); border-radius: 12px 12px clamp(26px, 3vw, 52px) clamp(26px, 3vw, 52px); background: linear-gradient(180deg, rgb(255 255 255 / 0.5) 0 6px, transparent 0), linear-gradient(180deg, transparent 62%, rgb(27 43 32 / 0.16)), var(--coral); box-shadow: 0 -12px 16px -6px rgb(27 43 32 / 0.3), 0 16px 0 -4px ${mix(INK, 16)}; }
.wr__plate { display: grid; place-items: center; padding: 9px 12px; border-radius: 20px; background: #fff; box-shadow: 0 0 0 4px #8d9993; }
.wr__plate:empty { display: none; }
${PLUG_CSS("wr__all")}
.wr .wr__all { margin-inline-end: 24px; }
@media (max-width: 899px) {
  .wr__box { padding-inline: 0; }
  .wr__list { ${RAIL} gap: 8px; padding: 8px 18px 0; scroll-padding-inline: 18px; }
  .wr__list::-webkit-scrollbar { display: none; }
  .wr__item { flex: 0 0 46%; scroll-snap-align: start; }
  .wr__tin { margin-inline: 10px; }
}
@media (min-width: 900px) {
  .wr__list { gap: clamp(4px, 0.5vw, 10px); padding-block-start: 34px; }
  .wr__item { flex: 1 1 0; max-inline-size: 330px; }
  .wr__item:nth-child(even) { --lift: 30px; }
  .wr__item:nth-child(3n) { --lift: 12px; }
  .wr__item:hover { --lift: -24px; }
}
@media (prefers-reduced-motion: reduce) { .wr__card, .wr__photo img { transition: none; } }`,
    schema: { name: bi("علبة بطاقات الوصفات للأقسام", "Recipe tin of categories"), settings: [HEADING, ALL, linkSetting(), categoriesSetting(6), CORAL_SETTING] },
  };
}

/** The counter (the signature): each product stands over its own drawer and cupboard; the door opens under the pointer. */
export function counter(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="wc{% if s.items.size < 5 %} wc--few{% endif %}" dir="{{ shop.dir }}" ${CORAL_VAR}>${CORD}
<div class="wc__head">${H2}${plugLink("wc__all")}</div>
<ul class="wc__list" data-sf-rail>{%- for p in s.items -%}<li class="wc__item"><a class="wc__stage" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 20vw, 64vw")}</a>
<div class="wc__drawer">${amount("wc__price")}${ADD("wc__add")}</div>
<a class="wc__cup" href="{{ p.url }}"><span class="wc__in" aria-hidden="true"><i></i></span><span class="wc__door"><b class="wc__name">{{ p.title }}</b><i class="wc__pull" aria-hidden="true"></i></span></a></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.wc { --side: ${PAD}; --w: calc((min(100vw, var(--sf-max-width)) - var(--side) * 2) / 5); --deep: ${mix(SHELF, 78, "#4d8a63")}; position: relative; box-sizing: border-box; overflow: hidden; background: #fafcf4; color: ${INK}; padding-block-start: clamp(32px, 4vw, 70px); }
.wc * { box-sizing: border-box; }
${CORD_CSS}
${HEAD_CSS("wc__head")}
${H2_CSS("wc", INK, "#fafcf4", "var(--coral)", "clamp(54px, 7.6vw, 134px)")}
${PLUG_CSS("wc__all", BRAND, ON_BRAND)}
.wc__list { --top: calc(var(--w) * 1.06); position: relative; z-index: 1; ${RAIL} margin: 0; padding: 0 ${GUTTER}; scroll-padding-inline: ${PAD}; list-style: none; background: linear-gradient(0deg, ${INK} 0 26px, transparent 0), linear-gradient(180deg, transparent var(--top), #cfdccb 0 calc(var(--top) + 3px), #e6eee1 0 calc(var(--top) + 18px), transparent 0), ${CHROME} 0 calc(var(--top) + 18px) / 100% 24px no-repeat, linear-gradient(180deg, transparent calc(var(--top) + 42px), rgb(27 43 32 / 0.34) 0, transparent calc(var(--top) + 64px)), linear-gradient(180deg, #fafcf4 var(--top), var(--deep) 0); }
.wc__list::-webkit-scrollbar { display: none; }
.wc__item { flex: 0 0 var(--w); min-inline-size: 0; padding-inline: clamp(4px, 0.45vw, 8px); scroll-snap-align: start; }
.wc__stage { display: grid; place-items: end center; block-size: calc(var(--top) + 12px); }
.wc__stage img { inline-size: 100%; aspect-ratio: 1; margin-block-end: -6%; object-fit: contain; mix-blend-mode: multiply; transform-origin: 50% 94%; transition: transform 0.4s cubic-bezier(0.3, 1.5, 0.6, 1); }
.wc__item:hover .wc__stage img { transform: scale(1.05); }
.wc__drawer { display: flex; align-items: center; justify-content: space-between; gap: 6px; min-block-size: 84px; margin-block-start: 44px; padding-block: 8px; padding-inline: 14px 8px; border-radius: 12px; background: #fff; box-shadow: inset 0 0 0 5px ${mix(SHELF, 60, "#fff")}, 0 4px 0 rgb(27 43 32 / 0.26); }
${AMOUNT_CSS("wc__price", "clamp(29px, 2.9vw, 45px)")}
.wc .wc__price { color: ${BRAND}; }
.wc .wc__price small { color: ${INK}; }
${ADD_CSS("wc__add", INK, "#fff")}
.wc__cup { position: relative; display: block; block-size: clamp(180px, 15.6vw, 280px); margin-block: 10px 44px; perspective: 900px; text-decoration: none; }
.wc__in { position: absolute; inset: 0; overflow: hidden; border-radius: 12px; background: linear-gradient(180deg, transparent 47%, #a87646 0 51%, transparent 0), linear-gradient(180deg, #ffe9b4, #e2b973); box-shadow: inset 0 0 26px rgb(74 41 12 / 0.6); }
.wc__in::before, .wc__in::after, .wc__in i { content: ""; position: absolute; }
.wc__in::before { inset-block-end: 53%; inset-inline: 24%; block-size: 26%; border-radius: 8px; background: repeating-linear-gradient(180deg, #fff 0 9px, #cfd9d0 9px 12px); }
.wc__in::after { inset-block-end: 0; inset-inline: 14% 52%; block-size: 34%; border-radius: 8px 8px 0 0; background: linear-gradient(180deg, ${INK} 0 14%, var(--coral) 0); }
.wc__in i { inset-block-end: 0; inset-inline: 54% 14%; block-size: 24%; border-radius: 6px 6px 30px 30px; background: ${SUN}; }
.wc__door { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: space-between; padding: clamp(20px, 1.8vw, 32px) clamp(18px, 1.6vw, 28px); border-radius: 12px; background: ${mix(SHELF, 74, "#fff")}; box-shadow: inset 0 0 0 clamp(9px, 0.8vw, 14px) ${SHELF}, inset 0 0 0 clamp(12px, 1vw, 17px) rgb(27 43 32 / 0.2), 0 4px 0 rgb(27 43 32 / 0.26); transform-origin: 0 50%; transition: transform 0.55s cubic-bezier(0.3, 0.9, 0.4, 1); }
[dir="rtl"] .wc__door { transform-origin: 100% 50%; }
.wc__name { font-family: var(--sf-font-heading); font-size: clamp(27px, 2.5vw, 38px); font-weight: 800; line-height: 1.16; overflow-wrap: anywhere; }
.wc__pull { align-self: flex-end; inline-size: 14px; block-size: clamp(44px, 4vw, 70px); border-radius: 99px; background: ${STEEL}; box-shadow: 0 3px 4px rgb(27 43 32 / 0.4); }
@media (min-width: 900px) { .wc .cord { z-index: 2; } }
@media (hover: hover) { .wc__cup:hover .wc__door { transform: rotateY(-58deg); } [dir="rtl"] .wc__cup:hover .wc__door { transform: rotateY(58deg); } }
.wc--few { --w: min(27vw, 420px); }
.wc--few .wc__list { justify-content: center; }
@media (max-width: 899px) { .wc, .wc--few { --w: 62vw; } .wc .wc__list { justify-content: flex-start; padding-inline: 14px; scroll-padding-inline: 14px; } }
@media (prefers-reduced-motion: reduce) { .wc__door, .wc__stage img { transition: none; } }`,
    schema: { name: bi("سطح المطبخ وخزائنه", "Kitchen counter"), settings: [HEADING, ALL, linkSetting(), productsSetting(5), CORAL_SETTING, ...BUY_SETTINGS] },
  };
}

/** A toaster as wide as the page: every product is a slice that pops up, and its price is on the toaster. */
export function toaster(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="wt" dir="{{ shop.dir }}" ${CORAL_VAR}>${CORD}
<div class="wt__head">${H2}${plugLink("wt__all")}</div>
<div class="wt__body"><ul class="wt__list" data-sf-rail>{%- for p in s.items limit: 5 -%}<li class="wt__item"><a class="wt__slice" href="{{ p.url }}"${MO.item}><span class="wt__crumb">${photo("(min-width: 900px) 17vw, 50vw")}</span></a>
<div class="wt__panel"><a class="wt__name" href="{{ p.url }}">{{ p.title }}</a><span class="wt__foot">${amount("wt__price")}${ADD("wt__add")}</span></div></li>{%- endfor -%}</ul>
<span class="wt__lever" aria-hidden="true"></span></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.wt { --w: calc((min(100vw, var(--sf-max-width)) - ${PAD} * 2 - 90px) / 5); --up: calc(var(--w) * 0.93); position: relative; box-sizing: border-box; overflow: hidden; background: linear-gradient(0deg, ${mix("var(--coral)", 82, INK)} 0 clamp(50px, 5vw, 90px), transparent 0), var(--coral); color: ${INK}; padding-block: clamp(32px, 4vw, 70px) clamp(34px, 3.4vw, 60px); }
.wt * { box-sizing: border-box; }
${CORD_CSS}
${HEAD_CSS("wt__head")}
${H2_CSS("wt", "#fff", "var(--coral)", INK, "clamp(43px, 7.2vw, 108px)")}
${PLUG_CSS("wt__all")}
.wt__body { position: relative; z-index: 1; margin-block-start: clamp(10px, 1.6vw, 26px); }
.wt__list { display: flex; margin: 0; list-style: none; }
.wt__item { display: flex; flex-direction: column; min-inline-size: 0; }
.wt__slice { position: relative; display: block; block-size: calc(var(--up) + 14px); margin-inline: 5%; padding-block-start: 14px; clip-path: inset(-30px -30px 0); text-decoration: none; }
.wt__crumb { position: relative; display: block; inline-size: 100%; block-size: 112%; padding: 9% 7% 20%; border: clamp(7px, 0.7vw, 12px) solid #bd7434; border-radius: 34% 34% 6% 6% / 30% 30% 4% 4%; background: #ffe6b0; box-shadow: inset 0 0 14px rgb(163 92 28 / 0.4); transition: transform 0.4s cubic-bezier(0.3, 1.7, 0.5, 1); }
.wt__crumb img { inline-size: 100%; aspect-ratio: 1; border-radius: 22px; background: #fff; object-fit: contain; }
.wt__item:nth-child(even) .wt__crumb { transform: translateY(16px); }
.wt__item:hover .wt__crumb { transform: translateY(-14px); }
.wt__panel { display: flex; flex: 1; flex-direction: column; justify-content: space-between; gap: 8px; padding: 44px clamp(10px, 1.1vw, 20px) clamp(22px, 2vw, 34px); }
.wt__item + .wt__item .wt__panel { border-inline-start: 2px dashed ${mix(INK, 22)}; }
.wt__name { display: flex; align-items: center; min-block-size: 58px; font-weight: 700; font-size: clamp(18px, 1.45vw, 25px); line-height: 1.3; text-decoration: none; }
.wt__name:hover { text-decoration: underline; }
.wt__foot { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
${AMOUNT_CSS("wt__price", "clamp(29px, 2.8vw, 43px)")}
${ADD_CSS("wt__add", BRAND, ON_BRAND)}
@media (max-width: 899px) {
  .wt { --w: 60vw; }
  .wt__list { ${RAIL} padding-inline: 14px; scroll-padding-inline: 14px; background: linear-gradient(180deg, transparent var(--up), ${INK} 0 calc(var(--up) + 16px), #fdfefc 0 calc(var(--up) + 20px), #b9c3be calc(var(--up) + 34px), ${PAPER} 0); }
  .wt__list::-webkit-scrollbar { display: none; }
  .wt__item { flex: 0 0 var(--w); scroll-snap-align: start; }
}
@media (min-width: 900px) {
  .wt__body { max-inline-size: calc(var(--sf-max-width) - ${PAD} * 2); margin-inline: auto; inline-size: calc(100% - ${PAD} * 2); }
  .wt__body::before { content: ""; position: absolute; z-index: -1; inset: var(--up) 0 0; border-radius: 34px 34px 70px 70px; background: linear-gradient(180deg, ${INK} 0 18px, #fdfefc 0 24px, #b9c3be 42px, #fff 0, ${PAPER} 92px); box-shadow: 0 0 0 5px ${INK}, 0 26px 0 -6px ${mix(INK, 34)}; }
  .wt__list { justify-content: center; padding-inline: 20px 70px; }
  .wt__item { flex: 0 1 var(--w); }
  .wt__lever { position: absolute; inset-block-start: calc(var(--up) + 70px); inset-inline-end: 26px; inline-size: 16px; block-size: 112px; border-radius: 99px; background: ${INK}; }
  .wt__lever::after { content: ""; position: absolute; inset-block-start: 8px; inset-inline-start: -17px; inline-size: 50px; block-size: 30px; border-radius: 10px; background: ${STEEL}; box-shadow: 0 4px 0 ${INK}; transition: translate 0.35s ease; }
  .wt__body:hover .wt__lever::after { translate: 0 52px; }
}
@media (prefers-reduced-motion: reduce) { .wt__crumb, .wt__lever::after { transition: none; } }`,
    schema: { name: bi("محمصة الخبز", "Toaster"), settings: [HEADING, ALL, linkSetting(), productsSetting(5, { category: 3 }), CORAL_SETTING, ...BUY_SETTINGS] },
  };
}

/** The control panel: best sellers inside large dials, each with its lit price display. */
export function controlPanel(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="wd" dir="{{ shop.dir }}" ${CORAL_VAR}>${CORD}
<div class="wd__head">${H2}${plugLink("wd__all")}</div>
<div class="wd__panel"><ul class="wd__list">{%- for p in s.items limit: 8 -%}<li class="wd__item"${MO.item}><a class="wd__link" href="{{ p.url }}"><span class="wd__dial"><i class="wd__hand" aria-hidden="true"></i><span class="wd__photo">${photo("(min-width: 900px) 18vw, 36vw")}</span></span><span class="wd__name">{{ p.title }}</span></a><span class="wd__screen">${amount("wd__price")}${ADD("wd__add")}</span></li>{%- endfor -%}</ul></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.wd { position: relative; box-sizing: border-box; overflow: hidden; background: ${INK}; color: ${INK}; padding-block: clamp(34px, 4.2vw, 74px) clamp(34px, 4.6vw, 80px); }
.wd * { box-sizing: border-box; }
${CORD_CSS}
${HEAD_CSS("wd__head")}
${H2_CSS("wd", SUN, INK, BRAND, "clamp(52px, 7.6vw, 134px)")}
${PLUG_CSS("wd__all", "var(--coral)", INK)}
.wd__panel { position: relative; z-index: 1; max-inline-size: calc(var(--sf-max-width) - ${PAD} * 2); margin: clamp(16px, 2.2vw, 36px) auto 0; padding: clamp(10px, 1.1vw, 18px); border-radius: clamp(24px, 3vw, 48px); background: ${CHROME}; inline-size: calc(100% - ${PAD} * 2); }
.wd__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 26px 12px; margin: 0; padding: clamp(16px, 2.6vw, 44px) clamp(10px, 2.4vw, 40px) clamp(18px, 2.4vw, 40px); border-radius: clamp(16px, 2.2vw, 34px); background: ${PAPER}; list-style: none; }
.wd__item { --turn: -48deg; display: flex; flex-direction: column; min-inline-size: 0; }
.wd__item:nth-child(4n + 2) { --turn: 36deg; }
.wd__item:nth-child(4n + 3) { --turn: 96deg; }
.wd__item:nth-child(4n) { --turn: -108deg; }
.wd__link { display: flex; flex: 1; flex-direction: column; text-decoration: none; }
.wd__dial { position: relative; display: grid; place-items: center; aspect-ratio: 1; border-radius: 50%; }
${TICKS("wd__dial", 12)}
.wd__dial::before { mask-image: conic-gradient(from 212deg, #000 296deg, transparent 0); }
.wd__dial::after { content: ""; position: absolute; inset: 7.5%; border-radius: 50%; background: ${STEEL}; box-shadow: 0 12px 16px rgb(27 43 32 / 0.3); }
.wd__hand { position: absolute; z-index: 2; inset: 0; transform: rotate(var(--turn)); transition: transform 0.6s cubic-bezier(0.3, 1.4, 0.5, 1); }
.wd__hand::after { content: ""; position: absolute; inset-block-start: -1%; inset-inline-start: 46.5%; inline-size: 7%; block-size: 15%; border-radius: 99px; background: ${BRAND}; box-shadow: 0 0 0 3px ${PAPER}; }
.wd__item:hover .wd__hand { transform: rotate(calc(var(--turn) + 60deg)); }
.wd__photo { position: relative; z-index: 1; display: grid; place-items: center; overflow: hidden; inline-size: 77%; aspect-ratio: 1; border-radius: 50%; background: #fff; box-shadow: inset 0 0 0 3px ${mix(INK, 14)}; }
.wd__photo img { inline-size: 80%; aspect-ratio: 1; object-fit: contain; }
.wd__name { display: grid; place-items: center; flex: 1; min-block-size: 48px; padding-block: 8px; font-weight: 700; font-size: clamp(16px, 1.35vw, 23px); line-height: 1.3; text-align: center; }
.wd__link:hover .wd__name { color: ${BRAND}; }
.wd__screen { display: flex; align-items: center; justify-content: space-between; gap: 4px; min-block-size: 68px; padding: 4px 6px; padding-inline-start: clamp(12px, 1.2vw, 22px); border-radius: 14px; background: ${INK}; color: ${SUN}; box-shadow: inset 0 4px 0 rgb(0 0 0 / 0.5); }
${AMOUNT_CSS("wd__price", "clamp(27px, 2.8vw, 48px)")}
${ADD_CSS("wd__add", "var(--coral)", INK, SUN)}
.wd__head a:focus-visible, .wd__add:focus-visible { outline-color: ${SUN}; }
@media (max-width: 899px) { .wd .wd__price { flex-direction: column; } .wd .wd__add { inline-size: 52px; } }
@media (min-width: 900px) { .wd__list { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: clamp(30px, 3.4vw, 58px) clamp(18px, 2.4vw, 44px); } }
@media (prefers-reduced-motion: reduce) { .wd__hand { transition: none; } }`,
    schema: { name: bi("لوحة المفاتيح الدوّارة", "Control panel of dials"), settings: [HEADING, ALL, linkSetting(), productsSetting(8, { source: "best-sellers" }), CORAL_SETTING, ...BUY_SETTINGS] },
  };
}

/** Coffee: a photo of the machine at work and every product in a mug of its own. */
export function coffeeMugs(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="wf{% if s.image == blank %} wf--plain{% endif %}" dir="{{ shop.dir }}" ${CORAL_VAR}>${CORD}${picture("image", "wf__scene", "(min-width: 900px) 38vw, 100vw", { alt: "image_alt" })}
<div class="wf__side"><div class="wf__top">${H2}${plugLink("wf__all")}</div>
<ul class="wf__list">{%- for p in s.items limit: 6 -%}<li class="wf__item"${MO.item}><svg class="wf__steam" viewBox="0 0 56 30" aria-hidden="true"><path d="M10 28c-8-9 8-14 0-25M28 28c-8-9 8-14 0-25M46 28c-8-9 8-14 0-25"/></svg><div class="wf__mug"><a class="wf__link" href="{{ p.url }}"><span class="wf__photo">${photo("(min-width: 900px) 15vw, 34vw")}</span><span class="wf__name">{{ p.title }}</span></a><span class="wf__foot">${amount("wf__price")}${ADD("wf__add")}</span></div></li>{%- endfor -%}</ul></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.wf { position: relative; box-sizing: border-box; display: grid; overflow: hidden; background: ${SUN}; color: ${INK}; }
.wf * { box-sizing: border-box; }
${CORD_CSS}
.wf__scene { position: relative; inline-size: 100%; object-fit: cover; object-position: 60% 80%; }
.wf__side { position: relative; z-index: 1; min-inline-size: 0; }
.wf__top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 24px; }
${H2_CSS("wf", BRAND, SUN, "#fff", "clamp(43px, 5.7vw, 100px)", "clamp(40px, 5.2vw, 90px)")}
${PLUG_CSS("wf__all")}
.wf__list { --hand: clamp(17px, 2.3vw, 40px); display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 40px 10px; margin: 44px 0 0; padding: 0; list-style: none; }
.wf__item { --c: ${BRAND}; position: relative; isolation: isolate; display: flex; min-inline-size: 0; padding-inline-end: var(--hand); }
.wf__item:nth-child(3n + 2) { --c: ${mix(SHELF, 60, "#2e7a4d")}; }
.wf__item:nth-child(3n) { --c: var(--coral); }
.wf__mug { position: relative; display: flex; flex: 1; flex-direction: column; justify-content: space-between; min-inline-size: 0; padding: 20px clamp(10px, 1vw, 18px) clamp(12px, 1.1vw, 20px); border-radius: 10px 10px clamp(30px, 3.2vw, 56px) clamp(30px, 3.2vw, 56px); background: linear-gradient(180deg, var(--c) 0 10px, #fff 0); box-shadow: 0 12px 0 -2px ${mix(INK, 16)}; }
.wf__mug::after { content: ""; position: absolute; z-index: -1; inset-block: 22% 30%; inset-inline: calc(100% - 14px) calc(var(--hand) * -1); border: clamp(9px, 0.95vw, 17px) solid var(--c); border-start-end-radius: 60px; border-end-end-radius: 60px; }
.wf__steam { position: absolute; inset-block-end: calc(100% + 5px); inset-inline-start: calc(50% - var(--hand) / 2 - 28px); inline-size: 56px; block-size: 30px; fill: none; stroke: #fff; stroke-width: 6; stroke-linecap: round; }
.wf__item:hover .wf__steam { animation: wf-rise 1.1s ease-in-out infinite alternate; }
@keyframes wf-rise { to { transform: translateY(-7px); } }
.wf__link { display: block; text-decoration: none; }
.wf__photo { display: block; aspect-ratio: 1.08; }
.wf__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.4s ease; }
.wf__link:hover img { transform: scale(1.06); }
.wf__name { display: flex; align-items: center; min-block-size: 50px; font-weight: 700; font-size: clamp(16px, 1.25vw, 21px); line-height: 1.3; }
.wf__foot { display: flex; align-items: center; justify-content: space-between; gap: 4px; }
${AMOUNT_CSS("wf__price", "clamp(25px, 2.05vw, 38px)")}
${ADD_CSS("wf__add", INK, "#fff")}
.wf .wf__add { inline-size: 50px; }
@media (max-width: 899px) { .wf__scene { aspect-ratio: 1.12; } .wf__side { padding: 22px 18px 44px; } .wf .wf__price { flex-direction: column; }  .wf .cord { z-index: 1; } }
@media (min-width: 900px) {
  .wf { grid-template-columns: minmax(0, 37fr) minmax(0, 63fr); }
  .wf--plain { grid-template-columns: minmax(0, 1fr); }
  .wf__scene { position: absolute; inset-block-end: 0; inset-inline-start: 0; inline-size: 37%; block-size: 128%; object-position: 74% 100%; }
  .wf__side { grid-column: 2; padding-block: clamp(36px, 4vw, 70px) clamp(46px, 5vw, 90px); padding-inline: clamp(28px, 3vw, 54px) calc(${PAD} + 14px); }
  .wf--plain .wf__side { grid-column: 1; }
  .wf__list { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: clamp(46px, 4.4vw, 78px) clamp(10px, 1.2vw, 22px); margin-block-start: clamp(46px, 4.4vw, 78px); }
}
@media (prefers-reduced-motion: reduce) { .wf .wf__steam { animation: none; } .wf__photo img { transition: none; } }`,
    schema: {
      name: bi("أكواب القهوة", "Coffee mugs"),
      settings: [
        HEADING, ALL, linkSetting(),
        photoSetting("image", "صورة ماكينة القهوة", "Photo of the coffee machine"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(6, { category: 4 }),
        CORAL_SETTING,
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** The care symbols of a garment label. */
const CARE = `<svg class="wi__care" viewBox="0 0 132 30" aria-hidden="true"><path d="M3 9l5 17h20l5-17M3 9c5 4 8 4 11 1s6-3 9 0 6 2 10-1"/><path d="M50 26l12-20 12 20z"/><path d="M90 25h36l-5-14c-1-3-3-4-6-4h-13M90 25c1-8 7-11 15-11h17"/></svg>`;

/** An ironing board seen from above; the products lie on it as sewn care labels. */
export function ironingBoard(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="wi" dir="{{ shop.dir }}" ${CORAL_VAR}>${CORD}
<div class="wi__head">${H2}${plugLink("wi__all")}</div>
<div class="wi__board"><ul class="wi__list" data-sf-rail>{%- for p in s.items limit: 5 -%}<li class="wi__item"${MO.item}><a class="wi__link" href="{{ p.url }}"><span class="wi__photo">${photo("(min-width: 900px) 16vw, 54vw")}</span><span class="wi__name">{{ p.title }}</span></a>${CARE}<span class="wi__foot">${amount("wi__price")}${ADD("wi__add")}</span></li>{%- endfor -%}</ul></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.wi { position: relative; box-sizing: border-box; overflow: hidden; background: ${SHELF}; color: ${INK}; padding-block: clamp(34px, 4vw, 70px) clamp(44px, 5.4vw, 96px); }
.wi * { box-sizing: border-box; }
${CORD_CSS}
${HEAD_CSS("wi__head")}
${H2_CSS("wi", BRAND, SHELF, "#fff", "clamp(43px, 7vw, 116px)")}
${PLUG_CSS("wi__all")}
.wi__board { position: relative; z-index: 1; margin-block-start: clamp(20px, 2.4vw, 40px); }
.wi__board::before { content: ""; position: absolute; z-index: -1; inset-block: 0; inset-inline: -80px 5.4vw; border: clamp(8px, 0.8vw, 14px) solid #fff; border-start-end-radius: 42% 50%; border-end-end-radius: 42% 50%; background: repeating-linear-gradient(90deg, var(--coral) 0 26px, ${mix("var(--coral)", 34, "#fff")} 26px 52px); box-shadow: 0 0 0 5px ${mix(INK, 60)}, 0 26px 26px rgb(27 43 32 / 0.3); }
.wi__list { display: flex; margin: 0; padding: clamp(34px, 3.4vw, 60px) ${GUTTER}; list-style: none; }
.wi__item { position: relative; display: flex; flex-direction: column; min-inline-size: 0; padding: 30px clamp(12px, 1.1vw, 20px) 14px; border-radius: 4px; background: #fff; box-shadow: 0 10px 14px rgb(27 43 32 / 0.26); }
.wi__item::before { content: ""; position: absolute; inset-block-start: 9px; inset-inline: 10px; border-block-start: 3px dashed ${BRAND}; }
.wi__link { display: block; flex: 1; text-decoration: none; }
.wi__photo { display: block; aspect-ratio: 1; }
.wi__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.4s ease; }
.wi__link:hover img { transform: translateX(6px) rotate(-3deg); }
.wi__name { display: block; font-family: var(--sf-font-heading); font-size: clamp(22px, 1.8vw, 32px); font-weight: 800; line-height: 1.2; }
.wi__care { inline-size: min(100%, 132px); block-size: auto; margin-block: 12px 6px; fill: none; stroke: ${INK}; stroke-width: 2.4; stroke-linejoin: round; stroke-linecap: round; }
.wi__foot { display: flex; align-items: center; justify-content: space-between; gap: 4px; }
${AMOUNT_CSS("wi__price", "clamp(29px, 2.6vw, 38px)")}
.wi .wi__price { color: ${BRAND}; }
${ADD_CSS("wi__add", SUN, INK)}
@media (max-width: 899px) {
  .wi__board::before { inset-inline: -20px; border-radius: 0; }
  .wi__list { ${RAIL} gap: 12px; padding: 30px 18px 34px; scroll-padding-inline: 18px; }
  .wi__list::-webkit-scrollbar { display: none; }
  .wi__item { flex: 0 0 60%; scroll-snap-align: start; }
}
@media (min-width: 900px) { .wi__list { gap: clamp(12px, 1.3vw, 24px); padding-inline-end: calc(${GUTTER} + 7vw); } .wi__item { flex: 1 1 0; max-inline-size: 340px; } }
@media (prefers-reduced-motion: reduce) { .wi__photo img { transition: none; } }`,
    schema: { name: bi("لوح الكيّ", "Ironing board"), settings: [HEADING, ALL, linkSetting(), productsSetting(5, { category: 5 }), CORAL_SETTING, ...BUY_SETTINGS] },
  };
}

/** The newsletter: an enamel sign on the kitchen wall, and the socket where the page's cord ends. */
export function plugNewsletter(): KitSection {
  const base = newsletter();
  const outlet = `<svg class="nl__outlet" viewBox="0 0 330 330" aria-hidden="true">${strands("M300 -4V120C300 216 262 232 196 232")}<rect class="nl__plate" x="6" y="150" width="140" height="164" rx="26"/><circle class="nl__ring" cx="76" cy="232" r="52"/><path class="nl__prong" d="M100 216h26M100 248h26"/><path class="nl__plug" d="M118 194h38c26 0 44 18 44 38s-18 38-44 38h-38z"/></svg>`;
  return {
    ...base,
    markup: base.markup.replace(`<div class="nl__card">`, `${outlet}<div class="nl__card">`),
    css: `${base.css}
${CORD_PATHS}
.nl.nl--banner { position: relative; isolation: isolate; overflow: hidden; background: ${SHELF}; }
.nl.nl--banner .nl__inner { position: relative; max-inline-size: none; padding: 0; }
.nl.nl--banner .nl__media { border-radius: 0; }
.nl__outlet { position: absolute; z-index: 2; pointer-events: none; }
[dir="rtl"] .nl__outlet { transform: scaleX(-1); }
.nl__plate { fill: #fff; stroke: ${INK}; stroke-width: 5; }
.nl__ring { fill: ${SUN}; stroke: ${INK}; stroke-width: 5; }
.nl__prong { fill: none; stroke: #8d9993; stroke-width: 11; }
.nl__plug { fill: ${INK}; }
.nl.nl--banner .nl__card { align-items: stretch; gap: 18px; padding: clamp(20px, 2.4vw, 44px); border-radius: clamp(26px, 2.6vw, 46px); background: ${BRAND}; box-shadow: inset 0 0 0 6px ${BRAND}, inset 0 0 0 9px ${mix("#fff", 80)}, 0 18px 26px rgb(27 43 32 / 0.34); text-align: start; }
.nl.nl--banner .nl__copy { align-items: flex-start; text-align: start; }
.nl.nl--banner .nl__title { max-inline-size: 7em; color: ${SUN}; font-size: clamp(48px, 5.6vw, 98px); font-weight: 800; line-height: 1.12; ${BADGE(BRAND, INK)} }
.nl.nl--banner[dir="ltr"] .nl__title { line-height: 1; }
.nl.nl--banner .nl__line { color: #fff; font-size: clamp(17px, 1.4vw, 22px); font-weight: 500; }
.nl.nl--banner .nl__form { inline-size: 100%; margin: 0; padding: clamp(16px, 1.5vw, 26px); border-radius: clamp(18px, 1.8vw, 30px); background: #fff; }
@media (max-width: 899px) {
  .nl.nl--banner .nl__media { aspect-ratio: 1.02; }
  .nl.nl--banner .nl__media img { object-position: 8% 100%; }
  .nl__outlet { inline-size: 170px; inset-block-start: 0; inset-inline-end: calc(${PAD} / 2 - 15.5px); }
  .nl.nl--banner .nl__card { position: relative; margin: -64px 12px 22px; }
}
@media (min-width: 900px) {
  .nl.nl--banner.nl--has-media .nl__inner { place-items: start; min-block-size: clamp(620px, 53vw, 1000px); }
  .nl.nl--banner.nl--has-media .nl__media { z-index: -1; inset: 0; border-radius: 0; }
  .nl.nl--banner .nl__media img { object-position: 50% 100%; }
  .nl__outlet { inline-size: 330px; block-size: 330px; inset-block-start: 0; inset-inline-end: calc(${PAD} / 2 - 30px); }
  .nl.nl--banner .nl__card { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); align-items: center; gap: clamp(24px, 3vw, 56px); }
  .nl.nl--banner.nl--has-media .nl__card { inline-size: min(100% - ${PAD} - 370px, 1180px); margin: clamp(36px, 3.6vw, 64px) ${PAD}; }
}`,
  };
}

/** The header is an enamel badge on the hero's butter wall: chrome rim, and a small dial before the name. */
export function enamelHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    css: `${base.css}
.hb { background: ${SUN}; padding-block-end: 1px; }
.hb .hb__note { background: ${BRAND}; color: #fff; font-size: 15px; }
.hb.hb--float .hb__shell { margin: 10px clamp(8px, 2vw, 28px) 4px; border-radius: 24px; box-shadow: inset 0 3px 0 rgb(255 255 255 / 0.7), 0 0 0 4px #fdfefc, 0 0 0 6px #8d9993, 0 9px 12px rgb(27 43 32 / 0.3); }
.hb.hb--float .hb__bar { min-block-size: 62px; }
.hb .hb__brand { gap: 11px; justify-self: start; }
.hb .hb__brand::before { content: ""; flex: none; inline-size: 44px; aspect-ratio: 1; border-radius: 50%; background: linear-gradient(${BRAND}, ${BRAND}) 50% 21% / 5px 13px no-repeat, radial-gradient(closest-side, #fff 64%, transparent 66%), repeating-conic-gradient(from -5deg, ${INK} 0 10deg, transparent 0 30deg); transition: rotate 0.5s cubic-bezier(0.3, 1.4, 0.5, 1); }
.hb .hb__brand:hover::before { rotate: 90deg; }
.hb .hb__name { color: ${BRAND}; font-size: clamp(30px, 2.9vw, 46px); line-height: 1.2; ${BADGE(SHELF, "#fff")} }
.hb .hb__link, .hb .hb__icon, .hb summary { border-radius: 14px; }
.hb .hb__cart { background: ${INK}; color: #fff; }
.hb .hb__cart:hover { background: ${BRAND}; }
@media (min-width: 960px) { .hb.hb--float .hb__bar { min-block-size: 74px; } }
@media (min-width: 960px) and (max-width: 1239px) { .hb .hb__nav { flex-wrap: nowrap; } .hb .hb__link { padding-inline: 6px; font-size: 14px; } .hb .hb__link:nth-child(n + 5) { display: none; } }`,
  };
}

/** The footer is an old fridge door: tomato enamel, ribbed chrome on top and the name as its badge. */
export function fridgeFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb.fb::before { content: ""; display: block; block-size: 30px; background: ${CHROME}; }
.fb .fb__h { color: ${SUN}; font-size: 25px; font-weight: 800; }
.fb .fb__about { font-size: 20px; font-weight: 500; }
.fb .fb__name { color: ${SUN}; font-size: clamp(38px, 3.6vw, 58px); }
.fb .fb__big { margin-block: clamp(20px, 2vw, 40px) 0; color: ${SHELF}; font-size: clamp(120px, 29vw, 480px); line-height: 1.5; ${BADGE(BRAND, INK)} }
.fb[dir="rtl"] .fb__big { margin-block-end: -0.2em; }
.fb[dir="ltr"] .fb__big { font-size: clamp(100px, 26vw, 440px); line-height: 1.1; }`,
  };
}
