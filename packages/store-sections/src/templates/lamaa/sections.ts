/**
 * Lamaa's own sections: a jeweller's velvet tray under a lamp. The hero's
 * necklace is as wide as the page and holds the heading in its bowl; the
 * categories lie in cut stones, the newest pieces on the tray's cushions (the
 * signature), one piece under a loupe, a row in the links of a bracelet. The
 * velvet, the gold, the bead line and the facets are drawn once here, mixed
 * from the theme's colours. White packshots are multiplied onto light satin
 * only, never onto the velvet. No script. No React here.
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
const PEARL = "var(--sf-paper)";
const VELVET = "var(--sf-brand)";
/** Gold with a light and a dark side, for rings, frames and links. */
const GOLD = (angle = "135deg") =>
  `linear-gradient(${angle}, ${mix(SUN, 46, "#fff")}, ${SUN} 26%, ${mix(SUN, 66, INK)} 52%, ${mix(SUN, 60, "#fff")} 70%, ${mix(SUN, 78, INK)})`;
/** Velvet: the nap catches the lamp in soft folds. */
const NAP = `radial-gradient(60% 46% at 24% 4%, ${mix("#fff", 13)}, transparent), radial-gradient(44% 40% at 84% 66%, ${mix("#fff", 8)}, transparent), linear-gradient(118deg, transparent 30%, ${mix("#fff", 6)} 38%, transparent 47% 62%, ${mix("#fff", 5)} 70%, transparent 78%)`;
/** Satin for a cushion: light in the middle, so a packshot's white paper disappears. */
const SATIN = (tone: string) => `radial-gradient(circle at 42% 34%, ${mix(tone, 12, "#fff")}, ${mix(tone, 62, "#fff")} 88%)`;
const SINK = `box-shadow: inset 0 10px 18px -8px ${mix(INK, 55)}, inset 0 -3px 6px ${mix("#fff", 60)};`;

/** The bead line (the device): round gold beads on a thread, whatever the drawing is stretched to. */
const BEADS = (cls: string, box: string, d: string) => `<svg class="${cls}" viewBox="${box}" preserveAspectRatio="none" fill="none" aria-hidden="true"><path class="${cls}-thread" d="${d}"/><path class="${cls}-bead" d="${d}"/></svg>`;
const BEADS_CSS = (cls: string, size = 7, step = 11) => `
.${cls} path { vector-effect: non-scaling-stroke; }
.${cls}-thread { stroke: ${mix(SUN, 60, INK)}; stroke-width: 1.5; }
.${cls}-bead { stroke: ${SUN}; stroke-width: ${size}; stroke-linecap: round; stroke-dasharray: 0 ${step}; }`;

/** A glint: light on a polished edge. */
const GLINT = (cls: string) => `<svg class="${cls}" viewBox="0 0 100 100" fill="currentColor" aria-hidden="true"><path d="M50 0c2 34 14 46 50 50-36 4-48 16-50 50-2-34-14-46-50-50 36-4 48-16 50-50Z"/></svg>`;

