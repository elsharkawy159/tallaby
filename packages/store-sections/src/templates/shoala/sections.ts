/**
 * Shoala's own sections: a street-food counter. A poster hero with the dish
 * bursting out of it, the menu's kinds on plates, a menu board with dotted
 * price lines, a dish beside its own shelf, big order cards and a pizza that
 * turns as the page scrolls. Every list is the store's own; an empty one
 * draws nothing. Logical CSS, no script. No React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, BASKET, bi, buy, BUY_SETTINGS, categoriesSetting, choice, CUTOUT, edge, GUTTER, linkSetting, marqueeCss, mix, MO, moWords,
  PAD, photo, photoSetting, picture, PLUS, price, productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { newsletter } from "../kit/sections/newsletter";

const DARK = "color-mix(in srgb, var(--sf-brand) 76%, #000)";
const HEAD = (cls: string) => `{%- if s.heading != blank -%}<div class="${cls}__head"><h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>
{%- if s.button != blank and s.link != blank -%}<a class="${cls}__all" href="{{ s.link }}" data-setting="button">{{ s.button }}${ARROW}</a>{%- endif -%}</div>{%- endif -%}`;
const HEAD_CSS = (cls: string) => `
.${cls}__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 24px; margin-block-end: clamp(18px, 2.4vw, 34px); }
.${cls}__head h2 { font-size: clamp(36px, 5vw, 76px); font-weight: 400; line-height: 1.15; color: inherit; }
.${cls}__all { display: inline-flex; align-items: center; gap: 8px; min-block-size: 48px; padding-inline: 20px; border: 2px solid currentColor; border-radius: 999px; font-weight: 800; text-decoration: none; }
.${cls}__all:hover { background: var(--sf-ink); border-color: var(--sf-ink); color: var(--sf-paper); }
${ARROW_CSS}`;
const HEAD_SETTINGS = [T("heading", "العنوان", "Heading"), T("button", "نص رابط عرض الكل", "View-all text", ["عرض الكل", "View all"]), linkSetting()];

/** A poster on the brand colour: the heading, the dish over a giant faint word, the first featured dish as a price sticker. */
export function posterHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
<section class="sh" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}">
{%- if s.word != blank -%}<div class="sh__word" aria-hidden="true"><span>{{ s.word }}</span><span>{{ s.word }}</span></div>{%- endif -%}
<div class="sh__in">
<div class="sh__copy">
<h1 data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>
{%- if s.line != blank -%}<p class="sh__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="sh__btn" href="{{ s.link }}" data-setting="button">${BASKET}<span>{{ s.button }}</span></a>{%- endif -%}
</div>
<div class="sh__stage">${picture("image", "sh__dish", "(min-width: 900px) 48vw, 88vw", { eager: true, alt: "image_alt" })}
{%- for p in s.items limit: 1 -%}<a class="sh__tag" href="{{ p.url }}"><span>{{ p.title }}</span><b><bdi>{{ p.price | money }}</bdi></b></a>{%- endfor -%}
</div>
</div>
<div class="sh__edge" aria-hidden="true"></div>
</section>`,
    css: `${BASE_CSS}
