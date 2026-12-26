/**
 * Raff's own sections: the parts of a book and the shop it is sold in. The
 * hero is a book opened at its first leaf (endpaper, ribbon, title page); the
 * categories are its contents page; the products lie on a table (the
 * signature), rest in a pile of spines, sit on pages with a folded corner, in
 * an open picture book and on ruled paper. White packshots are multiplied onto
 * light paper only. Every list is the store's own; an empty one draws nothing.
 * Logical CSS, no script. No React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, CUTOUT, linkSetting, mix, MO, moWords, PAD, photo, photoSetting, picture,
  PLUS, productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

const INK = "var(--sf-ink)";
const PAGE = "var(--sf-paper)";
const KRAFT = "var(--sf-shelf)";
const GOLD = "var(--sf-sun)";
const VIOLET = "var(--sf-brand)";
const ON_VIOLET = "var(--sf-brand-ink)";
const CORAL = "#f0835c";
/** The side space of a spread that runs from edge to edge. */
const SIDE = "clamp(44px, 4.6vw, 100px)";

/** The bookshop's colours beside the theme's own: all light enough for ink text. */
const COLOR = {
  coral: { id: "coral", type: "color", label: bi("لون مرجاني", "Coral"), default: CORAL },
  sky: { id: "sky", type: "color", label: bi("لون سماوي", "Sky"), default: "#8fcad0" },
  beech: { id: "beech", type: "color", label: bi("لون خشب الطاولة", "Table wood"), default: "#f0d6a4" },
  rose: { id: "rose", type: "color", label: bi("لون وردي", "Rose"), default: "#f4b9b4" },
};
const colors = (...ids: (keyof typeof COLOR)[]) => ids.map((id) => COLOR[id]);
const vars = (...ids: (keyof typeof COLOR)[]) => `style="${ids.map((id) => `--${id}: {{ s.${id} }}`).join("; ")}"`;

/** What every section starts with; `--flip` is 1 in English and -1 in Arabic, for what has to lean the other way. */
const ROOT = (cls: string) => `${BASE_CSS}
.${cls} { --flip: 1; position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; color: ${INK}; }
.${cls}[dir="rtl"] { --flip: -1; }
.${cls} *, .${cls} *::before, .${cls} *::after { box-sizing: border-box; }
.${cls} ul { margin: 0; padding: 0; list-style: none; }
.${cls} a { text-decoration: none; }
.${cls} a:focus-visible { outline-color: currentColor; }`;

/** Printed endpaper: rows of fans, line on ground. */
const FANS = (ground: string, line: string, size: number) => {
  const side = `${ground} 24%, ${line} 24% 28%, ${ground} 28% 36%, ${line} 36% 40%, transparent 40%`;
  const mid = `${line} 5%, ${ground} 5% 15%, ${line} 15% 20%, ${ground} 20% 29%, ${line} 29% 34%, ${ground} 34% 44%, ${line} 44% 49%, transparent 49%`;
  return `background: radial-gradient(circle at 100% 150%, ${side}), radial-gradient(circle at 0 150%, ${side}), radial-gradient(circle at 50% 100%, ${line} 10%, ${ground} 10% 23%, ${line} 23% 30%, ${ground} 30% 43%, ${line} 43% 50%, ${ground} 50% 63%, ${line} 63% 71%, transparent 71%), radial-gradient(circle at 100% 50%, ${mid}), radial-gradient(circle at 0 50%, ${mid}), ${ground}; background-size: ${size}px ${size / 2}px;`;
};

/** A link cut like the end of a ribbon. The shape is a layer of its own, so the focus ring stays whole. */
const RIBBON_CSS = (cls: string, bg: string, ink: string, hoverBg = INK, hoverInk = PAGE) => `
.${cls} { --notch: 14px; position: relative; isolation: isolate; display: inline-flex; align-items: center; gap: 10px; min-block-size: 50px; padding-inline: 20px 34px; color: ${ink}; font-size: 17px; font-weight: 700; }
.${cls}::before { content: ""; position: absolute; z-index: -1; inset: 0; background: ${bg}; clip-path: polygon(0 0, 100% 0, calc(100% - var(--notch)) 50%, 100% 100%, 0 100%); transform: scaleX(var(--flip)); transition: background 0.2s ease; }
.${cls}:hover { color: ${hoverInk}; }
.${cls}:hover::before { background: ${hoverBg}; }`;

/** A section's title and its ribbon link. */
const HEAD = (cls: string) => `{%- if s.heading != blank -%}<div class="${cls}__head"><h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>
{%- if s.button != blank and s.link != blank -%}<a class="${cls}__all" href="{{ s.link }}" data-setting="button">{{ s.button }}${ARROW}</a>{%- endif -%}</div>{%- endif -%}`;
const H2 = (cls: string, size = "clamp(58px, 8vw, 148px)", sizeEn = "clamp(42px, 5.9vw, 106px)") => `
.${cls} h2 { color: inherit; font-size: ${size}; font-weight: 700; line-height: 1.16; }
.${cls}[dir="ltr"] h2 { font-size: ${sizeEn}; line-height: 1.04; }`;
const HEAD_CSS = (cls: string, bg = VIOLET, ink = ON_VIOLET) => `${H2(cls)}
.${cls}__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 32px; }
${RIBBON_CSS(`${cls}__all`, bg, ink)}
${ARROW_CSS}`;
const HEAD_SETTINGS = [T("heading", "العنوان", "Heading"), T("button", "نص رابط عرض الكل", "View-all text", ["عرض الكل", "View all"]), linkSetting()];

