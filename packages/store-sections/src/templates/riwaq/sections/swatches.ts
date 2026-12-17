/**
 * The cloth board (Riwaq's signature section, `KitSection` shape; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §3.2): modest wear
 * is chosen by the garment and then by its cloth, so the shop pins one swatch
 * of each cloth it sells to a board, and each swatch opens the category that
 * holds it.
 *
 * - A heading (`eyebrow`, `heading`, `line`), then up to four swatches in a
 *   list (`swatch_N_name`, `swatch_N_note`, `swatch_N_image`): a fabric
 *   close-up cut with pinked edges (`edge`: `pinked` or `straight`), held by
 *   a small pin, then the cloth's name in the heading face, the seller's
 *   one-line note and a link.
 * - Swatch N links to the Nth category of `categories` (a `collection_list` the
 *   seller picks; by default the store's first four), with the words `cta` +
 *   the category's own name. A swatch with no photo of its own shows its
 *   category's photo; with neither it shows a plain cloth-coloured square.
 * - `tone`: on the soft shelf colour (default, the board), the page or the
 *   brand colour.
 *
 * Every part hides on its own: a swatch with no name and no note is skipped,
 * the list hides with none, and the section draws nothing with neither a
 * heading nor a swatch. Nothing here claims a property of any fabric: every
 * word is the seller's (settings). Two across on a phone, four from 900px.
 * Logical properties only, and the pinking is symmetric, so it reads the same
 * in both directions; no `:has()`, no script. Motion marks (F-148a): the
 * heading, the lines and each swatch in turn (its photo unmasks); nothing pins
 * or drifts. No React here.
 */
import type { KitSection } from "../../kit/compose";
import { choice } from "../../kit/snippets/hero-parts";
import { bi, tr } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";