.sh { position: relative; box-sizing: border-box; overflow: hidden; background: var(--sf-brand); color: var(--sf-brand-ink); }
.sh *, .sh *::before { box-sizing: border-box; }
.sh__word { position: absolute; inset-inline: 0; inset-block-start: 50%; display: flex; gap: 0.3em; justify-content: center; transform: translateY(-54%); font-family: var(--sf-font-heading); font-size: clamp(230px, 47vw, 760px); line-height: 1; white-space: nowrap; color: ${DARK}; opacity: 0.55; }
.sh__in { position: relative; display: grid; align-items: center; gap: 6px; max-inline-size: var(--sf-max-width); margin-inline: auto; padding: clamp(26px, 4vw, 56px) ${PAD} clamp(34px, 3vw, 48px); }
.sh__copy { position: relative; z-index: 2; display: grid; justify-items: start; gap: clamp(12px, 1.6vw, 24px); }
.sh h1 { max-inline-size: 7em; color: inherit; font-size: clamp(62px, 10.2vw, 168px); font-weight: 400; line-height: 1.04; }
.sh[dir="ltr"] h1 { font-size: clamp(62px, 7.4vw, 122px); }
.sh__line { max-inline-size: 26em; font-size: clamp(18px, 1.5vw, 23px); font-weight: 600; }
.sh__btn { display: inline-flex; align-items: center; gap: 12px; min-block-size: 62px; padding-inline: 30px; border-radius: 999px; background: var(--sf-sun); color: var(--sf-ink); font-size: 20px; font-weight: 800; text-decoration: none; box-shadow: 0 6px 0 var(--sf-ink); transition: transform 0.15s ease, box-shadow 0.15s ease; }
.sh__btn:hover { transform: translateY(3px); box-shadow: 0 3px 0 var(--sf-ink); }
.sh__stage { position: relative; display: grid; place-items: center; }
.sh__dish { inline-size: min(100%, 720px); block-size: auto; filter: drop-shadow(0 34px 30px rgb(40 6 2 / 0.45)); }
.sh__tag { position: absolute; inset-block-start: 2%; inset-inline-start: 0; display: grid; place-content: center; gap: 2px; inline-size: clamp(124px, 13vw, 190px); aspect-ratio: 1; padding: 14px; border-radius: 50%; background: var(--sf-sun); color: var(--sf-ink); font-weight: 700; font-size: clamp(14px, 1.15vw, 18px); line-height: 1.35; text-align: center; text-decoration: none; transform: rotate(-8deg); }
.sh__tag::before { content: ""; position: absolute; inset: 7px; border: 2px dashed currentColor; border-radius: 50%; opacity: 0.55; }
.sh__tag span { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.sh__tag b { font-family: var(--sf-font-heading); font-size: clamp(22px, 2.1vw, 34px); font-weight: 400; line-height: 1.2; }
.sh__edge { position: absolute; inset-inline: 0; inset-block-end: 0; ${edge("checker", "var(--sf-paper)", 30)} }
.sh a:focus-visible { outline-color: currentColor; }
@media (min-width: 900px) { .sh__in { grid-template-columns: minmax(0, 1fr) minmax(0, 1.02fr); min-block-size: min(720px, 82vh); } .sh__stage { margin-block-end: -10px; } }
@media (max-width: 899px) { .sh__stage { margin-block: -6px 14px; } .sh__dish { inline-size: min(94%, 460px); } }`,
    schema: {
      name: bi("هيرو الملصق", "Hero, dish poster"),
      settings: [
        T("heading", "العنوان", "Heading", ["جديدنا على القائمة", "New on the menu"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["اطلب الآن", "Order now"]),
        linkSetting(),
        photoSetting("image", "صورة الطبق (بخلفية شفافة)", "Dish photo (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        T("word", "كلمة كبيرة في الخلفية", "Large word behind the dish"),
        productsSetting(1, { source: "featured", label: ["منتج بطاقة السعر", "Price sticker product"] }),
      ],
    },
  };
}

/** The menu's kinds as plates in a row, over a moving line of their names. */
export function plates(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="sp" dir="{{ shop.dir }}">
<div class="sp__in">
{%- if s.heading != blank -%}<h2 class="sp__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
<ul class="sp__list" data-sf-rail>{%- for c in s.categories -%}<li${MO.item}><a class="sp__item" href="{{ c.url }}">
<span class="sp__plate">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 16vw, 40vw">{%- endif -%}</span>
<span class="sp__name">{{ c.title }}</span></a></li>{%- endfor -%}</ul>
</div>
<div class="sm" aria-hidden="true"><div class="sm__run">{%- for i in (1..2) -%}<div class="sm__set">{%- for j in (1..2) -%}{%- for c in s.categories -%}<span>{{ c.title }}</span>{%- endfor -%}{%- endfor -%}</div>{%- endfor -%}</div></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.sp { box-sizing: border-box; background: var(--sf-paper); color: var(--sf-ink); }
.sp * { box-sizing: border-box; }
.sp__in { max-inline-size: var(--sf-max-width); margin-inline: auto; padding-block: clamp(34px, 4.4vw, 70px); }
.sp__title { margin-block-end: clamp(16px, 2vw, 30px); padding-inline: ${PAD}; font-size: clamp(36px, 5vw, 76px); font-weight: 400; line-height: 1.15; text-align: center; }
.sp__list { ${RAIL} gap: 14px; margin: 0; padding: 0 ${PAD}; list-style: none; scroll-padding-inline: ${PAD}; }
.sp__list::-webkit-scrollbar { display: none; }
.sp__list li { flex: 0 0 38%; scroll-snap-align: start; }
.sp__item { display: grid; justify-items: center; text-decoration: none; }
.sp__plate { position: relative; isolation: isolate; display: block; overflow: hidden; inline-size: 100%; aspect-ratio: 1; border-radius: 50%; background: #fff; box-shadow: inset 0 0 0 9px var(--sf-sun), inset 0 0 0 11px var(--sf-ink); transition: transform 0.35s ease; }
.sp__plate img { inline-size: 100%; block-size: 100%; padding: 13%; object-fit: contain; ${CUTOUT} transition: transform 0.45s ease; }
.sp__item:hover .sp__plate img { transform: rotate(-7deg) scale(1.08); }
.sp__name { position: relative; z-index: 1; max-inline-size: 100%; margin-block-start: -20px; padding: 5px 20px 7px; border-radius: 999px; background: var(--sf-ink); color: var(--sf-paper); font-family: var(--sf-font-heading); font-size: clamp(19px, 1.9vw, 28px); line-height: 1.35; text-align: center; }
.sp__item:hover .sp__name { background: var(--sf-brand); color: var(--sf-brand-ink); }
.sm { background: var(--sf-sun); color: var(--sf-ink); }
.sm__set { display: flex; }
.sm__set span { display: inline-flex; align-items: center; padding-block: 12px; font-family: var(--sf-font-heading); font-size: clamp(26px, 3vw, 46px); line-height: 1.35; white-space: nowrap; }
.sm__set span::after { content: ""; inline-size: 22px; block-size: 22px; margin-inline: 30px; border-radius: 50% 50% 50% 0; background: var(--sf-brand); transform: rotate(-45deg); }
${marqueeCss("sm", 34)}
@media (min-width: 900px) { .sp__list { justify-content: center; gap: clamp(16px, 2vw, 34px); overflow: visible; } .sp__list li { flex: 0 1 200px; } }`,
    schema: { name: bi("أقسام القائمة على أطباق", "Menu kinds on plates"), settings: [T("heading", "العنوان", "Heading"), categoriesSetting(6)] },
  };
}