/** The amount alone in the book hand, its currency small beside it. */
const cost = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const COST_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1; }
.${cls} b { font-family: var(--sf-font-heading); font-size: ${size}; font-weight: 700; line-height: 1; font-variant-numeric: lining-nums; }
.${cls} small { font-size: 13px; font-weight: 700; }
.${cls} s { font-size: 14px; }`;

const ADD_CSS = (cls: string, bg: string, ink: string, hoverBg = INK, hoverInk = "#fff") => `
.${cls} { display: grid; flex: none; place-items: center; min-inline-size: 48px; min-block-size: 48px; border-radius: 50%; background: ${bg}; color: ${ink}; transition: background 0.2s ease; }
.${cls} svg { stroke-width: 2.6; }
.${cls}:hover { background: ${hoverBg}; color: ${hoverInk}; }
.${cls}.is-sold { background: none; color: inherit; font-size: 13px; font-weight: 700; }`;

const NAME = "display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2;";

/** A book opened at its first leaf: the title page, the endpaper with the pile of books, and the featured product on the ribbon between them. */
export function titlePage(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
<section class="rt" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}">
<div class="rt__page">
<h1 data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>
<span class="rt__rule" aria-hidden="true"></span>
{%- if s.line != blank -%}<p class="rt__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="rt__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}${ARROW}</a>{%- endif -%}
</div>
<div class="rt__end">${picture("image", "rt__pile", "(min-width: 900px) 40vw, 74vw", { eager: true, alt: "image_alt" })}</div>
{%- for p in s.items limit: 1 -%}<div class="rt__ribbon"><a class="rt__book" href="{{ p.url }}"><span class="rt__photo">${photo("220px", { eager: true })}</span><span class="rt__name">{{ p.title }}</span>${cost("rt__cost")}</a>${buy("rt__add", { bare: true, icon: PLUS })}</div>{%- endfor -%}
</section>`,
    css: `${ROOT("rt")}
.rt { --ribbon: clamp(190px, 16vw, 270px); display: grid; background: ${PAGE}; }
.rt__page { position: relative; display: grid; align-content: center; justify-items: start; gap: clamp(10px, 1.4vw, 24px); }
.rt__page::before { content: ""; position: absolute; z-index: -1; inset: clamp(10px, 1.3vw, 22px); border: 5px double ${VIOLET}; }
.rt h1 { color: ${VIOLET}; padding-block-end: 0.1em; font-size: clamp(98px, 13.6vw, 300px); font-weight: 700; line-height: 1.12; }
.rt[dir="ltr"] h1 { padding: 0; font-size: clamp(62px, 8.5vw, 190px); line-height: 0.98; }
.rt__rule { display: block; inline-size: clamp(150px, 24vw, 420px); block-size: 15px; background: linear-gradient(${VIOLET}, ${VIOLET}) 0 50% / 100% 3px no-repeat; }
.rt__rule::before { content: ""; display: block; inline-size: 15px; block-size: 15px; margin-inline: auto; background: ${GOLD}; box-shadow: 0 0 0 5px ${PAGE}; transform: rotate(45deg); }
.rt__line { max-inline-size: 25em; font-size: clamp(17px, 1.5vw, 24px); font-weight: 600; }
${RIBBON_CSS("rt__btn", VIOLET, ON_VIOLET)}
.rt .rt__btn { --notch: 18px; min-block-size: 62px; padding-inline: 28px 46px; font-size: 20px; }
.rt__end { position: relative; display: grid; align-items: end; ${FANS(VIOLET, mix("#fff", 17, VIOLET), 112)} }
.rt__end::before { content: ""; position: absolute; inset: 0; background: linear-gradient(${mix(INK, 44)}, transparent 40%), linear-gradient(calc(var(--flip) * 90deg), ${mix(INK, 62)}, transparent 26%); }
.rt__pile { position: relative; inline-size: 100%; block-size: auto; filter: drop-shadow(0 22px 24px ${mix("#0b0720", 60)}); }
.rt__ribbon { position: absolute; z-index: 2; inset-block-start: 0; display: grid; justify-items: center; gap: 6px; inline-size: var(--ribbon); padding: clamp(12px, 1.4vw, 22px) clamp(12px, 1.2vw, 20px) calc(var(--ribbon) * 0.34); filter: drop-shadow(0 12px 14px ${mix(INK, 42)}); }
.rt__ribbon::before { content: ""; position: absolute; z-index: -1; inset: 0; background: linear-gradient(90deg, ${mix(INK, 12)}, transparent 9% 91%, ${mix(INK, 12)}), ${GOLD}; clip-path: polygon(0 0, 100% 0, 100% 100%, 50% calc(100% - var(--ribbon) * 0.24), 0 100%); }
.rt__book { display: grid; justify-items: center; gap: 4px; inline-size: 100%; text-align: center; }
.rt__photo { isolation: isolate; display: block; overflow: hidden; inline-size: 100%; aspect-ratio: 1; background: ${PAGE}; }
.rt__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} transform: scale(1.08); }
.rt__name { ${NAME} margin-block-start: 6px; font-size: clamp(15px, 1.2vw, 19px); font-weight: 700; line-height: 1.4; }
${COST_CSS("rt__cost", "clamp(46px, 4.4vw, 76px)")}
.rt__cost { justify-content: center; }
${ADD_CSS("rt__add", INK, "#fff", VIOLET)}
${ARROW_CSS}
@media (min-width: 900px) {
  .rt { grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr); min-block-size: clamp(620px, 49vw, 980px); }
  .rt__page { padding-block: clamp(56px, 5.4vw, 100px) 48px; padding-inline: ${SIDE} calc(var(--ribbon) * 0.6); }
  .rt__page::after { content: ""; position: absolute; z-index: -1; inset-block: 0; inset-inline-end: 0; inline-size: 13%; background: linear-gradient(calc(var(--flip) * -90deg), ${mix(INK, 30)}, transparent); }
  .rt__ribbon { inset-inline-end: calc(100% / 2.6); transform: translateX(calc(var(--flip) * 50%)); }
  .rt__end { padding-inline: calc(var(--ribbon) * 0.36) clamp(10px, 2vw, 40px); }
}
@media (max-width: 899px) {
  .rt__page { gap: 8px; padding: 44px 30px 34px; } .rt[dir="ltr"] .rt__page { padding-block-start: 28px; }
  .rt h1 { font-size: clamp(70px, 23.5vw, 150px); }
  .rt[dir="ltr"] h1 { font-size: clamp(48px, 15.4vw, 78px); }
  .rt__rule { display: none; }
  .rt__line { font-size: 16px; line-height: 1.5; }
  .rt__end { padding: 96px 0 0; padding-inline-start: 4%; }
  .rt__pile { inline-size: 68%; }
  .rt__ribbon { --ribbon: 132px; inset-block: auto 40px; inset-inline-end: 14px; padding-block-start: 12px; }
  .rt__cost b { font-size: 40px; }
}`,
    schema: {
      name: bi("هيرو صفحة العنوان", "Hero, title page"),
      settings: [
        T("heading", "العنوان", "Heading", ["كتب جديدة", "New books"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "صورة كومة الكتب (بخلفية شفافة)", "Pile of books (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(1, { source: "featured", label: ["منتج شريط القراءة", "Product on the ribbon"] }),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** The categories as a contents page: a name, a dotted leader, and how many products it holds where the page number would be. */
export function contentsPage(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="rc" dir="{{ shop.dir }}" ${vars("coral")}>
<div class="rc__page">
{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
<ul class="rc__list">{%- for c in s.categories -%}<li${MO.item}><a class="rc__row" href="{{ c.url }}"><span class="rc__cover">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="90px">{%- endif -%}</span><span class="rc__name">{{ c.title }}</span><span class="rc__dots" aria-hidden="true"></span>{%- if c.products_count > 0 -%}<span class="rc__count">{{ c.products_count }}</span>{%- else -%}${ARROW}{%- endif -%}</a></li>{%- endfor -%}</ul>
</div>
<div class="rc__photo"${MO.media}>${picture("image", "rc__img", "(min-width: 900px) 40vw, 100vw", { alt: "image_alt" })}</div>
</section>
{%- endif -%}`,
    css: `${ROOT("rc")}
.rc { display: grid; background: var(--coral); }
${H2("rc", "clamp(76px, 11.6vw, 220px)", "clamp(56px, 8.4vw, 156px)")}
.rc h2 { line-height: 1; }
.rc__page { padding: clamp(34px, 4vw, 72px) ${PAD}; }
.rc .rc__list { display: grid; margin-block-start: clamp(12px, 1.6vw, 26px); }
.rc__row { display: flex; align-items: center; gap: clamp(12px, 1.4vw, 24px); min-block-size: clamp(74px, 6vw, 100px); }
.rc__cover { display: block; flex: none; inline-size: clamp(42px, 3.3vw, 58px); aspect-ratio: 0.74; background: ${VIOLET}; box-shadow: calc(var(--flip) * 4px) 5px 0 ${mix(INK, 32)}; transform: rotate(calc(var(--flip) * -5deg)); transition: transform 0.25s ease; }
.rc__list li:nth-child(even) .rc__cover { transform: rotate(calc(var(--flip) * 4deg)); }
.rc__cover img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.rc__name { min-inline-size: 0; font-family: var(--sf-font-heading); font-size: clamp(36px, 4.3vw, 80px); font-weight: 700; line-height: 1.2; overflow-wrap: anywhere; }
.rc[dir="ltr"] .rc__name { font-size: clamp(25px, 3vw, 54px); }
.rc__dots { flex: 1; align-self: end; min-inline-size: 20px; margin-block-end: clamp(24px, 2.1vw, 36px); border-block-end: 5px dotted currentColor; }
.rc__count { font-family: var(--sf-font-heading); font-size: clamp(36px, 4vw, 74px); font-weight: 700; line-height: 1.2; font-variant-numeric: lining-nums; }
.rc__row:hover { color: ${VIOLET}; }
.rc__row:hover .rc__cover, .rc__list li:nth-child(even) .rc__row:hover .rc__cover { transform: rotate(0deg) scale(1.14); }
.rc__photo { position: relative; overflow: hidden; min-block-size: 300px; background: ${VIOLET}; }
.rc__img { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; object-fit: cover; }
${ARROW_CSS}
@media (min-width: 900px) {
  .rc { grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr); }
  .rc__page { padding-inline: ${SIDE} clamp(28px, 4vw, 80px); }
  .rc__photo::after { content: ""; position: absolute; inset-block: 0; inset-inline-start: 0; inline-size: 16%; background: linear-gradient(calc(var(--flip) * 90deg), ${mix(INK, 50)}, transparent); }
}
@media (max-width: 899px) { .rc__photo { aspect-ratio: 1.1; } }`,
    schema: {
      name: bi("صفحة المحتويات", "Contents page"),
      settings: [T("heading", "العنوان", "Heading"), categoriesSetting(7), photoSetting("image", "الصورة", "Photo"), T("image_alt", "وصف الصورة", "Photo description"), ...colors("coral")],
    },
  };
}

/** The table (the signature): covers lie face up at their own angles, each with a paper slip, and straighten when pointed at. */
export function bookTable(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="rb" dir="{{ shop.dir }}" ${vars("sky", "beech")}>
${HEAD("rb")}
<div class="rb__table"><ul class="rb__list">{%- for p in s.items -%}<li>
<a class="rb__book" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 26vw, 62vw")}</a>
<div class="rb__slip"><a class="rb__text" href="{{ p.url }}"><span class="rb__name">{{ p.title }}</span>${cost("rb__cost")}</a>${buy("rb__add", { bare: true, icon: PLUS })}</div></li>{%- endfor -%}</ul></div>
</section>
{%- endif -%}`,
    // The photo itself carries the turn and the blend: a turned parent would keep its white paper from reaching the wood.
    css: `${ROOT("rb")}
.rb { padding-block: clamp(28px, 3.4vw, 60px) clamp(40px, 5vw, 90px); background: var(--sky); }
${HEAD_CSS("rb")}
.rb__head { max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: ${PAD}; }
.rb__table { isolation: isolate; max-inline-size: 1760px; margin-block-start: clamp(12px, 1.6vw, 28px); margin-inline: auto; padding: clamp(12px, 2vw, 36px) clamp(4px, 2vw, 40px) clamp(30px, 3.4vw, 60px); border-radius: 18px; background: repeating-linear-gradient(0deg, ${mix("#7a4a14", 13)} 0 2px, transparent 2px 25%), repeating-linear-gradient(1deg, ${mix("#a8702a", 5)} 0 5px, transparent 5px 17px), var(--beech); box-shadow: 0 clamp(10px, 1.2vw, 20px) 0 ${mix("var(--beech)", 66, "#6d3f10")}, 0 clamp(22px, 3vw, 50px) 40px ${mix(INK, 46)}; }
.rb__list { display: flex; flex-wrap: wrap; justify-content: center; }
.rb__list li { --turn: -5deg; display: flex; flex: 0 1 50%; flex-direction: column; align-items: center; max-inline-size: 420px; }
.rb__list li:nth-child(5n + 2) { --turn: 6deg; }
.rb__list li:nth-child(5n + 3) { --turn: -2deg; }
.rb__list li:nth-child(5n + 4) { --turn: 8deg; }
.rb__list li:nth-child(5n + 5) { --turn: -8deg; }
.rb__book { display: block; flex: none; inline-size: 140%; aspect-ratio: 1; margin-inline: -20%; }
.rb__book img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} transform: rotate(var(--turn)); transition: transform 0.35s cubic-bezier(0.2, 0.7, 0.2, 1); }
.rb__list li:hover .rb__book img { transform: rotate(0deg) scale(1.05); }
.rb__slip { position: relative; z-index: 1; display: flex; align-items: end; justify-content: space-between; gap: 6px; inline-size: 88%; margin-block-start: -19%; padding: 8px 12px 10px; background: #fffdf6; box-shadow: 0 5px 12px ${mix(INK, 26)}; transform: rotate(calc(var(--turn) * -0.28)); }
.rb__text { display: grid; gap: 2px; min-inline-size: 0; }
.rb__name { ${NAME} font-size: clamp(14px, 1.15vw, 19px); font-weight: 700; line-height: 1.4; }
${COST_CSS("rb__cost", "clamp(34px, 3.2vw, 56px)")}
.rb__cost { color: ${VIOLET}; }
${ADD_CSS("rb__add", GOLD, INK)}
@media (min-width: 900px) { .rb__list li { flex-basis: 20%; } .rb__list li:nth-child(even) { padding-block-start: 22px; } .rb__list li:nth-child(n + 6) { margin-block-start: 14px; } }
@media (max-width: 899px) { .rb__book { inline-size: 128%; margin-inline: -14%; } .rb__slip { inline-size: 92%; margin-block-end: 8px; padding: 6px 9px 8px; } .rb__list li:nth-child(n + 9) { display: none; } .rb__cost small { font-size: 11px; } }`,
    schema: { name: bi("أغلفة فوق الطاولة", "Covers on the table"), settings: [...HEAD_SETTINGS, productsSetting(10, { source: "newest" }), ...BUY_SETTINGS, ...colors("sky", "beech")] },
  };
}

/** Best sellers as the spines of one pile on a library desk; the books slide over each other as the page scrolls. */
export function spinePile(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="rp" dir="{{ shop.dir }}" data-sf-scroll="track" ${vars("coral", "sky", "rose")}>
${picture("image", "rp__wall", "(min-width: 900px) 130vw, 420vw")}
${HEAD("rp")}
<ul class="rp__pile">{%- for p in s.items -%}<li><a class="rp__spine" href="{{ p.url }}"><span class="rp__photo">${photo("60px")}</span><span class="rp__name">{{ p.title }}</span>${cost("rp__cost")}</a><span class="rp__pages">${buy("rp__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    // The desk of the photo is 14% above its lower edge: the pile stands on it.
    css: `${ROOT("rp")}
.rp { --h: clamp(760px, 58vw, 1080px); display: grid; grid-template: auto 1fr / minmax(0, 1fr); justify-items: center; gap: 16px; min-block-size: var(--h); padding: clamp(28px, 7vw, 132px) clamp(12px, 4vw, 64px) calc(var(--h) * 0.128); background: #1d2a22; color: ${PAGE}; }
.rp__wall { position: absolute; z-index: -1; inset: 0; inline-size: 100%; block-size: 100%; object-fit: cover; object-position: 50% 100%; }
${HEAD_CSS("rp", GOLD, INK)}
.rp__head { flex-direction: column; justify-content: start; text-align: center; }
.rp h2 { text-shadow: 0 3px 22px rgb(0 0 0 / 0.6); }
.rp__pile { align-self: end; inline-size: min(100%, clamp(320px, 54vw, 900px)); }
.rp__pile li { --cloth: ${GOLD}; --slide: 34px; position: relative; display: flex; align-items: stretch; inline-size: 90%; margin-inline-start: 5%; min-block-size: clamp(60px, 4.9vw, 84px); border-start-start-radius: 9px; border-end-start-radius: 9px; background: repeating-linear-gradient(0deg, ${mix("#000", 7)} 0 1px, transparent 1px 3px), repeating-linear-gradient(90deg, ${mix("#fff", 9)} 0 1px, transparent 1px 3px), linear-gradient(${mix("#fff", 26)}, transparent 26% 62%, ${mix("#000", 26)}), var(--cloth); box-shadow: 0 5px 8px rgb(0 0 0 / 0.42); color: ${INK}; transform: translateX(calc((var(--sf-progress, 0.5) - 0.5) * var(--slide) * var(--flip))); }
.rp__pile li:nth-child(5n + 2) { --cloth: var(--sky); --slide: -52px; inline-size: 94%; margin-inline-start: 1%; }
.rp__pile li:nth-child(5n + 3) { --cloth: var(--coral); --slide: 44px; inline-size: 88%; margin-inline-start: 9%; }
.rp__pile li:nth-child(5n + 4) { --cloth: ${KRAFT}; --slide: -30px; inline-size: 95%; margin-inline-start: 3%; }
.rp__pile li:nth-child(5n) { --cloth: var(--rose); --slide: 48px; inline-size: 98%; margin-inline-start: 0; }
.rp__spine { display: flex; flex: 1; align-items: center; gap: clamp(8px, 1vw, 16px); min-inline-size: 0; margin-inline-start: 12px; padding-inline: 10px clamp(10px, 1.4vw, 22px); border-inline: 5px double ${mix(INK, 62)}; }
.rp__photo { display: block; flex: none; overflow: hidden; inline-size: clamp(44px, 3.6vw, 60px); aspect-ratio: 1; border-radius: 50%; background: #fff; }
.rp__photo img { inline-size: 100%; block-size: 100%; padding: 4px; object-fit: contain; }
.rp__name { flex: 1; min-inline-size: 0; overflow: hidden; font-family: var(--sf-font-heading); font-size: clamp(23px, 2.4vw, 42px); font-weight: 700; line-height: 1.35; text-overflow: ellipsis; white-space: nowrap; }
.rp[dir="ltr"] .rp__name { font-size: clamp(17px, 1.7vw, 30px); }
${COST_CSS("rp__cost", "clamp(28px, 2.7vw, 46px)")}
.rp__pages { display: grid; flex: none; place-items: center; inline-size: clamp(60px, 7vw, 116px); margin-block: 5px; background: linear-gradient(calc(var(--flip) * 90deg), rgb(0 0 0 / 0.35), transparent 22%), repeating-linear-gradient(0deg, #cbb98c 0 1px, #f8efd6 1px 4px); }
${ADD_CSS("rp__add", INK, "#fff", VIOLET)}
.rp .rp__add { min-inline-size: 46px; min-block-size: 46px; }
.rp__spine:hover .rp__name { text-decoration: underline; text-underline-offset: 0.2em; }
@media (max-width: 899px) { .rp { padding-block-start: 104px; } .rp__pile { inline-size: 100%; } .rp__pile li, .rp__pile li:nth-child(n) { --slide: 14px; inline-size: 96%; margin-inline-start: 0; } .rp[dir] h2 { font-size: clamp(40px, 13.6vw, 80px); } .rp[dir="ltr"] h2 { font-size: clamp(30px, 9.4vw, 60px); } .rp__spine { gap: 8px; margin-inline-start: 8px; padding-inline: 6px 8px; } .rp__photo { inline-size: 40px; } .rp[dir] .rp__name { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; font-size: 21px; line-height: 1.15; white-space: normal; } .rp[dir="ltr"] .rp__name { font-size: 16px; } .rp__pages { inline-size: 56px; } .rp__pile li:nth-child(even) { margin-inline-start: 4%; } .rp__cost { flex-direction: column; align-items: center; gap: 1px; } .rp__cost small { font-size: 11px; } }
@media (prefers-reduced-motion: reduce) { .rp__pile li { transform: none; } }`,
    schema: {
      name: bi("كومة كتب على مكتب", "A pile of spines"),
      settings: [...HEAD_SETTINGS, productsSetting(6, { source: "best-sellers" }), photoSetting("image", "صورة الخلفية", "Background photo"), ...BUY_SETTINGS, ...colors("coral", "sky", "rose")],
    },
  };
}

/** Each product as a plate on a coloured page (the white plate keeps a cover's own colours) whose lower corner is folded: the fold is the add button. */
export function foldedPages(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="rf" dir="{{ shop.dir }}" ${vars("coral", "sky", "rose")}>
${HEAD("rf")}
<ul class="rf__list">{%- for p in s.items -%}<li class="rf__page"${MO.item}><a class="rf__link" href="{{ p.url }}"><span class="rf__photo">${photo("(min-width: 900px) 24vw, 48vw")}</span><span class="rf__name">{{ p.title }}</span>${cost("rf__cost")}</a>${buy("rf__fold", { bare: true, icon: PLUS })}</li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${ROOT("rf")}
.rf { padding-block: clamp(34px, 4.4vw, 80px) clamp(40px, 5vw, 92px); background: ${PAGE}; }
${HEAD_CSS("rf")}
.rf h2 { color: ${VIOLET}; }
.rf__head { max-inline-size: 1680px; margin-inline: auto; padding-inline: ${PAD}; }
.rf .rf__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; max-inline-size: 1680px; margin-block-start: clamp(12px, 1.6vw, 28px); margin-inline: auto; padding-inline: ${PAD}; }
.rf__page { --tint: ${GOLD}; --fold: clamp(64px, 5.8vw, 100px); position: relative; isolation: isolate; display: flex; background: linear-gradient(calc(var(--flip) * 90deg), ${mix(INK, 16)}, transparent 9%), var(--tint); }
.rf__page:nth-child(8n + 2), .rf__page:nth-child(8n + 8) { --tint: var(--sky); }
.rf__page:nth-child(8n + 3) { --tint: var(--rose); }
.rf__page:nth-child(8n + 4), .rf__page:nth-child(8n + 5) { --tint: var(--coral); }
.rf__page:nth-child(8n + 6) { --tint: ${KRAFT}; }
.rf__link { display: flex; flex: 1; flex-direction: column; min-inline-size: 0; padding: clamp(12px, 1.4vw, 24px) clamp(12px, 1.4vw, 24px) clamp(12px, 1.3vw, 22px); }
.rf__photo { display: block; overflow: hidden; isolation: isolate; margin-block-end: 8px; aspect-ratio: 1; background: #fffdf6; box-shadow: inset 0 0 0 1px ${mix(INK, 14)}; }
.rf__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} transition: transform 0.4s ease; }
.rf__link:hover img { transform: scale(1.07) rotate(-2deg); }
.rf__name { ${NAME} flex: 1; padding-inline-end: 10px; font-size: clamp(16px, 1.45vw, 24px); font-weight: 700; line-height: 1.4; }
${COST_CSS("rf__cost", "clamp(42px, 4.6vw, 80px)")}
.rf__cost { align-items: end; align-content: end; min-block-size: calc(var(--fold) - 10px); margin-block-start: 4px; padding-inline-end: calc(var(--fold) * 0.72); }
.rf .rf__fold { position: absolute; inset-block-end: 0; inset-inline-end: 0; display: grid; align-items: start; justify-items: start; inline-size: var(--fold); block-size: var(--fold); padding: calc(var(--fold) * 0.14); background: linear-gradient(calc(var(--flip) * -45deg), ${PAGE} 50%, ${mix(INK, 34, "var(--tint)")} 50% 53%, ${mix("#fff", 72, "var(--tint)")} 53%); }
.rf__fold svg { inline-size: clamp(24px, 2vw, 32px); block-size: auto; stroke-width: 2.6; }
.rf .rf__fold:hover { background: linear-gradient(calc(var(--flip) * -45deg), ${PAGE} 50%, ${INK} 50%); color: #fff; }
.rf .rf__fold.is-sold { inline-size: auto; block-size: auto; padding: 14px; background: none; color: inherit; font-size: 13px; font-weight: 700; }
@media (min-width: 900px) { .rf .rf__list { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: clamp(12px, 1.2vw, 20px); } }
@media (max-width: 899px) { .rf .rf__list { padding-inline: 12px; } .rf__cost b { font-size: 38px; } .rf__cost small { font-size: 11px; } .rf[dir="ltr"] .rf__cost b { font-size: 33px; } }`,
    schema: { name: bi("صفحات بزاوية مطوية", "Pages with folded corners"), settings: [...HEAD_SETTINGS, productsSetting(8, { category: 2 }), ...BUY_SETTINGS, ...colors("coral", "sky", "rose")] },
  };
}

/** An open picture book: the photo fills one page, the category's products are the plates of the other. */
export function pictureSpread(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="rs" dir="{{ shop.dir }}">
<div class="rs__book">
<div class="rs__left"${MO.media}>${picture("image", "rs__img", "(min-width: 900px) 46vw, 92vw", { alt: "image_alt" })}</div>
<div class="rs__right">
${HEAD("rs")}
<ul class="rs__list">{%- for p in s.items -%}<li><a class="rs__plate" href="{{ p.url }}"><span class="rs__photo">${photo("(min-width: 900px) 18vw, 42vw")}</span><span class="rs__name">{{ p.title }}</span></a><span class="rs__foot">${cost("rs__cost")}${buy("rs__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul>
</div></div>
</section>
{%- endif -%}`,
    css: `${ROOT("rs")}
.rs { padding: clamp(28px, 4vw, 76px) clamp(14px, 3vw, 56px) clamp(38px, 4.8vw, 90px); background: ${GOLD}; }
${HEAD_CSS("rs")}
.rs h2 { color: ${VIOLET}; font-size: clamp(56px, 6.6vw, 124px); line-height: 1.08; }
.rs[dir="ltr"] h2 { font-size: clamp(40px, 4.8vw, 88px); }
.rs__book { position: relative; display: grid; max-inline-size: 1640px; margin-inline: auto; border: clamp(8px, 0.9vw, 16px) solid ${VIOLET}; border-radius: 10px; background: #fffaf0; box-shadow: 0 24px 40px ${mix(INK, 34)}; }
.rs__left { position: relative; overflow: hidden; aspect-ratio: 1.05; background: ${KRAFT}; }
.rs__img { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; object-fit: cover; object-position: 50% 78%; }
.rs__right { min-inline-size: 0; padding: clamp(18px, 2.6vw, 48px); }
.rs .rs__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(14px, 1.8vw, 32px) clamp(12px, 2vw, 40px); margin-block-start: clamp(10px, 1.4vw, 24px); }
.rs__plate { display: grid; gap: 6px; }
.rs__photo { display: block; aspect-ratio: 1.12; }
.rs__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} transition: transform 0.35s ease; }
.rs__plate:hover img { transform: scale(1.06); }
.rs__name { ${NAME} font-size: clamp(16px, 1.3vw, 22px); font-weight: 700; line-height: 1.4; }
.rs__foot { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding-block-start: 6px; border-block-start: 3px solid ${INK}; }
${COST_CSS("rs__cost", "clamp(36px, 3.4vw, 60px)")}
${ADD_CSS("rs__add", VIOLET, ON_VIOLET)}
@media (min-width: 900px) {
  .rs__book { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .rs__left { aspect-ratio: auto; min-block-size: 640px; }
  .rs__right { padding-inline-start: clamp(40px, 5.4vw, 100px); }
  .rs__book::before, .rs__book::after { content: ""; position: absolute; z-index: 1; inset-block: 0; inline-size: 9%; pointer-events: none; }
  .rs__book::before { inset-inline-end: 50%; background: linear-gradient(calc(var(--flip) * -90deg), ${mix(INK, 46)}, transparent); }
  .rs__book::after { inset-inline-start: 50%; background: linear-gradient(calc(var(--flip) * 90deg), ${mix(INK, 34)}, transparent); }
}
@media (max-width: 899px) { .rs__left::after { content: ""; position: absolute; inset: 82% 0 0; background: linear-gradient(transparent, ${mix(INK, 40)}); } .rs__cost small { font-size: 11px; } }`,
    schema: {
      name: bi("كتاب مصوّر مفتوح", "An open picture book"),
      settings: [...HEAD_SETTINGS, productsSetting(4, { category: 3 }), photoSetting("image", "صورة الصفحة", "Page photo"), T("image_alt", "وصف الصورة", "Photo description"), ...BUY_SETTINGS],
    },
  };
}

/** A spiral exercise book, open across the page: two categories on its ruled lines. */
export function ruledBook(): KitSection {
  const row = (list: string) =>
    `{%- if s.${list}.size > 0 -%}<ul class="ru__list" data-sf-rail>{%- for p in s.${list} -%}<li${MO.item}><a class="ru__link" href="{{ p.url }}"><span class="ru__photo">${photo("(min-width: 900px) 17vw, 46vw")}</span><span class="ru__name">{{ p.title }}</span></a><span class="ru__foot">${cost("ru__cost")}${buy("ru__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul>{%- endif -%}`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- assign total = s.items.size | plus: s.more.size -%}{%- if total > 0 -%}
<section class="ru" dir="{{ shop.dir }}" ${vars("coral", "sky")}>
<div class="ru__wire" aria-hidden="true"></div>
<div class="ru__sheet">
${HEAD("ru")}
${row("items")}${row("more")}
</div></section>
{%- endif -%}`,
    css: `${ROOT("ru")}
.ru { --line: clamp(38px, 3vw, 48px); background: ${VIOLET}; }
.ru__wire { position: absolute; z-index: 2; inset-inline: 0; inset-block-start: 0; block-size: 62px; background: linear-gradient(90deg, transparent 17px, #f4f1ea 17px 21px, #8d8a9c 21px 24px, transparent 24px) 50% 0 / 44px 40px repeat-x, radial-gradient(circle, ${VIOLET} 7px, transparent 8px) 50% 30px / 44px 18px repeat-x; }
.ru__sheet { --margin: clamp(14px, 6vw, 120px); margin-block-start: 18px; padding: 62px 0 clamp(36px, 4.4vw, 80px); background: linear-gradient(calc(var(--flip) * 90deg), transparent 0 calc(var(--margin) - 8px), var(--coral) calc(var(--margin) - 8px) calc(var(--margin) - 5px), transparent calc(var(--margin) - 5px) calc(var(--margin) - 2px), var(--coral) calc(var(--margin) - 2px) var(--margin), transparent var(--margin)), repeating-linear-gradient(transparent 0 calc(var(--line) - 2px), ${mix("var(--sky)", 55)} calc(var(--line) - 2px) var(--line)), #fffdf6; }
${HEAD_CSS("ru")}
.ru h2 { color: ${VIOLET}; }
.ru__head { padding-inline: calc(var(--margin) + 10px) ${PAD}; }
.ru__list { ${RAIL} gap: 10px; }
.ru .ru__list { padding-inline: calc(var(--margin) + 8px) ${PAD}; scroll-padding-inline: calc(var(--margin) + 8px); }
.ru__list::-webkit-scrollbar { display: none; }
.ru__list li { display: flex; flex: 0 0 46%; flex-direction: column; scroll-snap-align: start; padding-block-start: 14px; }
.ru__link { display: flex; flex: 1; flex-direction: column; }
/* The paper itself, so the ruled lines stop at the photo. */
.ru__photo { isolation: isolate; display: block; aspect-ratio: 1; background: #fffdf6; }
.ru__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} transition: transform 0.35s ease; }
.ru__link:hover img { transform: rotate(-4deg) scale(1.05); }
.ru__name { ${NAME} font-size: clamp(16px, 1.25vw, 21px); font-weight: 700; line-height: 1.4; }
.ru__foot { display: flex; align-items: center; justify-content: space-between; gap: 4px; padding-inline-end: 6px; }
${COST_CSS("ru__cost", "clamp(36px, 3.3vw, 58px)")}
.ru__cost { color: ${VIOLET}; }
${ADD_CSS("ru__add", "var(--coral)", INK)}
@media (min-width: 900px) { .ru__list li { flex: 1 1 0; min-inline-size: 170px; max-inline-size: 330px; } .ru__list { gap: clamp(14px, 1.6vw, 30px); } }
@media (max-width: 899px) { .ru__cost small { font-size: 11px; } }`,
    schema: {
      name: bi("دفتر بسلك وسطور", "A ruled exercise book"),
      settings: [
        ...HEAD_SETTINGS,
        productsSetting(6, { category: 5, label: ["السطر الأول", "First row"] }),
        productsSetting(6, { id: "more", category: 6, label: ["السطر الثاني", "Second row"] }),
        ...BUY_SETTINGS,
        ...colors("coral", "sky"),
      ],
    },
  };
}

/** The kit newsletter as a bookplate glued to printed endpaper. */
export function bookplate(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl.nl--stack { ${FANS(CORAL, mix("#fff", 26, CORAL), 124)} }
.nl.nl--stack .nl__inner { max-inline-size: 1040px; padding-block: clamp(44px, 6vw, 104px); }
.nl.nl--stack .nl__card { gap: 6px; padding: clamp(26px, 3.4vw, 60px) clamp(28px, 5vw, 90px); background: ${PAGE}; box-shadow: inset 0 0 0 10px ${PAGE}, inset 0 0 0 13px ${VIOLET}, inset 0 0 0 17px ${PAGE}, inset 0 0 0 18px ${VIOLET}, 0 14px 30px ${mix(INK, 40)}; }
.nl.nl--stack .nl__title { color: ${VIOLET}; font-size: clamp(60px, 8vw, 146px); font-weight: 700; line-height: 1.12; }
.nl.nl--stack[dir="ltr"] .nl__title { font-size: clamp(40px, 5.6vw, 100px); line-height: 1.04; }
.nl.nl--stack .nl__line { color: ${INK}; font-size: clamp(17px, 1.4vw, 22px); font-weight: 600; }`,
  };
}

/** The kit header as a masthead: the store's name in the middle, a double rule under it. */
export function mastheadHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    css: `${base.css}
.hb .hb__shell { border-block-end: 5px double ${VIOLET}; }
.hb .hb__note { background: ${VIOLET}; color: ${ON_VIOLET}; }
.hb .hb__name { color: ${VIOLET}; font-size: clamp(38px, 4vw, 66px); font-weight: 700; line-height: 1.2; }
.hb[dir="ltr"] .hb__name { font-size: clamp(30px, 3vw, 48px); }
.hb .hb__link { padding-inline: 12px; border-radius: 0; font-weight: 700; }
.hb .hb__link:hover { background: none; color: ${VIOLET}; text-decoration: underline; text-decoration-thickness: 3px; }
.hb .hb__cart { background: ${VIOLET}; color: ${ON_VIOLET}; }
.hb .hb__cart:hover { background: ${INK}; }
@media (min-width: 960px) { .hb .hb__nav { flex-wrap: nowrap; } }`,
  };
}

/** The kit footer under the edges of a closed book's pages; the store's name stands on its cover. */
export function pageEdgeFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb::before { content: ""; display: block; block-size: clamp(24px, 2.8vw, 48px); background: linear-gradient(${mix(INK, 34)}, transparent 40%), repeating-linear-gradient(#cbb98c 0 1px, #f8efd6 1px 4px); }
.fb .fb__name { color: ${GOLD}; font-size: clamp(40px, 4vw, 64px); font-weight: 700; }
.fb .fb__h { color: ${GOLD}; font-size: 28px; font-weight: 700; }
.fb[dir="ltr"] .fb__h { font-size: 22px; }
.fb .fb__big { margin-block: clamp(20px, 3vw, 50px) clamp(10px, 2vw, 34px); color: ${GOLD}; font-size: clamp(190px, 34vw, 580px); font-weight: 700; line-height: 1.3; }
.fb[dir="ltr"] .fb__big { font-size: clamp(120px, 32vw, 560px); line-height: 1; }`,
  };
}