/** The amount in the heading's wire letters, the currency small beside it. */
const amount = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const AMOUNT_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 6px; line-height: 1; }
.${cls} b { font-family: var(--sf-font-heading); font-size: ${size}; font-weight: 500; line-height: 1; }
.${cls} small { font-size: 13px; font-weight: 600; }
.${cls} s { opacity: 0.75; font-size: 15px; }`;

/** A round gold bead that adds to the cart. */
const BEAD = (cls: string) => `
.${cls} { display: grid; flex: none; place-items: center; inline-size: 48px; block-size: 48px; border-radius: 50%; background: ${SUN}; color: ${INK}; box-shadow: inset 0 -4px 7px ${mix(INK, 34)}, inset 0 5px 6px ${mix("#fff", 62)}; transition: transform 0.35s cubic-bezier(0.3, 1.6, 0.5, 1); }
.${cls}:hover { transform: scale(1.12); }
.${cls}.is-sold { inline-size: auto; background: none; box-shadow: none; color: inherit; font-size: 13px; font-weight: 700; }`;

const HEAD = (cls: string) => `<div class="${cls}__head">{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="${cls}__all" href="{{ s.link }}" data-setting="button"><span>{{ s.button }}</span>${ARROW}</a>{%- endif -%}</div>`;
const HEAD_CSS = (cls: string) => `
.${cls}__head { position: relative; display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 6px 28px; }
.${cls}__head h2 { color: inherit; font-size: clamp(50px, 8.6vw, 138px); font-weight: 500; line-height: 1.16; }
.${cls}__all { display: inline-flex; align-items: center; gap: 12px; min-block-size: 50px; padding-inline: 24px; border: 2px solid currentColor; border-radius: 99px; font-size: 17px; font-weight: 700; text-decoration: none; transition: background 0.3s ease, color 0.3s ease; }
.${cls}__all:hover { border-color: ${SUN}; background: ${SUN}; color: ${INK}; }
${ARROW_CSS}`;
const HEAD_SETTINGS = [T("heading", "العنوان", "Heading"), T("button", "نص رابط عرض الكل", "View-all text", ["عرض الكل", "View all"]), linkSetting()];

/** One necklace as wide as the page, the heading in its bowl; the store's pieces hang from a second chain behind it. */
export function necklaceHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}{%- assign long = s.heading | size -%}{%- assign words = s.heading | split: " " -%}{%- assign half = words.size | plus: 1 | divided_by: 2 -%}
{%- capture one -%}{%- for w in words limit: half -%}{{ w }}{% unless forloop.last %} {% endunless %}{%- endfor -%}{%- endcapture -%}{%- capture two -%}{%- for w in words offset: half -%}{{ w }}{% unless forloop.last %} {% endunless %}{%- endfor -%}{%- endcapture -%}
<section class="lh{% if long > 22 %} lh--long{% endif %}{% unless s.image %} lh--bare{% endunless %}" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}">
<div class="lh__stage">
${BEADS("lh__chain", "0 0 1440 800", "M0 40C130 470 420 690 720 690S1310 470 1440 40")}
{%- if s.image -%}<div class="lh__neck">${picture("image", "lh__img", "(min-width: 900px) 72vw, 160vw", { eager: true, alt: "image_alt" })}${GLINT("lh__glint")}${GLINT("lh__glint lh__glint--b")}</div>{%- endif -%}
<h1 data-setting="heading"><span>{{ one | raw }}</span> <span>{{ two | raw }}</span></h1>
{%- if s.items.size > 0 -%}<ul class="lh__list">{%- for p in s.items limit: 4 -%}<li class="lh__item"><a href="{{ p.url }}"><span class="lh__disc">${photo("(min-width: 900px) 15vw, 28vw", { eager: true })}</span><span class="lh__name">{{ p.title }}</span>${amount("lh__tag")}</a></li>{%- endfor -%}</ul>{%- endif -%}
</div>
<div class="lh__foot">
<div class="lh__copy">{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="lh__btn" href="{{ s.link }}" data-setting="button"><span>{{ s.button }}</span>${ARROW}</a>{%- endif -%}</div>
{%- for p in s.piece limit: 1 -%}<div class="lh__piece"><a href="{{ p.url }}"><span>{{ p.title }}</span>${amount("lh__price")}</a>${buy("lh__add", { bare: true, icon: PLUS })}</div>{%- endfor -%}
</div>
</section>`,
    css: `${BASE_CSS}
.lh { position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: radial-gradient(70% 62% at 50% 26%, ${mix(VELVET, 74, "#4fb0c4")}, transparent), ${NAP}, linear-gradient(${VELVET} 30%, ${mix(VELVET, 40, INK)}); color: ${PEARL}; }
.lh * { box-sizing: border-box; }
.lh a { text-decoration: none; }
.lh a:focus-visible { outline-color: ${SUN}; }
.lh__stage { --h: 700px; position: relative; display: grid; justify-items: center; block-size: calc(var(--h) * 0.667); }
.lh__chain { position: absolute; inset-block: 0 18%; inset-inline: -4%; inline-size: 108%; block-size: 82%; }
${BEADS_CSS("lh__chain", 8, 13)}
.lh__neck { position: relative; grid-area: 1 / 1; justify-self: center; align-self: start; block-size: var(--h); margin-block-start: calc(var(--h) * -0.348); margin-inline: -60vw; }
.lh__img { inline-size: auto; max-inline-size: none; block-size: 100%; filter: drop-shadow(0 26px 22px ${mix(INK, 70)}); }
.lh__glint { position: absolute; inset-block-start: 77%; inset-inline-start: 56%; inline-size: 9%; color: #fff; animation: lh-glint 4.6s ease-in-out infinite; }
.lh__glint--b { inset-block-start: 92%; inset-inline-start: 37%; inline-size: 6%; animation-delay: 1.9s; }
@keyframes lh-glint { 0%, 62%, 100% { transform: scale(0.2) rotate(0deg); opacity: 0; } 76% { transform: scale(1) rotate(24deg); opacity: 1; } 88% { transform: scale(0.5) rotate(40deg); opacity: 0.4; } }
.lh h1 { position: relative; z-index: 2; grid-area: 1 / 1; align-self: start; display: grid; justify-items: center; padding: 6px 12px 0; color: ${PEARL}; font-size: clamp(66px, 20vw, 112px); font-weight: 500; line-height: 1.08; text-align: center; }
.lh h1 span:last-child { font-size: 0.74em; }
.lh[dir="ltr"] h1 { font-size: clamp(58px, 17.500vw, 104px); }
.lh.lh--long h1 { max-inline-size: 9em; font-size: clamp(40px, 11.500vw, 78px); }
.lh__list { position: absolute; z-index: 3; inset-inline: 10px; inset-block-start: 50%; display: flex; justify-content: space-between; margin: 0; padding: 0; list-style: none; }
.lh__item:nth-child(n + 3) { display: none; }
.lh__item a { display: grid; justify-items: center; gap: 6px; inline-size: 29vw; max-inline-size: 150px; text-align: center; }
.lh__disc { position: relative; isolation: isolate; display: block; inline-size: 100%; aspect-ratio: 1; padding: 5px; border-radius: 50%; background: ${GOLD()}; box-shadow: 0 16px 24px -10px ${mix(INK, 80)}; }
.lh__disc::before { content: ""; position: absolute; inset-block-end: calc(100% - 3px); inset-inline-start: calc(50% - 8px); inline-size: 16px; block-size: 20px; border: 4px solid ${SUN}; border-radius: 9px; }
.lh__disc img { inline-size: 100%; block-size: 100%; padding: 12%; border-radius: 50%; background: #fff; object-fit: contain; transition: transform 0.7s cubic-bezier(0.3, 1.4, 0.5, 1); }
.lh__item a:hover img { transform: scale(1.05) rotate(4deg); }
.lh__name { position: absolute; overflow: hidden; inline-size: 1px; block-size: 1px; clip-path: inset(50%); }
${AMOUNT_CSS("lh__tag", "clamp(26px, 2.4vw, 38px)")}
.lh__tag { justify-content: center; color: ${SUN}; }
.lh__foot { position: relative; z-index: 4; display: grid; gap: 14px; padding: 18px ${PAD} 26px; }
.lh__copy { display: grid; gap: 14px; text-align: center; }
.lh__copy p { order: 1; font-size: 17px; line-height: 1.7; }
.lh__btn { display: inline-flex; align-items: center; justify-content: center; gap: 14px; min-block-size: 60px; padding-inline: 34px; border-radius: 99px; background: ${SUN}; color: ${INK}; box-shadow: inset 0 -5px 9px ${mix(INK, 26)}, inset 0 6px 8px ${mix("#fff", 55)}; font-size: 19px; font-weight: 800; transition: background 0.3s ease; }
.lh__btn:hover { background: ${PEARL}; }
.lh__piece { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding-block-start: 12px; border-block-start: 1px solid ${mix(SUN, 60)}; }
.lh__piece a:first-child { display: flex; flex: 1; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 2px 12px; min-block-size: 48px; font-size: 18px; }
${AMOUNT_CSS("lh__price", "clamp(38px, 4.8vw, 78px)")}
.lh__price { color: ${SUN}; }
${BEAD("lh__add")}
@media (min-width: 600px) and (max-width: 899px) { .lh__stage { --h: 1040px; } .lh__item a { max-inline-size: 190px; } .lh__list { inset-inline: 26px; } }
.lh--bare .lh__stage { block-size: auto; min-block-size: 420px; }
@media (min-width: 900px) {
  .lh__stage { --h: clamp(900px, 79vw, 1240px); block-size: calc(var(--h) * 0.735); }
  .lh__chain { inset: 0; inline-size: 100%; block-size: 100%; }
  .lh__neck { margin-block-start: calc(var(--h) * -0.292); margin-inline: 0; }
  .lh h1 { padding-block-start: calc(var(--h) * 0.018); font-size: clamp(104px, 11.4vw, 186px); line-height: 1.02; }
  .lh[dir="ltr"] h1 { font-size: clamp(92px, 9.8vw, 158px); }
  .lh.lh--long h1 { font-size: clamp(60px, 6.4vw, 100px); }
  .lh__list { position: static; display: contents; }
  .lh__item { position: absolute; z-index: 1; inset-inline-start: 2.200%; inset-block-start: 40.500%; }
  .lh__item:nth-child(n + 3) { display: block; }
  .lh__item a { inline-size: clamp(132px, 12.4vw, 190px); max-inline-size: none; }
  .lh__item:nth-child(2) { inset-inline: auto 2.200%; }
  .lh__item:nth-child(3) { inset-inline-start: 21.500%; inset-block-start: 73.500%; }
  .lh__item:nth-child(4) { inset-inline: auto 21.500%; inset-block-start: 73.500%; }
  .lh__item:nth-child(n + 3) a { inline-size: clamp(112px, 10.4vw, 160px); }
  .lh__item:nth-child(n + 3) .lh__tag { position: absolute; inset-block-start: 56%; inset-inline-start: calc(100% + 8px); }
  .lh__foot { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: end; gap: 40px; max-inline-size: calc(var(--sf-max-width) + 60px); margin-inline: auto; padding-block: 26px 34px; }
  .lh__copy { display: flex; align-items: center; gap: 24px; text-align: start; }
  .lh__copy p { order: 0; max-inline-size: 19em; }
  .lh__btn { flex: none; }
  .lh__piece { justify-content: end; padding: 0; border: 0; }
  .lh__piece a:first-child { flex: none; align-items: center; justify-content: end; gap: 4px 22px; font-size: 20px; }
}
${ARROW_CSS}
@media (prefers-reduced-motion: reduce) { .lh__glint { animation: none; opacity: 0.95; } .lh__item a:hover img { transform: none; } }`,
    schema: {
      name: bi("هيرو القلادة", "Hero, necklace"),
      settings: [
        T("heading", "العنوان (كلمتان إلى أربع داخل القلادة)", "Heading (two to four words inside the necklace)", ["مجوهرات جديدة", "New jewelry"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "صورة القلادة (بخلفية شفافة)", "Necklace photo (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(4, { source: "best-sellers", label: ["القطع المعلّقة", "Hanging pieces"] }),
        productsSetting(1, { id: "piece", source: "featured", label: ["قطعة الصورة", "The piece in the photo"] }),
        T("add", "نص الإضافة للسلة", "Add-to-cart text", ["أضف إلى السلة", "Add to cart"]),
        T("choose", "نص زر الخيارات", "Options button text", ["اختر", "Choose"]),
        T("sold", "نص نفاد الكمية", "Out-of-stock text", ["نفدت الكمية", "Sold out"]),
      ],
    },
  };
}

// ── Cut stones ──────────────────────────────────────────────────────────────

type Point = readonly [number, number];
const ring = (n: number, at: (turn: number) => Point): Point[] => Array.from({ length: n }, (_, i) => at(i / n));
const oval = (rx: number, ry: number, power = 1) => (turn: number): Point => {
  const [c, s] = [Math.sin(turn * 2 * Math.PI), -Math.cos(turn * 2 * Math.PI)];
  return [100 + rx * Math.sign(c) * Math.abs(c) ** power, 100 + ry * Math.sign(s) * Math.abs(s) ** power];
};
/** Corners joined by straight edges, `per` points on each. */
const corners = (list: readonly Point[], per: number) => (turn: number): Point => {
  const place = turn * list.length;
  const i = Math.floor(place + 1e-6);
  const step = Math.round((place - i) * per) / per;
  const [a, b] = [list[i % list.length]!, list[(i + 1) % list.length]!];
  return [a[0] + (b[0] - a[0]) * step, a[1] + (b[1] - a[1]) * step];
};
/** Each cut: its girdle, how many facets, the table's size and centre, and its drawing box. */
const CUTS: readonly { outline: (turn: number) => Point; n: number; table: number; centre: Point; box: string }[] = [
  { outline: oval(99, 99), n: 16, table: 0.72, centre: [100, 100], box: "0 0 200 200" },
  { outline: (turn) => [100 + 92 * Math.sin(turn * 2 * Math.PI) * Math.sin(turn * Math.PI) ** 0.9, 100 - 99 * Math.cos(turn * 2 * Math.PI)], n: 16, table: 0.7, centre: [100, 122], box: "20 0 160 200" },
  { outline: corners([[52, 1], [148, 1], [178, 31], [178, 169], [148, 199], [52, 199], [22, 169], [22, 31]], 2), n: 16, table: 0.72, centre: [100, 100], box: "20 0 160 200" },
  { outline: oval(99, 99, 0.62), n: 16, table: 0.74, centre: [100, 100], box: "0 0 200 200" },
  { outline: oval(80, 99), n: 16, table: 0.73, centre: [100, 100], box: "18 0 164 200" },
  { outline: corners([[100, 1], [186, 50], [186, 150], [100, 199], [14, 150], [14, 50]], 2), n: 12, table: 0.74, centre: [100, 100], box: "12 0 176 200" },
];
/** A stone seen from above: facets around a pale table, lit from the upper corner. */
const stone = ({ outline, n, table, centre, box }: (typeof CUTS)[number]): string => {
  const girdle = ring(n, outline);
  const top = ring(n, (turn) => {
    const [x, y] = outline((turn + 0.5 / n) % 1);
    return [centre[0] + (x - centre[0]) * table, centre[1] + (y - centre[1]) * table];
  });
  const at = ([x, y]: Point) => `${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`;
  const path = (points: readonly Point[]) => `M${points.map(at).join("L")}Z`;
  const shades = ["", "", "", "", ""];
  const facet = (points: readonly Point[], turned: number) => {
    const x = points.reduce((sum, point) => sum + point[0], 0) / points.length - centre[0];
    const y = points.reduce((sum, point) => sum + point[1], 0) / points.length - centre[1];
    const light = (-(x + y) / (Math.hypot(x, y) * Math.SQRT2)) * 1.7 + turned;
    shades[Math.max(0, Math.min(4, Math.round(2 - light)))] += path(points);
  };
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    facet([girdle[i]!, girdle[next]!, top[i]!], i % 2 ? 0.9 : -0.7);
    facet([top[i]!, top[next]!, girdle[next]!], i % 2 ? -0.5 : 0.8);
  }
  return `<svg class="lg__stone" viewBox="${box}" aria-hidden="true"><path class="lg__girdle" d="${path(girdle)}"/>${shades.map((d, i) => (d ? `<path class="lg__f${i}" d="${d}"/>` : "")).join("")}<path class="lg__table" d="${path(top)}"/></svg>`;
};
const STONES: readonly [id: string, ar: string, en: string, value: string][] = [
  ["stone1", "لون الحجر الأول", "First stone colour", "#c22a4e"],
  ["stone2", "لون الحجر الثاني", "Second stone colour", "#e79a2e"],
  ["stone3", "لون الحجر الثالث", "Third stone colour", "#16835a"],
  ["stone4", "لون الحجر الرابع", "Fourth stone colour", "#7a4bb0"],
  ["stone5", "لون الحجر الخامس", "Fifth stone colour", "#2c93b8"],
  ["stone6", "لون الحجر السادس", "Sixth stone colour", "#e0748c"],
];