/** The dish on the dark side and its own shelf of order cards beside it. */
export function dishShelf(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="sd" dir="{{ shop.dir }}">
<div class="sd__edge" aria-hidden="true"></div>
<div class="sd__in">
<div class="sd__dish"${MO.media}>{%- if s.word != blank -%}<span class="sd__word" aria-hidden="true">{{ s.word }}</span>{%- endif -%}${picture("image", "sd__img", "(min-width: 900px) 46vw, 92vw", { alt: "image_alt" })}</div>
<div class="sd__side">
${HEAD("sd")}
<ul class="sd__list" data-sf-rail>{%- for p in s.items -%}<li class="sd__card"${MO.item}>
<a class="sd__link" href="{{ p.url }}"><span class="sd__photo">${photo("(min-width: 900px) 22vw, 64vw")}</span><b>{{ p.title }}</b>${price("sd__price")}</a>${buy("sd__buy", { icon: BASKET })}</li>{%- endfor -%}</ul>
</div></div>
<div class="sd__edge sd__edge--end" aria-hidden="true"></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.sd { box-sizing: border-box; background: var(--sf-shelf); color: var(--sf-ink); }
.sd * { box-sizing: border-box; }
.sd__edge { ${edge("checker", "var(--sf-ink)", 30)} }
.sd__in { display: grid; }
.sd__dish { position: relative; display: grid; place-items: center; overflow: hidden; min-block-size: 340px; padding: 26px; background: ${DARK}; }
.sd__word { position: absolute; inset-block: -4%; inset-inline: 0; display: grid; place-items: center; font-family: var(--sf-font-heading); font-size: clamp(150px, 26vw, 430px); line-height: 1; white-space: nowrap; color: var(--sf-brand); }
.sd__img { position: relative; inline-size: min(100%, 560px); max-block-size: 620px; object-fit: contain; filter: drop-shadow(0 28px 26px rgb(20 3 1 / 0.5)); }
.sd__side { min-inline-size: 0; padding-block: clamp(28px, 4vw, 64px); }
.sd__side .sd__head { padding-inline: ${PAD}; }
${HEAD_CSS("sd")}
.sd__list { ${RAIL} gap: 14px; margin: 0; padding: 0 ${PAD}; list-style: none; scroll-padding-inline: ${PAD}; }
.sd__list::-webkit-scrollbar { display: none; }
.sd__card { display: flex; flex: 0 0 64%; flex-direction: column; scroll-snap-align: start; padding: 14px; border-radius: var(--sf-radius); background: #fff; }
.sd__link { display: grid; flex: 1; align-content: start; gap: 4px; text-align: center; text-decoration: none; }
.sd__photo { display: block; aspect-ratio: 1; margin-block-end: 6px; }
.sd__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.35s ease; }
.sd__link:hover img { transform: scale(1.06) rotate(-2deg); }
.sd__link b { font-family: var(--sf-font-heading); font-size: clamp(21px, 1.7vw, 27px); font-weight: 400; line-height: 1.3; }
.sd__price { color: var(--sf-brand); font-size: 20px; font-weight: 800; }
.sd__price s { color: var(--sf-muted); font-size: 15px; font-weight: 500; }
.sd__buy { display: flex; align-items: center; justify-content: center; gap: 10px; min-block-size: 50px; margin-block-start: 12px; padding-inline: 12px; border-radius: 999px; background: var(--sf-ink); color: var(--sf-paper); font-weight: 800; text-decoration: none; }
.sd__buy:hover { background: var(--sf-brand); color: var(--sf-brand-ink); }
.sd__buy.is-sold { background: transparent; color: var(--sf-muted); }
@media (min-width: 900px) { .sd__in { grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr); } .sd__side { display: grid; align-content: center; } .sd__card { flex-basis: min(44%, 320px); } }`,
    schema: {
      name: bi("طبق ورفّ منتجاته", "A dish and its shelf"),
      settings: [
        ...HEAD_SETTINGS,
        photoSetting("image", "صورة الطبق (بخلفية شفافة)", "Dish photo (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        T("word", "كلمة كبيرة خلف الطبق", "Large word behind the dish"),
        productsSetting(4, { category: 3 }),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** The menu board (the signature): two columns of dishes on the dark board, a dotted line running to each price. */
export function menuBoard(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="sb" dir="{{ shop.dir }}"><div class="sb__in">
${HEAD("sb")}
{%- if s.categories.size > 0 -%}<nav class="sb__tabs" aria-label="${tr("أقسام القائمة", "Menu kinds")}" data-sf-rail>{%- for c in s.categories -%}<a href="{{ c.url }}">{{ c.title }}</a>{%- endfor -%}</nav>{%- endif -%}
<ul class="sb__list">{%- for p in s.items -%}<li class="sb__row"${MO.item}>
<a class="sb__link" href="{{ p.url }}"><span class="sb__photo">${photo("96px")}</span><span class="sb__name">{{ p.title }}</span><span class="sb__dots" aria-hidden="true"></span>${price("sb__price")}</a>${buy("sb__buy", { bare: true, icon: PLUS })}</li>{%- endfor -%}</ul>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.sb { box-sizing: border-box; background: var(--sf-ink); color: var(--sf-paper); }
.sb * { box-sizing: border-box; }
.sb__in { max-inline-size: var(--sf-max-width); margin-inline: auto; padding: clamp(44px, 6vw, 100px) ${PAD}; }
${HEAD_CSS("sb")}
.sb__head h2 { color: var(--sf-sun); }
.sb__all:hover { background: var(--sf-sun); border-color: var(--sf-sun); color: var(--sf-ink); }
.sb__tabs { ${RAIL} gap: 8px; margin-block-end: clamp(14px, 2vw, 28px); }
.sb__tabs::-webkit-scrollbar { display: none; }
.sb__tabs a { display: inline-flex; flex: none; align-items: center; min-block-size: 46px; padding-inline: 20px; border-radius: 999px; background: ${mix("var(--sf-paper)", 12)}; font-weight: 700; text-decoration: none; }
.sb__tabs a:hover { background: var(--sf-sun); color: var(--sf-ink); }
.sb__list { display: grid; margin: 0; padding: 0; list-style: none; }
.sb__row { display: flex; align-items: center; gap: 12px; padding-block: 12px; border-block-end: 1px solid ${mix("var(--sf-paper)", 16)}; }
.sb__link { display: grid; flex: 1; grid-template-columns: 84px minmax(0, 1fr); align-items: center; gap: 2px 16px; min-inline-size: 0; text-decoration: none; }
.sb__photo { grid-row: span 2; overflow: hidden; inline-size: 84px; aspect-ratio: 1; border-radius: 50%; background: #fff; }
.sb__photo img { inline-size: 100%; block-size: 100%; padding: 7px; object-fit: contain; transition: transform 0.35s ease; }
.sb__link:hover .sb__photo img { transform: scale(1.12); }
.sb__name { align-self: end; font-family: var(--sf-font-heading); font-size: clamp(22px, 1.9vw, 30px); line-height: 1.3; }
.sb__link:hover .sb__name { color: var(--sf-sun); }
.sb__dots { display: none; }
.sb__price { align-self: start; color: var(--sf-sun); font-size: 19px; font-weight: 800; white-space: nowrap; }
.sb__price s { color: ${mix("var(--sf-paper)", 66, "var(--sf-ink)")}; font-size: 15px; font-weight: 500; }
.sb__buy { display: grid; flex: none; place-items: center; inline-size: 52px; block-size: 52px; border-radius: 50%; background: var(--sf-brand); color: var(--sf-brand-ink); }
.sb__buy:hover { background: var(--sf-sun); color: var(--sf-ink); }
.sb__buy.is-sold { inline-size: auto; background: none; font-size: 13px; }
@media (min-width: 900px) {
  .sb__list { grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: clamp(40px, 5vw, 88px); }
  .sb__link { grid-template-columns: 96px auto minmax(24px, 1fr) auto; }
  .sb__photo { grid-row: auto; inline-size: 96px; }
  .sb__name, .sb__price { align-self: center; }
  .sb__dots { display: block; border-block-end: 4px dotted ${mix("var(--sf-paper)", 38)}; transform: translateY(6px); }
}`,
    schema: { name: bi("لوحة القائمة", "Menu board"), settings: [...HEAD_SETTINGS, productsSetting(8, { source: "newest" }), categoriesSetting(6), ...BUY_SETTINGS] },
  };
}

