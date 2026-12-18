/**
 * The cut and cloth guide (Liwan's second signature section, `KitSection`
 * shape; spec `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §3.2):
 * a traditional menswear shopper chooses a cut, then a cloth. The guide shows
 * both, drawn rather than photographed, since a photo of a garment alone
 * can't show its line.
 *
 * - A heading (`heading`, `line`).
 * - Up to three cuts (`cut_N_shape`, `cut_N_name`, `cut_N_note`): a simple
 *   line outline (`egyptian`: the wide Egyptian galabeya with wide sleeves
 *   and a slit at the neck; `gulf`: the straight Gulf cut with a standing
 *   collar and a buttoned front; `kaftan`: the long robe with a V neck and an
 *   open front; or `none`), the name set large and a short note. Cut N links
 *   to the Nth category of `categories` (a `collection_list` the seller
 *   picks; by default the store's first three), with `cta` + the category's
 *   own name.
 * - Up to three cloths (`fabrics_title`, `fabric_N_weave`, `fabric_N_name`,
 *   `fabric_N_note`): a round swatch drawn in CSS as a weave (`plain`, `slub`
 *   or `twill`), the name and a short note. No link: a cloth is not a
 *   category.
 * - `tone`: the page (default) or the sand shelf.
 *
 * The outlines and swatches are drawings (`aria-hidden`), in the ink colour
 * and the brand colour, so they follow any theme's colours. Every part hides
 * on its own: a cut or cloth with no name and no note is skipped, a group
 * with none hides, and the section draws nothing with nothing in it. Nothing
 * here states an origin, a size, a fit or a service: every word is the
 * seller's (settings). Logical properties only; no `:has()`, no script.
 * Motion marks (F-148a): the heading, the lines and each cut and cloth in
 * turn; nothing pins. No React here.
 */
import type { KitSection } from "../../kit/compose";
import { choice } from "../../kit/snippets/hero-parts";
import { bi, tr } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";

export const GUIDE_CUTS = 3;
export const GUIDE_FABRICS = 3;
export const CUT_SHAPES = ["egyptian", "gulf", "kaftan", "none"] as const;
export const WEAVES = ["plain", "slub", "twill"] as const;

const range = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

/** The cut outlines, in a 120 × 150 box: line drawings only, symmetric, so they read the same in both directions. */
const OUTLINES: Record<Exclude<(typeof CUT_SHAPES)[number], "none">, string> = {
  egyptian:
    '<path d="M44 16Q60 25 76 16L100 30L114 64L98 72L86 50L95 140L25 140L34 50L22 72L6 64L20 30Z"/><path d="M60 21V46"/>',
  gulf:
    '<path d="M52 18V11Q60 8 68 11V18"/><path d="M52 18L38 23L28 30L20 94L31 96L40 50L42 142H78L80 50L89 96L100 94L92 30L82 23L68 18Q60 21 52 18Z"/><path d="M60 20V62"/><circle cx="60" cy="30" r="1.6"/><circle cx="60" cy="41" r="1.6"/><circle cx="60" cy="52" r="1.6"/>',
  kaftan:
    '<path d="M48 14L30 20L8 52L24 60L36 42L32 144H88L84 42L96 60L112 52L90 20L72 14L60 40Z"/><path d="M60 40V144"/><path d="M53 15L60 31L67 15"/>',
};

const SVG_OPEN = '<svg class="cg2__svg" viewBox="0 0 120 150" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';

const outline = (n: number) => `{%- case s.cut_${n}_shape -%}
${(Object.entries(OUTLINES) as [string, string][]).map(([shape, paths]) => `{%- when "${shape}" -%}<div class="cg2__draw">${SVG_OPEN}${paths}</svg></div>`).join("\n")}
{%- endcase -%}`;

const cutShown = (n: number) => `s.cut_${n}_name != blank or s.cut_${n}_note != blank`;
const fabricShown = (n: number) => `s.fabric_${n}_name != blank or s.fabric_${n}_note != blank`;

const CUT = (n: number) => `{%- if ${cutShown(n)} -%}
{%- assign g_cat = nil -%}{%- for c in s.categories -%}{%- if forloop.index == ${n} -%}{%- assign g_cat = c -%}{%- endif -%}{%- endfor -%}
<li class="cg2__cut"${MO.item}>
${outline(n)}
{%- if s.cut_${n}_name != blank -%}<h3 class="cg2__name" data-setting="cut_${n}_name">{{ s.cut_${n}_name }}</h3>{%- endif -%}
{%- if s.cut_${n}_note != blank -%}<p class="cg2__note" data-setting="cut_${n}_note">{{ s.cut_${n}_note }}</p>{%- endif -%}
{%- if g_cat -%}<a class="cg2__link" href="{{ g_cat.url }}">{%- if s.cta != blank -%}<span data-setting="cta">{{ s.cta }}</span> {% endif -%}{{ g_cat.title }}</a>{%- endif -%}
</li>{%- endif -%}`;