/** Categories, each on the table of a cut stone: six cuts, six colours. */
export function cutStones(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="lg" dir="{{ shop.dir }}" style="--g1: {{ s.stone1 }}; --g2: {{ s.stone2 }}; --g3: {{ s.stone3 }}; --g4: {{ s.stone4 }}; --g5: {{ s.stone5 }}; --g6: {{ s.stone6 }}">
{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
<ul class="lg__list">{%- for c in s.categories -%}{%- assign cut = forloop.index0 | modulo: 6 -%}<li class="lg__item lg__item--{{ cut | plus: 1 }}"${MO.item}><a href="{{ c.url }}"><span class="lg__gem">
{%- case cut -%}${CUTS.map((cut, i) => `{%- when ${i} -%}${stone(cut)}`).join("")}{%- endcase -%}
<span class="lg__photo">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 15vw, 40vw">{%- endif -%}</span></span><b>{{ c.title }}</b></a></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.lg { box-sizing: border-box; overflow: hidden; padding: clamp(40px, 5vw, 84px) clamp(12px, 2.4vw, 40px) clamp(44px, 5vw, 84px); background: ${PEARL}; color: ${INK}; }
.lg * { box-sizing: border-box; }
.lg h2 { font-size: clamp(50px, 8.6vw, 138px); font-weight: 500; line-height: 1.16; text-align: center; color: ${VELVET}; }
.lg__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 26px 8px; max-inline-size: 1700px; margin: clamp(18px, 2.4vw, 40px) auto 0; padding: 0; list-style: none; }
.lg__item { --c: var(--g1); min-inline-size: 0; }
.lg__item--2 { --c: var(--g2); }
.lg__item--3 { --c: var(--g3); }
.lg__item--4 { --c: var(--g4); }
.lg__item--5 { --c: var(--g5); }
.lg__item--6 { --c: var(--g6); }
.lg__item a { display: grid; justify-items: center; gap: 12px; text-align: center; text-decoration: none; }
.lg__gem { position: relative; isolation: isolate; display: block; filter: drop-shadow(0 18px 14px ${mix("var(--c)", 42)}); transition: transform 0.7s cubic-bezier(0.3, 1.3, 0.5, 1); }
.lg__stone { display: block; inline-size: auto; block-size: clamp(168px, 45vw, 300px); max-inline-size: 100%; }
.lg__girdle { fill: var(--c); }
.lg__f0 { fill: rgb(255 255 255 / 0.62); }
.lg__f1 { fill: rgb(255 255 255 / 0.34); }
.lg__f2 { fill: rgb(255 255 255 / 0.1); }
.lg__f3 { fill: rgb(10 4 24 / 0.16); }
.lg__f4 { fill: rgb(10 4 24 / 0.36); }
.lg__table { fill: ${mix("var(--c)", 11, "#fff")}; stroke: rgb(255 255 255 / 0.9); stroke-width: 1.4; }
.lg__photo { position: absolute; inset: 0; display: grid; place-items: center; ${CUTOUT} }
.lg__photo img { inline-size: 74%; block-size: 66%; object-fit: contain; filter: brightness(1.03); }
.lg__item--2 .lg__photo { padding-block-start: 20%; }
.lg__item--2 .lg__photo img { block-size: 64%; }
.lg__item a:hover .lg__gem { transform: rotate(-7deg) scale(1.05); }
.lg__item b { font-family: var(--sf-font-heading); font-size: clamp(27px, 2.7vw, 44px); font-weight: 600; line-height: 1.25; }
@media (min-width: 900px) {
  .lg__list { display: flex; flex-wrap: wrap; justify-content: center; gap: 40px clamp(10px, 1.5vw, 30px); }
  .lg__stone { block-size: clamp(146px, 15.400vw, 280px); max-inline-size: none; }
  .lg__item:nth-child(2n) { position: relative; inset-block-start: 34px; }
  .lg { padding-block-end: clamp(80px, 8vw, 124px); }
}
@media (prefers-reduced-motion: reduce) { .lg__gem { transition: none; } .lg__item a:hover .lg__gem { transform: none; } }`,
    schema: {
      name: bi("أقسام في أحجار", "Categories in cut stones"),
      settings: [T("heading", "العنوان", "Heading"), categoriesSetting(6), ...STONES.map(([id, ar, en, value]) => ({ id, type: "color", label: bi(ar, en), default: value }))],
    },
  };
}

/** The velvet tray (the signature): nine compartments cut for a necklace, rings, pairs and bracelets. */
export function velvetTray(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}{%- assign kinds = "neck,ring,ring,pair,roll,pair,roll,ring,pair" | split: "," -%}
{%- if s.items.size > 0 -%}
<section class="lt" dir="{{ shop.dir }}"><div class="lt__in">${HEAD("lt")}
<div class="lt__case"><ul class="lt__tray{% if s.items.size < 7 %} lt__tray--few{% endif %}">{%- for p in s.items limit: 9 -%}{%- assign kind = kinds[forloop.index0] -%}<li class="lt__cell lt__cell--{{ kind }}"${MO.item}>
<a class="lt__link" href="{{ p.url }}"><span class="lt__pad">${photo("(min-width: 900px) 30vw, 60vw")}</span><b>{{ p.title }}</b></a>
<span class="lt__foot">${amount("lt__price")}${buy("lt__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul></div>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.lt { box-sizing: border-box; overflow: hidden; background: linear-gradient(112deg, transparent 20%, rgb(255 255 255 / 0.34) 24% 38%, transparent 42% 46%, rgb(255 255 255 / 0.26) 49% 58%, transparent 62%), var(--sf-shelf); color: ${INK}; }
.lt *, .lt *::before, .lt *::after { box-sizing: border-box; }
.lt__in { max-inline-size: 1560px; margin-inline: auto; padding: clamp(40px, 5vw, 84px) clamp(10px, 3.4vw, 56px) clamp(48px, 6vw, 100px); }
${HEAD_CSS("lt")}
.lt__head { padding-inline: 8px; }
.lt__case { margin-block-start: clamp(18px, 2.4vw, 38px); padding: clamp(6px, 0.8vw, 12px); border-radius: clamp(16px, 2vw, 30px); background: ${GOLD("115deg")}; box-shadow: 0 50px 60px -34px ${mix(INK, 75)}; }
.lt__tray { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-flow: dense; gap: 22px 12px; margin: 0; padding: 14px 12px 20px; border-radius: clamp(12px, 1.6vw, 22px); background: ${NAP}, linear-gradient(140deg, ${mix(VELVET, 88, "#2c8ea6")}, ${VELVET} 40%, ${mix(VELVET, 56, INK)}); box-shadow: inset 0 14px 30px ${mix(INK, 70)}; color: ${PEARL}; list-style: none; }
.lt__cell { display: flex; min-inline-size: 0; flex-direction: column; }
.lt__cell--neck { grid-row: span 2; }
.lt__cell--roll { grid-column: 1 / -1; }
.lt__link { display: flex; flex: 1; flex-direction: column; text-decoration: none; }
.lt__pad { --tone: ${PEARL}; position: relative; isolation: isolate; display: block; flex: 1; overflow: hidden; min-block-size: 158px; border-radius: 14px; background: ${SATIN("var(--tone)")}; ${SINK} }
.lt__pad img { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; padding: 9%; object-fit: contain; ${CUTOUT} filter: brightness(1.03); transition: transform 0.8s cubic-bezier(0.2, 0.7, 0.2, 1); }
.lt__link:hover img { transform: scale(1.08); }
.lt__cell--neck .lt__pad { --tone: var(--sf-shelf); border-radius: 999px 999px 14px 14px; }
.lt__cell--neck .lt__pad img { inset-inline: -14%; inline-size: 128%; max-inline-size: none; padding: 0; object-position: 50% 46%; }
.lt__cell--ring .lt__pad { background: linear-gradient(${mix(INK, 44)}, transparent 12px) 0 63% / 100% 22px no-repeat, linear-gradient(transparent, ${mix(INK, 13)}) 0 0 / 100% 64%, ${SATIN("var(--tone)")}; }
.lt__cell--ring:nth-child(2n + 1) .lt__pad { --tone: ${mix(SUN, 60, "#fff")}; }
.lt__cell--ring .lt__pad { background: linear-gradient(transparent 30%, ${mix(INK, 15)} 32%, transparent 39%, transparent 63%, ${mix(INK, 17)} 65%, transparent 72%), ${SATIN("var(--tone)")}; }
.lt__cell--pair .lt__pad { border-radius: 50% / 50%; aspect-ratio: 1; flex: none; inline-size: 100%; }
.lt__cell--pair .lt__pad img { padding: 17%; }
.lt__cell--roll .lt__pad { --tone: var(--sf-shelf); border-radius: 999px; min-block-size: 190px; }
.lt__cell--roll:nth-child(7) .lt__pad { --tone: ${mix(SUN, 60, "#fff")}; }
.lt__cell--roll .lt__pad img { inset-block: -22%; block-size: 144%; padding: 0 6%; }
.lt__link b { display: block; margin-block-start: 12px; font-size: clamp(16px, 1.25vw, 19px); font-weight: 600; line-height: 1.4; }
.lt__foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
${AMOUNT_CSS("lt__price", "clamp(34px, 3.4vw, 54px)")}
.lt__price { color: ${SUN}; }
${BEAD("lt__add")}
.lt__tray a:focus-visible { outline-color: ${SUN}; }
.lt__tray--few .lt__cell { grid-row: auto; }
.lt__tray--few .lt__pad { min-block-size: 220px; }
@media (min-width: 900px) {
  .lt__tray { grid-template-columns: repeat(4, minmax(0, 1fr)); grid-auto-rows: clamp(350px, 29vw, 440px); gap: clamp(20px, 2.2vw, 36px) clamp(16px, 1.8vw, 30px); padding: clamp(20px, 2.2vw, 36px); }
  .lt__cell--roll { grid-column: span 2; }
  .lt__cell--pair .lt__pad { flex: 1; inline-size: auto; aspect-ratio: auto; min-block-size: 0; border-radius: 999px; }
  .lt__cell--pair .lt__pad img { padding: 7%; }
  .lt__tray--few { grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); grid-auto-rows: 460px; }
  .lt__tray--few .lt__cell { grid-column: auto; }
}
@media (prefers-reduced-motion: reduce) { .lt__pad img { transition: none; } .lt__link:hover img { transform: none; } }`,
    schema: { name: bi("صينية المخمل", "Velvet tray"), settings: [...HEAD_SETTINGS, productsSetting(9), ...BUY_SETTINGS] },
  };
}

