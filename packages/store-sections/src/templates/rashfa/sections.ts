/**
 * Rashfa's own sections: a juice bar where every drink stands in its own
 * colour. Fruit floats around the bottles, categories are drops, the newest
 * drinks are a wall of flavour columns that open on hover (the signature).
 * The colours after the theme's own are settings of the section, so a seller
 * matches them to the drinks. No script. No React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, CUTOUT, GUTTER, linkSetting, MO, moWords, PAD, photo, photoSetting, picture, PLUS, price,
  productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";

/** Four drink colours a list goes through in turn. */
const FLAVOURS = [
  ["flavour_1", "اللون الأول", "Colour 1", "#ffb24d"],
  ["flavour_2", "اللون الثاني", "Colour 2", "#ff9db4"],
  ["flavour_3", "اللون الثالث", "Colour 3", "#c9e265"],
  ["flavour_4", "اللون الرابع", "Colour 4", "#ffe27a"],
] as const;
const FLAVOUR_SETTINGS = FLAVOURS.map(([id, ar, en, value]) => ({ id, type: "color", label: bi(ar, en), default: value }));
const FLAVOUR_VARS = `style="${FLAVOURS.map(([id], i) => `--f${i}: {{ s.${id} }}`).join("; ")}"`;
const flavourCss = (cls: string) => FLAVOURS.map((_, i) => `.${cls}:nth-child(4n + ${i + 1}) { --f: var(--f${i}); }`).join("\n");

/** A wave that ends a band; `fill` is the next band's colour. */
const wave = (cls: string) =>
  `<svg class="${cls}" viewBox="0 0 1440 90" aria-hidden="true"><path fill="currentColor" d="M0 46C160 96 330 92 520 52S900-6 1090 26s250 62 350 30v34H0Z"/></svg>`;

const HEAD_CSS = (cls: string) => `
.${cls}__head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 10px 24px; }
.${cls} h2 { color: inherit; font-size: clamp(38px, 5.4vw, 84px); font-weight: 800; line-height: 1.14; }
.${cls}__all { display: inline-flex; align-items: center; gap: 8px; min-block-size: 46px; font-size: 18px; font-weight: 700; text-decoration: underline; text-decoration-thickness: 3px; text-underline-offset: 0.35em; }
.${cls}__all:hover { color: var(--sf-brand); }
${ARROW_CSS}`;
const HEAD = (cls: string, extra = "") => `<div class="${cls}__head">{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}${extra}
{%- if s.button != blank and s.link != blank -%}<a class="${cls}__all" href="{{ s.link }}" data-setting="button">{{ s.button }}${ARROW}</a>{%- endif -%}</div>`;
const HEAD_SETTINGS = [T("heading", "العنوان", "Heading"), T("button", "نص رابط عرض الكل", "View-all text", ["كل المشروبات", "All drinks"]), linkSetting()];