const FABRIC = (n: number) => `{%- if ${fabricShown(n)} -%}
<li class="cg2__fabric"${MO.item}>
<span class="cg2__swatch cg2__swatch--{{ s.fabric_${n}_weave }}" aria-hidden="true"></span>
<span class="cg2__cloth">{%- if s.fabric_${n}_name != blank -%}<b class="cg2__cloth-name" data-setting="fabric_${n}_name">{{ s.fabric_${n}_name }}</b>{%- endif -%}{%- if s.fabric_${n}_note != blank -%}<span class="cg2__cloth-note" data-setting="fabric_${n}_note">{{ s.fabric_${n}_note }}</span>{%- endif -%}</span>
</li>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign has_cuts = false -%}{%- if ${range(GUIDE_CUTS).map(cutShown).join(" or ")} -%}{%- assign has_cuts = true -%}{%- endif -%}
{%- assign has_fabrics = false -%}{%- if ${range(GUIDE_FABRICS).map(fabricShown).join(" or ")} -%}{%- assign has_fabrics = true -%}{%- endif -%}
{%- if s.heading != blank or has_cuts or has_fabrics -%}
<section class="cg2 cg2--{{ s.tone }}" dir="{{ shop.dir }}" aria-label="${tr("القَصّة والقماش", "Cut and cloth")}">
<div class="wrap cg2__wrap">
{%- if s.heading != blank or s.line != blank -%}<div class="cg2__head">
{%- if s.heading != blank -%}<h2 class="cg2__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="cg2__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>{%- endif -%}
{%- if has_cuts -%}<ul class="cg2__cuts">
${range(GUIDE_CUTS).map(CUT).join("\n")}
</ul>{%- endif -%}
{%- if has_fabrics -%}<div class="cg2__fabrics">
{%- if s.fabrics_title != blank -%}<p class="cg2__fabrics-title" data-setting="fabrics_title"${MO.text}>{{ s.fabrics_title }}</p>{%- endif -%}
<ul class="cg2__cloths">
${range(GUIDE_FABRICS).map(FABRIC).join("\n")}
</ul>
</div>{%- endif -%}
</div>
</section>
{%- endif -%}`;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const RULE = "1px solid var(--sf-line, color-mix(in srgb, var(--sf-ink) 16%, transparent))";
/** The weave threads: the ink, faint; the brand colour for the twill's ribs. */
const THREAD = "color-mix(in srgb, var(--sf-ink) 22%, transparent)";
const RIB = "color-mix(in srgb, var(--sf-brand) 55%, transparent)";

const CSS = `${BASE_CSS}
.cg2 { --cg2-bg: var(--sf-paper, #fff); --cg2-card: ${SHELF}; box-sizing: border-box; background: var(--cg2-bg); color: var(--sf-ink); }
.cg2--shelf { --cg2-bg: ${SHELF}; --cg2-card: var(--sf-paper, #fff); }
.cg2 *, .cg2 *::before, .cg2 *::after { box-sizing: border-box; }
.cg2__wrap { display: flex; flex-direction: column; gap: clamp(28px, 4vw, 52px); }
.cg2__head { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; max-inline-size: 42rem; }
.cg2__heading { font-size: clamp(34px, 4.6vw, 62px); line-height: 1.15; }
.cg2__line { color: var(--sf-muted); font-size: clamp(15px, 1.1vw, 17px); }
.cg2__cuts { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; margin: 0; padding: 0; list-style: none; }
.cg2__cut { display: grid; grid-template-columns: minmax(84px, 30%) minmax(0, 1fr); grid-template-areas: "draw name" "draw note" "draw link"; align-items: start; column-gap: 18px; row-gap: 4px; padding: 18px; border-radius: var(--sf-radius); background: var(--cg2-card); }
.cg2__draw { grid-area: draw; align-self: center; color: var(--sf-brand); }
.cg2__svg { display: block; inline-size: 100%; block-size: auto; }
.cg2__name { grid-area: name; font-size: clamp(26px, 2.4vw, 34px); line-height: 1.2; overflow-wrap: anywhere; }
.cg2__note { grid-area: note; color: var(--sf-muted); font-size: 15px; line-height: 1.6; overflow-wrap: anywhere; }
.cg2__link { grid-area: link; display: inline-flex; align-items: center; justify-self: start; min-block-size: 44px; color: var(--sf-brand); font-weight: 700; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.32em; overflow-wrap: anywhere; }
.cg2__link span { padding-inline-end: 0.3em; }
.cg2__fabrics { display: flex; flex-direction: column; gap: 16px; padding-block-start: clamp(20px, 3vw, 32px); border-block-start: ${RULE}; }
.cg2__fabrics-title { font-family: var(--sf-font-heading); font-size: clamp(22px, 2vw, 28px); font-weight: 700; }
.cg2__cloths { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; margin: 0; padding: 0; list-style: none; }
.cg2__fabric { display: flex; align-items: center; gap: 14px; min-inline-size: 0; }
.cg2__swatch { flex: none; inline-size: 56px; aspect-ratio: 1; border-radius: 50%; background-color: var(--cg2-card); box-shadow: inset 0 0 0 1px ${THREAD}; }
.cg2__swatch--plain { background-image: repeating-linear-gradient(0deg, ${THREAD} 0 1px, transparent 1px 4px), repeating-linear-gradient(90deg, ${THREAD} 0 1px, transparent 1px 4px); }
.cg2__swatch--slub { background-image: repeating-linear-gradient(0deg, ${THREAD} 0 1px, transparent 1px 3px, ${THREAD} 3px 5px, transparent 5px 9px, ${THREAD} 9px 10px, transparent 10px 12px), repeating-linear-gradient(90deg, ${THREAD} 0 1px, transparent 1px 6px); }
.cg2__swatch--twill { background-image: repeating-linear-gradient(45deg, ${RIB} 0 2px, transparent 2px 6px); }
.cg2__cloth { display: flex; flex-direction: column; gap: 2px; min-inline-size: 0; }
.cg2__cloth-name { font-size: 17px; overflow-wrap: anywhere; }
.cg2__cloth-note { color: var(--sf-muted); font-size: 14px; overflow-wrap: anywhere; }
@media (min-width: 700px) { .cg2__cloths { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (min-width: 900px) {
  .cg2__cuts { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: clamp(16px, 2vw, 28px); }
  .cg2__cut { grid-template-columns: minmax(0, 1fr); grid-template-areas: "draw" "name" "note" "link"; justify-items: center; padding: clamp(24px, 2.6vw, 36px); text-align: center; }
  .cg2__draw { inline-size: min(100%, 150px); margin-block-end: 14px; }
  .cg2__link { justify-self: center; }
}`;