/** One piece under a jeweller's loupe, far larger than life, beside its price. */
export function loupe(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="ll" dir="{{ shop.dir }}"><div class="ll__in">
{%- for p in s.items limit: 1 -%}
<a class="ll__glass" href="{{ p.url }}"><span class="ll__case" aria-hidden="true"></span><span class="ll__rim"><span class="ll__lens">${photo("(min-width: 900px) 90vw, 180vw")}</span></span></a>
<div class="ll__side">{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
<a class="ll__name" href="{{ p.url }}">{{ p.title }}</a>
<div class="ll__foot">${amount("ll__price")}${buy("ll__buy", { icon: PLUS })}</div></div>
{%- endfor -%}
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.ll { position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: radial-gradient(60% 90% at 20% 10%, ${mix(SUN, 60, "#fff")}, transparent), ${SUN}; color: ${INK}; }
.ll * { box-sizing: border-box; }
.ll__in { display: grid; max-inline-size: 1560px; margin-inline: auto; }
.ll__glass { position: relative; display: block; margin: 26px -12vw 0; }
.ll__case { position: absolute; z-index: -1; inset-block: -20% 70%; inset-inline: 30%; background: linear-gradient(90deg, ${mix(VELVET, 60, INK)}, ${mix(VELVET, 82, "#fff")} 22%, ${VELVET} 46%, ${mix(VELVET, 40, INK)}); }
.ll__rim { display: block; aspect-ratio: 1; padding: clamp(14px, 1.7vw, 26px); border-radius: 50%; background: linear-gradient(135deg, ${mix(VELVET, 60, "#fff")}, ${VELVET} 30%, ${INK} 62%, ${mix(VELVET, 72, "#fff")}); box-shadow: 0 50px 50px -30px ${mix(INK, 70)}; }
.ll__lens { position: relative; isolation: isolate; display: block; overflow: hidden; block-size: 100%; border-radius: 50%; background: #fff; box-shadow: 0 0 0 5px ${SUN}; }
.ll__lens::after { content: ""; position: absolute; z-index: 1; inset: 0; border-radius: 50%; background: linear-gradient(122deg, transparent 22%, rgb(255 255 255 / 0.5) 22.300% 30%, transparent 30.300% 34%, rgb(255 255 255 / 0.36) 34.300% 36.500%, transparent 36.800%); box-shadow: inset 0 18px 60px ${mix(INK, 46)}; }
.ll__lens img { inline-size: 100%; block-size: 100%; object-fit: contain; transform: scale(2.3); transform-origin: 50% 74%; transition: transform-origin 1.6s ease; }
.ll__glass:hover .ll__lens img { transform-origin: 30% 74%; }
.ll__side { position: relative; z-index: 1; display: grid; align-content: center; justify-items: start; gap: 10px; padding: 26px ${PAD} 44px; }
.ll h2 { max-inline-size: 5em; font-size: clamp(56px, 9.4vw, 152px); font-weight: 500; line-height: 1.1; }
.ll[dir="ltr"] h2 { max-inline-size: 5.600em; font-size: clamp(52px, 7.3vw, 118px); }
.ll__name { display: inline-flex; align-items: center; min-block-size: 44px; font-size: clamp(19px, 1.7vw, 26px); font-weight: 700; text-decoration: none; }
.ll__foot { display: flex; flex-wrap: wrap; align-items: center; gap: 16px 34px; }
${AMOUNT_CSS("ll__price", "clamp(76px, 9.6vw, 156px)")}
.ll__price small { font-size: 20px; }
.ll__buy { display: inline-flex; align-items: center; justify-content: center; gap: 10px; min-block-size: 60px; padding-inline: 32px; border-radius: 99px; background: ${INK}; color: ${PEARL}; font-size: 19px; font-weight: 700; text-decoration: none; transition: background 0.3s ease; }
.ll__buy:hover { background: ${VELVET}; }
.ll__buy.is-sold { background: none; color: ${INK}; padding: 0; }
@media (max-width: 599px) { .ll__buy { inline-size: 100%; } .ll__foot { inline-size: 100%; } }
@media (min-width: 900px) {
  .ll__in { grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr); align-items: center; min-block-size: clamp(620px, 52vw, 800px); }
  .ll__glass { margin: 36px 0; margin-inline-start: 96px; }
  .ll__case { inset-block: 33%; inset-inline: -80% 80%; background: linear-gradient(${mix(VELVET, 82, "#fff")}, ${VELVET} 26%, ${mix(VELVET, 40, INK)}); }
  .ll__side { gap: 14px; padding-block: 40px; }
}
@media (prefers-reduced-motion: reduce) { .ll__lens img { transition: none; } .ll__glass:hover .ll__lens img { transform-origin: 50% 74%; } }`,
    schema: { name: bi("قطعة تحت العدسة", "A piece under the loupe"), settings: [T("heading", "العنوان", "Heading"), productsSetting(1, { offset: 10 }), ...BUY_SETTINGS] },
  };
}

/** A bracelet across the page: every gold link holds one piece. */
export function braceletLinks(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="lb" dir="{{ shop.dir }}"><div class="lb__in">${HEAD("lb")}</div>
<ul class="lb__list">{%- for p in s.items limit: 5 -%}<li class="lb__item"><a class="lb__link" href="{{ p.url }}"><span class="lb__ring"><span class="lb__disc">${photo("(min-width: 900px) 20vw, 66vw")}</span></span><b>{{ p.title }}</b></a><span class="lb__foot">${amount("lb__price")}${buy("lb__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.lb { box-sizing: border-box; overflow: hidden; padding-block-end: clamp(44px, 5vw, 84px); background: ${PEARL}; color: ${INK}; }
.lb *, .lb *::before, .lb *::after { box-sizing: border-box; }
.lb__in { max-inline-size: 1560px; margin-inline: auto; padding: clamp(40px, 5vw, 84px) ${PAD} 0; }
${HEAD_CSS("lb")}
.lb__head h2 { color: ${VELVET}; }
.lb__list { --gap: 40px; ${RAIL} gap: var(--gap); margin: clamp(18px, 2.4vw, 38px) 0 0; padding: 6px ${PAD} 0; list-style: none; scroll-padding-inline: ${PAD}; }
.lb__list::-webkit-scrollbar { display: none; }
.lb__item { flex: 0 0 66%; min-inline-size: 0; scroll-snap-align: center; text-align: center; }
.lb__link { display: block; text-decoration: none; }
.lb__ring { position: relative; display: block; aspect-ratio: 1; padding: clamp(11px, 1.05vw, 17px); border-radius: 50%; background: ${GOLD()}; box-shadow: 0 24px 26px -18px ${mix(INK, 60)}; }
.lb__ring::after, .lb__item:first-child .lb__ring::before { content: ""; position: absolute; z-index: 1; inset-block-start: calc(50% - 27px); inset-inline-end: calc(-34px - var(--gap) / 2); inline-size: 68px; block-size: 54px; border: 10px solid ${SUN}; border-radius: 99px; box-shadow: inset 0 3px 3px ${mix("#fff", 60)}, 0 4px 5px ${mix(INK, 40)}, inset 0 -2px 2px ${mix(INK, 40)}; }
.lb__item:first-child .lb__ring::before { inset-inline: calc(-34px - var(--gap) / 2) auto; }
.lb__disc { position: relative; isolation: isolate; display: block; overflow: hidden; block-size: 100%; border-radius: 50%; background: ${SATIN("var(--sf-shelf)")}; ${SINK} }
.lb__disc img { inline-size: 100%; block-size: 100%; padding: 14%; object-fit: contain; ${CUTOUT} filter: brightness(1.03); transition: transform 0.8s cubic-bezier(0.2, 0.7, 0.2, 1); }
.lb__link:hover img { transform: scale(1.1); }
.lb__link b { display: block; margin-block-start: 18px; font-size: clamp(18px, 1.4vw, 21px); font-weight: 700; line-height: 1.4; }
.lb__foot { display: inline-flex; align-items: center; gap: 14px; margin-block-start: 4px; }
${AMOUNT_CSS("lb__price", "clamp(42px, 3.9vw, 62px)")}
.lb__price { color: ${VELVET}; }
${BEAD("lb__add")}
@media (min-width: 900px) {
  .lb__list { --gap: clamp(26px, 2.6vw, 44px); justify-content: center; overflow: visible; padding-inline: 34px; }
  .lb__item { flex: 1 1 0; max-inline-size: 330px; }
}
@media (prefers-reduced-motion: reduce) { .lb__disc img { transition: none; } .lb__link:hover img { transform: none; } }`,
    schema: { name: bi("حلقات السوار", "Bracelet links"), settings: [...HEAD_SETTINGS, productsSetting(5, { category: 2, offset: 2 }), ...BUY_SETTINGS] },
  };
}

