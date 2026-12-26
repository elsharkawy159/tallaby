/**
 * Zirr's own sections: a tailor's cutting table. The hero is one shirt as wide
 * as the page, its placket the axis the heading is split by and its last
 * button the way into the shop; the products are folded into a pile whose
 * cloth is each product's own photo (the signature), laid out as an outfit on
 * pattern paper, pinned to the cutting mat and lined up on the tape measure.
 * Every add button is a button sewn on with a cross of thread, which reads as
 * a plus. White packshots are multiplied onto light ground only. Every list is
 * the store's own; an empty one draws nothing. Logical CSS, no script. No
 * React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, CUTOUT, GUTTER, linkSetting, mix, MO, moWords, PAD, photo, photoSetting, picture,
  productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

const INK = "var(--sf-ink)";
const PAGE = "var(--sf-paper)";
const SKY = "var(--sf-shelf)";
const CHALK = "var(--sf-sun)";
const HIDE = "var(--sf-brand)";
const ON_HIDE = "var(--sf-brand-ink)";
const SHADE = "#0b1220";

/** The table's colours beside the theme's own. */
const COLOR = {
  kraft: { id: "kraft", type: "color", label: bi("لون ورق الباترون", "Pattern paper"), default: "#ead8b0" },
  mat: { id: "mat", type: "color", label: bi("لون لوح القص", "Cutting mat"), default: "#17483c" },
};
const vars = (id: keyof typeof COLOR) => `style="--${id}: {{ s.${id} }}"`;

/** What every section starts with; `--flip` is 1 in English and -1 in Arabic. */
const ROOT = (cls: string) => `${BASE_CSS}
.${cls} { --flip: 1; position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; color: ${INK}; }
.${cls}[dir="rtl"] { --flip: -1; }
.${cls} *, .${cls} *::before, .${cls} *::after { box-sizing: border-box; }
.${cls} ul { margin: 0; padding: 0; list-style: none; }
.${cls} a { text-decoration: none; }
.${cls} a:focus-visible { outline: 3px solid currentColor; outline-offset: 3px; }`;

/** A button's four holes, sewn on with a cross of thread. */
const SEWN = `<svg class="sewn" viewBox="0 0 24 24" aria-hidden="true"><g fill="${SHADE}" fill-opacity="0.62"><circle cx="12" cy="4.6" r="3"/><circle cx="19.4" cy="12" r="3"/><circle cx="12" cy="19.4" r="3"/><circle cx="4.6" cy="12" r="3"/></g><path d="M12 4.6v14.8M4.6 12h14.8" fill="none" stroke="var(--thread, currentColor)" stroke-width="2.7" stroke-linecap="round"/></svg>`;
/** The face of a round button: a raised rim around a dished middle. */
const FACE = (color: string) => `radial-gradient(circle closest-side, ${color} 0 70%, color-mix(in srgb, ${color} 72%, #000) 74%, ${color} 82%, color-mix(in srgb, ${color} 84%, #fff) 92%, color-mix(in srgb, ${color} 80%, #000) 100%)`;
const SEW_CSS = (cls: string, color = HIDE, ink = ON_HIDE, thread = CHALK) => `
.${cls} { --thread: ${thread}; display: grid; flex: none; place-items: center; min-inline-size: 52px; min-block-size: 52px; border-radius: 50%; background: ${FACE(color)}; color: ${ink}; box-shadow: 0 3px 5px ${mix(SHADE, 38)}; transition: transform 0.25s ease; }
.${cls} .sewn { inline-size: 24px; block-size: 24px; }
.${cls}:hover { transform: rotate(90deg) scale(1.06); }
.${cls}.is-sold { background: none; box-shadow: none; color: inherit; font-size: 13px; font-weight: 700; text-align: center; transform: none; }`;
const add = (cls: string) => buy(cls, { bare: true, icon: SEWN });

/** A line of stitches. */
const SEAM = (color: string, weight = 3) => `${weight}px dashed ${color}`;

/** The tape measure: a tick every centimetre, a number every ten. */
const TAPE = (cls: string) => `<div class="${cls}" dir="ltr" aria-hidden="true">{%- for i in (1..34) -%}<i>{{ i | times: 10 }}</i>{%- endfor -%}</div>`;
const TAPE_CSS = (cls: string, size = "clamp(38px, 3.6vw, 56px)") => `
.${cls} { --cm: 11px; display: flex; overflow: hidden; block-size: ${size}; background: repeating-linear-gradient(90deg, ${INK} 0 2px, transparent 2px calc(var(--cm) * 5)) 0 0 / 100% 46% no-repeat, repeating-linear-gradient(90deg, ${INK} 0 1px, transparent 1px var(--cm)) 0 0 / 100% 28% no-repeat, ${CHALK}; color: ${INK}; }
.${cls} i { flex: 0 0 calc(var(--cm) * 10); align-self: end; padding-inline-start: 6px; font-family: var(--sf-font-heading); font-size: clamp(16px, 1.6vw, 24px); font-style: normal; font-weight: 800; line-height: 1.25; }`;

/** A section's title and its stitched link. */
const HEAD = (cls: string) => `{%- if s.heading != blank -%}<div class="${cls}__head"><h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>
{%- if s.button != blank and s.link != blank -%}<a class="${cls}__all" href="{{ s.link }}" data-setting="button"><span>{{ s.button }}</span>${ARROW}</a>{%- endif -%}</div>{%- endif -%}`;
const HEAD_CSS = (cls: string, bg = HIDE, ink = ON_HIDE, hover = CHALK) => `
.${cls} h2 { color: inherit; font-size: clamp(52px, 7.9vw, 146px); font-weight: 700; line-height: 1.18; }
.${cls}[dir="ltr"] h2 { font-size: clamp(42px, 6.4vw, 118px); font-weight: 800; line-height: 1; }
.${cls}__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px 32px; }
.${cls}__all { position: relative; display: inline-flex; align-items: center; gap: 12px; min-block-size: 58px; padding-inline: 26px; border-radius: 6px; background: ${bg}; color: ${ink}; font-size: 18px; font-weight: 800; transition: background 0.2s ease, color 0.2s ease; }
.${cls}__all::before { content: ""; position: absolute; inset: 6px; border: ${SEAM(mix("currentColor", 65), 2)}; border-radius: 3px; pointer-events: none; }
.${cls}__all:hover { background: ${hover}; color: ${INK}; }
${ARROW_CSS}`;
const HEAD_SETTINGS = [T("heading", "العنوان", "Heading"), T("button", "نص رابط عرض الكل", "View-all text", ["عرض الكل", "View all"]), linkSetting()];