export const SWATCHES = 4;
export const SWATCH_TONES = ["shelf", "page", "brand"] as const;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 8%, var(--sf-paper, #fff)))";
const range = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

/** Teeth per side of a pinked swatch, and how deep they cut (percent of the side). */
const TEETH = 18;
const DEPTH = 2.4;
const round = (n: number) => Number(n.toFixed(2));

/**
 * A square's outline with a zigzag along each side, as `clip-path: polygon()`
 * points in percent, clockwise from the top-left corner. Symmetric, so
 * mirroring it for right-to-left changes nothing.
 */
export function pinkedPolygon(teeth: number = TEETH, depth: number = DEPTH): string {
  const step = 100 / teeth;
  const points: [number, number][] = [];
  for (let i = 0; i < teeth; i++) points.push([i * step, 0], [(i + 0.5) * step, depth]);
  for (let i = 0; i < teeth; i++) points.push([100, i * step], [100 - depth, (i + 0.5) * step]);
  for (let i = 0; i < teeth; i++) points.push([100 - i * step, 100], [100 - (i + 0.5) * step, 100 - depth]);
  for (let i = 0; i < teeth; i++) points.push([0, 100 - i * step], [depth, 100 - (i + 0.5) * step]);
  return `polygon(${points.map(([x, y]) => `${round(x)}% ${round(y)}%`).join(", ")})`;
}

const swatchShown = (n: number) => `s.swatch_${n}_name != blank or s.swatch_${n}_note != blank`;

const SWATCH = (n: number) => `{%- if ${swatchShown(n)} -%}
{%- assign w_cat = nil -%}{%- for c in s.categories -%}{%- if forloop.index == ${n} -%}{%- assign w_cat = c -%}{%- endif -%}{%- endfor -%}
{%- assign w_img = s.swatch_${n}_image -%}{%- if w_img == blank and w_cat -%}{%- assign w_img = w_cat.image -%}{%- endif -%}
<li class="sw__item"${MO.item}>
<div class="sw__cloth"><span class="sw__pin" aria-hidden="true"></span><div class="sw__cut">
{%- if w_img != blank -%}<img class="sw__img"{% if s.swatch_${n}_image != blank %} data-setting="swatch_${n}_image"{% endif %} src="{{ w_img | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 22vw, 45vw">{%- endif -%}
</div></div>
<div class="sw__tag">
{%- if s.swatch_${n}_name != blank -%}<h3 class="sw__name" data-setting="swatch_${n}_name">{{ s.swatch_${n}_name }}</h3>{%- endif -%}
{%- if s.swatch_${n}_note != blank -%}<p class="sw__note" data-setting="swatch_${n}_note">{{ s.swatch_${n}_note }}</p>{%- endif -%}
{%- if w_cat -%}<a class="sw__link" href="{{ w_cat.url }}">{%- if s.cta != blank -%}<span data-setting="cta">{{ s.cta }}</span> {% endif -%}{{ w_cat.title }}</a>{%- endif -%}
</div>
</li>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign has_swatches = false -%}{%- if ${range(SWATCHES).map(swatchShown).join(" or ")} -%}{%- assign has_swatches = true -%}{%- endif -%}
{%- if s.heading != blank or has_swatches -%}
<section class="sw sw--{{ s.tone }} sw--{{ s.edge }}" dir="{{ shop.dir }}" aria-label="${tr("الأقمشة", "Fabrics")}">
<div class="wrap sw__wrap">
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}<div class="sw__head">
{%- if s.eyebrow != blank -%}<p class="sw__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="sw__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="sw__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>{%- endif -%}
{%- if has_swatches -%}<ul class="sw__board">
${range(SWATCHES).map(SWATCH).join("\n")}
</ul>{%- endif -%}
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.sw { --sw-bg: ${SHELF}; --sw-fg: var(--sf-ink); --sw-soft: var(--sf-muted); --sw-link: var(--sf-brand); --sw-cloth: color-mix(in srgb, var(--sf-ink) 10%, var(--sf-paper, #fff)); box-sizing: border-box; background: var(--sw-bg); color: var(--sw-fg); }
.sw--page { --sw-bg: var(--sf-paper, #fff); }
.sw--brand { --sw-bg: var(--sf-brand); --sw-fg: var(--sf-brand-ink); --sw-soft: color-mix(in srgb, var(--sf-brand-ink) 82%, var(--sf-brand)); --sw-link: var(--sf-brand-ink); --sw-cloth: color-mix(in srgb, var(--sf-brand-ink) 14%, var(--sf-brand)); }
.sw *, .sw *::before, .sw *::after { box-sizing: border-box; }
.sw h2, .sw h3 { color: var(--sw-fg); }
.sw a:focus-visible { outline-color: var(--sw-fg); }
.sw__wrap { display: flex; flex-direction: column; gap: clamp(28px, 4vw, 56px); }
.sw__head { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; max-inline-size: 40rem; }
.sw__eyebrow { font-size: 14px; font-weight: 700; color: var(--sw-soft); }
.sw__heading { font-size: clamp(34px, 4.6vw, 60px); font-weight: 600; line-height: 1.15; }
.sw__line { color: var(--sw-soft); font-size: clamp(15px, 1.1vw, 17px); }
.sw__board { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(28px, 4vw, 44px) clamp(16px, 2.4vw, 32px); margin: 0; padding: 0; list-style: none; }
.sw__item { display: flex; flex-direction: column; gap: 16px; min-inline-size: 0; }
.sw__cloth { position: relative; padding-block-start: 10px; }
.sw__pin { position: absolute; z-index: 1; inset-block-start: 0; inset-inline-start: calc(50% - 8px); inline-size: 16px; block-size: 16px; border-radius: 999px; background: radial-gradient(circle at 35% 35%, color-mix(in srgb, var(--sf-sun, #b8975a) 45%, #fff) 0 2px, var(--sf-sun, #b8975a) 5px, color-mix(in srgb, var(--sf-sun, #b8975a) 60%, #000) 100%); box-shadow: 0 2px 3px rgb(0 0 0 / 0.22); }
.sw__cut { overflow: hidden; aspect-ratio: 1 / 1; background: var(--sw-cloth); box-shadow: 0 1px 0 rgb(0 0 0 / 0.04); }
.sw--pinked .sw__cut { clip-path: ${pinkedPolygon()}; }
.sw--straight .sw__cut { border-radius: var(--sf-radius); }
.sw__img { display: block; inline-size: 100%; block-size: 100%; object-fit: cover; transition: transform 0.6s ease; }
.sw__item:hover .sw__img { transform: scale(1.04); }
.sw__tag { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; min-inline-size: 0; padding-inline: 2px; }
.sw__name { font-size: clamp(26px, 2.6vw, 36px); font-weight: 600; line-height: 1.1; overflow-wrap: anywhere; }
.sw__note { color: var(--sw-soft); font-size: 15px; line-height: 1.6; white-space: pre-line; }
.sw__link { display: inline-block; padding-block: 11px; line-height: 1.45; color: var(--sw-link); font-weight: 700; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.35em; overflow-wrap: break-word; }
@media (min-width: 900px) { .sw__board { grid-template-columns: repeat(${SWATCHES}, minmax(0, 1fr)); } }
@media (prefers-reduced-motion: reduce) { .sw__img { transition: none; } .sw__item:hover .sw__img { transform: none; } }`;

const TEXT = (id: string, ar: string, en: string, value: [string, string] = ["", ""]) => ({ id, type: "text", label: bi(ar, en), default: bi(...value) });
const AREA = (id: string, ar: string, en: string, value: [string, string] = ["", ""]) => ({ id, type: "textarea", label: bi(ar, en), default: bi(...value) });

/** Four common cloths of the trade, as names only: the seller writes the notes and picks the categories. */
const SWATCH_DEFAULTS: readonly (readonly [string, string])[] = [
  ["كريب", "Crepe"],
  ["قطن", "Cotton"],
  ["كتان", "Linen"],
  ["ساتان", "Satin"],
];

export function swatches(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("لوحة الأقمشة", "Fabric board"),
      settings: [
        choice("tone", ["اللون", "Colour"], [["shelf", "لون هادئ", "Soft"], ["page", "لون الصفحة", "Page"], ["brand", "لون المتجر", "Brand colour"]]),
        choice("edge", ["حواف القماش", "Swatch edges"], [["pinked", "متعرّجة", "Pinked"], ["straight", "مستقيمة", "Straight"]]),
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading", ["تسوّق حسب القماش", "Shop by fabric"]),
        AREA("line", "سطر تحت العنوان", "Line under the heading"),
        { id: "categories", type: "collection_list", label: bi("قسم كل قماش بالترتيب", "Each fabric's category, in order"), limit: SWATCHES, default: { source: "all", limit: SWATCHES } },
        TEXT("cta", "كلمة قبل اسم القسم", "Word before the category name", ["تسوّق", "Shop"]),
        ...SWATCH_DEFAULTS.flatMap((name, i) => {
          const n = i + 1;
          return [
            TEXT(`swatch_${n}_name`, `القماش ${n}: الاسم`, `Fabric ${n}: name`, [name[0], name[1]]),
            AREA(`swatch_${n}_note`, `القماش ${n}: سطر عنه`, `Fabric ${n}: a line about it`),
            { id: `swatch_${n}_image`, type: "image_picker", label: bi(`القماش ${n}: صورة قريبة (وإلا صورة القسم)`, `Fabric ${n}: close-up photo (else the category's)`) },
          ];
        }),
      ],
    },
  };
}
