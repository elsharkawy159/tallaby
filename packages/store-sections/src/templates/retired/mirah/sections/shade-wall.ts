/**
 * The shade wall (Mirah's signature section, `KitSection` shape; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §3.2): the tester
 * wall of a makeup counter. A shopper picks a colour before a product, so the
 * wall shows the colours first, grouped in families, each family one tap from
 * the category that holds it.
 *
 * - A heading (`heading`), then up to four families. Family F has up to four
 *   shades, each a colour the seller types (`shade_F_N_color`, a `color`
 *   setting) and its name (`shade_F_N_name`). A chip is a smear of that colour
 *   with a soft sheen; it is decoration (`aria-hidden`), and the name beside it
 *   sits on the section's own background, never on the colour.
 * - Family F is headed by the Fth category of `families` (a `collection_list`
 *   the seller picks; by default the store's first four), as a link with the
 *   category's own name. A family with no category shows its chips only.
 * - Phone: each family is a row of four round pans with their names under
 *   them. Computer (900px+): four columns, each a stack of swatch bars with the
 *   name beside each bar.
 *
 * Every part hides on its own: a shade with no colour is skipped, a family
 * with no colour is skipped, the heading hides when empty, and the section
 * draws nothing with neither a heading nor a colour. Nothing here states a
 * finish, a wear time or a result: every word is the seller's (settings) or
 * the category's own name. The section's background is the kit's Section
 * style (`section_tone`; the theme sets it dark). Logical properties only; no
 * `:has()`, no script. Motion marks (F-148a): the heading (word by word when
 * asked) and each family in turn; nothing scrolls or pins.
 *
 * Settings budget: 34 of its own (the heading, the list, 4 × 4 × 2 shades),
 * plus Section style (4) and Motion (2) = 40, the renderer's limit
 * (`MAX_SECTION_SETTINGS`). No React here.
 */
import type { KitSection } from "../../../kit/compose";
import { bi, tr } from "../../../kit/snippets/i18n";
import { MO, moWords } from "../../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../../kit/styles/base";

export const SHADE_FAMILIES = 4;
export const SHADES_PER_FAMILY = 4;

const range = (count: number) => Array.from({ length: count }, (_, i) => i + 1);
const colorId = (f: number, n: number) => `shade_${f}_${n}_color`;
const nameId = (f: number, n: number) => `shade_${f}_${n}_name`;
const familyShown = (f: number) => range(SHADES_PER_FAMILY).map((n) => `s.${colorId(f, n)} != blank`).join(" or ");

const SHADE = (f: number, n: number) => `{%- if s.${colorId(f, n)} != blank -%}<li class="sw__shade">
<span class="sw__chip" style="--c: {{ s.${colorId(f, n)} }}" aria-hidden="true"></span>
{%- if s.${nameId(f, n)} != blank -%}<span class="sw__label" data-setting="${nameId(f, n)}">{{ s.${nameId(f, n)} }}</span>{%- endif -%}
</li>{%- endif -%}`;

const FAMILY = (f: number) => `{%- if ${familyShown(f)} -%}
{%- assign t_cat = nil -%}{%- for c in s.families -%}{%- if forloop.index == ${f} -%}{%- assign t_cat = c -%}{%- endif -%}{%- endfor -%}
<div class="sw__family"${MO.item}>
{%- if t_cat -%}<h3 class="sw__name"><a class="sw__link" href="{{ t_cat.url }}">{{ t_cat.title }}</a></h3>{%- endif -%}
<ul class="sw__chips" role="list">
${range(SHADES_PER_FAMILY).map((n) => SHADE(f, n)).join("\n")}
</ul>
</div>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign has_shades = false -%}{%- if ${range(SHADE_FAMILIES).map(familyShown).join(" or ")} -%}{%- assign has_shades = true -%}{%- endif -%}
{%- if s.heading != blank or has_shades -%}
<section class="sw" dir="{{ shop.dir }}" aria-label="${tr("درجات الألوان", "Shades")}">
<div class="wrap sw__wrap">
{%- if s.heading != blank -%}<h2 class="sw__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if has_shades -%}<div class="sw__families">
${range(SHADE_FAMILIES).map(FAMILY).join("\n")}
</div>{%- endif -%}
</div>
</section>
{%- endif -%}`;

/** The sheen of a chip: lighter at the top, deeper at the foot, from the seller's own colour. */
const SHEEN = "linear-gradient(to bottom, color-mix(in srgb, var(--c) 62%, #fff) 0%, var(--c) 42%, color-mix(in srgb, var(--c) 82%, #000) 100%)";
const RING = "color-mix(in srgb, var(--sf-ink) 22%, transparent)";

