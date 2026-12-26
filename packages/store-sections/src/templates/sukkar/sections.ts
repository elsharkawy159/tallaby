/**
 * Sukkar's own sections: a patisserie window seen straight on. A striped
 * awning over the counter, categories on lace doilies, products under glass
 * domes on cake stands of different heights (the signature), small cakes in
 * pleated paper cases, a chocolate box with a product in every compartment,
 * and a tiered cake whose tiers are products. Every list is the store's own;
 * an empty one draws nothing. Logical CSS, no script. No React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, CUTOUT, GUTTER, linkSetting, mix, MO, moWords, PAD, photo, photoSetting, picture, PLUS,
  productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

/** The icing: a setting, because no other token is this pink. */
const ICING = { id: "icing", type: "color", label: bi("لون الكريمة", "Icing colour"), default: "#ff9fb8" };
const ICING_VAR = `style="--icing: {{ s.icing }}"`;
const CREAM = "var(--sf-shelf)";
const CHERRY = "var(--sf-brand)";
const COCOA = "var(--sf-ink)";

/** The awning's stripes, a stripe edge on the centre line; `--s` is one stripe. */
const STRIPES = `linear-gradient(90deg, ${CHERRY} 50%, ${CREAM} 0) 50% 0 / calc(var(--s) * 2) 100% repeat-x`;
/** Cuts a box's lower edge into scallops as wide as a stripe, one under each. */
const HEM = `mask: linear-gradient(#000 0 0) 50% 0 / 100% calc(100% - var(--s) / 2 + 1px) no-repeat, radial-gradient(circle closest-side, #000 97%, transparent) calc(50% + var(--s) / 2) 100% / var(--s) var(--s) repeat-x;`;
/** Piped cream along the top of a box: a strip whose lower edge hangs in scallops `size` px wide. */
const PIPED = (color: string, size: number, strip = 8) =>
  `radial-gradient(circle at 50% 0, ${color} ${size / 2 - 0.5}px, transparent ${size / 2}px) 50% ${strip}px / ${size}px ${size / 2}px repeat-x, linear-gradient(${color} 0 0) 0 0 / 100% ${strip + 1}px no-repeat`;

/** A lace doily: a scalloped disc with a ring of holes, drawn in a 200-unit box. */
const DOILY = (cls: string) => {
  const lobes = 20;
  const at = (i: number, r: number) => {
    const angle = (i * 2 * Math.PI) / lobes;
    return [100 + r * Math.sin(angle), 100 - r * Math.cos(angle)].map((n) => n.toFixed(1)).join(" ");
  };
  const steps = Array.from({ length: lobes }, (_, i) => i + 1);
  const edge = steps.map((i) => `A14 14 0 0 1 ${at(i, 87)}`).join("");
  const holes = steps.map((i) => `M${at(i + 0.5, 88)}h0`).join("");
  return `<svg class="${cls}" viewBox="0 0 200 200" aria-hidden="true"><path fill="currentColor" d="M${at(0, 87)}${edge}Z"/><path class="${cls}-holes" fill="none" stroke-width="7" stroke-linecap="round" d="${holes}"/></svg>`;
};

