/**
 * Fundoq's own sections: a 1960s hotel, seen straight on. A loaded luggage
 * trolley stands on a carpet runner between the two halves of the heading;
 * categories are the lit buttons of a brass lift panel; the newest products
 * stand in an even wooden key rack, the price on the fob and the add button in
 * the key's bow (the signature); a silver dome lifts off the first dish of a
 * buffet; plates are laid round a runner, seen from above; packaging is a
 * stack of cartons on the counter; linen hangs on door hangers. Every list is
 * the store's own; an empty one draws nothing. Logical CSS, no script. No React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, CUTOUT, GUTTER, linkSetting, markedBrand, mix, MO, moWords, PAD, photo, photoSetting,
  picture, PLUS, productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

const INK = "var(--sf-ink)";
const PAPER = "var(--sf-paper)";
const WINE = "var(--sf-brand)";
const ON_WINE = "var(--sf-brand-ink)";
const BRASS = "var(--sf-sun)";
const BLUE = "var(--sf-shelf)";
/** The warm paper of cards and labels. */
const CREAM = mix(BRASS, 13, "#fff");
const DEEP_WINE = mix(WINE, 72, INK);
/** The darker line round a brass part. */
const RIM = mix(BRASS, 58, "#5d2f0c");
const HEAD = "font-family: var(--sf-font-heading); font-weight: 700;";

// ── Brass, carpet and paper ─────────────────────────────────────────────────

const colour = (id: string, ar: string, en: string, value: string) => ({ id, type: "color", label: bi(ar, en), default: value });

/** Rolled brass: light at both ends, one darker reflection. */
const METAL = (turn = "100deg") =>
  `linear-gradient(${turn}, ${mix(BRASS, 56, "#fff")}, ${BRASS} 22%, ${mix(BRASS, 82, "#8a5212")} 54%, ${BRASS} 76%, ${mix(BRASS, 62, "#fff")})`;

/** The carpet: discs in rings, every second row half a step aside. */
const CARPET = (size: string, a: string, b: string, c: string, base: string) => {
  const disc = (x: string, y: string, z: string) => `radial-gradient(circle closest-side, ${x} 0 27%, ${y} 28% 58%, ${z} 59% 93%, transparent 94%)`;
  return `${disc(a, b, c)} 0 0 / ${size} ${size}, ${disc(c, a, b)} calc(${size} / 2) calc(${size} / 2) / ${size} ${size}, ${base}`;
};

const CORNERS = ["0 0", "100% 0", "0 100%", "100% 100%"];
/** A sign with hollow corners. */
const PLAQUE = (face: string, r = 10) => CORNERS.map((at) => `radial-gradient(circle at ${at}, transparent ${r}px, ${face} ${r + 0.6}px) ${at} / 51% 51% no-repeat`).join(", ");

// ── Words, prices and buttons ───────────────────────────────────────────────