const CSS = `${BASE_CSS}
.sw { box-sizing: border-box; }
.sw *, .sw *::before, .sw *::after { box-sizing: border-box; }
.sw__wrap { display: flex; flex-direction: column; gap: clamp(28px, 4vw, 56px); }
.sw__heading { max-inline-size: 22ch; font-size: clamp(30px, 4.4vw, 60px); line-height: 1.15; }
.sw__families { display: grid; grid-template-columns: minmax(0, 1fr); gap: 32px; }
.sw__family { display: flex; flex-direction: column; gap: 16px; min-inline-size: 0; padding-block-start: 14px; border-block-start: 3px solid var(--sf-sun, currentColor); }
.sw__name { font-size: clamp(18px, 1.6vw, 22px); font-weight: 700; line-height: 1.35; }
.sw__link { display: inline-flex; align-items: center; min-block-size: 44px; color: inherit; text-decoration: none; overflow-wrap: anywhere; }
.sw__link:hover { text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.3em; }
.sw__link:focus-visible { outline-color: currentColor; }
.sw__chips { display: grid; grid-template-columns: repeat(${SHADES_PER_FAMILY}, minmax(0, 1fr)); gap: 12px; margin: 0; padding: 0; list-style: none; }
.sw__shade { display: flex; flex-direction: column; align-items: center; gap: 8px; min-inline-size: 0; text-align: center; }
.sw__chip { display: block; flex: none; inline-size: min(100%, 60px); aspect-ratio: 1 / 1; border-radius: 50%; background: var(--c); background-image: ${SHEEN}; box-shadow: 0 0 0 1px ${RING}, inset 0 -6px 12px rgb(0 0 0 / 0.12); }
.sw__label { color: var(--sf-muted); font-size: 13px; font-weight: 700; line-height: 1.4; overflow-wrap: anywhere; }
@media (min-width: 900px) {
  .sw__families { grid-template-columns: repeat(${SHADE_FAMILIES}, minmax(0, 1fr)); gap: clamp(20px, 2.4vw, 40px); }
  .sw__chips { grid-template-columns: minmax(0, 1fr); gap: 14px; }
  .sw__shade { flex-direction: row; gap: 14px; text-align: start; }
  .sw__chip { inline-size: clamp(72px, 6.4vw, 112px); aspect-ratio: 5 / 2; border-radius: 999px; }
  .sw__label { font-size: 15px; }
}`;

const TEXT = (id: string, ar: string, en: string, value: readonly [string, string]) => ({ id, type: "text", label: bi(ar, en), default: bi(value[0], value[1]) });

/**
 * The wall's shades, family by family (lips, cheeks, eyes, nails in the
 * demo's category order): plain colour names (the name settings' defaults)
 * and their colours (no default: the theme writes them, `SHADE_COLOURS`),
 * true for any makeup shop until the seller types their own.
 */
export const SHADE_DEFAULTS: readonly (readonly (readonly [ar: string, en: string, color: string])[])[] = [
  [["بيج وردي", "Rosy beige", "#c48b7e"], ["وردي", "Pink", "#d4607a"], ["أحمر", "Red", "#b1142f"], ["توتي", "Berry", "#71203f"]],
  [["خوخي", "Peach", "#ef9f82"], ["وردي فاتح", "Soft pink", "#e9a1ae"], ["مرجاني", "Coral", "#e46c58"], ["برونزي", "Bronze", "#a5623d"]],
  [["ذهبي", "Gold", "#c6a04b"], ["نحاسي", "Copper", "#b0623a"], ["بني", "Brown", "#6a4834"], ["رمادي داكن", "Charcoal", "#3a3940"]],
  [["بيج", "Beige", "#d8c2ab"], ["فوشيا", "Fuchsia", "#c01d6a"], ["أحمر داكن", "Burgundy", "#6b1424"], ["أزرق داكن", "Navy", "#23305c"]],
];

/** The colour settings of the wall's shades: what a theme writes to show them (colours are layout, not copy). */
export const SHADE_COLOURS: Readonly<Record<string, string>> = Object.fromEntries(
  SHADE_DEFAULTS.flatMap((family, f) => family.map(([, , color], n) => [colorId(f + 1, n + 1), color])),
);

export function shadeWall(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("درجات الألوان", "Shade wall"),
      settings: [
        TEXT("heading", "العنوان", "Heading", ["تسوّق حسب اللون", "Shop by colour"]),
        { id: "families", type: "collection_list", label: bi("قسم كل مجموعة ألوان بالترتيب", "Each colour family's category, in order"), limit: SHADE_FAMILIES, default: { source: "all", limit: SHADE_FAMILIES } },
        ...range(SHADE_FAMILIES).flatMap((f) =>
          range(SHADES_PER_FAMILY).flatMap((n) => {
            const [ar, en] = SHADE_DEFAULTS[f - 1]![n - 1]!;
            return [
              TEXT(nameId(f, n), `المجموعة ${f}، اللون ${n}: الاسم`, `Family ${f}, shade ${n}: name`, [ar, en]),
              // No default: the platform puts a default back when a setting is cleared, so a chip could never be removed.
              { id: colorId(f, n), type: "color", label: bi(`المجموعة ${f}، اللون ${n}: اللون`, `Family ${f}, shade ${n}: colour`) },
            ];
          }),
        ),
      ],
    },
  };
}