/** The amount in the heading's letters, its currency small beside it. */
const cost = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const COST_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 6px; line-height: 1; }
.${cls} b { font-family: var(--sf-font-heading); font-size: ${size}; font-weight: 700; line-height: 1; }
.${cls} small { font-size: 13px; font-weight: 700; }
.${cls} s { font-size: 14px; }`;
const NAME = "display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2;";

/** One shirt as wide as the page. The heading's two halves stand on both sides of the placket; the last button opens the shop. */
export function placketHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- assign words = s.heading | split: " " -%}{%- assign half = words.size | plus: 1 | divided_by: 2 -%}
{%- assign long = false -%}{%- if words.size > 4 -%}{%- assign long = true -%}{%- endif -%}{%- for w in words -%}{%- if w.size > 7 -%}{%- assign long = true -%}{%- endif -%}{%- endfor -%}
<section class="zh{% if long %} zh--long{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}">
<div class="zh__cloth">${picture("image", "zh__shirt", "(min-width: 900px) 100vw, 260vw", { eager: true, alt: "image_alt" })}</div>
<div class="zh__in">
<h1 data-setting="heading"${MO.head}><span class="zh__half">{%- for w in words limit: half -%}<span>{{ w }}</span> {% endfor -%}</span> <span class="zh__half">{%- for w in words offset: half -%}<span>{{ w }}</span> {% endfor -%}</span></h1>
<div class="zh__foot">
<div class="zh__say">{%- if s.line != blank -%}<p class="zh__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}</div>
{%- for p in s.items limit: 1 -%}<div class="zh__pocket"><a class="zh__piece" href="{{ p.url }}"><span class="zh__name">{{ p.title }}</span>${cost("zh__cost")}</a>${add("zh__add")}</div>{%- endfor -%}
</div>
{%- if s.button != blank and s.link != blank -%}<a class="zh__btn" href="{{ s.link }}">${SEWN}<span data-setting="button">{{ s.button }}</span></a>{%- endif -%}
</div>
${TAPE("zh__tape")}
</section>`,
    css: `${ROOT("zh")}
.zh { --axis: clamp(200px, 17vw, 290px); background: ${SKY}; }
.zh__cloth { position: absolute; z-index: -1; inset: 0; }
.zh__shirt { inline-size: 100%; block-size: 100%; object-fit: cover; object-position: 50% 0; }
.zh__in { position: relative; display: grid; align-content: end; gap: clamp(14px, 1.8vw, 30px); min-block-size: clamp(600px, 49vw, 900px); padding: clamp(150px, 14.6vw, 270px) ${PAD} clamp(24px, 2.6vw, 48px); }
.zh h1 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: var(--axis); padding-block-end: 0.13em; color: ${INK}; font-size: clamp(56px, 11.7vw, 224px); font-weight: 700; line-height: 1.06; overflow-wrap: normal; }
.zh[dir="ltr"] h1 { padding-block-end: 0.1em; font-size: clamp(47px, 11vw, 206px); font-weight: 800; line-height: 0.96; }
.zh--long h1, .zh--long[dir="ltr"] h1 { font-size: clamp(34px, 7.4vw, 140px); }
.zh__half { display: block; min-inline-size: 0; text-align: center; }
.zh__half > span { display: block; }
.zh__foot { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: end; column-gap: var(--axis); }
.zh__say { display: grid; align-self: center; justify-items: center; }
.zh__line { max-inline-size: 21em; font-size: clamp(16px, 1.6vw, 25px); font-weight: 700; line-height: 1.6; text-align: center; }
.zh__pocket { display: flex; align-items: center; justify-content: space-between; justify-self: center; gap: 12px; inline-size: min(100%, 430px); padding: clamp(12px, 1.5vw, 24px) clamp(12px, 1.7vw, 28px); border: ${SEAM("#fff", 2)}; border-radius: 4px 4px 26px 26px; background: ${mix("#fff", 26, SKY)}; box-shadow: 0 0 0 7px ${mix("#fff", 26, SKY)}, 0 12px 20px ${mix(INK, 34)}; }
.zh__piece { display: grid; gap: 4px; min-inline-size: 0; }
.zh__name { ${NAME} font-size: clamp(15px, 1.3vw, 20px); font-weight: 700; line-height: 1.4; }
${COST_CSS("zh__cost", "clamp(34px, 4.2vw, 70px)")}
${SEW_CSS("zh__add")}
.zh__btn { --thread: ${INK}; position: absolute; inset-block-end: clamp(14px, 1.6vw, 28px); inset-inline-start: 50%; display: grid; place-content: center; justify-items: center; gap: clamp(3px, 0.4vw, 8px); inline-size: clamp(112px, 12.4vw, 196px); aspect-ratio: 1; border-radius: 50%; background: ${FACE(CHALK)}; box-shadow: 0 10px 18px ${mix(INK, 46)}; font-size: clamp(14px, 1.35vw, 21px); font-weight: 800; line-height: 1.3; text-align: center; transform: translateX(calc(var(--flip) * -50%)); transition: transform 0.35s ease; }
.zh__btn .sewn { inline-size: clamp(30px, 3.2vw, 52px); aspect-ratio: 1; }
.zh__btn:hover { transform: translateX(calc(var(--flip) * -50%)) rotate(calc(var(--flip) * 8deg)) scale(1.05); }
.zh__btn span { max-inline-size: 6em; }
${TAPE_CSS("zh__tape")}
@media (max-width: 899px) {
  .zh { --axis: clamp(50px, 14vw, 130px); }
  .zh__in { min-block-size: 0; gap: 18px; padding: 172px 7px 26px; }
  .zh h1 { font-size: 13.6vw; }
  .zh[dir="ltr"] h1 { font-size: 12.2vw; }
  .zh--long h1, .zh--long[dir="ltr"] h1 { font-size: 9vw; }
  .zh__foot { padding-inline: 6px; }
  .zh__foot { column-gap: 128px; }
  .zh__line { font-size: 15px; line-height: 1.5; }
  .zh__pocket { flex-direction: column; gap: 8px; padding: 12px 6px; text-align: center; }
  .zh__piece { justify-items: center; }
  .zh__cost { justify-content: center; }
}`,
    schema: {
      name: bi("هيرو القميص", "Hero, one shirt"),
      settings: [
        T("heading", "العنوان", "Heading", ["ملابس رجالية جديدة", "New menswear"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "صورة قميص من أعلى وأزراره في المنتصف", "A shirt from above, its buttons in the middle"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(1, { source: "featured", label: ["منتج الجيب", "Product on the pocket"] }),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** A pinked edge, as cloth samples are cut: `n` teeth across, `m` down. */
const PINKED = (n: number, m: number, d = "9px") => {
  const far = `calc(100% - ${d})`;
  const run = (count: number, at: (pos: string, out: boolean) => string, back = false) =>
    Array.from({ length: count * 2 }, (_, i) => at(`${(((back ? count * 2 - i : i) / (count * 2)) * 100).toFixed(2)}%`, i % 2 === 1));
  return `polygon(${[
    ...run(n, (pos, out) => `${pos} ${out ? "0" : d}`),
    ...run(m, (pos, out) => `${out ? "100%" : far} ${pos}`),
    ...run(n, (pos, out) => `${pos} ${out ? "100%" : far}`, true),
    ...run(m, (pos, out) => `${out ? "0" : d} ${pos}`, true),
  ].join(", ")})`;
};

/** The categories as cloth samples with pinked edges, each with a woven label. */
export function swatchBook(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="zs" dir="{{ shop.dir }}">
{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
<ul class="zs__list">{%- for c in s.categories -%}<li${MO.item}><a class="zs__item" href="{{ c.url }}"><span class="zs__cloth">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 40vw, 92vw">{%- endif -%}</span><span class="zs__label"><b>{{ c.title }}</b>${ARROW}</span></a></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${ROOT("zs")}
.zs { padding: clamp(40px, 5vw, 92px) clamp(12px, 2.4vw, 44px) clamp(44px, 5.4vw, 100px); background: ${INK}; color: ${PAGE}; }
.zs h2 { margin-block-end: clamp(18px, 2.4vw, 44px); padding-inline: clamp(6px, 1.4vw, 24px); color: ${CHALK}; font-size: clamp(56px, 8.7vw, 164px); font-weight: 700; line-height: 1.14; }
.zs[dir="ltr"] h2 { font-size: clamp(46px, 8vw, 148px); font-weight: 800; }
.zs__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
.zs__item { position: relative; display: block; block-size: clamp(230px, 27vw, 470px); transform: rotate(var(--lean, -0.9deg)); transition: transform 0.35s ease; }
.zs__list li:nth-child(even) { --lean: 0.8deg; }
.zs__list li:nth-child(3n) { --lean: -0.4deg; }
.zs__item:hover { z-index: 2; transform: rotate(0) scale(1.02); }
.zs__cloth { position: absolute; inset: 0; overflow: hidden; background: ${SKY}; clip-path: ${PINKED(18, 14)}; }
.zs__cloth img { inline-size: 100%; block-size: 100%; object-fit: cover; transition: transform 0.6s ease; }
.zs__item:hover img { transform: scale(1.05); }
.zs__label { position: absolute; inset-block-end: clamp(20px, 2vw, 36px); inset-inline-start: clamp(18px, 2vw, 36px); display: inline-flex; align-items: center; gap: clamp(8px, 1vw, 18px); max-inline-size: calc(100% - 36px); padding: clamp(8px, 0.8vw, 14px) clamp(14px, 1.5vw, 28px); border-inline: ${SEAM(HIDE)}; background: #fff; color: ${INK}; box-shadow: 0 6px 12px ${mix(SHADE, 40)}; }
.zs__label b { min-inline-size: 0; font-family: var(--sf-font-heading); font-size: clamp(21px, 2.9vw, 52px); font-weight: 700; line-height: 1.2; }
.zs[dir="ltr"] .zs__label b { font-size: clamp(18px, 2.4vw, 42px); font-weight: 800; }
.zs__item:hover .zs__label { background: ${CHALK}; }
${ARROW_CSS}
@media (max-width: 899px) { .zs__label .arrow { display: none; } .zs__label { inset-inline-start: 14px; max-inline-size: calc(100% - 28px); } .zs__list li:first-child:nth-last-child(odd) { grid-column: 1 / -1; } }
@media (min-width: 900px) {
  .zs__list { display: flex; flex-wrap: wrap; gap: clamp(4px, 0.6vw, 10px); }
  .zs__list li { flex: 4 1 26%; }
  .zs__list li:nth-child(6n + 1), .zs__list li:nth-child(6n) { flex: 5 1 36%; }
  .zs__list li:nth-child(6n + 3), .zs__list li:nth-child(6n + 4) { flex: 3 1 22%; }
}`,
    schema: { name: bi("الأقسام عيّنات قماش", "Categories as cloth samples"), settings: [T("heading", "العنوان", "Heading"), categoriesSetting(6)] },
  };
}

/** The pile (the signature): every product a folded layer, cut from its own photo, sold from the label sewn on its edge. */
export function foldedPile(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="zp" dir="{{ shop.dir }}"><div class="zp__in">
${HEAD("zp")}
<div class="zp__side">
{%- for p in s.items limit: 1 -%}<div class="zp__top"${MO.media}><a class="zp__big" href="{{ p.url }}"><span class="zp__photo">${photo("(min-width: 900px) 42vw, 92vw")}</span></a><div class="zp__tag"><a class="zp__what" href="{{ p.url }}"><span class="zp__name">{{ p.title }}</span>${cost("zp__cost")}</a>${add("zp__add")}</div></div>{%- endfor -%}
</div>
{%- if s.items.size > 1 -%}<div class="zp__stand"><ul class="zp__pile">{%- for p in s.items offset: 1 -%}<li class="zp__fold"${MO.item}>
<span class="zp__cloth" aria-hidden="true">{%- if p.featured_image -%}<img src="{{ p.featured_image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 100vw, 200vw">{%- endif -%}</span>
<a class="zp__label" href="{{ p.url }}"><span class="zp__thumb">${photo("120px")}</span><span class="zp__name">{{ p.title }}</span>${cost("zp__price")}</a>${add("zp__sew")}</li>{%- endfor -%}</ul></div>{%- endif -%}
</div></section>
{%- endif -%}`,
    css: `${ROOT("zp")}
.zp { background: ${PAGE}; }
.zp__in { display: grid; gap: 26px; padding-block: clamp(42px, 5vw, 92px); padding-inline: clamp(14px, 3.4vw, 64px); }
${HEAD_CSS("zp")}
.zp__side { min-inline-size: 0; }
.zp__top { position: relative; }
.zp__photo { display: block; aspect-ratio: 1; }
.zp__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} transform: scale(1.1); }
.zp__tag { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 14px; margin-block-start: -6%; padding: clamp(14px, 1.5vw, 26px) clamp(16px, 1.8vw, 32px); border-radius: 6px; background: ${CHALK}; outline: ${SEAM(INK, 2)}; outline-offset: -8px; }
.zp__what { display: grid; gap: 4px; min-inline-size: 0; }
.zp__name { ${NAME} font-size: clamp(16px, 1.3vw, 21px); font-weight: 700; line-height: 1.4; }
${COST_CSS("zp__cost", "clamp(50px, 5.6vw, 98px)")}
${SEW_CSS("zp__add")}
.zp .zp__add { min-inline-size: 66px; min-block-size: 66px; }
.zp__add .sewn { inline-size: 30px; block-size: 30px; }
.zp__stand { align-self: end; min-inline-size: 0; border-block-end: clamp(10px, 1vw, 16px) solid ${INK}; }
.zp__fold { position: relative; display: flex; align-items: center; gap: 10px; block-size: clamp(98px, 8.4vw, 144px); margin-block-start: -5px; padding-inline: clamp(12px, 3vw, 52px) clamp(12px, 1.6vw, 26px); transition: transform 0.35s ease; }
.zp__fold:nth-child(3n + 1) { margin-inline: 2.4% 0; }
.zp__fold:nth-child(3n + 2) { margin-inline: 0 2%; }
.zp__fold:nth-child(4n) { margin-inline: 1.4% 3%; }
.zp__cloth { position: absolute; z-index: -1; inset: 0; overflow: hidden; border-radius: 16px 58px 50px 14px / 20px 50% 50% 18px; background: ${SKY}; box-shadow: 0 8px 12px -4px ${mix(INK, 55)}; }
.zp[dir="rtl"] .zp__cloth { border-radius: 58px 16px 14px 50px / 50% 20px 18px 50%; }
.zp__cloth img { position: absolute; inset-block-start: 50%; inset-inline-start: 50%; inline-size: 250%; max-inline-size: none; block-size: auto; transform: translate(calc(var(--flip) * -50%), -46%); }
.zp__cloth::after { content: ""; position: absolute; inset: 0; background: linear-gradient(${mix("#fff", 46)}, transparent 16%, transparent 42%, ${mix(SHADE, 30)} 50%, ${mix("#fff", 24)} 53%, transparent 66%, ${mix(SHADE, 52)}), linear-gradient(calc(var(--flip) * 90deg), transparent 88%, ${mix(SHADE, 26)}); }
.zp__label { position: relative; display: grid; flex: 1; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: clamp(8px, 1.2vw, 20px); block-size: 74%; min-inline-size: 0; margin-inline-end: auto; padding-inline: 8px clamp(12px, 1.4vw, 24px); border-block: ${SEAM(mix(INK, 45), 2)}; background: #fff; box-shadow: 0 0 0 5px #fff, 0 6px 10px 3px ${mix(SHADE, 40)}; }
.zp__thumb { display: block; overflow: hidden; block-size: 100%; aspect-ratio: 1; }
.zp__thumb img { inline-size: 100%; block-size: 100%; object-fit: contain; transform: scale(1.12); }
.zp__fold .zp__name { font-size: clamp(16px, 1.45vw, 23px); font-weight: 800; }
${COST_CSS("zp__price", "clamp(29px, 3.1vw, 54px)")}
.zp__price s { display: none; }
${SEW_CSS("zp__sew", CHALK, INK, INK)}
.zp__sew.is-sold { padding: 6px 10px; border-radius: 4px; background: #fff; }
.zp__fold:hover { z-index: 2; transform: translateX(calc(var(--flip) * -26px)); }
@media (min-width: 900px) { .zp__in { grid-template-columns: minmax(0, 0.74fr) minmax(0, 1fr); align-items: end; gap: clamp(20px, 2.4vw, 40px) clamp(26px, 3.6vw, 72px); } .zp__head { grid-column: 1 / -1; } .zp__fold { padding-inline: clamp(90px, 10vw, 180px) clamp(14px, 1.8vw, 32px); } .zp__label { max-inline-size: 74%; } .zp__sew { min-inline-size: 64px; min-block-size: 64px; } }
@media (max-width: 899px) { .zp__cloth img { inline-size: 340%; } .zp__fold { padding-inline-start: 34px; } .zp__label { block-size: 68%; gap: 6px; padding-inline: 0 8px; } .zp__price { flex-direction: column; align-items: flex-end; } .zp__price small { font-size: 11px; } .zp__photo { inline-size: 88%; margin-inline: auto; } }`,
    schema: { name: bi("كومة الملابس المطوية", "The folded pile"), settings: [...HEAD_SETTINGS, productsSetting(8, { source: "newest" }), ...BUY_SETTINGS] },
  };
}

const OUTFIT: { id: string; category: number; label: [string, string]; limit: number }[] = [
  { id: "items", category: 3, label: ["القطعة العليا", "The top piece"], limit: 1 },
  { id: "legs", category: 4, label: ["البنطال", "The trousers"], limit: 1 },
  { id: "feet", category: 5, label: ["الحذاء", "The shoes"], limit: 1 },
  { id: "extras", category: 6, label: ["الحزام والساعة", "The belt and the watch"], limit: 2 },
];

/** One outfit laid out on pattern paper, a line from every piece to its price. */
export function laidOutfit(): KitSection {
  const piece = (o: (typeof OUTFIT)[number]) =>
    `{%- for p in s.${o.id} limit: ${o.limit} -%}<li class="zo__piece zo__piece--${o.id}{% if forloop.index == 2 %}2{% endif %}"${MO.item}><a class="zo__photo" href="{{ p.url }}">${photo("(min-width: 900px) 38vw, 90vw")}</a><div class="zo__tag"><a class="zo__what" href="{{ p.url }}"><span class="zo__name">{{ p.title }}</span>${cost("zo__cost")}</a>${add("zo__add")}</div></li>{%- endfor -%}`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- assign total = s.items.size | plus: s.legs.size | plus: s.feet.size | plus: s.extras.size -%}{%- if total > 0 -%}
<section class="zo" dir="{{ shop.dir }}" ${vars("kraft")}>
<svg class="zo__lines" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" aria-hidden="true"><path stroke-width="3" stroke-dasharray="16 10" d="M-20 700C160 640 240 470 250 250C330 300 450 300 520 230L560 930M1460 120C1300 150 1190 90 1130 -20M880 930C900 700 1010 560 1180 540C1330 540 1400 640 1460 660"/><path stroke-width="2" d="M660 -10V910M640 30l20-40 20 40M640 870l20 40 20-40M-10 846H1450"/></svg>
<div class="zo__in">
${HEAD("zo")}
<ul class="zo__table">${OUTFIT.map(piece).join("")}</ul>
</div></section>
{%- endif -%}`,
    css: `${ROOT("zo")}
.zo { background: var(--kraft); }
.zo__lines { position: absolute; z-index: -1; inset: 0; inline-size: 100%; block-size: 100%; color: ${mix(INK, 26)}; }
.zo__in { padding: clamp(40px, 4.6vw, 86px) ${GUTTER} clamp(44px, 4.8vw, 90px); }
${HEAD_CSS("zo", INK, "#fff")}
.zo__table { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px 14px; }
.zo .zo__table { margin-block-start: 18px; }
.zo__piece { display: flex; flex-direction: column; min-inline-size: 0; }
.zo__photo { display: block; flex: 1; }
.zo__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} transition: transform 0.4s ease; }
.zo__photo:hover img { transform: rotate(calc(var(--flip) * -1.5deg)) scale(1.02); }
.zo__tag { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-block-start: 12px; border-block-start: 3px solid ${INK}; }
.zo__tag::before { content: ""; position: absolute; inset-block-end: 100%; inset-inline-start: 22px; inline-size: 3px; block-size: clamp(26px, 4vw, 64px); background: ${INK}; }
.zo__tag::after { content: ""; position: absolute; inset-block-end: calc(100% + clamp(22px, 3.7vw, 58px)); inset-inline-start: 16px; inline-size: 15px; block-size: 15px; border: 3px solid ${INK}; border-radius: 50%; background: ${CHALK}; }
.zo__what { display: grid; gap: 4px; min-inline-size: 0; }
.zo__name { ${NAME} font-size: clamp(16px, 1.25vw, 20px); font-weight: 700; line-height: 1.4; }
${COST_CSS("zo__cost", "clamp(34px, 4vw, 70px)")}
${SEW_CSS("zo__add")}
.zo__piece--items { grid-column: 1 / -1; }
.zo__piece--items .zo__cost b { font-size: clamp(56px, 5.8vw, 102px); }
@media (max-width: 899px) {
  .zo__piece--items .zo__photo { margin: -4px -4% -8px; }
  .zo__piece--legs { grid-row: span 2; }
  .zo__piece--legs .zo__photo img { object-fit: cover; }
  .zo__piece--extras2 { grid-column: 1 / -1; flex-direction: row; align-items: center; gap: 14px; }
  .zo__piece--extras2 .zo__photo { flex: 0 0 36%; }
  .zo__piece--extras2 .zo__tag { flex: 1; }
  .zo__piece--extras2 .zo__cost b { font-size: 42px; }
  .zo__cost small { font-size: 11px; }
}
@media (min-width: 900px) {
  .zo__table { grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.75fr) minmax(0, 1.12fr) minmax(0, 1.2fr); grid-template-rows: auto auto; align-items: end; column-gap: clamp(18px, 2.2vw, 40px); }
  .zo__piece--extras .zo__cost b, .zo__piece--extras2 .zo__cost b { font-size: clamp(30px, 3.1vw, 54px); }
  .zo__piece--items { grid-area: 1 / 2 / 3 / 3; }
  .zo__piece--items .zo__photo { margin: -6% -8% -4%; }
  .zo__piece--legs { grid-area: 1 / 3 / 3 / 4; }
  .zo__piece--legs .zo__photo { aspect-ratio: 0.56; }
  .zo__piece--legs .zo__photo img { object-fit: cover; }
  .zo__piece--extras { grid-area: 2 / 1; }
  .zo__piece--extras2 { grid-area: 1 / 1; margin-block-end: 34px; }
  .zo__piece--extras2 .zo__photo { inline-size: 76%; margin-inline: auto; }
  .zo__piece--feet { grid-area: 1 / 4 / 3 / 5; }
  .zo__piece--feet .zo__photo { margin: 0 -8%; }
}`,
    schema: {
      name: bi("طقم على ورق الباترون", "An outfit on pattern paper"),
      settings: [
        ...HEAD_SETTINGS,
        ...OUTFIT.map((o) => productsSetting(o.limit, { id: o.id, category: o.category, label: o.label })),
        ...BUY_SETTINGS,
        COLOR.kraft,
      ],
    },
  };
}

/** Tall cards with a stitched frame on the cutting mat, each closed by its button. */
export function matCards(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="zm" dir="{{ shop.dir }}" ${vars("mat")}>
${HEAD("zm")}
<ul class="zm__list" data-sf-rail>{%- for p in s.items -%}<li class="zm__card"${MO.item}><a class="zm__link" href="{{ p.url }}"><span class="zm__photo">${photo("(min-width: 900px) 26vw, 74vw")}</span><span class="zm__name">{{ p.title }}</span>${cost("zm__cost")}</a>${add("zm__add")}</li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${ROOT("zm")}
.zm { padding-block: clamp(42px, 5vw, 94px) clamp(48px, 5.6vw, 104px); background: linear-gradient(${mix("#fff", 26)} 0 2px, transparent 2px) 0 0 / 100% 120px, linear-gradient(90deg, ${mix("#fff", 26)} 0 2px, transparent 2px) 50% 0 / 120px 100%, linear-gradient(${mix("#fff", 11)} 0 1px, transparent 1px) 0 0 / 100% 24px, linear-gradient(90deg, ${mix("#fff", 11)} 0 1px, transparent 1px) 50% 0 / 24px 100%, var(--mat); }
${HEAD_CSS("zm", CHALK, INK, "#fff")}
.zm h2 { color: #fff; }
.zm__head { padding-inline: ${GUTTER}; }
.zm__list { ${RAIL} gap: clamp(12px, 1.4vw, 24px); }
.zm .zm__list { margin-block-start: clamp(18px, 2.4vw, 42px); padding: 0 ${GUTTER} 34px; scroll-padding-inline: ${GUTTER}; }
.zm__list::-webkit-scrollbar { display: none; }
.zm__card { position: relative; flex: 0 0 72%; scroll-snap-align: start; padding: 12px 12px 50px; border-radius: 10px; background: #fff; }
.zm__card::before { content: ""; position: absolute; inset: 9px; border: ${SEAM(HIDE, 2)}; border-radius: 5px; pointer-events: none; }
.zm__link { display: grid; justify-items: center; gap: 6px; text-align: center; }
.zm__photo { display: block; overflow: hidden; inline-size: 100%; aspect-ratio: 0.86; }
.zm__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.45s ease; }
.zm__card:hover .zm__photo img { transform: scale(1.06); }
.zm__name { ${NAME} padding-inline: 12px; font-size: clamp(18px, 1.5vw, 24px); font-weight: 700; line-height: 1.4; }
${COST_CSS("zm__cost", "clamp(54px, 5vw, 86px)")}
.zm__cost { justify-content: center; }
${SEW_CSS("zm__add", CHALK, INK, INK)}
.zm .zm__add { position: absolute; inset-block-end: -32px; inset-inline-start: calc(50% - 34px); min-inline-size: 68px; min-block-size: 68px; }
.zm__add .sewn { inline-size: 32px; block-size: 32px; }
.zm .zm__add.is-sold { inset-block-end: 6px; }
@media (min-width: 900px) { .zm__card { flex: 1 0 23%; max-inline-size: 420px; } }`,
    schema: {
      name: bi("بطاقات على لوح القص", "Cards on the cutting mat"),
      settings: [...HEAD_SETTINGS, productsSetting(4, { category: 3, offset: 1 }), ...BUY_SETTINGS, COLOR.mat],
    },
  };
}