/** The amount in the heading face, the currency small beside it. */
const cost = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const COST_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1; }
.${cls} b { ${HEAD} font-size: ${size}; line-height: 1; font-variant-numeric: lining-nums; }
[dir="ltr"] .${cls} b { font-size: calc(${size} * 0.8); }
.${cls} small { font-size: 14px; font-weight: 600; }
.${cls} s { font-size: 14px; }`;

const ADD = (cls: string) => buy(cls, { bare: true, icon: PLUS });
/** The add button: a push button in its brass ring. */
const PUSH_CSS = (cls: string, face: string, ink: string, ring = RIM) => `
.${cls} { display: grid; flex: none; place-items: center; inline-size: 52px; block-size: 52px; border-radius: 50%; background: radial-gradient(circle closest-side, ${face} 0 76%, ${ring} 77% 82%, ${BRASS} 83% 94%, ${ring} 95%); color: ${ink}; text-decoration: none; transition: scale 0.18s ease; }
.${cls} svg { inline-size: 24px; block-size: 24px; stroke-width: 2.8; }
.${cls}:hover { scale: 1.1; }
.${cls}:active { scale: 0.94; }
.${cls}.is-sold { inline-size: auto; block-size: auto; min-block-size: 34px; border-radius: 0; background: none; color: inherit; font-size: 13px; font-weight: 600; scale: none; }`;
/** A button with words: the hollow-cornered sign of a hotel door. */
const SIGN_CSS = (cls: string, face = BRASS, ink = INK) => `
.${cls} { --f: ${face}; display: inline-flex; flex: none; align-items: center; justify-content: center; gap: 12px; min-block-size: 56px; padding: 8px 30px; background: ${PLAQUE("var(--f)")}; color: ${ink}; font-size: 18px; font-weight: 600; line-height: 1.35; text-align: center; text-decoration: none; transition: translate 0.18s ease; }
.${cls} svg { flex: none; }
.${cls}:hover { translate: 0 -3px; }
.${cls}.is-sold { background: none; color: inherit; translate: none; }`;

const HEADING = T("heading", "العنوان", "Heading");
const ALL = T("button", "نص رابط عرض الكل", "View-all text");
const H2 = `{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}`;
/** Markazi is small for its size, Playfair is not: each has its own. */
const H2_CSS = (cls: string, color: string, size = "clamp(64px, 9vw, 150px)", sizeEn = "clamp(44px, 6.4vw, 106px)") => `
.${cls} h2 { color: ${color}; ${HEAD} font-size: ${size}; line-height: 0.92; text-wrap: balance; }
.${cls}[dir="ltr"] h2 { font-size: ${sizeEn}; line-height: 1.04; }`;
const allLink = (cls: string) => `{%- if s.button != blank and s.link != blank -%}<a class="${cls}" href="{{ s.link }}"><span data-setting="button">{{ s.button }}</span>${ARROW}</a>{%- endif -%}`;

// ── The lobby ───────────────────────────────────────────────────────────────

/** The hero: the loaded trolley in the middle of the lobby, on a runner that comes towards the shopper, with the heading over and under it. */
export function lobbyHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- assign ws = s.heading | split: " " -%}{%- assign half = ws.size | plus: 1 | divided_by: 2 | floor -%}
{%- capture over -%}{%- for w in ws limit: half -%}{{ w }}{%- unless forloop.last %} {% endunless -%}{%- endfor -%}{%- endcapture -%}
{%- capture under -%}{%- for w in ws offset: half -%}{{ w }}{%- unless forloop.last %} {% endunless -%}{%- endfor -%}{%- endcapture -%}
{%- assign long = over.size -%}{%- if under.size > long -%}{%- assign long = under.size -%}{%- endif -%}
<section class="lo{% if long > 26 %} lo--l{% elsif long > 17 %} lo--m{% endif %}{% if s.image == blank %} lo--bare{% endif %}" dir="{{ shop.dir }}" style="--len: {{ under.size }}" aria-label="${tr("الرئيسية", "Hero")}">
<div class="lo__floor" aria-hidden="true"><i class="lo__tiles"></i><i class="lo__rug"></i></div>
<h1 class="lo__title" data-setting="heading"><span class="lo__over">{{ over | raw }}</span>{%- if under != blank %} <span class="lo__under">{{ under | raw }}</span>{%- endif -%}</h1>
${`{%- if s.image -%}<div class="lo__trolley">${picture("image", "lo__pic", "(min-width: 900px) 24vw, 58vw", { eager: true, alt: "image_alt" })}</div>{%- endif -%}`}
<div class="lo__side lo__side--a"><i class="lo__lamp" aria-hidden="true"></i>{%- if s.line != blank -%}<p data-setting="line">{{ s.line }}</p>{%- endif -%}</div>
<div class="lo__side lo__side--b"><i class="lo__lamp" aria-hidden="true"></i>${allLink("lo__btn")}</div>
</section>`,
    css: `${BASE_CSS}
.lo { --u: min(1vw, 17px); position: relative; isolation: isolate; box-sizing: border-box; display: grid; overflow: hidden; background: repeating-linear-gradient(90deg, ${mix(INK, 7)} 0 1px, ${mix("#fff", 26)} 0 2px, transparent 0 calc(100% / 24)), linear-gradient(${mix(BLUE, 78, "#fff")}, ${BLUE} 52%); color: ${INK}; }
.lo *, .lo *::before, .lo *::after { box-sizing: border-box; }
.lo__title { display: contents; }
.lo__over, .lo__under { ${HEAD} line-height: 1; text-align: center; text-wrap: balance; }
.lo__over { z-index: 2; color: ${WINE}; }
.lo__under { z-index: 3; color: ${CREAM}; }
.lo__trolley { position: relative; z-index: 2; aspect-ratio: 0.627; }
.lo__trolley::after { content: ""; position: absolute; z-index: -1; inset-inline: 2%; inset-block-end: -1.5%; block-size: 5%; border-radius: 50%; background: radial-gradient(closest-side, rgb(20 6 14 / 0.6), transparent); }
.lo__pic { inline-size: 100%; block-size: 100%; object-fit: contain; object-position: 50% 100%; }
.lo__side { position: relative; z-index: 1; display: grid; justify-items: center; }
.lo__side p { font-weight: 500; text-align: center; text-wrap: balance; }
/* A globe lamp on a long brass rod, hung behind the lettering. */
.lo__lamp { position: relative; display: block; inline-size: var(--l); block-size: var(--l); border-radius: 50%; background: radial-gradient(circle at 42% 36%, #fff 0 24%, ${mix(BRASS, 26, "#fff")} 68%, ${mix(BRASS, 62, "#fff")}); box-shadow: 0 0 calc(var(--l) * 0.9) calc(var(--l) * 0.24) ${mix("#fff3c9", 62)}; }
.lo__lamp::before { content: ""; position: absolute; inset-inline: calc(50% - 2px); inset-block: -900px 100%; background: ${METAL("90deg")}; }
.lo__lamp::after { content: ""; position: absolute; inset-inline: 27%; inset-block: -9% 90%; border-radius: 6px 6px 2px 2px; background: ${METAL("90deg")}; box-shadow: 0 1px 0 ${RIM}; }
/* The floor: marble and carpet lie on one plane, seen from the door. */
.lo__floor { position: absolute; z-index: -1; grid-area: 2 / auto / auto / auto; inset-inline: 0; inset-block: var(--horizon) 0; overflow: hidden; border-block-start: calc(var(--g) * 0.5) solid ${DEEP_WINE}; background: ${PAPER}; perspective: calc(var(--g) * 30); perspective-origin: 50% calc(var(--g) * -11); }
.lo__floor i { position: absolute; inset-block-start: 0; block-size: calc(var(--g) * 27); transform: rotateX(75deg); transform-origin: 50% 0; }
.lo__tiles { inset-inline: calc(50% - var(--g) * 112); background: repeating-conic-gradient(${mix(BLUE, 62, "#fff")} 0 25%, #fff 0 50%) 50% 0 / calc(var(--g) * 14) calc(var(--g) * 14); }
.lo__rug { inset-inline: calc(50% - var(--r) / 2); background: linear-gradient(90deg, ${BRASS} 0 1%, transparent 0 11%, ${BRASS} 0 12%, transparent 0 88%, ${BRASS} 0 89%, transparent 0 99%, ${BRASS} 0), linear-gradient(90deg, transparent 12%, ${WINE} 0 88%, transparent 0), ${CARPET("calc(var(--r) * 0.05)", BRASS, WINE, BLUE, DEEP_WINE)}; }
${SIGN_CSS("lo__btn")}
.lo__btn { font-size: 20px; }
${ARROW_CSS}
@media (max-width: 899px) {
  .lo { --t: min(56vw, 360px); --g: 1.35vw; --r: 82vw; --l: 15vw; --horizon: calc(var(--t) * 1.34); grid-template: repeat(5, auto) / minmax(0, 1fr) var(--t) minmax(0, 1fr); padding-block-end: 34px; }
  .lo__over { grid-area: 1 / 1 / auto / -1; padding: 26px 12px 10px; font-size: min(17.6vw, 120px); }
  .lo[dir="ltr"] .lo__over { font-size: min(12.4vw, 88px); }
  .lo__trolley { grid-area: 2 / 2; }
  .lo__side--a, .lo__side--b { display: contents; }
  .lo__lamp { z-index: 0; align-self: start; justify-self: center; margin-block-start: 22vw; }
  .lo__side--a .lo__lamp { grid-area: 2 / 1; }
  .lo__side--b .lo__lamp { grid-area: 2 / 3; }
  .lo__under { grid-area: 3 / 1 / auto / -1; padding: 16px 12px 0; font-size: min(22vw, 150px); }
  .lo[dir="ltr"] .lo__under { font-size: min(12.4vw, 88px); }
  .lo--m[dir] :is(.lo__over, .lo__under) { font-size: min(12.4vw, 84px); }
  .lo--l[dir] :is(.lo__over, .lo__under) { font-size: min(10vw, 66px); }
  .lo__side p { z-index: 3; grid-area: 4 / 1 / auto / -1; max-inline-size: 30ch; margin: 10px auto 20px; padding-inline: 16px; color: ${CREAM}; font-size: 18px; }
  .lo__btn { z-index: 3; grid-area: 5 / 1 / auto / -1; justify-self: center; inline-size: min(calc(100% - 40px), 420px); }
  .lo--bare .lo__lamp { margin-block: 4vw 14vw; }
  .lo--bare .lo__floor { inset-block-start: 22vw; }
}
@media (min-width: 900px) {
  .lo { --fs: 13; --k: 0.345; --room: 9; --t: calc(var(--u) * 22.4); --g: var(--u); --r: clamp(var(--u) * 41, var(--u) * (var(--len) * var(--k) * var(--fs) + var(--room)), var(--u) * 96); --l: calc(var(--u) * 5.4); --horizon: calc(var(--t) * 1.36); grid-template: repeat(3, auto) / minmax(0, 1fr) var(--t) minmax(0, 1fr); padding-block: calc(var(--u) * 1.6) calc(var(--u) * 1.8); }
  .lo[dir="ltr"] { --fs: 7.8; --k: 0.41; }
  .lo--m[dir] { --fs: 7.4; }
  .lo--l[dir] { --fs: 5.2; --room: 16; }
  .lo__over, .lo__under { grid-column: 1 / -1; font-size: calc(var(--u) * var(--fs)); }
  .lo[dir="ltr"] .lo__over { padding-block: calc(var(--u) * 0.8); }
  .lo[dir="ltr"] .lo__under { margin-block-start: calc(var(--u) * 0.6); }
  .lo__over { grid-row: 1; }
  .lo__under { grid-row: 3; margin-block-start: calc(var(--u) * -0.6); }
  .lo__trolley { grid-area: 2 / 2; }
  .lo__side { grid-row: 2; align-self: start; align-content: start; gap: calc(var(--u) * 3); padding-block-start: calc(var(--u) * 3); }
  .lo__side--a { grid-column: 1; }
  .lo__side--b { grid-column: 3; }
  .lo__side p { max-inline-size: 21ch; font-size: clamp(18px, calc(var(--u) * 1.7), 29px); line-height: 1.6; }
  .lo--bare { --room: 30; }
  .lo--bare .lo__side { padding-block-end: calc(var(--u) * 5); }
  .lo--bare .lo__floor { grid-row-start: 3; inset-block-start: calc(var(--u) * -2); }
}
@media (prefers-reduced-motion: no-preference) {
  .lo__trolley { animation: lo-roll 1.5s cubic-bezier(0.16, 0.8, 0.24, 1) backwards; }
}
@keyframes lo-roll { from { opacity: 0; transform: translateY(-5%) scale(0.76); } to { opacity: 1; transform: none; } }`,
    schema: {
      name: bi("الواجهة: عربة في البهو", "Hero: a trolley in the lobby"),
      settings: [
        HEADING,
        T("line", "الوصف", "Line"),
        T("button", "نص الزر", "Button text"),
        linkSetting(),
        photoSetting("image", "صورة طولية بخلفية شفافة", "Tall picture with a transparent background"),
        T("image_alt", "وصف الصورة", "Picture description"),
      ],
    },
  };
}

// ── The lift ────────────────────────────────────────────────────────────────

/** The half-round dial over a lift: lamps in an arc, the needle on the third. */
const DIAL = (() => {
  const at = (deg: number, r: number) => [210 - r * Math.cos((deg * Math.PI) / 180), 208 - r * Math.sin((deg * Math.PI) / 180)].map((n) => n.toFixed(1));
  const lamps = [12, 38, 64, 90, 116, 142, 168].map((deg, i) => {
    const [x, y] = at(deg, 152);
    return `<circle class="lp-${i === 4 ? "on" : "off"}" cx="${x}" cy="${y}" r="${i === 4 ? 21 : 17}"/>`;
  });
  const [nx, ny] = at(116, 118);
  return `<svg class="lp__dial" viewBox="0 0 420 222" aria-hidden="true"><path class="lp-brass" d="M2 222V208A208 208 0 0 1 418 208V222Z"/><path class="lp-dark" d="M16 208A194 194 0 0 1 404 208Z"/>${lamps.join("")}<path class="lp-brass" d="M200 208L${nx} ${ny}L220 208Z"/><path class="lp-brass" d="M160 208A50 50 0 0 1 260 208Z"/></svg>`;
})();
const BELL = `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="currentColor" d="M21 8h6a2 2 0 0 1 0 4h-1v3.2A16 16 0 0 1 40 31H8a16 16 0 0 1 14-15.8V12h-1a2 2 0 0 1 0-4ZM6 34h36v5H6Z"/></svg>`;