const TEXT = (id: string, ar: string, en: string, value: [string, string] = ["", ""]) => ({ id, type: "text", label: bi(ar, en), default: bi(...value) });

const CUT_LABELS: Record<(typeof CUT_SHAPES)[number], [string, string]> = {
  egyptian: ["جلابية مصري (واسعة)", "Egyptian galabeya (wide)"],
  gulf: ["خليجي (مستقيم بياقة)", "Gulf cut (straight, collared)"],
  kaftan: ["قفطان (مفتوح من الأمام)", "Kaftan (open front)"],
  none: ["بدون رسم", "No drawing"],
};
const WEAVE_LABELS: Record<(typeof WEAVES)[number], [string, string]> = {
  plain: ["نسيج سادة", "Plain weave"],
  slub: ["نسيج بخطوط غير منتظمة", "Slub weave"],
  twill: ["نسيج مائل", "Twill"],
};
const CUT_DEFAULTS: readonly (typeof CUT_SHAPES)[number][] = ["egyptian", "gulf", "kaftan"];
const WEAVE_DEFAULTS: readonly (typeof WEAVES)[number][] = ["plain", "slub", "twill"];

export function cutGuide(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("القَصّة والقماش", "Cut and cloth"),
      settings: [
        choice("tone", ["اللون", "Colour"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"]]),
        TEXT("heading", "العنوان", "Heading"),
        { id: "line", type: "textarea", label: bi("سطر تحت العنوان", "Line under the heading"), default: bi("", "") },
        { id: "categories", type: "collection_list", label: bi("قسم كل قَصّة بالترتيب", "Each cut's category, in order"), limit: GUIDE_CUTS, default: { source: "all", limit: GUIDE_CUTS } },
        TEXT("cta", "كلمة قبل اسم القسم", "Word before the category name", ["تسوّق", "Shop"]),
        ...CUT_DEFAULTS.flatMap((shape, i) => {
          const n = i + 1;
          return [
            choice(`cut_${n}_shape`, [`القَصّة ${n}: الرسم`, `Cut ${n}: drawing`], CUT_SHAPES.map((value) => [value, ...CUT_LABELS[value]] as [string, string, string]), shape),
            TEXT(`cut_${n}_name`, `القَصّة ${n}: الاسم`, `Cut ${n}: name`),
            TEXT(`cut_${n}_note`, `القَصّة ${n}: سطر قصير`, `Cut ${n}: short line`),
          ];
        }),
        TEXT("fabrics_title", "عنوان الأقمشة", "Cloths heading"),
        ...WEAVE_DEFAULTS.flatMap((weave, i) => {
          const n = i + 1;
          return [
            choice(`fabric_${n}_weave`, [`القماش ${n}: شكل النسيج`, `Cloth ${n}: weave`], WEAVES.map((value) => [value, ...WEAVE_LABELS[value]] as [string, string, string]), weave),
            TEXT(`fabric_${n}_name`, `القماش ${n}: الاسم`, `Cloth ${n}: name`),
            TEXT(`fabric_${n}_note`, `القماش ${n}: سطر قصير`, `Cloth ${n}: short line`),
          ];
        }),
      ],
    },
  };
}