/** Big order cards: the photo breaks out of the card's top. */
export function orderCards(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="so" dir="{{ shop.dir }}"><div class="so__in">
${HEAD("so")}
<ul class="so__list">{%- for p in s.items -%}<li class="so__card"${MO.item}><a class="so__link" href="{{ p.url }}"><span class="so__photo">${photo("(min-width: 900px) 22vw, 44vw")}</span><b>{{ p.title }}</b></a><span class="so__foot">${price("so__price")}${buy("so__buy", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.so { box-sizing: border-box; background: var(--sf-paper); color: var(--sf-ink); }
.so * { box-sizing: border-box; }
.so__in { max-inline-size: var(--sf-max-width); margin-inline: auto; padding: clamp(40px, 5.4vw, 92px) ${PAD}; }
${HEAD_CSS("so")}
.so__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin: 0; padding: 0; list-style: none; }
.so__card { isolation: isolate; display: flex; flex-direction: column; padding: 14px; border-radius: var(--sf-radius); background: var(--sf-shelf); transition: background 0.25s ease; }
.so__card:hover { background: var(--sf-sun); }
.so__link { display: grid; flex: 1; align-content: start; gap: 8px; text-decoration: none; }
.so__photo { display: block; aspect-ratio: 1; }
.so__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} transition: transform 0.4s ease; }
.so__link:hover img { transform: scale(1.08) rotate(-3deg); }
.so__link b { font-family: var(--sf-font-heading); font-size: clamp(20px, 2vw, 32px); font-weight: 400; line-height: 1.25; }
.so__foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-block-start: 10px; }
.so__price { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 8px; font-size: clamp(17px, 1.6vw, 23px); font-weight: 800; }
.so__price s { color: var(--sf-muted); font-size: 0.72em; font-weight: 500; }
.so__buy { display: grid; flex: none; place-items: center; inline-size: 50px; block-size: 50px; border-radius: 50%; background: var(--sf-brand); color: var(--sf-brand-ink); }
.so__buy:hover { background: var(--sf-ink); }
.so__buy.is-sold { inline-size: auto; background: none; color: var(--sf-muted); font-size: 13px; }
@media (min-width: 900px) { .so__list { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 18px; } .so__card { padding: 22px; } }`,
    schema: { name: bi("بطاقات الطلب", "Order cards"), settings: [...HEAD_SETTINGS, productsSetting(4, { source: "best-sellers" }), ...BUY_SETTINGS] },
  };
}

/** One dish seen from above, turning as the page scrolls, with the kind it belongs to. */
export function turningDish(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- assign url = s.link -%}{%- for c in s.categories limit: 1 -%}{%- assign url = c.url -%}{%- endfor -%}
{%- if s.categories.size > 0 -%}
<section class="st st--{{ s.tone }}" dir="{{ shop.dir }}" data-sf-scroll="track"><div class="st__in">
<div class="st__copy">
{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.button != blank and url != blank -%}<a class="st__btn" href="{{ url }}" data-setting="button">{{ s.button }}${ARROW}</a>{%- endif -%}
</div>
<div class="st__plate">${picture("image", "st__img", "(min-width: 900px) 52vw, 110vw", { alt: "image_alt" })}</div>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.st { box-sizing: border-box; overflow: hidden; background: var(--sf-sun); color: var(--sf-ink); }
.st--brand { background: var(--sf-brand); color: var(--sf-brand-ink); }
.st * { box-sizing: border-box; }
.st__in { display: grid; align-items: center; padding-inline-start: ${GUTTER}; }
.st__copy { position: relative; z-index: 1; display: grid; justify-items: start; gap: 18px; padding-block-start: clamp(40px, 5vw, 80px); padding-inline-end: ${PAD}; }
.st h2 { max-inline-size: 7em; color: inherit; font-size: clamp(50px, 7.4vw, 122px); font-weight: 400; line-height: 1.06; }
.st p { max-inline-size: 28em; font-size: clamp(18px, 1.5vw, 22px); font-weight: 600; }
.st__btn { display: inline-flex; align-items: center; gap: 10px; min-block-size: 58px; padding-inline: 28px; border-radius: 999px; background: var(--sf-ink); color: var(--sf-paper); font-size: 18px; font-weight: 800; text-decoration: none; }
.st__btn:hover { background: var(--sf-paper); color: var(--sf-ink); }
.st__plate { margin-block: 6px -34%; margin-inline: -6% -16%; }
.st__img { inline-size: 100%; transform: rotate(calc(-50deg + 100deg * var(--sf-progress, 0.5))); filter: drop-shadow(0 20px 26px rgb(60 20 0 / 0.35)); }
@media (min-width: 900px) { .st__in { grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr); max-block-size: 640px; } .st__copy { padding-block: 72px; } .st__plate { margin-block: -8%; margin-inline: 0 -9%; } }
@media (prefers-reduced-motion: reduce) { .st__img { transform: none; } }
${ARROW_CSS}`,
    schema: {
      name: bi("طبق يدور مع التمرير", "Dish that turns on scroll"),
      settings: [
        T("heading", "العنوان", "Heading"),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تصفّح القسم", "Browse"]),
        linkSetting(),
        { id: "categories", type: "collection_list", label: bi("القسم الذي يفتحه الزر", "Category the button opens"), limit: 1, default: { source: "all", limit: 1, offset: 1 } },
        photoSetting("image", "صورة من أعلى (بخلفية شفافة)", "Photo from above (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        choice("tone", ["اللون", "Colour"], [["sun", "لون التمييز", "Accent"], ["brand", "اللون الأساسي", "Brand"]]),
      ],
    },
  };
}

/** The kit newsletter with its heading and line on the start side. */
export function posterNewsletter(): KitSection {
  const base = newsletter();
  return { ...base, css: `${base.css}
.nl .nl__copy { text-align: start; }` };
}