/** Categories as the round buttons of a brass lift panel, beside the lift's dial and the heading. */
export function liftPanel(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
{%- assign n = s.categories.size -%}{%- assign cols = 2 -%}{%- if n > 6 -%}{%- assign cols = 3 -%}{%- endif -%}
{%- assign rest = n | modulo: cols -%}{%- assign free = cols | minus: rest -%}{%- assign odd = n | modulo: 2 -%}
<section class="lp lp--c{{ cols }}" dir="{{ shop.dir }}">
<div class="lp__in"><div class="lp__side">${DIAL}${H2}</div>
<div class="lp__plate"><ul class="lp__keys">{%- for c in s.categories -%}<li class="lp__item"${MO.item}><a class="lp__key" href="{{ c.url }}"><span class="lp__btn"><span class="lp__glass">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 13vw, 32vw">{%- else -%}<span class="lp__letter" aria-hidden="true">{{ c.title | slice: 0 }}</span>{%- endif -%}</span></span><b class="lp__name{% if c.title.size > 22 %} lp__name--l{% endif %}">{{ c.title }}</b></a></li>{%- endfor -%}
{%- if s.button != blank and s.link != blank -%}<li class="lp__item lp__item--bell lp__item--{{ free }}{% if odd == 0 %} lp__item--row{% endif %}"><a class="lp__key" href="{{ s.link }}"><span class="lp__btn"><span class="lp__glass lp__glass--wine">${BELL}</span></span><b class="lp__name" data-setting="button">{{ s.button }}</b></a></li>{%- endif -%}</ul></div></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.lp { box-sizing: border-box; padding-block: clamp(30px, 5.4vw, 96px); background: ${CARPET("clamp(84px, 9vw, 150px)", mix(WINE, 90, INK), mix(WINE, 95, "#fff"), mix(WINE, 82, INK), WINE)}; color: ${INK}; }
.lp *, .lp *::before, .lp *::after { box-sizing: border-box; }
.lp__in { display: grid; gap: 26px; max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: 14px; }
.lp__side { display: grid; justify-items: center; align-content: center; gap: clamp(16px, 2.4vw, 40px); text-align: center; }
.lp__dial { inline-size: min(56vw, 300px); block-size: auto; filter: drop-shadow(0 6px 0 ${mix(INK, 55)}); }
.lp-brass { fill: ${BRASS}; stroke: ${RIM}; stroke-width: 2; }
.lp-dark { fill: ${INK}; }
.lp-off { fill: ${mix(BLUE, 32, INK)}; }
.lp-on { fill: ${CREAM}; stroke: ${BRASS}; stroke-width: 5; }
${H2_CSS("lp", CREAM, "clamp(70px, 10vw, 168px)", "clamp(50px, 6.8vw, 112px)")}
.lp__plate { display: grid; align-content: center; --screw: radial-gradient(circle closest-side, transparent 0 12%, ${RIM} 0 26%, ${mix(BRASS, 50, "#fff")} 0 78%, ${RIM} 0 96%, transparent 0); position: relative; padding: 34px 14px 36px; border-radius: 14px; background: ${CORNERS.map((at) => `var(--screw) ${at.replaceAll("100%", "calc(100% - 12px)").replaceAll(/\b0\b(?!%)/g, "12px")} / 16px 16px no-repeat`).join(", ")}, repeating-linear-gradient(90deg, ${mix("#fff", 11)} 0 1px, transparent 0 4px), ${METAL("112deg")}; box-shadow: inset 0 0 0 2px ${mix("#fff", 55)}, inset 0 0 0 4px ${RIM}, 0 12px 0 ${mix(INK, 45)}; }
.lp__keys { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px 8px; margin: 0; padding: 0; list-style: none; }
.lp__key { display: grid; justify-items: center; align-content: start; gap: 10px; block-size: 100%; color: ${INK}; text-decoration: none; }
.lp__btn { display: block; flex: none; inline-size: min(100%, 146px); aspect-ratio: 1; padding: 5.5%; border-radius: 50%; background: ${INK}; box-shadow: 0 0 0 3px ${RIM}, 0 2px 0 5px ${mix("#fff", 60)}; }
.lp__glass { display: grid; place-items: center; overflow: hidden; isolation: isolate; inline-size: 100%; block-size: 100%; border-radius: 50%; background: radial-gradient(circle at 50% 40%, #fff 30%, ${mix(BRASS, 34, "#fff")} 78%, ${BRASS}); transition: scale 0.2s ease, box-shadow 0.2s ease; }
.lp__glass img { inline-size: 72%; block-size: 72%; object-fit: contain; ${CUTOUT} }
.lp__glass--wine { background: radial-gradient(circle at 50% 34%, ${mix(WINE, 78, "#fff")}, ${WINE} 72%); color: ${CREAM}; }
.lp__glass--wine svg { inline-size: 46%; block-size: 46%; }
.lp__letter { ${HEAD} color: ${WINE}; font-size: 64px; line-height: 1; }
.lp__key:hover .lp__glass { scale: 0.95; box-shadow: 0 0 0 5px #fff, 0 0 34px 10px ${mix("#fff", 80)}; }
.lp__name { ${HEAD} font-size: 27px; line-height: 1.08; text-align: center; text-wrap: balance; overflow-wrap: break-word; }
[dir="ltr"] .lp__name { font-size: 20px; line-height: 1.2; }
@media (max-width: 899px) {
  .lp__item--row { grid-column: 1 / -1; }
  .lp__item--row .lp__key { display: flex; align-items: center; justify-content: center; gap: 18px; }
  .lp__item--row .lp__btn { inline-size: 84px; }
}
@media (min-width: 900px) {
  .lp__in { grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: clamp(24px, 4vw, 70px); padding-inline: ${PAD}; }
  .lp--c3 .lp__in { grid-template-columns: minmax(0, 4fr) minmax(0, 8fr); }
  .lp__dial { inline-size: min(100%, 400px); }
  .lp__plate { padding: clamp(34px, 3.4vw, 54px) clamp(24px, 2.6vw, 38px); }
  .lp__keys { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(20px, 2.2vw, 36px) clamp(12px, 1.6vw, 23px); }
  .lp--c3 .lp__keys { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .lp__key { grid-template-columns: clamp(96px, 11vw, 158px) minmax(0, 1fr); align-items: center; align-content: center; justify-items: start; gap: clamp(14px, 1.5vw, 22px); }
  .lp--c3 .lp__key { grid-template-columns: minmax(0, 1fr); justify-items: center; }
  .lp__btn { inline-size: 100%; max-inline-size: 178px; }
  .lp__name { font-size: clamp(27px, 2.9vw, 41px); text-align: start; }
  [dir="ltr"] .lp__name { font-size: clamp(17px, 1.62vw, 23px); }
  .lp--c3 .lp__name { font-size: clamp(22px, 2vw, 30px); text-align: center; }
  .lp[dir] .lp__name--l { font-size: clamp(17px, 1.5vw, 24px); }
  .lp--c3 .lp__btn { inline-size: min(100%, clamp(96px, 11vw, 172px)); }
  .lp--c2 .lp__item--2, .lp--c3 .lp__item--3 { grid-column: 1 / -1; justify-self: center; }
  .lp--c3 .lp__item--2 { grid-column: span 2; }
}`,
    schema: { name: bi("الأقسام على لوحة مصعد", "Categories on a lift panel"), settings: [HEADING, ALL, linkSetting(), categoriesSetting(6)] },
  };
}

// ── The key rack (signature) ────────────────────────────────────────────────

/** The signature: one even wooden wall of pigeonholes. A product stands in each, its price on the fob under it, and the key beside it adds it to the cart. */
export function keyRack(): KitSection {
  const wood = (percent: number, base: string) => mix("var(--wood)", percent, base);
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
{%- assign n = s.items.size -%}{%- assign m = n | modulo: 2 -%}{%- assign f2 = 2 | minus: m | modulo: 2 -%}{%- assign m = n | modulo: 3 -%}{%- assign f3 = 3 | minus: m | modulo: 3 -%}{%- assign m = n | modulo: 4 -%}{%- assign f4 = 4 | minus: m | modulo: 4 -%}
<section class="kr kr--a{{ f2 }} kr--b{{ f3 }} kr--c{{ f4 }}" dir="{{ shop.dir }}" style="--wood: {{ s.wood }}">
<div class="kr__top">${H2}${allLink("kr__all")}</div>
<ul class="kr__wall">{%- for p in s.items -%}<li class="kr__cell"${MO.item}><a class="kr__link" href="{{ p.url }}"><span class="kr__hole">${photo("(min-width: 1000px) 20vw, 42vw")}</span><span class="kr__name"><span>{{ p.title }}</span></span></a><div class="kr__hooks"><span class="kr__fob">${cost("kr__cost")}</span>${ADD("kr__key")}</div></li>{%- endfor -%}
{%- if s.button != blank and s.link != blank -%}<li class="kr__cell kr__cell--all"><a class="kr__door" href="{{ s.link }}"><span>{{ s.button }}</span>${ARROW}</a></li>{%- endif -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.kr { box-sizing: border-box; padding-block-end: clamp(26px, 3vw, 52px); background: repeating-linear-gradient(91deg, ${mix("#000", 7)} 0 2px, transparent 0 9px, ${mix("#fff", 5)} 0 11px, transparent 0 23px), var(--wood); color: ${INK}; }
.kr *, .kr *::before, .kr *::after { box-sizing: border-box; }
.kr__top { display: grid; justify-items: center; gap: 18px; padding: clamp(28px, 3.6vw, 62px) ${PAD} clamp(22px, 2.6vw, 44px); border-block-end: 5px solid ${wood(52, "#1a0905")}; box-shadow: 0 4px 0 ${wood(74, "#ffd9a0")}; text-align: center; }
${H2_CSS("kr", "#fff", "clamp(72px, 11.6vw, 190px)", "clamp(50px, 8vw, 132px)")}
${SIGN_CSS("kr__all")}
${ARROW_CSS}
.kr__wall { --gap: clamp(20px, 2vw, 32px); display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(20px, 2.4vw, 40px) var(--gap); margin: 0; padding: clamp(18px, 2.2vw, 36px) 16px 0; list-style: none; }
.kr__cell { display: flex; flex-direction: column; min-inline-size: 0; }
.kr__link { display: flex; flex: 1; flex-direction: column; color: inherit; text-decoration: none; }
/* Mitred borders are the four inner walls of the pigeonhole. */
.kr__hole { position: relative; display: block; aspect-ratio: 1 / 0.98; border: solid; border-width: clamp(14px, 1.4vw, 24px) clamp(10px, 1.1vw, 18px) clamp(9px, 0.9vw, 15px); border-color: ${wood(46, "#170804")} ${wood(66, "#1f0c06")} ${wood(84, "#ffcf92")}; background: linear-gradient(${mix(INK, 34, BLUE)}, ${mix(BLUE, 44, "#fff")} 26%, ${mix(BLUE, 26, "#fff")}); isolation: isolate; box-shadow: 0 0 0 3px ${wood(58, "#1a0905")}, 0 3px 0 5px ${wood(78, "#ffd9a0")}; }
.kr__hole img { position: absolute; inset-inline: 4%; inset-block: 5% -2%; inline-size: 92%; block-size: 97%; object-fit: contain; object-position: 50% 100%; ${CUTOUT} transition: scale 0.3s ease; transform-origin: 50% 100%; }
.kr__link:hover img { scale: 1.05; }
.kr__name { display: grid; flex: 1; place-items: center; min-block-size: 62px; margin-block-start: 14px; padding: 8px 10px; background: ${CREAM}; box-shadow: 0 0 0 2px ${RIM}, 0 0 0 5px ${BRASS}, 0 0 0 6px ${RIM}; font-size: 16px; font-weight: 600; line-height: 1.4; text-align: center; text-wrap: balance; overflow-wrap: anywhere; }
.kr__hooks { display: flex; align-items: flex-start; justify-content: space-between; gap: 6px; padding: 14px 2px 0; }
/* The fob: enamel, on a ring, with its tassel. */
.kr__fob { position: relative; display: grid; place-items: center; min-inline-size: 84px; min-block-size: 62px; margin-block: 12px 22px; padding: 8px 12px 6px; border-radius: 26px 26px 12px 12px; background: ${WINE}; box-shadow: inset 0 0 0 3px ${WINE}, inset 0 0 0 4.5px ${mix(BRASS, 80, WINE)}, 0 4px 6px ${mix("#000", 30)}; color: ${ON_WINE}; transform-origin: 50% -16px; transition: rotate 0.3s ease; }
.kr__fob::before { content: ""; position: absolute; inset-block-end: calc(100% - 5px); inset-inline-start: calc(50% - 10px); inline-size: 20px; block-size: 20px; border: 3.5px solid ${BRASS}; border-radius: 50%; }
.kr__fob::after { content: ""; position: absolute; inset-block-start: 100%; inset-inline-start: calc(50% - 15px); inline-size: 30px; block-size: 24px; background: linear-gradient(${RIM} 0 5px, transparent 0), repeating-linear-gradient(90deg, ${BRASS} 0 3px, ${mix(BRASS, 74, "#5d2f0c")} 0 5px); clip-path: polygon(22% 0, 78% 0, 100% 100%, 0 100%); }
${COST_CSS("kr__cost", "clamp(28px, 2.7vw, 44px)")}
.kr__cost { justify-content: center; }
.kr__cost small, .kr__cost s { font-size: 13px; }
/* The key: the plus is in its bow, the blade and its bits hang under it. */
.kr__key { position: relative; display: grid; flex: none; place-items: center; inline-size: 52px; block-size: 52px; margin-block: 4px 34px; border-radius: 50%; background: radial-gradient(circle closest-side, ${CREAM} 0 62%, ${RIM} 63% 68%, ${BRASS} 69% 95%, ${RIM} 96%); color: ${INK}; text-decoration: none; filter: drop-shadow(0 4px 4px ${mix("#000", 30)}); transform-origin: 50% 0; transition: rotate 0.3s ease; }
.kr__key svg { inline-size: 24px; block-size: 24px; stroke-width: 3; }
.kr__key::after { content: ""; position: absolute; inset-block-start: calc(100% - 2px); inset-inline-start: calc(50% - 5px); inline-size: 22px; block-size: 36px; background: linear-gradient(${BRASS}, ${BRASS}) 0 0 / 10px 100% no-repeat, linear-gradient(${BRASS}, ${BRASS}) 100% 58% / 14px 7px no-repeat, linear-gradient(${BRASS}, ${BRASS}) 100% 92% / 17px 8px no-repeat; }
[dir="rtl"] .kr__key::after { transform: scaleX(-1); transform-origin: 5px 0; }
.kr__cell:hover .kr__key { rotate: 9deg; }
.kr__cell:hover .kr__fob { rotate: -4deg; }
.kr__key.is-sold { inline-size: auto; block-size: auto; max-inline-size: 84px; margin-block-start: 20px; border-radius: 0; background: none; color: #fff; font-size: 14px; font-weight: 600; filter: none; }
.kr__key.is-sold::after { content: none; }
/* What the last row leaves free is one closed cupboard, not an empty hole. */
.kr__cell--all { display: none; }
.kr__door { display: grid; flex: 1; place-items: center; align-content: center; gap: 14px; padding: 20px; border: 3px solid ${wood(58, "#1a0905")}; background: linear-gradient(${mix("#fff", 9)}, transparent 60%), ${wood(84, "#1a0905")}; box-shadow: inset 0 0 0 clamp(10px, 1vw, 16px) ${wood(92, "#ffd9a0")}, inset 0 0 0 calc(clamp(10px, 1vw, 16px) + 3px) ${wood(56, "#1a0905")}; color: #fff; ${HEAD} font-size: clamp(34px, 4vw, 66px); line-height: 1.02; text-align: center; text-decoration: none; text-wrap: balance; }
[dir="ltr"] .kr__door { font-size: clamp(25px, 2.7vw, 44px); }
.kr__door svg { inline-size: 56px; block-size: 56px; padding: 14px; border-radius: 50%; background: ${BRASS}; color: ${INK}; stroke-width: 2.6; transition: translate 0.25s ease; }
.kr__door:hover svg { translate: 0 -5px; }
@media (max-width: 699px) {
  .kr--a1 .kr__all { display: none; }
  .kr--a1 .kr__cell--all { display: flex; }
}
@media (min-width: 700px) and (max-width: 999px) {
  .kr__wall { grid-template-columns: repeat(3, minmax(0, 1fr)); padding-inline: ${PAD}; }
  .kr--b1 .kr__all, .kr--b2 .kr__all { display: none; }
  .kr--b1 .kr__cell--all, .kr--b2 .kr__cell--all { display: flex; }
  .kr--b2 .kr__cell--all { grid-column: span 2; }
}
@media (min-width: 1000px) {
  .kr__wall { grid-template-columns: repeat(4, minmax(0, 1fr)); padding-inline: ${GUTTER}; }
  .kr--c1 .kr__all, .kr--c2 .kr__all, .kr--c3 .kr__all { display: none; }
  .kr--c1 .kr__cell--all, .kr--c2 .kr__cell--all, .kr--c3 .kr__cell--all { display: flex; }
  .kr--c2 .kr__cell--all { grid-column: span 2; }
  .kr--c3 .kr__cell--all { grid-column: span 3; }
  .kr__name { min-block-size: 68px; margin-block-start: 18px; font-size: clamp(17px, 1.35vw, 22px); }
  .kr__hooks { padding: 18px clamp(6px, 1vw, 18px) 0; }
  .kr__fob { min-inline-size: 116px; min-block-size: 72px; padding: 10px 18px 7px; }
  .kr__key { inline-size: 60px; block-size: 60px; }
}`,
    schema: {
      name: bi("منتجات في رف المفاتيح", "Products in a key rack"),
      settings: [HEADING, ALL, linkSetting(), productsSetting(7), colour("wood", "لون الخشب (داكن)", "Wood colour (dark)", "#8a4a29"), ...BUY_SETTINGS],
    },
  };
}

// ── The buffet ──────────────────────────────────────────────────────────────

/** Columns of the buffet for 1 to 12 products (the first takes two), and how many of the last table's places stay free. */
const BUFFET_COLUMNS = "4,4,4,5,6,4,4,5,5,6,6,5";
const BUFFET_FREE = "2,1,0,0,0,1,0,1,0,1,0,2";

/** One long table: the dome lifts off the first product, the others stand along the cloth, which carries every name and price. */
export function buffet(): KitSection {
  /** Pale enough for steel to keep its own colour once multiplied into it. */
  const WALL = mix(BLUE, 46, "#fff");
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
{%- assign i = s.items.size | at_most: 12 | minus: 1 -%}{%- assign cols = "${BUFFET_COLUMNS}" | split: "," -%}{%- assign free = "${BUFFET_FREE}" | split: "," -%}{%- assign odd = i | modulo: 2 -%}
<section class="bf" dir="{{ shop.dir }}" style="--n: {{ cols[i] }}; --free: {{ free[i] }}">
<div class="bf__table"><div class="bf__head">${H2}${allLink("bf__all")}</div>
{%- for p in s.items limit: 1 -%}<div class="bf__star"><div class="bf__stage"><i class="bf__tray" aria-hidden="true"></i>${picture("cloche", "bf__cloche", "(min-width: 900px) 30vw, 84vw")}<a class="bf__shot" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 26vw, 64vw")}</a></div><div class="bf__cloth"><a class="bf__title" href="{{ p.url }}">{{ p.title }}</a>${cost("bf__big")}${buy("bf__buy")}</div></div>{%- endfor -%}
{%- for p in s.items offset: 1 -%}<div class="bf__item{% if forloop.last and odd == 1 %} bf__item--last{% endif %}"${MO.item}><a class="bf__spot" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 15vw, 42vw")}</a><div class="bf__cloth"><a class="bf__name" href="{{ p.url }}">{{ p.title }}</a><div class="bf__foot">${cost("bf__cost")}${ADD("bf__add")}</div></div></div>{%- endfor -%}
{%- if free[i] != "0" -%}<div class="bf__item bf__item--free" aria-hidden="true"><i></i><div class="bf__cloth"></div></div>{%- endif -%}</div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.bf { box-sizing: border-box; overflow: clip; padding-block-start: clamp(30px, 4vw, 70px); border-block-end: clamp(16px, 1.8vw, 30px) solid ${WINE}; background: ${WALL}; color: ${INK}; }
.bf *, .bf *::before, .bf *::after { box-sizing: border-box; }
.bf__table { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
.bf__head { position: relative; z-index: 1; grid-column: 1 / -1; display: grid; justify-items: center; gap: 16px; padding-inline: ${PAD}; text-align: center; }
${H2_CSS("bf", WINE, "clamp(64px, 8.6vw, 142px)", "clamp(44px, 5.8vw, 96px)")}
${SIGN_CSS("bf__all", WINE, ON_WINE)}
${ARROW_CSS}
.bf__star { grid-column: 1 / -1; }
.bf__star, .bf__item { display: grid; grid-template-rows: subgrid; grid-row: span 2; min-inline-size: 0; }
/* A photo has a white ground: it is multiplied into the same tint as the wall. */
.bf__stage { position: relative; align-self: end; isolation: isolate; background: ${WALL}; }
.bf__shot { display: block; inline-size: 62%; margin-inline: auto; padding-block-end: clamp(8px, 0.9vw, 15px); aspect-ratio: 1; }
.bf__shot img, .bf__spot img { inline-size: 100%; block-size: 100%; object-fit: contain; object-position: 50% 100%; ${CUTOUT} }
.bf__tray { position: absolute; inset-inline: 7%; inset-block-end: 4px; block-size: clamp(26px, 2.8vw, 46px); border-radius: 50%; background: radial-gradient(closest-side, #fff 40%, #c7cad8 72%, #f6f7fb 78%, #8d90a4 98%); box-shadow: 0 5px 0 -1px #7f8296; }
.bf__cloche { position: relative; z-index: 2; inline-size: 78%; block-size: auto; margin: 0 auto -5%; rotate: -11deg; transform-origin: 90% 100%; }
[dir="rtl"] .bf__cloche { --back: -11deg; rotate: 11deg; transform-origin: 10% 100%; }
/* The cloth hangs in soft folds from the edge of the table. */
.bf__cloth { display: grid; align-content: start; gap: 10px; padding: 26px 16px 30px; border-block-start: 9px solid #fff; background: linear-gradient(${mix(INK, 20)}, transparent 13px), repeating-linear-gradient(90deg, ${mix(INK, 8)} 0, transparent 34px 78px, ${mix(INK, 8)} 112px), ${CREAM}; }
.bf__star .bf__cloth { justify-items: center; text-align: center; }
.bf__title { display: inline-flex; align-items: center; min-block-size: 44px; ${HEAD} font-size: clamp(38px, 3.7vw, 62px); line-height: 1; text-decoration: none; text-wrap: balance; overflow-wrap: anywhere; }
[dir="ltr"] .bf__title { font-size: clamp(28px, 2.6vw, 42px); }
${COST_CSS("bf__big", "clamp(48px, 4.6vw, 76px)")}
.bf__big { color: ${WINE}; }
.bf__big small { font-size: 17px; }
${SIGN_CSS("bf__buy", INK, CREAM)}
.bf__buy { margin-block-start: 8px; }
.bf__item { padding-block-start: 18px; }
.bf__spot { display: block; align-self: end; isolation: isolate; background: ${WALL}; inline-size: 84%; margin-inline: auto; aspect-ratio: 1; transition: translate 0.25s ease; }
.bf__item:hover .bf__spot { translate: 0 -8px; }
.bf__name { display: flex; align-items: center; justify-content: center; min-block-size: 48px; font-size: 17px; font-weight: 600; line-height: 1.4; text-align: center; text-decoration: none; text-wrap: balance; overflow-wrap: anywhere; }
.bf__item .bf__cloth { grid-template-rows: 1fr auto; }
.bf__foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px 12px; }
${COST_CSS("bf__cost", "clamp(30px, 2.7vw, 38px)")}
.bf__cost { color: ${WINE}; }
${PUSH_CSS("bf__add", WINE, ON_WINE)}
@media (max-width: 899px) {
  .bf__stage { inline-size: min(100%, 460px); margin-inline: auto; padding: 20px 20px 0; }
  .bf__cloth { padding-inline: 8px; }
  .bf__star .bf__cloth { padding-block-end: 34px; }
  .bf__buy { inline-size: min(100%, 420px); }
  .bf__item--last { grid-column: 1 / -1; }
  .bf__item--last .bf__spot { inline-size: 46%; }
  .bf__item--free { display: none; }
}
@media (min-width: 900px) {
  .bf__table { grid-template-columns: repeat(var(--n), minmax(0, 1fr)); padding-inline: ${GUTTER}; }
  .bf__head { grid-area: 1 / 3 / auto / -1; align-self: start; justify-items: start; gap: 24px; padding: 0; padding-inline-start: 3vw; text-align: start; }
  .bf__star { grid-area: 1 / 1 / span 3 / span 2; }
  .bf__stage { grid-row: span 2; padding-block-start: 1vw; }
  .bf__cloth { padding: 30px clamp(6px, 0.6vw, 14px) 38px; }
  .bf__item { padding-block-start: clamp(24px, 3vw, 50px); }
  .bf__name { font-size: clamp(17px, 1.35vw, 20px); }
  .bf__foot { flex-direction: column; }
  .bf__item--free { grid-column: span var(--free); }
}
@media (prefers-reduced-motion: no-preference) {
  .bf__cloche { transition: translate 0.45s cubic-bezier(0.2, 0.8, 0.3, 1); }
  .bf__star:hover .bf__cloche { translate: 0 -7%; }
  @supports (animation-timeline: view()) {
    .bf__cloche { animation: bf-lift linear backwards; animation-timeline: view(); animation-range: entry 60% cover 42%; }
  }
}
@keyframes bf-lift { from { transform: translateY(74%) rotate(var(--back, 11deg)); } to { transform: none; } }`,
    schema: {
      name: bi("مائدة طويلة وغطاء يرتفع", "A buffet and a lifting dome"),
      settings: [HEADING, ALL, linkSetting(), photoSetting("cloche", "غطاء تقديم بخلفية شفافة", "Serving dome with a transparent background"), productsSetting(5, { category: 1 }), ...BUY_SETTINGS],
    },
  };
}

// ── The laid table ──────────────────────────────────────────────────────────

const FORK = `<svg class="tb__fork" viewBox="0 0 34 220" aria-hidden="true"><path d="M3 4C3 1 8 1 8 4V52H10V4C10 1 15 1 15 4V52H19V4C19 1 24 1 24 4V52H26V4C26 1 31 1 31 4V62C31 76 25 84 21 90V206C21 220 13 220 13 206V90C9 84 3 76 3 62Z"/></svg>`;
const KNIFE = `<svg class="tb__knife" viewBox="0 0 34 220" aria-hidden="true"><path d="M12 4C24 14 27 52 25 112H21V206C21 220 11 220 11 206V112H10V4C10 2 11 3 12 4Z"/></svg>`;

/** A long table from above: a plate with its fork and knife for each product, half of them on each side of the runner that carries the heading. */
export function laidTable(): KitSection {
  const place = `<li class="tb__place"${MO.item}><div class="tb__set">${FORK}<a class="tb__plate" href="{{ p.url }}" tabindex="-1" aria-hidden="true"><span>${photo("(min-width: 900px) 14vw, 26vw")}</span></a>${KNIFE}</div><div class="tb__card"><a class="tb__name" href="{{ p.url }}">{{ p.title }}</a><div class="tb__foot">${cost("tb__cost")}${ADD("tb__add")}</div></div></li>`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
{%- assign n = s.items.size -%}{%- assign far = 0 -%}{%- if n > 3 -%}{%- assign far = n | plus: 1 | divided_by: 2 | floor -%}{%- endif -%}{%- assign near = n | minus: far -%}
<section class="tb" dir="{{ shop.dir }}">
{%- if far > 0 -%}<ul class="tb__side tb__side--{{ far }}">{%- for p in s.items limit: far -%}${place}{%- endfor -%}</ul>{%- endif -%}
<div class="tb__runner">${H2}${allLink("tb__all")}</div>
<ul class="tb__side tb__side--{{ near }}">{%- for p in s.items offset: far -%}${place}{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.tb { --edge: clamp(14px, 1.5vw, 24px); box-sizing: border-box; overflow: hidden; padding-block: var(--edge); background: linear-gradient(${mix("#fff", 62)} 0 4px, transparent 0 9px, ${mix("#fff", 62)} 0 11px, transparent 0) 0 var(--edge) / 100% 100% no-repeat, linear-gradient(0deg, ${mix("#fff", 62)} 0 4px, transparent 0 9px, ${mix("#fff", 62)} 0 11px, transparent 0) 0 calc(var(--edge) * -1) / 100% 100% no-repeat, repeating-linear-gradient(0deg, ${mix("#fff", 12)} 0 1px, transparent 0 4px), repeating-linear-gradient(90deg, ${mix(INK, 5)} 0 1px, transparent 0 4px), ${BRASS}; color: ${INK}; }
.tb *, .tb *::before, .tb *::after { box-sizing: border-box; }
.tb__side { display: flex; flex-wrap: wrap; justify-content: center; gap: 28px 0; margin: 0; padding: 38px 8px 34px; list-style: none; }
.tb__place { flex: 0 1 50%; display: flex; flex-direction: column; min-inline-size: 0; padding-inline: 5px; }
.tb__set { display: flex; align-items: center; justify-content: center; gap: clamp(3px, 0.7vw, 12px); }
.tb__set svg { flex: none; block-size: clamp(104px, 15.5vw, 262px); inline-size: auto; fill: #f7f7fb; stroke: ${mix(INK, 52, "#fff")}; stroke-width: 1.6; filter: drop-shadow(0 3px 2px ${mix(INK, 26)}); }
[dir="rtl"] .tb__knife { transform: scaleX(-1); }
/* Hotel china: a white plate, one wine line on the rim, a tinted well. */
.tb__plate { display: block; flex: 0 1 clamp(124px, 18.4vw, 306px); aspect-ratio: 1; padding: clamp(11px, 1.7vw, 29px); border-radius: 50%; background: radial-gradient(circle closest-side, transparent 78%, ${mix(INK, 16)} 78.6%, transparent 81%, transparent 92%, ${WINE} 92.6% 95%, transparent 95.6%), #fff; box-shadow: 0 5px 12px ${mix(INK, 32)}, inset 0 0 0 1px ${mix(INK, 16)}; transition: rotate 0.4s ease; }
.tb__plate > span { display: block; overflow: hidden; inline-size: 100%; block-size: 100%; padding: 8%; border-radius: 50%; background: ${mix(BLUE, 46, "#fff")}; isolation: isolate; }
.tb__plate img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} transition: scale 0.3s ease; }
.tb__place:hover img { scale: 1.07; }
.tb__card { display: flex; flex: 1; flex-direction: column; align-items: center; gap: 4px; margin-block-start: 12px; text-align: center; }
.tb__name { display: grid; flex: 1; place-items: center; min-block-size: 48px; font-size: 17px; font-weight: 600; line-height: 1.4; text-decoration: none; text-wrap: balance; overflow-wrap: anywhere; }
.tb__foot { display: flex; align-items: center; justify-content: center; gap: 12px; }
${COST_CSS("tb__cost", "clamp(34px, 3.2vw, 54px)")}
${PUSH_CSS("tb__add", WINE, ON_WINE, mix(WINE, 80, INK))}
.tb__runner { --band: clamp(30px, 3.2vw, 54px); position: relative; display: grid; justify-items: center; gap: 18px; padding: calc(var(--band) + clamp(22px, 2.8vw, 48px)) ${PAD}; background: ${WINE}; box-shadow: 0 4px 12px ${mix(INK, 30)}; text-align: center; }
.tb__runner::before, .tb__runner::after { content: ""; position: absolute; box-sizing: content-box; inset-inline: 0; block-size: var(--band); background: ${CARPET("var(--band)", BRASS, WINE, BLUE, DEEP_WINE)}; }
.tb__runner::before { inset-block-start: 0; border-block-end: 3px solid ${BRASS}; }
.tb__runner::after { inset-block-end: 0; border-block-start: 3px solid ${BRASS}; }
${H2_CSS("tb", CREAM, "clamp(76px, 11vw, 182px)", "clamp(52px, 7.6vw, 126px)")}
${SIGN_CSS("tb__all", CREAM)}
${ARROW_CSS}
@media (max-width: 699px) { .tb__side--1 .tb__place { flex-basis: 78%; } .tb__side--1 .tb__plate { flex-basis: 190px; } .tb__side--1 .tb__set svg { block-size: 170px; } }
@media (min-width: 700px) {
  .tb__side { gap: clamp(26px, 3vw, 50px) 0; padding: clamp(40px, 4.2vw, 72px) ${GUTTER} clamp(34px, 3.4vw, 58px); }
  .tb__place { flex-basis: 33.33%; }
  .tb__side--4 .tb__place { flex-basis: 25%; }
  .tb__side--4 .tb__plate { flex-basis: clamp(118px, 14.6vw, 250px); }
  .tb__side--4 .tb__set svg { block-size: clamp(100px, 13vw, 220px); }
  .tb__name { font-size: clamp(17px, 1.55vw, 25px); }
}`,
    schema: { name: bi("منتجات على مائدة مجهّزة", "Products on a laid table"), settings: [HEADING, ALL, linkSetting(), productsSetting(6, { category: 2 }), ...BUY_SETTINGS] },
  };
}

// ── The stack ───────────────────────────────────────────────────────────────

/** Packaging as one stack of flat cartons on the counter, a product written on the front of each, beside the heading and a desk bell. */
export function cartonStack(): KitSection {
  const kraft = (percent: number, base: string) => mix("var(--kraft)", percent, base);
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="bx{% if s.items.size > 7 %} bx--many{% endif %}" dir="{{ shop.dir }}" style="--kraft: {{ s.kraft }}">
<div class="bx__in"><div class="bx__side"><div class="bx__head">${H2}${allLink("bx__all")}</div>${picture("bell", "bx__bell", "(min-width: 900px) 30vw, 34vw")}</div>
<ul class="bx__pile">{%- for p in s.items -%}<li class="bx__box"${MO.item}><a class="bx__link" href="{{ p.url }}"><span class="bx__photo">${photo("(min-width: 900px) 10vw, 24vw")}</span><span class="bx__name{% if p.title.size > 30 %} bx__name--l{% endif %}">{{ p.title }}</span></a>${cost("bx__cost")}${buy("bx__add", { icon: PLUS })}</li>{%- endfor -%}</ul></div>
<i class="bx__counter" aria-hidden="true"></i>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.bx { box-sizing: border-box; overflow: hidden; background: linear-gradient(#fff, ${PAPER} 70%); color: ${INK}; }
.bx *, .bx *::before, .bx *::after { box-sizing: border-box; }
.bx__in { position: relative; z-index: 1; max-inline-size: var(--sf-max-width); margin-inline: auto; padding: clamp(34px, 4.6vw, 84px) 12px 0; }
.bx__head { display: grid; justify-items: start; gap: 18px; }
${H2_CSS("bx", WINE, "clamp(66px, 9.4vw, 158px)", "clamp(48px, 6.4vw, 106px)")}
${SIGN_CSS("bx__all", WINE, ON_WINE)}
${ARROW_CSS}
.bx__bell { block-size: auto; }
.bx__pile { margin: 0; padding: 0; list-style: none; }
/* A flat carton seen from the front: the lid's edge, the thumb notch, the folded sides. */
.bx__box { position: relative; display: grid; align-items: center; background: linear-gradient(${kraft(80, "#fff")} 0 5px, ${kraft(66, "#4a2408")} 0 7px, transparent 0), linear-gradient(0deg, ${kraft(70, "#4a2408")} 0 5px, transparent 0), linear-gradient(90deg, ${kraft(84, "#4a2408")} 0 9px, ${kraft(62, "#4a2408")} 0 10px, transparent 0 calc(100% - 10px), ${kraft(62, "#4a2408")} 0 calc(100% - 9px), ${kraft(84, "#4a2408")} 0), repeating-linear-gradient(90deg, ${mix("#000", 2)} 0 1px, transparent 0 7px), var(--kraft); transition: translate 0.25s ease; }
.bx__box::before { content: ""; position: absolute; inset-block-start: 0; inset-inline-start: calc(50% - 30px); inline-size: 60px; block-size: 19px; border-radius: 0 0 60px 60px; background: ${kraft(44, "#2a1204")}; }
.bx__box:nth-child(4n+2) { margin-inline: 1.6% 0; }
.bx__box:nth-child(4n+3) { margin-inline: 0 2.6%; }
.bx__box:nth-child(4n) { margin-inline: 2.4% 1%; }
.bx__link { display: grid; align-items: center; min-inline-size: 0; color: inherit; text-decoration: none; }
.bx__photo { display: block; aspect-ratio: 1; padding: 5%; background: #fff; box-shadow: 0 2px 5px ${mix("#3a1b05", 36)}; rotate: -2deg; }
.bx__box:nth-child(even) .bx__photo { rotate: 1.6deg; }
.bx__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: scale 0.3s ease; }
.bx__link:hover img { scale: 1.07; }
.bx__name { ${HEAD} line-height: 1.02; text-wrap: balance; overflow-wrap: anywhere; }
${COST_CSS("bx__cost", "clamp(34px, 3.2vw, 54px)")}
.bx__add { display: inline-flex; flex: none; align-items: center; justify-content: center; gap: 10px; min-block-size: 52px; border-radius: 3px; background: ${INK}; color: ${CREAM}; font-size: 17px; font-weight: 600; text-align: center; text-decoration: none; transition: background 0.2s ease; }
.bx__add:hover { background: ${WINE}; color: ${ON_WINE}; }
.bx__add svg { flex: none; stroke-width: 2.8; }
.bx__add.is-sold { background: none; color: inherit; font-size: 15px; }
/* The counter: one lit lip over a dark, polished front. */
.bx__counter { position: relative; display: block; block-size: clamp(44px, 5vw, 86px); margin-block-start: -4px; background: linear-gradient(${mix(WINE, 60, "#fff")} 0 5px, ${WINE} 0 16px, ${BRASS} 0 21px, ${DEEP_WINE} 0, ${WINE}); }
@media (max-width: 899px) {
  .bx__side { display: flex; align-items: flex-end; justify-content: space-between; gap: 10px; padding-inline: 8px; }
  .bx__head { padding-block-end: 22px; }
  .bx__bell { flex: none; inline-size: 33%; max-inline-size: 190px; margin-block-end: -1px; }
  .bx__box { grid-template-columns: minmax(0, 1fr) auto; grid-template-rows: auto auto; gap: 2px 10px; padding: 24px 18px 18px; }
  .bx__link { grid-row: 1 / span 2; grid-template-columns: 82px minmax(0, 1fr); gap: 14px; }
  .bx__name { font-size: 26px; }
  .bx[dir] .bx__name--l { font-size: 18px; line-height: 1.25; }
  .bx[dir="ltr"] .bx__name { font-size: 19px; line-height: 1.2; }
  .bx__cost { justify-content: flex-end; max-inline-size: 104px; }
  .bx__add { justify-self: end; inline-size: 52px; }
  .bx__add:not(.is-sold) span { position: absolute; overflow: hidden; inline-size: 1px; block-size: 1px; clip-path: inset(50%); white-space: nowrap; }
}
@media (min-width: 900px) {
  .bx__pile { align-self: end; }
  .bx__in { display: grid; grid-template-columns: minmax(0, 4fr) minmax(0, 7fr); gap: clamp(20px, 3vw, 54px); padding-inline: ${PAD}; }
  .bx__side { display: flex; flex-direction: column; justify-content: space-between; gap: 30px; }
  .bx__bell { inline-size: min(100%, 440px); }
  .bx__box { grid-template-columns: minmax(0, 1fr) auto auto; gap: clamp(14px, 1.8vw, 32px); padding: 24px clamp(26px, 2.6vw, 46px) 18px; }
  .bx__box:hover { translate: -10px 0; }
  [dir="rtl"] .bx__box:hover { translate: 10px 0; }
  .bx__link { grid-template-columns: clamp(92px, 8vw, 132px) minmax(0, 1fr); gap: clamp(16px, 1.8vw, 32px); }
  .bx__name { font-size: clamp(28px, 2.7vw, 38px); }
  .bx[dir="ltr"] .bx__name { font-size: clamp(20px, 1.9vw, 28px); line-height: 1.15; }
  .bx[dir] .bx__name--l { font-size: clamp(19px, 1.7vw, 27px); line-height: 1.2; }
  .bx__add { padding-inline: 22px; }
  .bx--many .bx__in { grid-template-columns: minmax(0, 1fr); }
  .bx--many .bx__side { flex-direction: row; align-items: flex-end; }
  .bx--many .bx__head { padding-block-end: 30px; }
  .bx--many .bx__bell { inline-size: min(24%, 260px); margin-block-end: calc(clamp(20px, 3vw, 54px) * -1); }
  .bx--many .bx__pile { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: end; column-gap: 26px; }
  .bx--many .bx__box { block-size: 100%; }
  .bx--many .bx__box:last-child:nth-child(odd) { grid-column: 1 / -1; }
  .bx--many .bx__add { inline-size: 52px; padding: 0; }
  .bx--many .bx__add:not(.is-sold) span { position: absolute; overflow: hidden; inline-size: 1px; block-size: 1px; clip-path: inset(50%); white-space: nowrap; }
}`,
    schema: {
      name: bi("علب مرصوصة على مكتب", "A stack of cartons on a counter"),
      settings: [HEADING, ALL, linkSetting(), photoSetting("bell", "جرس بخلفية شفافة", "Bell with a transparent background"), productsSetting(5, { category: 3 }), colour("kraft", "لون الكرتون", "Cardboard colour", "#d3a272"), ...BUY_SETTINGS],
    },
  };
}

// ── Door hangers ────────────────────────────────────────────────────────────

/** Linen and room supplies on door hangers: each card swings on its own brass knob along the papered corridor. */
export function doorHangers(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
{%- assign n = s.items.size -%}{%- if n > 6 -%}{%- assign n = n | plus: 1 | divided_by: 2 | floor -%}{%- endif -%}
<section class="hg hg--{{ s.items.size | at_most: 3 }}" dir="{{ shop.dir }}" style="--n: {{ n }}">
<div class="hg__head">${H2}${allLink("hg__all")}</div>
<ul class="hg__row" data-sf-rail>{%- for p in s.items -%}<li class="hg__item"${MO.item}><div class="hg__card"><a class="hg__link" href="{{ p.url }}"><span class="hg__photo">${photo("(min-width: 1000px) 18vw, 56vw")}</span><span class="hg__name">{{ p.title }}</span></a><div class="hg__foot">${cost("hg__cost")}${ADD("hg__add")}</div></div></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.hg { --deep: ${mix(BLUE, 66, "#4b54c0")}; box-sizing: border-box; overflow: hidden; padding-block: clamp(34px, 4.4vw, 80px) clamp(40px, 5vw, 92px); background: ${CARPET("clamp(76px, 8vw, 132px)", mix("var(--deep)", 88, "#fff"), "var(--deep)", mix("var(--deep)", 94, "#fff"), "var(--deep)")}; color: ${INK}; }
.hg *, .hg *::before, .hg *::after { box-sizing: border-box; }
.hg__head { display: grid; justify-items: center; gap: 18px; padding: 0 ${PAD} clamp(18px, 2.4vw, 40px); text-align: center; }
${H2_CSS("hg", INK, "clamp(70px, 10.4vw, 172px)", "clamp(48px, 7.2vw, 118px)")}
${SIGN_CSS("hg__all", CREAM)}
${ARROW_CSS}
.hg__row { ${RAIL} gap: 14px; margin: 0; padding: 12px 22px 22px; scroll-padding-inline: 22px; list-style: none; }
.hg__row::-webkit-scrollbar { display: none; }
.hg__item { position: relative; flex: 0 0 min(62vw, 270px); display: flex; scroll-snap-align: start; filter: drop-shadow(0 8px 7px ${mix(INK, 34)}); }
/* The knob, in the hole of the card. */
.hg__item::before { content: ""; position: absolute; z-index: 1; inset-block-start: 20px; inset-inline-start: calc(50% - 27px); inline-size: 54px; block-size: 54px; border-radius: 50%; background: radial-gradient(circle at 38% 30%, #fff 0 9%, ${mix(BRASS, 60, "#fff")} 22%, ${BRASS} 52%, ${RIM}); }
.hg__card { --c: ${CREAM}; --t: ${INK}; display: flex; flex: 1; flex-direction: column; min-inline-size: 0; padding: 140px 12px 18px; border-radius: 26px; background: radial-gradient(circle at 50% 66px, transparent 53px, var(--l) 54px 57px, transparent 58px), var(--c); -webkit-mask: radial-gradient(circle at 50% 66px, transparent 46px, #000 47px); mask: radial-gradient(circle at 50% 66px, transparent 46px, #000 47px); color: var(--t); --l: ${WINE}; transform-origin: 50% 40px; rotate: -0.9deg; transition: rotate 0.35s ease; }
.hg__item:nth-child(even) .hg__card { rotate: 0.8deg; }
.hg__item:nth-child(4n+2) .hg__card { --c: ${WINE}; --t: ${ON_WINE}; --l: ${BRASS}; }
.hg__item:nth-child(4n+3) .hg__card { --c: ${BRASS}; }
.hg__item:nth-child(4n) .hg__card { --c: ${INK}; --t: ${PAPER}; --l: ${BRASS}; }
.hg__item:hover .hg__card { rotate: 3deg; }
.hg__item:nth-child(even):hover .hg__card { rotate: -3deg; }
.hg__link { display: flex; flex: 1; flex-direction: column; color: inherit; text-decoration: none; }
.hg__photo { display: block; aspect-ratio: 1; padding: 7%; border-radius: 14px; background: ${mix(BLUE, 34, "#fff")}; isolation: isolate; }
.hg__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} }
.hg__name { display: grid; flex: 1; place-items: center; min-block-size: 76px; padding: 12px 4px 8px; ${HEAD} font-size: 29px; line-height: 1.04; text-align: center; text-wrap: balance; overflow-wrap: anywhere; }
[dir="ltr"] .hg__name { font-size: 20px; line-height: 1.2; }
.hg__foot { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 12px 6px 0; border-block-start: 2px solid var(--l); }
${COST_CSS("hg__cost", "clamp(34px, 2.9vw, 50px)")}
${PUSH_CSS("hg__add", CREAM, INK)}
@media (max-width: 999px) { .hg--1 .hg__row { justify-content: center; } }
@media (min-width: 1000px) {
  .hg__row { flex-wrap: wrap; justify-content: center; overflow: visible; gap: 30px clamp(18px, 2vw, 36px); padding: 12px ${GUTTER} 0; }
  .hg__item { flex: 0 1 calc((100% - (var(--n) - 1) * clamp(18px, 2vw, 36px)) / var(--n)); max-inline-size: 330px; }
  .hg__name { font-size: clamp(28px, 2.2vw, 38px); }
  [dir="ltr"] .hg__name { font-size: clamp(19px, 1.5vw, 26px); }
}
@media (min-width: 1000px) and (max-width: 1279px) { .hg__cost { display: grid; } }`,
    schema: { name: bi("منتجات على بطاقات مقبض الباب", "Products on door hangers"), settings: [HEADING, ALL, linkSetting(), productsSetting(5, { category: 4 }), ...BUY_SETTINGS] },
  };
}

// ── Newsletter, header and footer ───────────────────────────────────────────

/**
 * The kit newsletter at the reception desk: the photo is wide enough for its
 * desk to run off both sides of the page, and is cut just under the desk's
 * brass lip; the polished front goes on under it with the words on it and the
 * form on a paper card.
 */
export function deskNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    markup: base.markup.replace("(min-width: 900px) 50vw, 100vw", "(min-width: 700px) 140vw, 210vw"),
    css: `${base.css}
.nl.nl--banner { --w: 210vw; position: relative; overflow: hidden; border-block-end: clamp(12px, 1.4vw, 24px) solid ${BRASS}; background: linear-gradient(${WINE}, ${DEEP_WINE}); color: ${ON_WINE}; }
.nl.nl--banner .nl__inner { display: block; place-items: normal; max-inline-size: none; min-block-size: 0; padding: 0; }
.nl.nl--banner .nl__media { position: relative; inset: auto; overflow: hidden; inline-size: 100%; block-size: calc(var(--w) * 0.29); aspect-ratio: auto; border-radius: 0; background: none; }
.nl.nl--banner .nl__media img { position: absolute; inset-block-end: calc(var(--w) * -0.245); inset-inline-start: 50%; inline-size: var(--w); max-inline-size: none; block-size: auto; margin-inline-start: calc(var(--w) * -0.501); }
.nl.nl--banner .nl__media::after { content: ""; position: absolute; inset-inline: 0; inset-block: 94.5% 0; background: linear-gradient(transparent, ${WINE} 80%); }
.nl.nl--banner .nl__card { position: relative; display: grid; gap: 22px; inline-size: auto; max-inline-size: var(--sf-max-width); margin: 0 auto; padding: 30px 16px 40px; border-radius: 0; background: none; box-shadow: none; color: inherit; }
.nl.nl--banner .nl__title { max-inline-size: none; color: ${CREAM}; ${HEAD} font-size: clamp(66px, 7.6vw, 128px); line-height: 0.94; }
.nl.nl--banner[dir="ltr"] .nl__title { font-size: clamp(46px, 5.4vw, 90px); line-height: 1.04; }
.nl.nl--banner .nl__line { color: ${CREAM}; font-size: clamp(18px, 1.5vw, 23px); text-wrap: balance; }
.nl.nl--banner .nl__form { inline-size: 100%; margin: 0; padding: 26px 20px 28px; background: ${CREAM}; box-shadow: inset 0 0 0 6px ${CREAM}, inset 0 0 0 8px ${WINE}, 0 10px 18px ${mix("#000", 34)}; color: ${INK}; }
.nl.nl--banner .nl__form label { font-size: 16px; }
.nl.nl--banner .nl__form input:not([type="checkbox"]) { min-block-size: 50px; background: #fff; font-size: 17px; }
.nl.nl--banner .nl__form button { inline-size: 100%; min-block-size: 56px; border-radius: 0; background: ${PLAQUE(INK)}; color: ${CREAM}; font-size: 18px; }
@media (min-width: 700px) {
  .nl.nl--banner { --w: 140vw; }
  .nl.nl--banner .nl__card { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: center; gap: clamp(24px, 4vw, 70px); padding: clamp(30px, 3.6vw, 64px) ${PAD} clamp(44px, 5vw, 90px); }
  .nl.nl--banner .nl__copy { align-items: flex-start; gap: 18px; text-align: start; }
  .nl.nl--banner .nl__form { padding: clamp(28px, 2.8vw, 48px); }
}`,
  };
}

/** The header: a wine-red pelmet with a brass braid and its fringe hanging into the lobby, and a desk bell beside the name. */
export function pelmetHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    markup: markedBrand(base.markup.replace('class="hb__brand"', 'class="hb__brand{% assign brand = s.logo_text | default: shop.name %}{% if brand.size > 14 %} hb__brand--l{% endif %}"')),
    css: `${base.css}
.hb .hb__note { font-size: 15px; }
.hb .hb__shell { padding-block-end: 20px; }
.hb .hb__shell::after { content: ""; position: absolute; inset-inline: 0; inset-block-end: 0; block-size: 20px; background: linear-gradient(${mix(BRASS, 60, "#fff")} 0 2px, ${BRASS} 0 5px, ${RIM} 0 7px, transparent 0), repeating-linear-gradient(90deg, ${BRASS} 0 3px, ${mix(BRASS, 78, "#5d2f0c")} 0 5px, ${DEEP_WINE} 0 6px); }
.hb .hb__brand { gap: clamp(8px, 1vw, 14px); }
.hb .hb__brand--mark::before { content: ""; flex: none; inline-size: clamp(34px, 3.2vw, 46px); aspect-ratio: 1; background: radial-gradient(ellipse 50% 100% at 50% 100%, ${BRASS} 98%, transparent) 50% 62% / 78% 46% no-repeat, linear-gradient(${BRASS}, ${BRASS}) 50% 14% / 12% 30% no-repeat, radial-gradient(closest-side, ${BRASS} 96%, transparent) 50% 0 / 34% 18% no-repeat, linear-gradient(${BRASS}, ${BRASS}) 50% 96% / 100% 13% no-repeat; }
.hb .hb__name { font-size: clamp(38px, 3.7vw, 58px); font-weight: 700; line-height: 1.05; }
.hb[dir="ltr"] .hb__name { font-size: clamp(26px, 2.6vw, 42px); }
.hb[dir] .hb__brand--l .hb__name { max-inline-size: 9em; font-size: clamp(20px, 2vw, 32px); text-wrap: balance; overflow-wrap: break-word; }
@media (max-width: 699px) { .hb .hb__brand--l::before { content: none; } }
.hb .hb__cart { margin-inline-start: 8px; background: ${BRASS}; color: ${INK}; }
.hb .hb__count { background: ${INK}; color: ${PAPER}; }
.hb .hb__mcat { font-size: 27px; font-weight: 700; }
.hb[dir="ltr"] .hb__mcat { font-size: 20px; }
@media (min-width: 900px) and (max-width: 1279px) { .hb .hb__link { padding-inline: 8px; } }`,
  };
}

/** The footer: the corridor's carpet, its patterned border along the top and the shop's name woven across it. */
export function carpetFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    markup: base.markup.replace('class="fb__big"', 'class="fb__big{% assign big = s.logo_text | default: shop.name %}{% if big.size > 22 %} fb__big--wrap{% elsif big.size > 14 %} fb__big--xl{% elsif big.size > 7 %} fb__big--l{% endif %}"'),
    css: `${base.css}
.fb.fb { --band: clamp(46px, 5.4vw, 92px); padding-block-start: var(--band); }
.fb.fb::before { content: ""; position: absolute; inset-inline: 0; inset-block-start: 0; block-size: var(--band); border-block-end: 4px solid ${BRASS}; background: ${CARPET("var(--band)", BRASS, WINE, BLUE, INK)}; background-position-x: 50%, calc(50% + var(--band) / 2), 0; }
.fb .fb__name { color: #fff; font-size: clamp(46px, 4vw, 66px); font-weight: 700; line-height: 1.05; }
.fb[dir="ltr"] .fb__name { font-size: clamp(34px, 3vw, 48px); }
.fb .fb__h { color: ${BLUE}; font-size: 28px; font-weight: 700; line-height: 1.1; }
.fb[dir="ltr"] .fb__h { font-size: 21px; }
.fb .fb__about { font-size: 18px; }
.fb .fb__big { margin-block: clamp(10px, 1.6vw, 26px) clamp(14px, 2vw, 34px); color: ${WINE}; font-weight: 700; font-size: clamp(150px, 42vw, 660px); line-height: 0.86; }
.fb[dir="ltr"] .fb__big { font-size: clamp(80px, 24vw, 370px); line-height: 1.24; }
.fb .fb__big.fb__big--l { font-size: clamp(66px, 17vw, 280px); }
.fb[dir="ltr"] .fb__big.fb__big--l { font-size: clamp(48px, 13vw, 210px); }
.fb[dir] .fb__big.fb__big--xl { font-size: clamp(28px, 7.4vw, 124px); line-height: 1; }
.fb[dir] .fb__big.fb__big--wrap { font-size: clamp(38px, 7.6vw, 120px); line-height: 1.05; white-space: normal; text-wrap: balance; }
@media (max-width: 699px) { .fb .fb__big.fb__big--wrap { display: none; } }`,
  };
}