/** The heading behind and around the bottles, fruit drifting at different speeds. */
export function splashHero(): KitSection {
  const fruit = (n: number) => `{%- if s.fruit_${n} -%}<img class="rh__fruit rh__fruit--${n}" src="{{ s.fruit_${n} | image_url }}" alt="" loading="eager" decoding="async" sizes="(min-width: 900px) 18vw, 30vw">{%- endif -%}`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
<section class="rh" dir="{{ shop.dir }}" data-sf-scroll="track" aria-label="${tr("الرئيسية", "Hero")}">
<div class="rh__in">
<h1 data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>
<div class="rh__stage"><span class="rh__sun" aria-hidden="true"></span>${picture("image", "rh__img", "(min-width: 900px) 44vw, 88vw", { eager: true, alt: "image_alt" })}
${fruit(1)}${fruit(2)}${fruit(3)}</div>
<div class="rh__foot">
{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="rh__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}${ARROW}</a>{%- endif -%}
</div></div>
${wave("rh__wave")}
</section>`,
    css: `${BASE_CSS}
.rh { position: relative; box-sizing: border-box; overflow: hidden; background: var(--sf-shelf); color: var(--sf-ink); }
.rh * { box-sizing: border-box; }
.rh__in { position: relative; display: grid; justify-items: center; max-inline-size: 1560px; margin-inline: auto; padding: clamp(20px, 2.4vw, 40px) ${PAD} clamp(74px, 8vw, 128px); text-align: center; }
.rh h1 { max-inline-size: 11em; color: var(--sf-brand); font-size: clamp(56px, 12.4vw, 206px); font-weight: 800; line-height: 1.02; }
.rh__stage { position: relative; display: grid; place-items: center; inline-size: min(100%, 940px); margin-block-start: clamp(-96px, -5.4vw, -20px); }
.rh[dir="rtl"] .rh__stage { margin-block-start: 0; }
.rh__sun { position: absolute; inset-block-start: 16%; inline-size: min(82%, 640px); aspect-ratio: 1; border-radius: 50%; background: var(--sf-sun); }
.rh__img { position: relative; z-index: 1; inline-size: min(88%, 620px); block-size: auto; filter: drop-shadow(0 28px 26px rgb(60 10 60 / 0.28)); }
.rh__fruit { position: absolute; z-index: 2; inline-size: clamp(82px, 14vw, 210px); block-size: auto; transform: translateY(calc((var(--sf-progress, 0.5) - 0.5) * var(--drift))) rotate(calc((var(--sf-progress, 0.5) - 0.5) * 60deg)); }
.rh__fruit--1 { --drift: -260px; inset-block-start: 8%; inset-inline-start: -4%; }
.rh__fruit--2 { --drift: 200px; inset-block-start: 56%; inset-inline-end: -7%; }
.rh__fruit--3 { --drift: -420px; inset-block-start: 14%; inset-inline-end: 1%; }
.rh__foot { position: relative; z-index: 3; display: grid; justify-items: center; gap: 16px; margin-block-start: clamp(10px, 1.6vw, 24px); }
.rh__foot p { max-inline-size: 30em; font-size: clamp(18px, 1.6vw, 24px); font-weight: 600; }
.rh__btn { display: inline-flex; align-items: center; gap: 10px; min-block-size: 62px; padding-inline: 34px; border-radius: 999px; background: var(--sf-ink); color: var(--sf-paper); font-size: 20px; font-weight: 700; text-decoration: none; }
.rh__btn:hover { background: var(--sf-brand); color: var(--sf-brand-ink); }
.rh__wave { position: absolute; inset-inline: 0; inset-block-end: -1px; display: block; inline-size: max(100%, 760px); block-size: auto; color: var(--sf-paper); }
${ARROW_CSS}
@media (prefers-reduced-motion: reduce) { .rh__fruit { transform: none; } }
@media (min-width: 900px) { .rh__foot { position: absolute; inset-block-end: clamp(120px, 11vw, 190px); inset-inline: ${GUTTER}; justify-items: start; text-align: start; pointer-events: none; } .rh__foot > * { pointer-events: auto; } .rh__foot p { max-inline-size: 15em; } }`,
    schema: {
      name: bi("هيرو الفواكه والزجاجات", "Hero, bottles and fruit"),
      settings: [
        T("heading", "العنوان", "Heading", ["جديدنا البارد", "Something cold"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "صورة المنتج (بخلفية شفافة)", "Product photo (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        photoSetting("fruit_1", "صورة حول المنتج 1", "Photo around it 1"),
        photoSetting("fruit_2", "صورة حول المنتج 2", "Photo around it 2"),
        photoSetting("fruit_3", "صورة حول المنتج 3", "Photo around it 3"),
      ],
    },
  };
}

/** Categories as tall drops, the drink rising from the bottom of each. */
export function drops(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="rc" dir="{{ shop.dir }}" ${FLAVOUR_VARS}>
{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
<ul class="rc__list" data-sf-rail>{%- for c in s.categories -%}<li class="rc__item"${MO.item}><a href="{{ c.url }}"><b>{{ c.title }}</b><span class="rc__photo">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 22vw, 46vw">{%- endif -%}</span></a></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.rc { box-sizing: border-box; background: var(--sf-paper); color: var(--sf-ink); padding-block: clamp(22px, 3vw, 48px) clamp(36px, 5vw, 84px); }
.rc * { box-sizing: border-box; }
.rc h2 { margin-block-end: clamp(18px, 2.4vw, 36px); padding-inline: ${PAD}; font-size: clamp(38px, 5.4vw, 84px); font-weight: 800; line-height: 1.14; text-align: center; }
.rc__list { ${RAIL} gap: 14px; max-inline-size: var(--sf-max-width); margin: 0 auto; padding: 0 ${PAD}; list-style: none; scroll-padding-inline: ${PAD}; }
.rc__list::-webkit-scrollbar { display: none; }
.rc__item { flex: 0 0 46%; scroll-snap-align: start; }
${flavourCss("rc__item")}
.rc__item a { isolation: isolate; display: flex; flex-direction: column; align-items: center; justify-content: space-between; overflow: hidden; block-size: 100%; min-block-size: clamp(250px, 30vw, 450px); padding: clamp(40px, 4.4vw, 66px) 12px 0; border-radius: 300px 300px 36px 36px; background: var(--f); text-align: center; text-decoration: none; }
.rc__item b { max-inline-size: 7em; font-family: var(--sf-font-heading); font-size: clamp(22px, 2.2vw, 34px); font-weight: 800; line-height: 1.25; }
.rc__photo { display: block; inline-size: 116%; margin-inline: -8%; aspect-ratio: 1; }
.rc__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} transition: transform 0.45s ease; transform-origin: 50% 100%; }
.rc__item a:hover img { transform: scale(1.1); }
@media (min-width: 900px) { .rc__item { flex: 1 1 0; } .rc__list { gap: 20px; } }`,
    schema: { name: bi("أقسام بشكل قطرة", "Categories as drops"), settings: [T("heading", "العنوان", "Heading"), categoriesSetting(5), ...FLAVOUR_SETTINGS] },
  };
}