/** Silver on black stone: one photo behind everything, and a quiet list with small photos. */
export function silverStone(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="ls{% unless s.image %} ls--bare{% endunless %}" dir="{{ shop.dir }}">
{%- if s.image -%}<div class="ls__pic">${picture("image", "ls__img", "(min-width: 900px) 64vw, 100vw", { alt: "image_alt" })}</div>{%- endif -%}
<div class="ls__in">${HEAD("ls")}
<ul class="ls__list">{%- for p in s.items limit: 6 -%}<li class="ls__row"${MO.item}><a class="ls__link" href="{{ p.url }}"><span class="ls__photo">${photo("88px")}</span><span class="ls__name">{{ p.title }}</span>${amount("ls__price")}</a>${buy("ls__add", { bare: true, icon: PLUS })}</li>{%- endfor -%}</ul></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.ls { --steel: ${mix(INK, 24, "#d5dadd")}; position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: ${INK}; color: ${PEARL}; }
.ls * { box-sizing: border-box; }
.ls__pic { position: relative; aspect-ratio: 1; }
.ls__img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.ls__pic::after { content: ""; position: absolute; inset: 0; background: linear-gradient(transparent 62%, ${INK}); }
.ls__in { position: relative; padding: 0 ${PAD} clamp(40px, 5vw, 84px); }
${HEAD_CSS("ls")}
.ls__head { margin-block-start: -0.8em; }
.ls__list { margin: 16px 0 0; padding: 0; list-style: none; }
.ls__row { display: flex; align-items: center; gap: 14px; padding-block: 9px; border-block-start: 1px solid ${mix(PEARL, 30)}; }
.ls__link { display: grid; flex: 1; grid-template-columns: 72px minmax(0, 1fr) auto; align-items: center; gap: 0 16px; min-inline-size: 0; text-decoration: none; }
.ls__photo { display: block; overflow: hidden; aspect-ratio: 1; border-radius: 50%; background: #fff; }
.ls__photo img { inline-size: 100%; block-size: 100%; padding: 13%; object-fit: contain; }
.ls__name { font-size: clamp(17px, 1.5vw, 22px); font-weight: 600; line-height: 1.35; }
.ls__link:hover .ls__name { color: ${SUN}; }
${AMOUNT_CSS("ls__price", "clamp(30px, 3vw, 46px)")}
.ls__add { display: grid; flex: none; place-items: center; inline-size: 48px; block-size: 48px; border: 1px solid ${mix(PEARL, 70)}; border-radius: 50%; color: inherit; transition: background 0.3s ease, color 0.3s ease; }
.ls__add:hover { background: ${SUN}; color: ${INK}; }
.ls__add.is-sold { inline-size: auto; border: 0; font-size: 13px; }
.ls a:focus-visible { outline-color: ${SUN}; }
.ls--bare .ls__in { padding-block-start: 48px; }
@media (min-width: 900px) {
  .ls__pic { position: absolute; z-index: -1; inset-block: 0; inset-inline: 38% 0; aspect-ratio: auto; }
  .ls__img { position: absolute; inset: 0; object-position: 50% 44%; }
  .ls__pic::after { background: linear-gradient(90deg, ${INK}, ${mix(INK, 50)} 16%, transparent 34%); }
  .ls[dir="rtl"] .ls__pic::after { background: linear-gradient(-90deg, ${INK}, ${mix(INK, 50)} 16%, transparent 34%); }
  .ls__in { max-inline-size: 1560px; margin-inline: auto; padding-block-start: clamp(40px, 5vw, 84px); }
  .ls__head { align-items: start; margin: 0; }
  .ls__list { inline-size: 46%; margin-block-start: 26px; }
  .ls--bare .ls__list { inline-size: 100%; }
}`,
    schema: {
      name: bi("قائمة على الحجر", "List on black stone"),
      settings: [
        ...HEAD_SETTINGS,
        photoSetting("image", "الصورة", "Photo"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(6, { category: 5 }),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** The kit newsletter: the words on the empty side of a photo of rose plaster, the form on pearl. */
export function plasterNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl.nl--banner { position: relative; isolation: isolate; overflow: hidden; background: var(--sf-shelf); }
.nl.nl--banner .nl__inner { display: block; max-inline-size: none; min-block-size: 0; padding: 0; }
.nl.nl--banner .nl__media { position: relative; block-size: 300px; aspect-ratio: auto; border-radius: 0; }
.nl.nl--banner .nl__media img { inline-size: 100%; block-size: 100%; object-fit: cover; object-position: 52% 60%; }
.nl.nl--banner .nl__card { position: relative; display: block; inline-size: auto; margin: 0; padding: 26px ${PAD} 44px; background: none; box-shadow: none; color: ${INK}; }
.nl.nl--banner .nl__copy { align-items: start; gap: 8px; text-align: start; }
.nl.nl--banner .nl__title { max-inline-size: 4em; color: ${INK}; font-size: clamp(58px, 7.4vw, 124px); font-weight: 500; line-height: 1.12; }
.nl.nl--banner .nl__line { max-inline-size: 17em; color: ${INK}; font-size: clamp(17px, 1.4vw, 21px); font-weight: 600; }
.nl.nl--banner .nl__form { inline-size: 100%; margin: 18px 0 0; padding: clamp(18px, 2vw, 30px); border-radius: 22px; background: ${PEARL}; }
@media (min-width: 900px) {
  .nl.nl--banner.nl--has-media .nl__inner { display: grid; align-items: center; min-block-size: clamp(620px, 50vw, 780px); }
  .nl.nl--banner .nl__media { position: absolute; z-index: -1; inset: 0; block-size: 100%; }
  .nl.nl--banner .nl__media img { object-position: 50% 50%; transform: scale(1.24); transform-origin: 0 62%; }
  .nl.nl--banner[dir="ltr"] .nl__media { transform: none; }
  .nl.nl--banner[dir="rtl"] .nl__media { transform: scaleX(-1); }
  .nl.nl--banner .nl__card { inline-size: 100%; max-inline-size: 1560px; margin-inline: auto; padding-block: 60px; }
  .nl.nl--banner .nl__copy, .nl.nl--banner .nl__form { max-inline-size: min(34vw, 560px); }
}`,
  };
}

