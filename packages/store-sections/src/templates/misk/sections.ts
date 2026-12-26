/**
 * Misk's own sections: a dark perfume boutique with one lamp. White packshots
 * are multiplied onto a glow that fades into the band's own dark colour
 * (`GLOW`), so a store's own white-background photos look lit from behind.
 * The glow, the slanted beam and the hairline are drawn once here, all mixed
 * from the theme's colours. No script. No React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, CUTOUT, linkSetting, mix, MO, moWords, PAD, photo, photoSetting, picture, PLUS,
  productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

const SUN = "var(--sf-sun)";
const INK = "var(--sf-ink)";
const BONE = "var(--sf-paper)";
/** The wine band: dark enough for bone and gold letters. */
const WINE = mix("var(--sf-brand)", 62, INK);
const HAIR = (ink = "currentColor", percent = 32) => `1px solid ${mix(ink, percent)}`;

/** The lamp behind a packshot: near white in the middle, gold, then the band's own colour. */
const GLOW = (dark: string, at = "50% 54%") =>
  `radial-gradient(circle closest-side at ${at}, ${mix(SUN, 14, "#fff")} 0, ${mix(SUN, 40, "#fff")} 34%, ${mix(SUN, 78, dark)} 58%, ${mix(SUN, 26, dark)} 82%, ${dark} 100%) ${dark}`;

/** Blows a packshot's nearly white paper out to white, so no square shows around the product. */
const CLEAN = "filter: brightness(1.035);";

/** The slanted beam that crosses a band; the band needs `position: relative; overflow: hidden`. */
const BEAM = (cls: string, start: string, size: string, percent: number, color = SUN) =>
  `.${cls}::before { content: ""; position: absolute; inset-block: -10%; inset-inline-start: ${start}; inline-size: ${size}; background: linear-gradient(90deg, transparent, ${mix(color, percent)} 12% 62%, ${mix(color, percent / 3)} 63% 74%, ${mix(color, percent * 0.8)} 75% 80%, transparent); transform: skewX(-24deg); pointer-events: none; }
.${cls}[dir="rtl"]::before { transform: skewX(24deg); }`;