/** The flavour wall (the signature): one full-height column per drink, edge to edge; the one under the pointer opens. */
export function flavourWall(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="rw" dir="{{ shop.dir }}" ${FLAVOUR_VARS}>
<div class="rw__top">${HEAD("rw")}</div>
<ul class="rw__wall" data-sf-rail>{%- for p in s.items -%}<li class="rw__col">
<a class="rw__link" href="{{ p.url }}"><span class="rw__name">{{ p.title }}</span><span class="rw__photo">${photo("(min-width: 900px) 26vw, 74vw")}</span></a>
<span class="rw__foot">${price("rw__price")}${buy("rw__buy", { icon: PLUS })}</span></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.rw { box-sizing: border-box; background: var(--sf-ink); color: var(--sf-paper); }
.rw * { box-sizing: border-box; }
.rw__top { max-inline-size: var(--sf-max-width); margin-inline: auto; padding: clamp(40px, 5vw, 80px) ${PAD} clamp(20px, 2.6vw, 40px); }
${HEAD_CSS("rw")}
.rw__all:hover { color: var(--sf-sun); }
.rw__wall { ${RAIL} margin: 0; padding: 0; list-style: none; }
.rw__wall::-webkit-scrollbar { display: none; }
.rw__col { isolation: isolate; overflow: hidden; display: flex; flex: 0 0 74%; flex-direction: column; min-block-size: 520px; padding: 26px 20px 22px; background: var(--f); color: var(--sf-ink); scroll-snap-align: start; transition: flex-grow 0.5s cubic-bezier(0.2, 0.7, 0.2, 1); }
${flavourCss("rw__col")}
.rw__link { display: flex; flex: 1; flex-direction: column; min-inline-size: 0; text-decoration: none; }
.rw__name { font-family: var(--sf-font-heading); font-size: clamp(32px, 3vw, 50px); font-weight: 800; line-height: 1.12; }
.rw__photo { display: grid; flex: 1; place-items: center; }
.rw__photo img { inline-size: 100%; block-size: auto; aspect-ratio: 1; transform: scale(1.22); object-fit: contain; ${CUTOUT} transition: transform 0.5s cubic-bezier(0.2, 0.7, 0.2, 1); }
.rw__foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
.rw__price { font-size: clamp(26px, 2.4vw, 38px); font-weight: 800; }
.rw__price s { font-size: 16px; font-weight: 500; }
.rw__buy { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-block-size: 50px; padding-inline: 18px; border-radius: 999px; background: var(--sf-ink); color: var(--sf-paper); font-weight: 700; text-decoration: none; white-space: nowrap; }
.rw__buy:hover { background: var(--sf-brand); color: var(--sf-brand-ink); }
.rw__buy.is-sold { background: transparent; color: var(--sf-ink); }
@media (min-width: 900px) {
  .rw__wall { overflow: hidden; }
  .rw__col { flex: 1 1 0; min-inline-size: 0; min-block-size: clamp(600px, 48vw, 760px); padding: 34px 26px 28px; }
  .rw__photo img { transform: scale(1.34); }
}
@media (min-width: 900px) and (hover: hover) { .rw__col:hover { flex-grow: 1.45; } .rw__col:hover img { transform: scale(1.2) rotate(-3deg); } }
@media (prefers-reduced-motion: reduce) { .rw__col, .rw__photo img { transition: none; } }`,
    schema: { name: bi("جدار النكهات", "Flavour wall"), settings: [...HEAD_SETTINGS, productsSetting(4), ...FLAVOUR_SETTINGS, ...BUY_SETTINGS] },
  };
}

/** One category: its first drink large on a panel, the next three as rows. */
export function duo(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="rd" dir="{{ shop.dir }}"><div class="rd__in">
{%- for p in s.items limit: 1 -%}<article class="rd__big"${MO.media}><a class="rd__link" href="{{ p.url }}"><span class="rd__title">{{ p.title }}</span><span class="rd__photo">${photo("(min-width: 900px) 44vw, 90vw")}</span></a><span class="rd__foot">${price("rd__price")}${buy("rd__buy", { icon: PLUS })}</span></article>{%- endfor -%}
<div class="rd__side">${HEAD("rd")}
<ul class="rd__list">{%- for p in s.items offset: 1 -%}<li class="rd__row"${MO.item}><a class="rd__link rd__link--row" href="{{ p.url }}"><span class="rd__thumb">${photo("140px")}</span><span class="rd__name">{{ p.title }}</span>${price("rd__price")}</a>${buy("rd__add", { bare: true, icon: PLUS })}</li>{%- endfor -%}</ul>
</div></div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.rd { box-sizing: border-box; background: var(--sf-paper); color: var(--sf-ink); }
.rd * { box-sizing: border-box; }
.rd__in { display: grid; gap: clamp(26px, 4vw, 72px); max-inline-size: var(--sf-max-width); margin-inline: auto; padding: clamp(40px, 6vw, 104px) ${PAD}; }
${HEAD_CSS("rd")}
.rd__big { isolation: isolate; display: flex; flex-direction: column; padding: clamp(22px, 2.6vw, 40px); border-radius: var(--sf-radius); background: var(--sf-sun); }
.rd__link { flex: 1; min-inline-size: 0; text-decoration: none; }
.rd__title { display: block; font-family: var(--sf-font-heading); font-size: clamp(32px, 3.4vw, 54px); font-weight: 800; line-height: 1.15; }
.rd__photo { display: block; inline-size: min(100%, 560px); margin: 12px auto 16px; padding: 5%; aspect-ratio: 1; border-radius: 50%; background: #fff; }
.rd__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} transition: transform 0.45s ease; }
.rd__big:hover .rd__photo img { transform: scale(1.05) rotate(-2deg); }
.rd__foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.rd__price { font-size: 20px; font-weight: 800; }
.rd__foot .rd__price { font-size: 28px; }
.rd__price s { color: var(--sf-muted); font-size: 0.7em; font-weight: 500; }
.rd__buy { display: inline-flex; align-items: center; gap: 8px; min-block-size: 54px; padding-inline: 24px; border-radius: 999px; background: var(--sf-ink); color: var(--sf-paper); font-weight: 700; text-decoration: none; }
.rd__buy:hover, .rd__add:hover { background: var(--sf-brand); color: var(--sf-brand-ink); }
.rd__buy.is-sold, .rd__add.is-sold { inline-size: auto; background: transparent; color: var(--sf-ink); }
.rd__side { min-inline-size: 0; align-self: center; }
.rd__list { display: grid; margin: clamp(14px, 2vw, 30px) 0 0; padding: 0; list-style: none; }
.rd__row { display: flex; align-items: center; gap: 14px; padding-block: 14px; border-block-start: 2px solid var(--sf-ink); }
.rd__link--row { display: grid; grid-template-columns: 92px minmax(0, 1fr); align-items: center; gap: 0 18px; }
.rd__thumb { grid-row: span 2; isolation: isolate; overflow: hidden; aspect-ratio: 1; border-radius: 50%; background: color-mix(in srgb, var(--sf-shelf) 30%, #fff); }
.rd__thumb img { inline-size: 100%; block-size: 100%; padding: 8px; object-fit: contain; ${CUTOUT} }
.rd__name { align-self: end; font-family: var(--sf-font-heading); font-size: clamp(22px, 2vw, 32px); font-weight: 700; line-height: 1.25; }
.rd__link--row .rd__price { align-self: start; }
.rd__link--row:hover .rd__name { color: var(--sf-brand); }
.rd__add { display: grid; flex: none; place-items: center; inline-size: 54px; block-size: 54px; border-radius: 50%; background: var(--sf-ink); color: var(--sf-paper); }
@media (min-width: 900px) { .rd__in { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } }`,
    schema: { name: bi("مشروب كبير وقائمة", "One big drink and a list"), settings: [...HEAD_SETTINGS, productsSetting(4, { category: 4 }), ...BUY_SETTINGS] },
  };
}