/** Rolled denim across the page with the heading on it, and the trousers standing at full length below. */
export function denimRolls(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="zd" dir="{{ shop.dir }}">
<div class="zd__top">${picture("image", "zd__img", "100vw", { alt: "image_alt" })}${HEAD("zd")}</div>
<ul class="zd__list" data-sf-rail>{%- for p in s.items -%}<li class="zd__pair"${MO.item}><a class="zd__link" href="{{ p.url }}"><span class="zd__photo">${photo("(min-width: 900px) 30vw, 70vw")}</span><span class="zd__name">{{ p.title }}</span></a><span class="zd__foot">${cost("zd__cost")}${add("zd__add")}</span></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${ROOT("zd")}
.zd { background: ${PAGE}; }
.zd__top { position: relative; isolation: isolate; display: grid; align-items: end; min-block-size: clamp(340px, 42vw, 720px); background: ${INK}; color: #fff; }
.zd__img { position: absolute; z-index: -1; inset: 0; inline-size: 100%; block-size: 100%; object-fit: cover; object-position: 50% 0; }
.zd__top::after { content: ""; position: absolute; z-index: -1; inset: 45% 0 0; background: linear-gradient(transparent, ${mix(INK, 78)}); }
${HEAD_CSS("zd", CHALK, INK, "#fff")}
.zd h2 { font-size: clamp(58px, 9.4vw, 172px); }
.zd__head { padding: 0 ${GUTTER} clamp(22px, 2.6vw, 48px); }
.zd__list { ${RAIL} }
.zd .zd__list { padding: clamp(20px, 2.4vw, 40px) clamp(10px, 2.4vw, 44px) clamp(30px, 3.6vw, 64px); scroll-padding-inline: clamp(10px, 2.4vw, 44px); }
.zd__list::-webkit-scrollbar { display: none; }
.zd__pair { flex: 0 0 47%; scroll-snap-align: start; padding-inline: 8px; border-inline-start: ${SEAM(HIDE, 2)}; }
.zd__pair:first-child { border: 0; }
.zd__link { display: grid; gap: 6px; }
.zd__photo { display: block; overflow: hidden; aspect-ratio: 0.5; }
.zd__photo img { inline-size: 100%; block-size: 100%; object-fit: cover; ${CUTOUT} transition: transform 0.4s ease; }
.zd__link:hover img { transform: translateY(-2%) scale(1.03); }
.zd__name { ${NAME} min-block-size: 2.8em; font-size: clamp(16px, 1.25vw, 20px); font-weight: 700; line-height: 1.4; }
.zd__foot { display: flex; align-items: center; justify-content: space-between; gap: 4px; }
${COST_CSS("zd__cost", "clamp(34px, 3.1vw, 54px)")}
${SEW_CSS("zd__add")}
@media (min-width: 900px) { .zd__pair { flex: 1 1 0; min-inline-size: 180px; max-inline-size: 330px; padding-inline: clamp(8px, 0.9vw, 16px); } }`,
    schema: {
      name: bi("جينز وبناطيل بطولها", "Denim rolls and trousers"),
      settings: [
        ...HEAD_SETTINGS,
        productsSetting(6, { category: 4, offset: 1 }),
        photoSetting("image", "صورة عريضة", "Wide photo"),
        T("image_alt", "وصف الصورة", "Photo description"),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** Shoes standing on the tape measure, and the small leather goods as a row of buttons on hide. */
export function tapeRail(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- assign total = s.items.size | plus: s.more.size -%}{%- if total > 0 -%}
<section class="zt" dir="{{ shop.dir }}">
{%- if s.items.size > 0 -%}<div class="zt__shoes">
${HEAD("zt")}
<ul class="zt__list" data-sf-rail>{%- for p in s.items -%}<li${MO.item}><a class="zt__link" href="{{ p.url }}"><span class="zt__photo">${photo("(min-width: 900px) 26vw, 66vw")}</span><span class="zt__name">{{ p.title }}</span></a><span class="zt__foot">${cost("zt__cost")}${add("zt__add")}</span></li>{%- endfor -%}</ul>
</div>
${TAPE("zt__tape")}{%- endif -%}
{%- if s.more.size > 0 -%}<div class="zt__hide">{%- if s.title != blank -%}<h2 data-setting="title"${MO.head}>${moWords("s.title")}</h2>{%- endif -%}<ul class="zt__row">{%- for p in s.more -%}<li${MO.item}><a class="zt__goods" href="{{ p.url }}"><span class="zt__disc">${photo("(min-width: 900px) 18vw, 44vw")}</span><span class="zt__name">{{ p.title }}</span>${cost("zt__cost")}</a>${add("zt__sew")}</li>{%- endfor -%}</ul></div>{%- endif -%}
</section>
{%- endif -%}`,
    css: `${ROOT("zt")}
.zt__shoes { padding-block: clamp(42px, 5vw, 92px) 18px; background: ${CHALK}; }
${HEAD_CSS("zt", INK, "#fff", "#fff")}
.zt__head { padding-inline: ${GUTTER}; }
.zt__list { ${RAIL} gap: clamp(12px, 1.8vw, 34px); }
.zt .zt__list { padding: clamp(18px, 2vw, 36px) ${GUTTER} 12px; scroll-padding-inline: ${GUTTER}; }
.zt__list::-webkit-scrollbar { display: none; }
.zt__list li { flex: 0 0 60%; scroll-snap-align: start; }
.zt__link { display: grid; gap: 8px; }
.zt__photo { isolation: isolate; display: block; overflow: hidden; aspect-ratio: 1.1; border-radius: 10px; background: #fff; }
.zt__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} transition: transform 0.35s ease; }
.zt__link:hover img { transform: translateY(-3%) rotate(calc(var(--flip) * -3deg)); }
.zt__name { ${NAME} font-size: clamp(16px, 1.3vw, 21px); font-weight: 700; line-height: 1.4; }
.zt__foot { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
${COST_CSS("zt__cost", "clamp(40px, 3.8vw, 66px)")}
${SEW_CSS("zt__add")}
${TAPE_CSS("zt__tape", "clamp(46px, 4.4vw, 68px)")}
.zt__tape { border-block-start: 4px solid ${INK}; }
.zt__hide { padding: clamp(34px, 4.2vw, 78px) ${GUTTER} clamp(40px, 4.6vw, 84px); background: radial-gradient(120% 90% at 30% 10%, ${mix("#fff", 14)}, transparent 60%), ${HIDE}; color: ${ON_HIDE}; }
.zt__hide h2 { line-height: 1.24; }
.zt .zt__row { margin-block-start: clamp(20px, 2.6vw, 44px); }
.zt__row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 30px 14px; }
.zt__row li { position: relative; }
.zt__goods { display: grid; justify-items: center; gap: 6px; text-align: center; }
.zt__goods .zt__cost { justify-content: center; }
.zt__disc { isolation: isolate; display: grid; place-items: center; inline-size: 100%; aspect-ratio: 1; border-radius: 50%; background: radial-gradient(circle closest-side, #fff 0 78%, #d9d7cf 82%, #fbfaf6 87% 95%, #cfccc2 100%); box-shadow: 0 10px 16px ${mix(SHADE, 46)}; }
.zt__disc img { inline-size: 68%; block-size: 68%; object-fit: contain; ${CUTOUT} transition: transform 0.35s ease; }
.zt__goods:hover img { transform: rotate(calc(var(--flip) * -10deg)); }
${SEW_CSS("zt__sew", CHALK, INK, INK)}
.zt .zt__sew { position: absolute; inset-block-start: 0; inset-inline-end: 0; }
@media (min-width: 900px) {
  .zt__list li { flex: 1 0 21%; max-inline-size: 420px; }
  .zt__row { grid-template-columns: repeat(auto-fit, minmax(132px, 1fr)); gap: clamp(14px, 1.6vw, 30px); }
  .zt__row li { max-inline-size: 330px; }
}
@media (max-width: 899px) { .zt__row .zt__cost b { font-size: 34px; } }`,
    schema: {
      name: bi("أحذية على شريط القياس وأزرار جلد", "Shoes on the tape, leather goods as buttons"),
      settings: [
        ...HEAD_SETTINGS,
        productsSetting(4, { category: 5, offset: 1, label: ["الأحذية", "Shoes"] }),
        T("title", "عنوان الصف الثاني", "Second row's heading"),
        productsSetting(6, { id: "more", category: 6, offset: 2, label: ["الأحزمة والمحافظ", "Belts and wallets"] }),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** The kit newsletter as a woven label sewn beside the buttons of a sleeve. */
export function wovenNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl.nl--banner { position: relative; isolation: isolate; overflow: hidden; background: ${INK}; }
.nl.nl--banner .nl__card { gap: 10px; border-radius: 4px; background: #fff; box-shadow: 0 18px 34px ${mix(SHADE, 50)}; }
.nl.nl--banner .nl__title { color: ${INK}; font-size: clamp(50px, 6.2vw, 112px); font-weight: 700; line-height: 1.06; }
.nl.nl--banner[dir="ltr"] .nl__title { font-size: clamp(40px, 5vw, 90px); font-weight: 800; line-height: 1; }
.nl.nl--banner .nl__line { color: ${INK}; font-size: clamp(17px, 1.4vw, 21px); font-weight: 600; }
@media (max-width: 699px) { .nl.nl--banner .nl__inner { padding: 0 0 34px; } .nl.nl--banner .nl__media { border-radius: 0; } .nl.nl--banner .nl__card { position: relative; margin: -44px 16px 0; padding: 34px 22px; border: ${SEAM(HIDE)}; } }
@media (min-width: 700px) {
  .nl.nl--banner .nl__inner { max-inline-size: none; justify-items: start; min-block-size: clamp(560px, 50vw, 860px); padding: 48px clamp(40px, 6vw, 110px); }
  .nl.nl--banner[dir="ltr"] .nl__inner { justify-items: end; }
  .nl.nl--banner .nl__media { inset: 0; border-radius: 0; }
  .nl.nl--banner .nl__card { inline-size: min(100%, 640px); padding: clamp(40px, 4vw, 70px) clamp(34px, 3.6vw, 62px); outline: ${SEAM(HIDE)}; outline-offset: -16px; border-radius: 4px; }
}`,
  };
}

/** The kit header with its announcement printed on the tape measure and a seam under the bar. */
export function tapeHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    css: `${base.css}
.hb .hb__note { padding-block: 13px 7px; background: repeating-linear-gradient(90deg, ${INK} 0 2px, transparent 2px 55px) 0 0 / 100% 12px no-repeat, repeating-linear-gradient(90deg, ${INK} 0 1px, transparent 1px 11px) 0 0 / 100% 7px no-repeat, ${CHALK}; color: ${INK}; font-weight: 800; }
.hb .hb__set > *::after { inline-size: 11px; block-size: 11px; border: 3px solid ${HIDE}; border-radius: 50%; background: ${CHALK}; }
.hb .hb__shell { border-block-end: ${SEAM(HIDE)}; }
.hb .hb__brand { min-inline-size: 48px; }
.hb .hb__name { color: ${INK}; font-size: clamp(36px, 3.6vw, 60px); font-weight: 700; line-height: 1.15; }
.hb .hb__link { border-radius: 4px; font-size: 17px; font-weight: 800; }
.hb .hb__link:hover { background: ${SKY}; }
.hb .hb__cart { min-inline-size: 52px; min-block-size: 52px; background: ${FACE(HIDE)}; color: ${ON_HIDE}; }
.hb .hb__cart:hover { background: ${FACE(INK)}; }
@media (min-width: 960px) { .hb .hb__bar { min-block-size: 92px; } .hb .hb__nav { flex-wrap: nowrap; } }`,
  };
}

/** The kit footer as a strip of hide with two rows of saddle stitches; the store's name is tooled into it. */
export function hideFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb { padding-block-start: 14px; background: radial-gradient(90% 60% at 70% 0, ${mix("#fff", 13)}, transparent 70%), ${HIDE}; }
.fb::before { content: ""; display: block; block-size: 14px; border-block: ${SEAM(CHALK)}; }
.fb .fb__name { color: ${CHALK}; font-size: clamp(44px, 4vw, 64px); font-weight: 700; }
.fb .fb__h { color: ${CHALK}; font-size: 25px; font-weight: 700; }
.fb .fb__big { margin-block: clamp(6px, 1vw, 18px) 10px; color: ${mix(SHADE, 34, HIDE)}; font-size: clamp(130px, 25vw, 440px); font-weight: 700; line-height: 1.72; text-shadow: 0 2px 0 ${mix("#fff", 26)}, 0 -2px 0 ${mix(SHADE, 60)}; }
.fb[dir="ltr"] .fb__big { font-size: clamp(130px, 33vw, 560px); line-height: 1.05; }`,
  };
}