/** The amount in the heading's letters, the currency small beside it. */
const amount = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const AMOUNT_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 6px; line-height: 1; }
.${cls} b { font-family: var(--sf-font-heading); font-size: ${size}; font-weight: 400; font-variant-numeric: lining-nums; line-height: 1; }
.${cls} small { font-size: 12px; font-weight: 400; }
.${cls} s { opacity: 0.75; font-size: 15px; }`;

/** A square hairline button that fills with lamp light. */
const SQUARE = (cls: string) => `
.${cls} { display: grid; flex: none; place-items: center; inline-size: 48px; block-size: 48px; border: 1px solid currentColor; color: inherit; transition: background 0.3s ease, color 0.3s ease; }
.${cls}:hover { border-color: ${SUN}; background: ${SUN}; color: ${INK}; }
.${cls}.is-sold { inline-size: auto; border: 0; background: none; color: inherit; font-size: 13px; }`;

const HEAD = (cls: string) => `<div class="${cls}__head">{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="${cls}__all" href="{{ s.link }}" data-setting="button"><span>{{ s.button }}</span>${ARROW}</a>{%- endif -%}</div>`;
const HEAD_CSS = (cls: string) => `
.${cls}__head { position: relative; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 28px; }
.${cls}__head h2 { color: inherit; font-size: clamp(58px, 9.4vw, 152px); font-weight: 400; line-height: 1.12; }
.${cls}__all { display: inline-flex; align-items: center; gap: 14px; min-block-size: 48px; border-block-end: 1px solid currentColor; font-size: 16px; text-decoration: none; }
.${cls}__all .arrow { transition: translate 0.3s ease; }
.${cls}__all:hover .arrow { translate: 6px 0; }
[dir="rtl"] .${cls}__all:hover .arrow { translate: -6px 0; }
${ARROW_CSS}`;
const HEAD_SETTINGS = [T("heading", "العنوان", "Heading"), T("button", "نص رابط عرض الكل", "View-all text", ["عرض الكل", "View all"]), linkSetting()];

/** One lamp behind the bottle, which stands between the heading's two halves; the glow follows the scroll. */
export function lampHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}{%- assign long = s.heading | size -%}{%- assign words = s.heading | split: " " -%}{%- assign half = words.size | plus: 1 | divided_by: 2 -%}
{%- capture one -%}{%- for w in words limit: half -%}{{ w }}{% unless forloop.last %} {% endunless %}{%- endfor -%}{%- endcapture -%}{%- capture two -%}{%- for w in words offset: half -%}{{ w }}{% unless forloop.last %} {% endunless %}{%- endfor -%}{%- endcapture -%}
{%- assign letters = one | size -%}{%- if two.size > one.size -%}{%- assign letters = two | size -%}{%- endif -%}
<section class="mh{% if long > 18 or words.size < 2 %} mh--long{% endif %}{% unless s.image %} mh--bare{% endunless %}" dir="{{ shop.dir }}" style="--letters: {{ letters | at_least: 4 }}" data-sf-scroll="track" aria-label="${tr("الرئيسية", "Hero")}">
<span class="mh__floor" aria-hidden="true"></span><span class="mh__glow" aria-hidden="true"></span>
<h1 data-setting="heading"><span>{{ one | raw }}</span> <span>{{ two | raw }}</span></h1>
{%- if s.image -%}<div class="mh__stage"><span class="mh__cast" aria-hidden="true"></span>${picture("image", "mh__bottle", "(min-width: 900px) 30vw, 62vw", { eager: true, alt: "image_alt" })}</div>{%- endif -%}
<div class="mh__foot">
<div class="mh__copy">{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="mh__btn" href="{{ s.link }}" data-setting="button"><span>{{ s.button }}</span>${ARROW}</a>{%- endif -%}</div>
{%- for p in s.items limit: 1 -%}<a class="mh__item" href="{{ p.url }}"><span>{{ p.title }}</span>${amount("mh__price")}</a>{%- endfor -%}
</div>
</section>`,
    css: `${BASE_CSS}
.mh { position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; --em: 0.45; display: grid; justify-items: center; background: ${INK}; color: ${BONE}; }
.mh[dir="rtl"] { --em: 0.34; }
.mh *, .mh *::before { box-sizing: border-box; }
${BEAM("mh", "46%", "30vw", 11)}
.mh__floor { position: absolute; z-index: -1; inset-inline: 0; inset-block: 70% 0; border-block-start: ${HAIR(SUN, 26)}; background: linear-gradient(${mix("var(--sf-brand)", 46, INK)}, ${INK} 92%); }
.mh__glow { position: absolute; z-index: -1; inset-block-start: 50%; inset-inline-start: 50%; inline-size: clamp(620px, 84vw, 1400px); aspect-ratio: 1; margin-inline-start: calc(clamp(620px, 84vw, 1400px) / -2); background: radial-gradient(closest-side, ${mix(SUN, 92)} 0, ${mix(SUN, 52)} 22%, ${mix("var(--sf-brand)", 66)} 48%, transparent); transform: translateY(calc(-50% + (var(--sf-progress, 0.5) - 0.5) * 300px)); }
.mh h1 { position: relative; display: flex; flex-wrap: wrap; justify-content: center; gap: 0 0.24em; padding: 10px 14px 0; color: ${BONE}; font-size: clamp(70px, 20.500vw, 130px); font-weight: 400; line-height: 1.16; text-align: center; }
.mh[dir="ltr"] h1 { line-height: 0.92; padding-block-start: 16px; }
.mh--long h1 { display: block; max-inline-size: 11em; font-size: clamp(50px, 8.6vw, 124px); }
.mh__stage { position: relative; z-index: 1; margin-block-start: 8px; }
.mh[dir="ltr"] .mh__stage { margin-block-start: 20px; }
.mh__bottle { inline-size: auto; block-size: clamp(340px, 47vh, 460px); filter: drop-shadow(0 0 46px ${mix(SUN, 40)}); }
.mh__cast { position: absolute; z-index: -1; inset-block-start: 93%; inset-inline: -60%; block-size: 130px; background: radial-gradient(closest-side, ${mix(SUN, 88)}, ${mix(SUN, 28)} 46%, transparent); }
.mh__foot { position: relative; z-index: 2; display: grid; justify-items: center; gap: 14px; inline-size: 100%; padding: 14px ${PAD} 24px; text-align: center; }
.mh__copy { display: grid; justify-items: center; gap: 14px; inline-size: 100%; }
.mh__copy p { display: none; max-inline-size: 24em; font-size: 16px; font-weight: 300; line-height: 1.8; }
.mh__btn { display: inline-flex; align-items: center; justify-content: center; gap: 16px; min-block-size: 58px; padding-inline: 34px; border: 1px solid ${SUN}; background: ${mix(INK, 62)}; color: ${BONE}; font-size: 18px; text-decoration: none; transition: background 0.35s ease, color 0.35s ease; }
.mh__btn:hover { background: ${SUN}; color: ${INK}; }
.mh a:focus-visible { outline-color: ${SUN}; }
.mh__item { display: inline-flex; flex-wrap: wrap; align-items: baseline; justify-content: center; gap: 0 14px; min-block-size: 48px; text-decoration: none; }
${AMOUNT_CSS("mh__price", "clamp(40px, 5vw, 82px)")}
.mh__price { color: ${SUN}; }
.mh--bare .mh__copy p { display: block; }
.mh--bare { padding-block-start: clamp(60px, 9vw, 150px); }
@media (max-width: 599px) { .mh__btn { inline-size: 100%; } }
@media (min-width: 900px) {
  .mh { align-content: end; min-block-size: clamp(660px, 55vw, 840px); }
  .mh:not(.mh--long) h1 { position: absolute; inset-inline: 0; inset-block-start: 9%; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: clamp(166px, 17.5vw, 280px); padding: 0; font-size: min(14vw, 226px, calc(37vw / (var(--letters) * var(--em)))); white-space: nowrap; }
  .mh:not(.mh--long) h1 span { display: flex; justify-content: center; }
  .mh:not(.mh--long) h1 span:first-child { justify-content: end; }
  .mh:not(.mh--long) h1 span:last-child { justify-content: start; }
  .mh--bare:not(.mh--long) h1 { position: static; gap: 0.24em; }
  .mh--long h1 { padding-block-start: 34px; }
  .mh .mh__stage.mh__stage { margin-block: 34px 64px; }
  .mh__bottle { block-size: clamp(400px, 45vw, 700px); }
  .mh--long .mh__stage.mh__stage { margin-block-start: 0; }
  .mh--long .mh__bottle { block-size: clamp(380px, 32vw, 500px); }
  .mh__cast { inset-inline: -95%; block-size: 190px; inset-block-start: 88%; }
  .mh__foot { position: absolute; inset-inline: 0; inset-block-end: 0; grid-template-columns: minmax(0, 1fr) auto; align-items: end; justify-items: start; max-inline-size: calc(var(--sf-max-width) + 80px); margin-inline: auto; padding-block-end: 54px; text-align: start; pointer-events: none; }
  .mh__foot > * > *, .mh__item { pointer-events: auto; }
  .mh--long .mh__foot, .mh--bare .mh__foot { position: relative; }
  .mh__copy { justify-items: start; gap: 26px; max-inline-size: 23rem; }
  .mh__copy p { display: block; font-size: 19px; }
  .mh__item { display: grid; justify-items: end; gap: 6px; padding-block-start: 14px; border-block-start: 1px solid ${SUN}; font-size: 18px; text-decoration: none; }
  .mh__item > span:first-child { font-weight: 300; }
}
${ARROW_CSS}
@media (prefers-reduced-motion: reduce) { .mh__glow { transform: translateY(-50%); } }`,
    schema: {
      name: bi("هيرو الزجاجة والمصباح", "Hero, bottle and lamp"),
      settings: [
        T("heading", "العنوان (كلمتان أو ثلاث حول الزجاجة)", "Heading (two or three words around the bottle)", ["عطور جديدة", "New perfumes"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "صورة المنتج (بخلفية شفافة)", "Product photo (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(1, { source: "featured", label: ["المنتج بجانب الزجاجة", "Product beside the bottle"] }),
      ],
    },
  };
}

/** Categories on stone plinths of different heights, each with a long shadow. */
export function plinths(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="mk" dir="{{ shop.dir }}">
{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
<ul class="mk__list" data-sf-rail>{%- for c in s.categories -%}<li class="mk__item"${MO.item}><a href="{{ c.url }}">
<span class="mk__photo">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 20vw, 56vw">{%- endif -%}</span>
<span class="mk__block"><b>{{ c.title }}</b>${ARROW}</span></a></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.mk { --stone: ${mix("var(--sf-shelf)", 92, "var(--sf-brand)")}; position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: linear-gradient(${BONE} 40%, ${mix("var(--sf-shelf)", 60, BONE)}); color: ${INK}; padding-block-start: clamp(34px, 4.6vw, 78px); }
.mk *, .mk *::before, .mk *::after { box-sizing: border-box; }
.mk h2 { padding-inline: ${PAD}; font-size: clamp(58px, 9.4vw, 152px); font-weight: 400; line-height: 1.12; text-align: center; }
.mk__list { ${RAIL} gap: 14px; margin: 0; padding: 0 ${PAD}; list-style: none; scroll-padding-inline: ${PAD}; }
.mk__list::-webkit-scrollbar { display: none; }
.mk__item { --h: 150px; position: relative; display: flex; flex: 0 0 56%; align-items: end; scroll-snap-align: start; }
.mk__item:nth-child(3n + 2) { --h: 96px; }
.mk__item:nth-child(3n) { --h: 124px; }
.mk__item a { position: relative; display: block; inline-size: 100%; text-decoration: none; }
.mk__photo { position: relative; z-index: 2; display: block; aspect-ratio: 1; margin-block-end: -12%; ${CUTOUT} transition: transform 0.8s cubic-bezier(0.2, 0.7, 0.2, 1); }
.mk__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CLEAN} }
.mk__item a:hover .mk__photo { transform: translateY(-10px); }
.mk__block { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 10px; block-size: var(--h); padding: 20px clamp(14px, 1.5vw, 24px) 10px; background: linear-gradient(90deg, ${mix("var(--stone)", 82, "#fff")}, var(--stone)); transition: background 0.4s ease; }
.mk__block::before { content: ""; position: absolute; inset-inline: 0; inset-block-end: 100%; block-size: 26px; background: ${mix("var(--stone)", 40, "#fff")}; clip-path: polygon(9% 0, 91% 0, 100% 100%, 0 100%); }
.mk__block::after { content: ""; position: absolute; z-index: -1; inset-block: -26px 0; inset-inline-start: 91%; inline-size: 36%; filter: blur(3px); background: linear-gradient(90deg, ${mix(INK, 40)}, transparent); clip-path: polygon(0 0, 100% 34%, 100% 100%, 0 100%); }
[dir="rtl"] .mk__block { background: linear-gradient(-90deg, ${mix("var(--stone)", 82, "#fff")}, var(--stone)); }
[dir="rtl"] .mk__block::after { background: linear-gradient(-90deg, ${mix(INK, 40)}, transparent); clip-path: polygon(100% 0, 0 34%, 0 100%, 100% 100%); }
.mk__block b { font-family: var(--sf-font-heading); font-size: clamp(29px, 2.8vw, 46px); font-weight: 400; line-height: 1.2; }
.mk__item a:hover .mk__block { background: ${SUN}; }
${ARROW_CSS}
@media (min-width: 900px) {
  .mk__list { justify-content: center; gap: clamp(18px, 2.6vw, 44px); overflow: visible; max-inline-size: 1600px; margin-inline: auto; }
  .mk__item { --h: 290px; flex: 1 1 0; min-inline-size: 0; max-inline-size: 330px; }
  .mk__item:nth-child(3n + 2) { --h: 150px; }
  .mk__item:nth-child(3n) { --h: 220px; }
  .mk__block { align-items: start; padding-block-start: 26px; }
  .mk__block .arrow { margin-block-start: 14px; }
}
@media (prefers-reduced-motion: reduce) { .mk__photo { transition: none; } .mk__item a:hover .mk__photo { transform: none; } }`,
    schema: { name: bi("أقسام على قواعد حجرية", "Categories on plinths"), settings: [T("heading", "العنوان", "Heading"), categoriesSetting(5)] },
  };
}

/** The scent pyramid (the signature): names in three widening lines inside a cone of light; the name under the pointer shows its bottle. */
export function scentPyramid(): KitSection {
  const row = (n: number, offset: number, limit: number) =>
    `{%- if s.items.size > ${offset} -%}<ul class="mp__row mp__row--${n}">{%- for p in s.items offset: ${offset} limit: ${limit} -%}<li class="mp__item"><span class="mp__stage">${photo("(min-width: 900px) 34vw, 44vw")}</span><a class="mp__name" href="{{ p.url }}">{{ p.title }}</a><span class="mp__foot">${amount("mp__price")}${buy("mp__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul>{%- endif -%}`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="mp" dir="{{ shop.dir }}"><div class="mp__in">${HEAD("mp")}
<div class="mp__body"><span class="mp__cone" aria-hidden="true"></span>
${row(1, 0, 1)}${row(2, 1, 2)}${row(3, 3, 3)}
</div></div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.mp { --dark: ${WINE}; box-sizing: border-box; overflow: hidden; background: var(--dark); color: ${BONE}; }
.mp * { box-sizing: border-box; }
.mp__in { max-inline-size: 1600px; margin-inline: auto; padding: clamp(40px, 5vw, 84px) ${PAD} clamp(44px, 5vw, 84px); }
${HEAD_CSS("mp")}
.mp__body { position: relative; isolation: isolate; }
.mp__cone { display: none; }
.mp__row { display: flex; justify-content: center; gap: 12px; margin: 0; padding: 0; list-style: none; }
.mp__row + .mp__row { margin-block-start: 26px; }
.mp__item { flex: 0 1 100%; min-inline-size: 0; text-align: center; }
.mp__stage { isolation: isolate; display: block; margin-inline: auto; aspect-ratio: 1; background: ${GLOW("var(--dark)")}; }
.mp__stage img { inline-size: 100%; block-size: 100%; padding: 12%; object-fit: contain; ${CLEAN} ${CUTOUT} }
.mp__row--1 .mp__stage { inline-size: 74%; }
.mp__name { display: grid; place-items: center; min-block-size: 44px; font-family: var(--sf-font-heading); font-size: 21px; line-height: 1.3; text-decoration: none; }
.mp__row--1 .mp__name { font-size: 50px; }
.mp__row--2 .mp__name { font-size: 31px; }
.mp__foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px 14px; margin-block-start: 6px; }
.mp__price b { color: ${SUN}; }
${AMOUNT_CSS("mp__price", "clamp(27px, 2.6vw, 40px)")}
${SQUARE("mp__add")}
.mp a:focus-visible { outline-color: ${SUN}; }
@media (min-width: 900px) {
  .mp__body { display: grid; align-content: center; gap: 20px; min-block-size: clamp(640px, 54vw, 860px); margin-block-start: 26px; padding-block: 3vw 10px; padding-inline-end: 36%; }
  .mp__cone { position: absolute; z-index: -2; inset-block: 0; inset-inline: -3% 33%; display: block; background: linear-gradient(transparent, ${mix(SUN, 62)} 7%, ${mix(SUN, 27)} 40%, ${mix(SUN, 13)} 78%, transparent); clip-path: polygon(48.500% 0, 51.500% 0, 100% 100%, 0 100%); }
  .mp__row { align-items: baseline; gap: clamp(18px, 2.4vw, 40px); }
  .mp__row + .mp__row { margin: 0 auto; padding-block-start: 22px; border-block-start: ${HAIR(SUN, 60)}; }
  .mp__row--2 { inline-size: 82%; }
  .mp__row--3 { inline-size: 100%; }
  .mp__item { flex: 0 1 auto; padding-block-end: 6px; }
  .mp__name { transition: color 0.3s ease; }
  .mp__item:hover .mp__name { color: ${SUN}; }
  .mp__row--1 .mp__name { font-size: clamp(96px, 10.4vw, 168px); line-height: 1.08; }
  .mp__row--2 .mp__name { font-size: clamp(54px, 5.7vw, 92px); line-height: 1.14; }
  .mp__row--3 .mp__name { font-size: clamp(38px, 3.9vw, 63px); line-height: 1.2; }
  .mp__stage, .mp__row--1 .mp__stage { position: absolute; inset-block: 0; inset-inline-end: -5%; display: grid; place-items: center; inline-size: 38%; aspect-ratio: auto; opacity: 0; transition: opacity 0.5s ease; }
  .mp__stage img { block-size: auto; aspect-ratio: 1; padding: 3%; }
  .mp[dir="ltr"] .mp__row--1 .mp__name { font-size: clamp(76px, 8.4vw, 136px); }
  .mp[dir="ltr"] .mp__row--2 .mp__name { font-size: clamp(38px, 4.1vw, 66px); }
  .mp[dir="ltr"] .mp__row--3 .mp__name { font-size: clamp(32px, 3.3vw, 53px); }
  .mp__row--1 .mp__stage { opacity: 1; }
  .mp__item:is(:hover, :focus-within) .mp__stage { z-index: 1; opacity: 1; }
}
@media (prefers-reduced-motion: reduce) { .mp__stage { transition: none; } }`,
    schema: { name: bi("هرم العطور", "Scent pyramid"), settings: [...HEAD_SETTINGS, productsSetting(6), ...BUY_SETTINGS] },
  };
}

/** A tall photo in window light and the most ordered as a list with large names. */
export function windowList(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="me{% unless s.image %} me--solo{% endunless %}" dir="{{ shop.dir }}">
{%- if s.image -%}<div class="me__pic"${MO.media}>${picture("image", "me__img", "(min-width: 900px) 46vw, 100vw", { alt: "image_alt" })}</div>{%- endif -%}
<div class="me__side">${HEAD("me")}
<ul class="me__list">{%- for p in s.items limit: 4 -%}<li class="me__row"${MO.item}><a class="me__link" href="{{ p.url }}"><span class="me__photo">${photo("(min-width: 900px) 14vw, 30vw")}</span><span class="me__name">{{ p.title }}</span>${amount("me__price")}</a>${buy("me__add", { bare: true, icon: PLUS })}</li>{%- endfor -%}</ul>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.me { box-sizing: border-box; display: grid; background: ${BONE}; color: ${INK}; }
.me * { box-sizing: border-box; }
.me__pic { position: relative; overflow: hidden; aspect-ratio: 1; }
.me__img { inline-size: 100%; block-size: 100%; object-fit: cover; object-position: 50% 78%; }
.me__side { position: relative; min-inline-size: 0; padding: clamp(18px, 4.4vw, 74px) ${PAD} clamp(34px, 4.4vw, 74px); }
${HEAD_CSS("me")}
.me__list { margin: clamp(10px, 1.6vw, 26px) 0 0; padding: 0; list-style: none; }
.me__row { isolation: isolate; display: flex; align-items: center; gap: 12px; padding-block: 6px; border-block-start: ${HAIR(INK, 40)}; background: ${BONE}; }
.me__link { display: grid; flex: 1; grid-template-columns: 104px minmax(0, 1fr); align-items: center; gap: 0 18px; min-inline-size: 0; text-decoration: none; }
.me__photo { grid-row: span 2; aspect-ratio: 1; ${CUTOUT} }
.me__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CLEAN} transition: transform 0.8s cubic-bezier(0.2, 0.7, 0.2, 1); }
.me__link:hover img { transform: scale(1.08); }
.me__name { align-self: end; font-family: var(--sf-font-heading); font-size: clamp(30px, 3.6vw, 58px); line-height: 1.2; transition: color 0.3s ease; }
.me__link:hover .me__name { color: var(--sf-brand); }
${AMOUNT_CSS("me__price", "clamp(27px, 2.6vw, 42px)")}
.me__price { align-self: start; color: var(--sf-brand); }
${SQUARE("me__add")}
@media (min-width: 900px) {
  .me { grid-template-columns: minmax(0, 0.8fr) minmax(0, 1fr); }
  .me--solo { grid-template-columns: minmax(0, 1fr); }
  .me__pic { aspect-ratio: auto; }
  .me__img { position: absolute; inset: 0; }
  .me__link { grid-template-columns: 148px minmax(0, 1fr) auto; gap: 0 26px; }
  .me__photo { grid-row: auto; }
  .me[dir="ltr"] .me__name { font-size: clamp(28px, 3.1vw, 50px); }
  .me__name, .me__price { align-self: center; }
}`,
    schema: {
      name: bi("صورة وقائمة أسماء", "Photo and a list of names"),
      settings: [
        ...HEAD_SETTINGS,
        photoSetting("image", "الصورة (طولية)", "Photo (tall)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(4, { source: "best-sellers" }),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** Bottles lit from behind on a dark wall, hung at different heights over a thread of light. */
export function litGallery(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="mg" dir="{{ shop.dir }}"><div class="mg__in">${HEAD("mg")}</div>
<ul class="mg__list{% if s.items.size > 1 %} mg__list--step{% endif %}" data-sf-rail>{%- for p in s.items limit: 4 -%}<li class="mg__item"${MO.item}><a class="mg__link" href="{{ p.url }}"><span class="mg__stage">${photo("(min-width: 900px) 26vw, 74vw")}</span><span class="mg__name">{{ p.title }}</span>${amount("mg__price")}</a>${buy("mg__buy")}</li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.mg { --dark: ${INK}; box-sizing: border-box; overflow: hidden; background: var(--dark); color: ${BONE}; padding-block-end: clamp(44px, 5vw, 84px); }
.mg *, .mg *::before { box-sizing: border-box; }
.mg__in { max-inline-size: 1600px; margin-inline: auto; padding: clamp(40px, 5vw, 84px) ${PAD} 10px; }
${HEAD_CSS("mg")}
.mg__list { ${RAIL} max-inline-size: 1700px; margin: 0 auto; padding: 0 ${PAD}; list-style: none; scroll-padding-inline: ${PAD}; }
.mg__list::-webkit-scrollbar { display: none; }
.mg__item { display: flex; flex: 0 0 76%; flex-direction: column; align-items: center; padding-inline: 8px; scroll-snap-align: center; text-align: center; }
.mg__link { display: grid; flex: none; align-content: start; justify-items: center; inline-size: 100%; text-decoration: none; }
.mg__stage { position: relative; isolation: isolate; display: block; inline-size: 100%; aspect-ratio: 9 / 10; background: ${GLOW("var(--dark)", "50% 50%")}; }
.mg__stage img { inline-size: 100%; block-size: 100%; padding: 8%; object-fit: contain; ${CLEAN} ${CUTOUT} transition: transform 0.9s cubic-bezier(0.2, 0.7, 0.2, 1); }
.mg__link:hover img { transform: scale(1.07); }
.mg__name { display: block; inline-size: 88%; padding-block-start: 16px; border-block-start: 1px solid; border-image: linear-gradient(90deg, transparent, ${SUN}, transparent) 1; font-family: var(--sf-font-heading); font-size: clamp(30px, 2.7vw, 44px); line-height: 1.25; }
${AMOUNT_CSS("mg__price", "clamp(50px, 4.6vw, 74px)")}
.mg__price { justify-content: center; margin-block: 8px 18px; color: ${SUN}; }
.mg__buy { display: grid; place-items: center; min-block-size: 50px; padding-inline: 26px; border: 1px solid ${mix(BONE, 60)}; font-size: 15px; text-decoration: none; transition: background 0.3s ease, color 0.3s ease; }
.mg__buy:hover { border-color: ${SUN}; background: ${SUN}; color: ${INK}; }
.mg__buy.is-sold { border-color: transparent; background: none; color: ${BONE}; }
.mg a:focus-visible { outline-color: ${SUN}; }
@media (min-width: 900px) {
  .mg__list { justify-content: center; overflow: visible; }
  .mg__list--step { padding-block-end: 90px; }
  .mg__item { flex: 1 1 0; min-inline-size: 0; max-inline-size: 460px; }
  .mg__list--step .mg__item:nth-child(2n) { position: relative; inset-block-start: 90px; }
  .mg__item { padding-inline: 0; }
}
@media (prefers-reduced-motion: reduce) { .mg__link img { transition: none; } .mg__link:hover img { transform: none; } }`,
    schema: { name: bi("زجاجات أمام المصباح", "Bottles before the lamp"), settings: [...HEAD_SETTINGS, productsSetting(4, { offset: 6 }), ...BUY_SETTINGS] },
  };
}

/** The one bright band: oud wood smoking on lamp gold, over a ruled row of its products. */
export function oudSmoke(): KitSection {
  const smoke = `<svg class="mu__smoke" viewBox="0 0 300 600" fill="none" aria-hidden="true"><path d="M150 600c-60-90 70-140 20-230S40 230 120 130 210 40 190 0" stroke="currentColor" stroke-width="26" stroke-linecap="round"/><path d="M150 600c40-110-60-150-10-250s110-120 60-210S120 60 140 0" stroke="currentColor" stroke-width="12" stroke-linecap="round"/></svg>`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="mu" dir="{{ shop.dir }}">
<div class="mu__top">${HEAD("mu")}
{%- if s.image -%}<div class="mu__pic"><div class="mu__pile" dir="ltr">${smoke}${picture("image", "mu__img", "(min-width: 900px) 56vw, 100vw", { alt: "image_alt" })}</div></div>{%- endif -%}</div>
<ul class="mu__list">{%- for p in s.items limit: 4 -%}<li class="mu__item"${MO.item}><a class="mu__link" href="{{ p.url }}"><span class="mu__photo">${photo("(min-width: 900px) 18vw, 40vw")}</span><span class="mu__text"><span class="mu__name">{{ p.title }}</span>${amount("mu__price")}</span></a>${buy("mu__add", { bare: true, icon: PLUS })}</li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.mu { position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: ${SUN}; color: ${INK}; }
.mu *, .mu::before { box-sizing: border-box; }
${BEAM("mu", "44%", "38vw", 44, "#fff")}
.mu::before { z-index: -1; }
.mu__top { position: relative; padding: clamp(36px, 4.6vw, 78px) ${PAD} 0; }
${HEAD_CSS("mu")}
.mu__head { z-index: 1; }
.mu__pile { position: relative; }
.mu__pic { position: relative; margin-inline: -10% -10%; margin-block: -40px -8px; }
.mu__img { position: relative; max-inline-size: none; inline-size: 100%; block-size: auto; filter: drop-shadow(0 34px 26px ${mix(INK, 46)}); }
.mu__smoke { position: absolute; inset-block-end: 68%; inset-inline-start: 62%; inline-size: 32%; color: #fff; opacity: 0.5; filter: blur(12px); transform-origin: 50% 100%; animation: mu-rise 9s ease-in-out infinite alternate; }
@keyframes mu-rise { from { transform: scale(0.94, 0.92) skewX(-3deg); opacity: 0.34; } to { transform: scale(1.06, 1.04) skewX(4deg); opacity: 0.6; } }
.mu__list { position: relative; display: grid; margin: 0; padding: 0 ${PAD}; list-style: none; }
.mu__item { display: flex; align-items: center; gap: 10px; padding-block: 8px; border-block-start: 1px solid ${INK}; }
.mu__link { display: grid; flex: 1; grid-template-columns: 112px minmax(0, 1fr); align-items: center; gap: 16px; min-inline-size: 0; text-decoration: none; }
.mu__photo { display: block; aspect-ratio: 1; ${CUTOUT} }
.mu__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CLEAN} transition: transform 0.8s cubic-bezier(0.2, 0.7, 0.2, 1); }
.mu__link:hover img { transform: scale(1.08); }
.mu__text { display: grid; gap: 6px; }
.mu__name { font-family: var(--sf-font-heading); font-size: clamp(28px, 2.4vw, 38px); line-height: 1.25; }
${AMOUNT_CSS("mu__price", "clamp(34px, 3.4vw, 54px)")}
${SQUARE("mu__add")}
.mu__add:hover { border-color: ${INK}; background: ${INK}; color: ${SUN}; }
@media (min-width: 900px) {
  .mu__top { min-block-size: clamp(560px, 47vw, 760px); padding-block-end: 40px; }
  .mu__head { flex-direction: column; align-items: start; justify-content: start; gap: 26px; }
  .mu__head h2 { max-inline-size: 3.200em; font-size: clamp(130px, 16.500vw, 270px); line-height: 0.98; }
  .mu[dir="ltr"] .mu__head h2 { max-inline-size: 4.400em; font-size: clamp(110px, 13vw, 216px); line-height: 0.9; }
  .mu__pic { position: absolute; inset-block-end: -10px; inset-inline-end: -2%; inline-size: 58%; margin: 0; }
  .mu__list { grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); padding: 0; border-block-start: 1px solid ${INK}; }
  .mu__item { padding: 18px 28px; border-block-start: 0; }
  .mu__item + .mu__item { border-inline-start: 1px solid ${INK}; }
  .mu__link { grid-template-columns: min(170px, 38%) minmax(0, 1fr); }
}
@media (prefers-reduced-motion: reduce) { .mu__smoke { animation: none; } }`,
    schema: {
      name: bi("العود والدخان", "Oud and smoke"),
      settings: [
        ...HEAD_SETTINGS,
        photoSetting("image", "الصورة (بخلفية شفافة)", "Photo (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(3, { category: 3 }),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** The kit newsletter: its heading lit on the photo of the counter, the form on bone under it. */
export function counterNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl.nl--tone-page { background: ${BONE}; }
.nl.nl--banner .nl__inner { position: relative; display: block; max-inline-size: none; min-block-size: 0; padding: 0; }
.nl.nl--banner .nl__media { position: absolute; inset: 0 0 auto; block-size: clamp(400px, 43vw, 660px); aspect-ratio: auto; border-radius: 0; background: ${INK}; }
.nl.nl--banner .nl__media img { object-position: 50% 100%; }
.nl.nl--banner .nl__card { position: relative; display: block; inline-size: auto; margin: 0; padding: 0; background: none; box-shadow: none; color: ${INK}; }
.nl.nl--banner .nl__copy { display: flex; justify-content: center; gap: 6px; block-size: clamp(400px, 43vw, 660px); padding: 0 ${PAD} clamp(120px, 13vw, 210px); color: ${BONE}; }
.nl.nl--banner:not(.nl--has-media) .nl__copy { background: ${INK}; }
.nl.nl--banner .nl__title { max-inline-size: 7em; color: ${BONE}; font-size: clamp(56px, 8.4vw, 138px); font-weight: 400; line-height: 1.08; }
.nl.nl--banner .nl__line { color: ${BONE}; font-size: clamp(17px, 1.4vw, 20px); font-weight: 300; }
.nl.nl--banner .nl__form { inline-size: min(100%, 920px); margin: 0 auto; padding: clamp(28px, 3.4vw, 52px) ${PAD} clamp(34px, 3.8vw, 60px); }
@media (max-width: 899px) { .nl.nl--banner .nl__media img { object-position: 100% 100%; } .nl.nl--banner .nl__media, .nl.nl--banner .nl__copy { block-size: 600px; } .nl.nl--banner .nl__copy { justify-content: start; padding-block: 26px 0; } .nl.nl--banner .nl__title { font-size: 50px; } }`,
  };
}

/** The kit header in the dark, the store's name in lamp gold. */
export function lampHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    css: `${base.css}
.hb .hb__shell { border-block-end: ${HAIR(SUN, 34)}; }
.hb .hb__note { background: ${SUN}; color: ${INK}; font-weight: 400; }
.hb .hb__name { color: ${SUN}; font-size: clamp(36px, 3.6vw, 54px); font-weight: 400; line-height: 1.2; }
.hb .hb__link { border-radius: 0; font-weight: 300; padding-inline: 12px; }
.hb .hb__link:hover { background: none; color: ${SUN}; }
.hb .hb__icon, .hb summary { border-radius: 0; }
.hb .hb__cart { border: 1px solid ${SUN}; background: none; color: ${SUN}; }
.hb .hb__cart:hover { background: ${SUN}; color: ${INK}; }
.hb .hb__mcat { font-size: 27px; font-weight: 400; }
.hb a:focus-visible, .hb summary:focus-visible { outline-color: ${SUN}; }`,
  };
}

/** The kit footer: the store's name with the lamp behind it. */
export function lampFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb.fb { font-weight: 300; }
.fb .fb__name { color: ${SUN}; font-size: clamp(42px, 3.8vw, 58px); font-weight: 400; line-height: 1.2; }
.fb .fb__h { color: ${SUN}; font-size: 25px; font-weight: 400; }
.fb .fb__big { margin-block: 0 clamp(-90px, -5vw, -12px); background: radial-gradient(ellipse 34% 60% at 50% 50%, ${mix(SUN, 40, "#fff")}, ${SUN} 40%, ${mix("var(--sf-brand)", 80, INK)}); background-clip: text; -webkit-background-clip: text; color: transparent; font-size: clamp(150px, 34vw, 540px); font-weight: 400; line-height: 1.2; }`,
  };
}