/** Round-bottomed cards on the lilac band; the bottle stands out of the card. */
export function tallCards(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="rt" dir="{{ shop.dir }}">${wave("rt__wave")}
<div class="rt__in">${HEAD("rt")}
<ul class="rt__list">{%- for p in s.items -%}<li class="rt__card"${MO.item}><a class="rt__link" href="{{ p.url }}"><span class="rt__photo">${photo("(min-width: 900px) 20vw, 46vw")}</span><b>{{ p.title }}</b>${price("rt__price")}</a>${buy("rt__buy", { icon: PLUS })}</li>{%- endfor -%}</ul>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.rt { position: relative; box-sizing: border-box; overflow: hidden; background: var(--sf-shelf); color: var(--sf-ink); }
.rt * { box-sizing: border-box; }
.rt__wave { position: absolute; inset-inline: 0; inset-block-start: -1px; display: block; inline-size: max(100%, 760px); block-size: auto; color: var(--sf-paper); transform: scaleY(-1); }
.rt__in { max-inline-size: var(--sf-max-width); margin-inline: auto; padding: clamp(78px, 9vw, 150px) ${PAD} clamp(44px, 6vw, 96px); }
${HEAD_CSS("rt")}
.rt__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; margin: clamp(20px, 2.6vw, 40px) 0 0; padding: 0; list-style: none; }
.rt__card { display: flex; flex-direction: column; padding: 12px 12px 14px; border-radius: 34px 34px 40px 40px; background: #fff; text-align: center; }
.rt__link { display: grid; flex: 1; align-content: start; justify-items: center; gap: 2px; text-decoration: none; }
.rt__photo { display: block; inline-size: 100%; aspect-ratio: 4 / 5; }
.rt__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.45s ease; }
.rt__link:hover img { transform: translateY(-10px) rotate(-3deg); }
.rt__link b { font-family: var(--sf-font-heading); font-size: clamp(20px, 1.8vw, 28px); font-weight: 700; line-height: 1.3; }
.rt__price { color: var(--sf-brand); font-size: 19px; font-weight: 800; }
.rt__price s { color: var(--sf-muted); font-size: 15px; font-weight: 500; }
.rt__buy { display: flex; align-items: center; justify-content: center; gap: 6px; font-size: clamp(15px, 1.2vw, 17px); white-space: nowrap; min-block-size: 54px; margin-block-start: 12px; padding-inline: 10px; border-radius: 999px; background: var(--sf-sun); color: var(--sf-ink); font-weight: 700; text-decoration: none; }
.rt__buy:hover { background: var(--sf-ink); color: var(--sf-paper); }
.rt__buy.is-sold { background: transparent; }
@media (max-width: 480px) { .rt__buy svg { display: none; } }
@media (min-width: 900px) { .rt__list { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 22px; } }`,
    schema: { name: bi("بطاقات مستديرة", "Rounded cards"), settings: [...HEAD_SETTINGS, productsSetting(4, { source: "best-sellers" }), ...BUY_SETTINGS] },
  };
}