/** A price: the amount large, the currency small beside it. */
const amount = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const AMOUNT_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1.1; }
.${cls} b { font-family: var(--sf-font-heading); font-size: ${size}; font-weight: 700; line-height: 1.15; }
.${cls} small { font-size: 14px; font-weight: 800; }
.${cls} s { font-size: 16px; font-weight: 700; }`;

const PLUS_CSS = (cls: string) => `
.${cls} { display: grid; flex: none; place-items: center; inline-size: 48px; block-size: 48px; border-radius: 50%; background: ${CHERRY}; color: var(--sf-brand-ink); }
.${cls}:hover { background: ${COCOA}; color: var(--sf-paper); }
.${cls}.is-sold { inline-size: auto; background: none; color: inherit; font-size: 13px; font-weight: 800; }`;

const BTN_CSS = (cls: string) => `
.${cls} { display: inline-flex; align-items: center; justify-content: center; gap: 12px; min-block-size: 56px; padding-inline: 30px; border-radius: 999px; background: var(--sf-sun); color: ${COCOA}; font-size: 19px; font-weight: 800; text-decoration: none; white-space: nowrap; }
.${cls}:hover { background: #fff; }`;

const HEADING = `{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}`;
const MORE = (cls: string) => `{%- if s.button != blank and s.link != blank -%}<a class="${cls}" href="{{ s.link }}" data-setting="button">{{ s.button }}${ARROW}</a>{%- endif -%}`;
const HEAD_SETTINGS = [T("heading", "العنوان", "Heading"), T("button", "نص رابط عرض الكل", "View-all text", ["عرض الكل", "View all"]), linkSetting()];

/** The shop window: the awning, a name arched like glass lettering, and cakes standing on the counter. */
export function windowHero(): KitSection {
  const cherry = (n: number) => `{%- if s.falling -%}<img class="sh__fall sh__fall--${n}" src="{{ s.falling | image_url }}" alt="" loading="eager" decoding="async" sizes="(min-width: 900px) 9vw, 18vw">{%- endif -%}`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
<section class="sh" dir="{{ shop.dir }}" data-sf-scroll="track" ${ICING_VAR} aria-label="${tr("الرئيسية", "Hero")}">
<div class="sh__awning" aria-hidden="true"></div>
${cherry(1)}${cherry(2)}${cherry(3)}
{%- assign words = s.heading | split: " " -%}
<h1 class="{% if words.size == 3 %}is-arch{% elsif words.size > 4 %}is-long{% endif %}" data-setting="heading"${MO.head}>{%- for w in words -%}<span class="sh__w">{{ w }}</span>{% unless forloop.last %} {% endunless %}{%- endfor -%}</h1>
<div class="sh__counter">
{%- for p in s.items offset: 1 limit: 4 -%}<a class="sh__side sh__side--{{ forloop.index }}" href="{{ p.url }}"><span class="sh__photo">${photo("(min-width: 900px) 17vw, 42vw", { eager: true })}</span><span class="sh__flag"><b>{{ p.title }}</b>${amount("sh__price")}</span></a>{%- endfor -%}
<div class="sh__cake">${picture("image", "sh__img", "(min-width: 900px) 27vw, 62vw", { eager: true, alt: "image_alt" })}
{%- for p in s.items limit: 1 -%}<a class="sh__flag sh__flag--main" href="{{ p.url }}"><b>{{ p.title }}</b>${amount("sh__price")}</a>{%- endfor -%}</div>
</div>
<div class="sh__front"><div class="sh__foot">
{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="sh__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}${ARROW}</a>{%- endif -%}
</div></div></section>`,
    css: `${BASE_CSS}
.sh { --s: clamp(34px, 5vw, 80px); position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: radial-gradient(ellipse 78% 62% at 50% 82%, ${mix("var(--icing)", 16, "#fff")} 30%, transparent) var(--icing); color: ${COCOA}; }
.sh *, .sh *::before, .sh *::after { box-sizing: border-box; }
.sh__awning { position: relative; z-index: 2; margin-inline: -30%; filter: drop-shadow(0 12px 10px rgb(80 6 30 / 0.32)); }
.sh__awning::before, .sh__awning::after { content: ""; display: block; }
.sh__awning::before { block-size: calc(var(--s) * 0.86); margin-block-start: calc(var(--s) * -0.12); background: linear-gradient(rgb(60 0 20 / 0.3), transparent), ${STRIPES}; transform: perspective(420px) rotateX(-38deg); transform-origin: 50% 100%; }
.sh__awning::after { position: relative; block-size: calc(var(--s) * 0.86); background: linear-gradient(rgb(60 0 20 / 0.34), transparent 24%), ${STRIPES}; ${HEM} }
.sh h1 { position: relative; z-index: 1; display: flex; flex-wrap: wrap; justify-content: center; gap: 0 0.28em; padding-inline: ${PAD}; color: ${CHERRY}; font-weight: 700; line-height: 1.3; text-align: center; }
.sh__w { display: inline-block; }
.sh__counter { position: relative; display: flex; align-items: end; justify-content: center; }
.sh__side { display: block; text-decoration: none; }
.sh__photo { display: block; aspect-ratio: 1; ${CUTOUT} }
.sh__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; object-position: 50% 100%; filter: brightness(1.04); transition: transform 0.4s ease; transform-origin: 50% 94%; }
.sh__side:hover img { transform: scale(1.05); }
.sh__cake { position: relative; z-index: 1; flex: none; }
.sh__img { inline-size: auto; max-inline-size: none; filter: drop-shadow(0 16px 12px rgb(110 10 45 / 0.34)); }
.sh__flag { display: grid; justify-items: start; padding: 8px 16px; border-radius: 14px; background: ${CREAM}; color: ${COCOA}; text-decoration: none; box-shadow: 0 8px 14px rgb(90 6 34 / 0.2); }
.sh__flag > b { font-size: 16px; font-weight: 800; line-height: 1.3; }
${AMOUNT_CSS("sh__price", "clamp(24px, 2.1vw, 32px)")}
.sh__price { color: ${CHERRY}; }
.sh__flag--main { position: absolute; z-index: 2; inset-block-start: 20%; inset-inline-end: -36%; background: var(--sf-sun); transform: rotate(4deg); }
[dir="rtl"] .sh__flag--main { transform: rotate(-4deg); }
.sh__flag--main .sh__price { color: ${COCOA}; }
.sh__flag--main .sh__price b { font-size: clamp(34px, 3.3vw, 52px); }
.sh__flag--main:hover { background: #fff; }
.sh__front { position: relative; padding: 46px ${PAD} 22px; background: ${PIPED(CREAM, 36, 20)}, ${CHERRY}; color: var(--sf-brand-ink); box-shadow: 0 -10px 22px rgb(110 10 45 / 0.2); }
.sh__foot { display: flex; align-items: center; justify-content: center; gap: 14px 36px; max-inline-size: var(--sf-max-width); margin-inline: auto; }
.sh__foot p { font-size: clamp(18px, 1.55vw, 23px); font-weight: 700; }
${BTN_CSS("sh__btn")}
.sh__btn { min-block-size: 62px; padding-inline: 38px; font-size: 21px; }
.sh__fall { position: absolute; z-index: 3; inline-size: clamp(54px, 7.4vw, 118px); block-size: auto; transform: translateY(calc(var(--sf-progress, 0.5) * var(--drop))) rotate(calc((var(--sf-progress, 0.5) - 0.5) * var(--spin))); filter: drop-shadow(0 10px 8px rgb(110 10 45 / 0.28)); }
.sh__fall--1 { --drop: 420px; --spin: 120deg; inset-block-start: 8%; inset-inline-start: -1.6%; }
.sh__fall--2 { --drop: 340px; --spin: -90deg; inset-block-start: 12%; inset-inline-end: 0.6%; inline-size: clamp(44px, 5.6vw, 88px); }
.sh__fall--3 { --drop: 620px; --spin: -160deg; inset-block-start: 24.5%; inset-inline-start: 21%; inline-size: clamp(38px, 4.2vw, 66px); }
${ARROW_CSS}
@media (prefers-reduced-motion: reduce) { .sh__fall { transform: translateY(calc(var(--drop) * 0.34)); } }
@media (max-width: 899px) {
  .sh h1 { margin-block-start: 8px; font-size: clamp(47px, 13.6vw, 104px); line-height: 1.24; }
  .sh[dir="ltr"] h1.is-arch .sh__w:first-child { flex-basis: 100%; }
  .sh h1.is-long { font-size: clamp(38px, 10.5vw, 84px); }
  .sh__img { block-size: clamp(330px, 88vw, 560px); }
  .sh__side { position: absolute; inset-block-end: -3%; inline-size: 43%; }
  .sh__side--1 { inset-inline-start: -12%; }
  .sh__side--2 { inset-inline-end: -12%; }
  .sh__side--3, .sh__side--4, .sh__side .sh__flag { display: none; }
  .sh__flag--main { inset-block-start: 14%; inset-inline-end: -30%; padding: 6px 12px; }
  .sh__foot { flex-direction: column; }
  .sh__foot p { display: none; }
  .sh__btn { inline-size: 100%; }
  .sh__fall--3 { display: none; }
}
@media (min-width: 900px) {
  .sh h1 { margin-block-start: clamp(6px, 1.2vw, 20px); font-size: clamp(62px, 7.5vw, 136px); line-height: 1.16; }
  .sh h1.is-long { font-size: clamp(50px, 5.6vw, 92px); }
  .sh h1.is-arch { --way: -1; flex-wrap: nowrap; gap: 0 0.3em; margin-block-end: -0.12em; }
  .sh[dir="rtl"] h1.is-arch { --way: 1; }
  .sh h1.is-arch .sh__w:first-child { transform: translateY(0.26em) rotate(calc(var(--way) * 7deg)); }
  .sh h1.is-arch .sh__w:last-child { transform: translateY(0.26em) rotate(calc(var(--way) * -7deg)); }
  .sh__img { block-size: clamp(380px, 30.6vw, 560px); }
  .sh__side { position: relative; flex: 0 1 clamp(150px, 17.4vw, 290px); margin-block-end: -12px; }
  .sh__side--1 { order: -1; }
  .sh__side--2 { order: 1; }
  .sh__side--3 { order: -2; }
  .sh__side--4 { order: 2; }
  .sh__side--1, .sh__side--2 { flex-basis: clamp(170px, 20vw, 330px); }
  .sh__side .sh__flag { position: absolute; inset-block-end: 100%; inset-inline-start: 50%; inline-size: max-content; max-inline-size: 13em; margin-block-end: -4px; }
}`,
    schema: {
      name: bi("هيرو واجهة الحلواني", "Hero, patisserie window"),
      settings: [
        T("heading", "العنوان (ثلاث كلمات تظهر كقوس)", "Heading (three words make an arch)", ["كيك وكريمة وشوكولاتة", "Cakes and cream"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "صورة الكيكة (بخلفية شفافة)", "Cake photo (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        photoSetting("falling", "صورة تتساقط مع التمرير", "Photo that falls with scroll"),
        productsSetting(5, { source: "featured", label: ["منتجات الواجهة", "Window products"] }),
        ICING,
      ],
    },
  };
}

/** Categories as big lace doilies, one up and one down. */
export function doilies(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="sd" dir="{{ shop.dir }}" ${ICING_VAR}>${HEADING}
<ul class="sd__list">{%- for c in s.categories -%}<li class="sd__item"${MO.item}><a href="{{ c.url }}">${DOILY("sd__lace")}<span class="sd__in"><span class="sd__photo">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 15vw, 34vw">{%- endif -%}</span><b>{{ c.title }}</b></span></a></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.sd { box-sizing: border-box; overflow: hidden; background: var(--sf-paper); color: ${COCOA}; padding-block: clamp(30px, 3.6vw, 60px) clamp(34px, 4vw, 64px); }
.sd * { box-sizing: border-box; }
.sd h2 { margin-block-end: clamp(10px, 1.2vw, 20px); padding-inline: ${PAD}; color: ${CHERRY}; font-size: clamp(40px, 5.8vw, 96px); font-weight: 700; line-height: 1.35; text-align: center; }
.sd__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); max-inline-size: 1560px; margin: 0 auto; padding: 0 10px; list-style: none; }
.sd__item { color: #fff; }
.sd__item:nth-child(3n + 2) { color: var(--sf-sun); }
.sd__item:nth-child(3n) { color: var(--icing); }
.sd__item a { position: relative; display: grid; aspect-ratio: 1; color: inherit; text-decoration: none; filter: drop-shadow(0 10px 12px rgb(110 10 45 / 0.16)); }
.sd__lace { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; transition: transform 0.8s ease; }
.sd__item a:hover .sd__lace { transform: rotate(18deg); }
.sd__lace-holes { stroke: var(--sf-paper); }
.sd__in { position: absolute; inset: 14.5%; display: flex; flex-direction: column; align-items: center; border-radius: 50%; background: #fff; color: ${COCOA}; }
.sd__photo { display: block; inline-size: 60%; aspect-ratio: 1; margin-block-start: 4%; ${CUTOUT} }
.sd__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; }
.sd__in b { max-inline-size: 90%; font-family: var(--sf-font-heading); font-size: clamp(15px, 1.4vw, 24px); font-weight: 700; line-height: 1.2; text-align: center; }
.sd a:focus-visible { border-radius: 50%; outline-offset: -6px; }
@media (max-width: 899px) {
  .sd__list { padding-block-end: 8vw; }
  .sd__item { margin-block-end: -3%; }
  .sd__item:nth-child(2n) { transform: translateY(16%); }
  .sd__item:only-child { grid-column: 1 / -1; }
}
@media (min-width: 600px) and (max-width: 899px) { .sd__list { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (min-width: 900px) {
  .sd__list { display: flex; justify-content: center; padding-block-end: 5.4vw; }
  .sd__item { flex: 0 1 clamp(200px, 20.5vw, 330px); min-inline-size: 0; margin-inline: -1.55vw; }
  .sd__item:nth-child(2n) { transform: translateY(5.4vw); }
}`,
    schema: { name: bi("أقسام على مفارش الدانتيل", "Categories on doilies"), settings: [T("heading", "العنوان", "Heading"), categoriesSetting(6), ICING] },
  };
}

/** The stands (the signature): each product under a glass dome, on a cake stand of its own height, a place card on the counter below. */
export function cakeStands(): KitSection {
  const steel = `linear-gradient(90deg, ${mix(CHERRY, 26, "#fff")}, #fff 40%, ${mix(CHERRY, 30, "#fff")})`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="ss" dir="{{ shop.dir }}" ${ICING_VAR}><div class="ss__head">${HEADING}${MORE("ss__all")}</div>
<ul class="ss__list" data-sf-rail>{%- for p in s.items -%}<li class="ss__item">
<a class="ss__stand" href="{{ p.url }}" tabindex="-1" aria-hidden="true"><span class="ss__dome">${photo("(min-width: 900px) 17vw, 60vw")}</span><span class="ss__plate"></span><span class="ss__stem"></span></a>
<div class="ss__card"><a class="ss__name" href="{{ p.url }}">{{ p.title }}</a><span class="ss__row">${amount("ss__price")}${buy("ss__add", { bare: true, icon: PLUS })}</span></div></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.ss { --h: clamp(424px, 30vw, 480px); box-sizing: border-box; overflow: hidden; background: radial-gradient(ellipse 60% 60% at 50% 60%, ${mix(CHERRY, 78, "#ff5d86")}, transparent) ${CHERRY}; color: var(--sf-brand-ink); padding-block-start: clamp(32px, 3.8vw, 62px); }
.ss *, .ss *::before, .ss *::after { box-sizing: border-box; }
.ss__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 28px; max-inline-size: var(--sf-max-width); margin: 0 auto clamp(10px, 1vw, 16px); padding-inline: ${PAD}; }
.ss h2 { color: var(--icing); font-size: clamp(42px, 6.6vw, 110px); font-weight: 700; line-height: 1.32; }
${BTN_CSS("ss__all")}
.ss__list { ${RAIL} gap: clamp(14px, 1.7vw, 28px); margin: 0; padding: 0 ${GUTTER} clamp(30px, 3.4vw, 52px); list-style: none; scroll-padding-inline: ${PAD}; background: linear-gradient(rgb(60 0 20 / 0.24), transparent) 0 calc(var(--h) + 14px) / 100% 14px no-repeat, linear-gradient(transparent calc(var(--h) - 8px), #fff 0 calc(var(--h) + 14px), ${CREAM} 0); }
.ss__list::-webkit-scrollbar { display: none; }
.ss__item { --stem: 66px; flex: 0 0 min(66%, 268px); min-inline-size: 0; scroll-snap-align: start; }
.ss__item:nth-child(5n + 2) { --stem: 18px; }
.ss__item:nth-child(5n + 3) { --stem: 112px; }
.ss__item:nth-child(5n + 4) { --stem: 40px; }
.ss__item:nth-child(5n) { --stem: 88px; }
.ss__stand { display: flex; flex-direction: column; align-items: center; justify-content: end; block-size: var(--h); }
.ss__stand::before { content: ""; inline-size: 24px; block-size: 24px; margin-block-end: -4px; border-radius: 50%; background: radial-gradient(circle at 34% 30%, #fff, ${mix(CHERRY, 24, "#fff")}); }
.ss__dome { position: relative; display: block; overflow: hidden; inline-size: 94%; aspect-ratio: 1 / 1.06; border-radius: 48% 48% 0 0 / 46% 46% 0 0; background: #fff; }
.ss__dome::after { content: ""; position: absolute; inset: 0; border-radius: inherit; background: radial-gradient(ellipse 10% 24% at 20% 34%, rgb(255 255 255 / 0.95), transparent); box-shadow: inset 0 0 26px ${mix(CHERRY, 26)}, inset 0 0 0 4px rgb(255 255 255 / 0.9); }
.ss__dome img { position: absolute; inset-block-end: -3%; inset-inline: 2%; inline-size: 96%; aspect-ratio: 1; object-fit: contain; transition: transform 0.45s ease; transform-origin: 50% 92%; }
.ss__item:hover .ss__dome img { transform: scale(1.06); }
.ss__plate { position: relative; z-index: 1; flex: none; inline-size: 106%; block-size: 30px; border-radius: 8px 8px 0 0; background: ${PIPED(CREAM, 22, 18)}; filter: drop-shadow(0 6px 5px rgb(50 0 18 / 0.34)); }
.ss__item:nth-child(2n) .ss__plate { background: ${PIPED("var(--sf-sun)", 22, 18)}; }
.ss__stem { position: relative; flex: none; inline-size: 30px; block-size: var(--stem); margin-block-start: -12px; background: ${steel}; }
.ss__stem::after { content: ""; position: absolute; inset-block-end: -4px; inset-inline: -44px; block-size: 18px; border-radius: 50% 50% 6px 6px / 100% 100% 6px 6px; background: ${steel}; }
.ss__card { position: relative; margin-block-start: 26px; padding: 14px 18px 12px; border-radius: 18px; background: #fff; color: ${COCOA}; box-shadow: 0 10px 18px -6px rgb(90 6 34 / 0.24); }
.ss__name { display: flex; align-items: center; min-block-size: 44px; font-size: clamp(18px, 1.4vw, 21px); font-weight: 800; line-height: 1.3; text-decoration: none; }
.ss__name:hover { color: ${CHERRY}; }
.ss__row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
${AMOUNT_CSS("ss__price", "clamp(34px, 2.9vw, 46px)")}
.ss__price { color: ${CHERRY}; }
${PLUS_CSS("ss__add")}
${ARROW_CSS}
@media (min-width: 900px) { .ss__list { justify-content: center; } .ss__item { flex: 1 1 0; max-inline-size: 330px; } .ss__plate { inline-size: 100%; } }`,
    schema: { name: bi("حوامل الكيك", "Cake stands"), settings: [...HEAD_SETTINGS, productsSetting(5), ...BUY_SETTINGS, ICING] },
  };
}

/** Small cakes, each in a pleated paper case, beside one huge cupcake. */
export function paperCases(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="sp" dir="{{ shop.dir }}"><div class="sp__in">
<div class="sp__big">${picture("image", "sp__img", "(min-width: 900px) 34vw, 60vw", { alt: "image_alt" })}</div>
<div class="sp__head">${HEADING}${MORE("sp__all")}</div>
<ul class="sp__list">{%- for p in s.items -%}<li class="sp__item"${MO.item}><a class="sp__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 16vw, 44vw")}</a>
<div class="sp__case"><a class="sp__name" href="{{ p.url }}">{{ p.title }}</a>${amount("sp__price")}${buy("sp__add", { bare: true, icon: PLUS })}</div></li>{%- endfor -%}</ul>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.sp { isolation: isolate; box-sizing: border-box; overflow: hidden; background: radial-gradient(ellipse 70% 60% at 50% 72%, ${mix("var(--sf-sun)", 30, "#fff")}, transparent) var(--sf-sun); color: ${COCOA}; }
.sp *, .sp *::before { box-sizing: border-box; }
.sp__in { max-inline-size: var(--sf-max-width); margin-inline: auto; padding: clamp(30px, 3.6vw, 58px) ${PAD} clamp(34px, 4vw, 64px); }
.sp__head { display: flex; flex-direction: column; align-items: start; gap: 14px; }
.sp h2 { font-size: clamp(42px, 5.7vw, 98px); font-weight: 700; line-height: 1.3; }
.sp__all { display: inline-flex; flex: none; white-space: nowrap; align-items: center; gap: 12px; min-block-size: 54px; padding-inline: 28px; border-radius: 999px; background: ${COCOA}; color: var(--sf-paper); font-size: 18px; font-weight: 800; text-decoration: none; }
.sp__all:hover { background: ${CHERRY}; color: var(--sf-brand-ink); }
.sp__img { filter: drop-shadow(0 22px 18px rgb(58 18 32 / 0.3)); }
.sp__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px 12px; margin: 0; padding: 0; list-style: none; }
.sp__item { display: flex; flex-direction: column; min-inline-size: 0; }
.sp__photo { display: block; inline-size: 92%; aspect-ratio: 1; margin: 0 auto -13%; ${CUTOUT} }
.sp__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; object-position: 50% 100%; filter: brightness(1.04); transition: transform 0.4s ease; transform-origin: 50% 90%; }
.sp__item:hover img { transform: translateY(-5%); }
.sp__case { position: relative; display: flex; flex: 1; flex-direction: column; align-items: center; gap: 4px; padding: 34px 13% 18px; background: ${PIPED("#fff", 26, 6)}, repeating-linear-gradient(90deg, transparent 0 11px, rgb(60 0 20 / 0.2) 11px 22px) 50% 0, ${CHERRY}; color: var(--sf-brand-ink); clip-path: polygon(0 0, 100% 0, 90% 100%, 10% 100%); text-align: center; }
.sp__name { display: flex; flex: 1; align-items: center; min-block-size: 50px; font-size: clamp(17px, 1.4vw, 21px); font-weight: 800; line-height: 1.25; text-decoration: none; }
.sp__name:hover { text-decoration: underline; }
${AMOUNT_CSS("sp__price", "clamp(32px, 2.9vw, 46px)")}
.sp__price { justify-content: center; }
${PLUS_CSS("sp__add")}
.sp__add { background: var(--sf-sun); color: ${COCOA}; }
.sp a:focus-visible { outline-color: currentColor; }
${ARROW_CSS}
@media (min-width: 600px) { .sp__list { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
@media (max-width: 899px) {
  .sp__in { position: relative; }
  .sp__big { position: absolute; z-index: -1; inset-block-start: 14px; inset-inline-end: -16%; inline-size: min(58%, 250px); }
  .sp__head { inline-size: 58%; min-block-size: 350px; justify-content: center; }
}
@media (min-width: 900px) {
  .sp__in { display: grid; grid-template-columns: minmax(0, 1fr) clamp(300px, 33vw, 500px); grid-template-rows: auto 1fr; gap: clamp(14px, 1.6vw, 26px) clamp(20px, 2.6vw, 44px); }
  .sp__head { flex-direction: row; align-items: center; justify-content: space-between; }
  .sp__big { grid-area: 1 / 2 / 3 / 3; display: grid; align-items: end; margin-block: -30px -90px; }
  .sp__img { inline-size: 100%; block-size: auto; }
  .sp__list { grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); align-items: stretch; }
  .sp__item { max-inline-size: 300px; }
}`,
    schema: {
      name: bi("كب كيك في ورق مطوي", "Paper cases"),
      settings: [...HEAD_SETTINGS, photoSetting("image", "صورة كبيرة (بخلفية شفافة)", "Large photo (transparent background)"), T("image_alt", "وصف الصورة", "Photo description"), productsSetting(4, { category: 2 }), ...BUY_SETTINGS],
    },
  };
}

/** The chocolate box: a product in every compartment, its lid beside them. */
export function chocolateBox(): KitSection {
  const dots = `radial-gradient(circle, ${mix("#fff", 44)} 3px, transparent 3.6px)`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="sb" dir="{{ shop.dir }}" ${ICING_VAR}><div class="sb__in"><ul class="sb__box">
{%- for p in s.items -%}{%- if forloop.first and s.heading != blank -%}<li class="sb__lid">${HEADING}${MORE("sb__all")}</li>{%- endif -%}
<li class="sb__cell"><a class="sb__link" href="{{ p.url }}"><span class="sb__cup">${DOILY("sb__paper")}<span class="sb__photo">${photo("(min-width: 900px) 14vw, 36vw")}</span></span><span class="sb__name">{{ p.title }}</span></a><span class="sb__row">${amount("sb__price")}${buy("sb__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}
</ul></div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.sb { --deep: ${mix(COCOA, 72, "#000")}; box-sizing: border-box; background: ${COCOA}; color: ${CREAM}; }
.sb *, .sb *::before { box-sizing: border-box; }
.sb__in { max-inline-size: 1560px; margin-inline: auto; padding: clamp(18px, 3.2vw, 52px) clamp(10px, 3.2vw, 52px); }
.sb__box { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(8px, 0.9vw, 14px); margin: 0; padding: clamp(8px, 1vw, 16px); border-radius: clamp(26px, 3vw, 44px); background: ${mix(CHERRY, 34, COCOA)}; list-style: none; box-shadow: inset 0 0 0 3px ${mix("var(--icing)", 60)}; }
.sb__lid { grid-column: 1 / -1; display: flex; flex-direction: column; align-items: start; justify-content: center; gap: 16px; padding: 26px 22px; border-radius: clamp(20px, 2.2vw, 32px); background: ${dots} 0 0 / 34px 34px, ${dots} 17px 17px / 34px 34px, var(--icing); color: ${COCOA}; }
.sb h2 { color: ${mix(CHERRY, 82, "#000")}; font-size: clamp(56px, 6vw, 98px); font-weight: 700; line-height: 1.18; }
${BTN_CSS("sb__all")}
.sb__all { background: ${COCOA}; color: ${CREAM}; }
.sb__all:hover { color: ${COCOA}; }
.sb__cell { display: flex; flex-direction: column; min-inline-size: 0; padding: 12px clamp(10px, 1.1vw, 18px) 14px; border-radius: clamp(18px, 2vw, 28px); background: linear-gradient(var(--deep), ${mix(COCOA, 90, "#000")}); box-shadow: inset 0 14px 18px rgb(0 0 0 / 0.42), inset 0 -2px 0 rgb(255 255 255 / 0.1); }
.sb__link { display: flex; flex: 1; flex-direction: column; text-decoration: none; }
.sb__cup { position: relative; display: block; inline-size: min(100%, 230px); aspect-ratio: 1; margin-inline: auto; color: ${mix("var(--icing)", 30, "#fff")}; }
.sb__cell:nth-child(3n) .sb__cup { color: var(--sf-sun); }
.sb__cell:nth-child(3n + 1) .sb__cup { color: var(--icing); }
.sb__paper { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; transition: transform 0.7s ease; }
.sb__link:hover .sb__paper { transform: rotate(18deg); }
.sb__paper-holes { stroke: var(--deep); }
.sb__photo { position: absolute; overflow: hidden; inset: 14%; border-radius: 50%; background: #fff; }
.sb__photo img { inline-size: 100%; block-size: 100%; padding: 5%; object-fit: contain; }
.sb__name { display: flex; flex: 1; align-items: center; justify-content: center; min-block-size: 52px; font-size: clamp(17px, 1.4vw, 21px); font-weight: 800; line-height: 1.3; text-align: center; }
.sb__row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
${AMOUNT_CSS("sb__price", "clamp(28px, 2.5vw, 40px)")}
.sb__price { color: var(--sf-sun); }
${PLUS_CSS("sb__add")}
.sb__add { background: ${CREAM}; color: ${CHERRY}; }
.sb a:focus-visible { outline-color: currentColor; }
${ARROW_CSS}
@media (min-width: 600px) { .sb__box { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
@media (min-width: 900px) {
  .sb__box { grid-template-columns: repeat(5, minmax(0, 1fr)); }
  .sb__lid { grid-column: span 2; padding: clamp(24px, 3vw, 52px); }
}`,
    schema: { name: bi("علبة الشوكولاتة", "Chocolate box"), settings: [...HEAD_SETTINGS, productsSetting(8, { source: "best-sellers" }), ...BUY_SETTINGS, ICING] },
  };
}

/** A tiered cake whose tiers are products, a cherry on top, on a stand of its own. */
export function tierCake(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="st" dir="{{ shop.dir }}" ${ICING_VAR}><div class="st__in">
<div class="st__side">${HEADING}${MORE("st__all")}
{%- if s.image -%}<div class="st__frame">${picture("image", "st__img", "(min-width: 900px) 38vw, 92vw", { alt: "image_alt" })}</div>{%- endif -%}</div>
<div class="st__cake">${picture("topper", "st__cherry", "150px")}
<ol class="st__tiers">{%- for p in s.items limit: 5 -%}<li class="st__tier"${MO.item}><a class="st__link" href="{{ p.url }}"><span class="st__photo">${photo("120px")}</span><span class="st__words"><b class="st__name">{{ p.title }}</b>${amount("st__price")}</span></a>${buy("st__add", { bare: true, icon: PLUS })}</li>{%- endfor -%}</ol>
<span class="st__plate" aria-hidden="true"></span></div>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.st { box-sizing: border-box; overflow: hidden; background: var(--sf-paper); color: ${COCOA}; }
.st *, .st *::before, .st *::after { box-sizing: border-box; }
.st__in { display: grid; gap: 22px; max-inline-size: var(--sf-max-width); margin-inline: auto; padding: clamp(32px, 4vw, 66px) ${PAD} 0; }
.st__side { display: flex; flex-direction: column; align-items: start; gap: 16px; }
.st h2 { color: ${CHERRY}; font-size: clamp(46px, 5.4vw, 92px); font-weight: 700; line-height: 1.26; }
${BTN_CSS("st__all")}
.st__all { background: ${CHERRY}; color: var(--sf-brand-ink); }
.st__all:hover { background: ${COCOA}; }
.st__img { inline-size: 100%; block-size: 100%; object-fit: cover; object-position: 50% 62%; }
.st__cake { display: flex; flex-direction: column; align-items: center; }
.st__cherry { position: relative; z-index: 2; inline-size: clamp(84px, 8.6vw, 136px); block-size: auto; margin-block-end: -16px; filter: drop-shadow(0 8px 5px rgb(58 18 32 / 0.3)); }
.st__tiers { display: flex; flex-direction: column; align-items: center; inline-size: 100%; margin: 0; padding: 0; list-style: none; }
.st__tier { --c: var(--icing); --drip: ${CHERRY}; display: flex; align-items: center; gap: 8px; inline-size: 100%; min-block-size: 116px; padding: 26px 14px 12px; border-radius: 22px 22px 8px 8px; background: ${PIPED("var(--drip)", 30, 5)}, linear-gradient(90deg, rgb(80 6 30 / 0.12), transparent 12% 88%, rgb(80 6 30 / 0.12)), var(--c); }
.st__tier:nth-child(3n + 2) { --c: ${CREAM}; --drip: var(--icing); }
.st__tier:nth-child(3n) { --c: var(--sf-sun); --drip: ${COCOA}; }
.st__tier:nth-child(1) { inline-size: 74%; }
.st__tier:nth-child(2) { inline-size: 81%; }
.st__tier:nth-child(3) { inline-size: 88%; }
.st__tier:nth-child(4) { inline-size: 94%; }
.st__link { display: flex; flex: 1; align-items: center; gap: 12px; min-inline-size: 0; text-decoration: none; }
.st__photo { display: block; flex: none; overflow: hidden; inline-size: 66px; aspect-ratio: 1; border-radius: 50%; background: #fff; }
.st__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.35s ease; }
.st__link:hover img { transform: scale(1.12); }
.st__words { display: flex; flex: 1; flex-direction: column; min-inline-size: 0; }
.st__name { font-size: clamp(18px, 1.7vw, 25px); font-weight: 800; line-height: 1.25; }
${AMOUNT_CSS("st__price", "clamp(28px, 3vw, 48px)")}
.st__price { flex: none; }
${PLUS_CSS("st__add")}
.st__plate { display: block; inline-size: calc(100% + 24px); block-size: 36px; border-radius: 10px 10px 0 0; background: ${PIPED("#fff", 26, 20)}; filter: drop-shadow(0 6px 6px rgb(90 6 34 / 0.2)); }
.st__cake::after { content: ""; inline-size: 120px; block-size: clamp(30px, 3.4vw, 54px); background: linear-gradient(90deg, ${mix(CHERRY, 14, "#fff")}, #fff 40%, ${mix(CHERRY, 20, "#fff")}); clip-path: polygon(36% 0, 64% 0, 64% 55%, 100% 100%, 0 100%, 36% 55%); }
${ARROW_CSS}
@media (max-width: 899px) { .st__side { align-items: center; } .st h2 { text-align: center; } .st__frame { display: none; } }
@media (min-width: 900px) {
  .st__in { grid-template-columns: minmax(0, 1fr) minmax(0, 1.28fr); gap: clamp(28px, 4.4vw, 76px); align-items: end; }
  .st__side { block-size: 100%; }
  .st__frame { position: relative; flex: 1; inline-size: 100%; min-block-size: 300px; margin-block-start: 8px; }
  .st__img { position: absolute; inset: 0; border-radius: 300px 300px 0 0; }
  .st__tier { min-block-size: 124px; padding: 28px 26px 14px; }
  .st__tier:nth-child(1) { inline-size: 64%; }
  .st__tier:nth-child(2) { inline-size: 73%; }
  .st__tier:nth-child(3) { inline-size: 82%; }
  .st__tier:nth-child(4) { inline-size: 91%; }
  .st__photo { inline-size: 80px; }
  .st__price { flex-wrap: nowrap; }
  .st__words { flex-direction: row; align-items: center; justify-content: space-between; gap: 14px; padding-inline-end: 10px; }
  .st__add { inline-size: 54px; block-size: 54px; }
}`,
    schema: {
      name: bi("كيكة من طوابق المنتجات", "Tiered product cake"),
      settings: [
        ...HEAD_SETTINGS, photoSetting("image", "صورة جانبية", "Side photo"), T("image_alt", "وصف الصورة", "Photo description"),
        photoSetting("topper", "صورة أعلى الكيكة (بخلفية شفافة)", "Photo on top (transparent background)"), productsSetting(5, { category: 6 }), ...BUY_SETTINGS, ICING,
      ],
    },
  };
}

/** The kit newsletter: chocolate on one side, the words on whipped cream, piped icing over both. */
export function creamNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl.nl--tone-page { position: relative; background: ${CREAM}; }
.nl.nl--photo .nl__inner { max-inline-size: none; gap: 0; padding: 0; }
.nl .nl__media { border-radius: 0; }
.nl.nl--photo .nl__card { gap: 22px; padding: clamp(50px, 5.4vw, 92px) ${PAD} clamp(44px, 5vw, 84px); }
.nl .nl__title { color: ${CHERRY}; font-size: clamp(48px, 6.4vw, 108px); font-weight: 700; line-height: 1.26; }
.nl .nl__line { color: var(--sf-ink); font-size: clamp(18px, 1.5vw, 22px); font-weight: 700; }
.nl .nl__form { inline-size: min(100%, 36rem); padding: 22px; border-radius: var(--sf-radius); background: #fff; }
.nl.nl--tone-page::before { content: ""; position: absolute; z-index: 1; inset-inline: 0; inset-block-start: 0; block-size: 40px; background: ${PIPED(ICING.default, 36, 14)}; }`,
  };
}

/** The kit header as the shop's fascia: cream, the name and the line over it in cherry. */
export function fasciaHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    css: `${base.css}
.hb .hb__note { background: ${CHERRY}; color: var(--sf-brand-ink); }
.hb .hb__name { color: ${CHERRY}; font-size: clamp(28px, 3vw, 46px); font-weight: 700; line-height: 1.35; }
.hb .hb__cart { background: ${CHERRY}; color: var(--sf-brand-ink); }
.hb .hb__link:hover { background: var(--sf-sun); }`,
  };
}

/** The kit footer in icing pink under the awning, the store's name in cherry. */
export function awningFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb.fb::before { --s: clamp(34px, 5vw, 80px); content: ""; display: block; block-size: calc(var(--s) * 1.3); background: linear-gradient(rgb(60 0 20 / 0.2), transparent 40%), ${STRIPES}; ${HEM} }
.fb.fb--shelf { --fb-bg: ${ICING.default}; }
.fb .fb__in { padding-block-start: clamp(28px, 3vw, 48px); }
.fb .fb__name { color: ${CHERRY}; font-weight: 700; }
.fb .fb__big { color: ${CHERRY}; font-size: clamp(60px, 20vw, 320px); font-weight: 700; line-height: 1.6; }`,
  };
}