/** The kit header in the hero's velvet, the store's name in gold wire. */
export function velvetHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    css: `${base.css}
.hb .hb__note { background: var(--sf-shelf); color: ${INK}; font-weight: 600; }
.hb .hb__name { color: ${SUN}; font-size: clamp(36px, 3.5vw, 52px); font-weight: 600; line-height: 1.25; }
.hb .hb__link { font-weight: 600; }
.hb .hb__link:hover { color: ${SUN}; }
.hb .hb__cart { background: ${SUN}; color: ${INK}; }
.hb .hb__cart:hover { background: ${PEARL}; }
.hb .hb__cart { margin-inline-start: 8px; }
.hb .hb__count { background: ${PEARL}; color: ${INK}; }
.hb a:focus-visible, .hb summary:focus-visible { outline-color: ${SUN}; }
.hb .hb__panel a:focus-visible { outline-color: ${INK}; }`,
  };
}

/** The kit footer: the store's name in gold. */
export function beadFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb .fb__name { color: ${SUN}; font-size: clamp(42px, 3.6vw, 56px); font-weight: 600; }
.fb .fb__h { color: ${SUN}; font-size: 24px; font-weight: 600; }
.fb::before { content: ""; position: absolute; inset-inline: 0; inset-block-start: -6px; block-size: 12px; background: radial-gradient(circle closest-side, ${mix(SUN, 62, "#fff")} 0 24%, ${SUN} 54%, ${mix(SUN, 66, INK)} 94%, transparent) 50% 0 / 14px 12px repeat-x; }
.fb .fb__big { background: linear-gradient(168deg, ${mix(SUN, 56, "#fff")} 24%, ${SUN} 44%, ${mix(SUN, 52, INK)} 58%, ${SUN} 74%); background-clip: text; -webkit-background-clip: text; color: transparent; font-size: clamp(150px, 32vw, 500px); font-weight: 500; line-height: 1.3; }
.fb[dir="ltr"] .fb__big { font-size: clamp(72px, 25vw, 400px); line-height: 1.2; }`,
  };
}
