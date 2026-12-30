/**
 * The scent-family board (Anbar's signature section, `KitSection` shape; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §3.2, "perfume: a
 * scent-family board of notes as categories"). It stands where a theme's
 * category section stands: the store's own categories, each as a tall arched
 * niche, like a bottle on a perfumer's shelf, with the family's key notes
 * listed under its name.
 *
 * - The tiles are the store's categories (`categories`, a `collection_list`:
 *   the store's own names, photos and links, so a tile never points nowhere).
 * - The notes come from `family` blocks (`name`, `notes`): a tile shows the
 *   notes of the first family whose name is part of the category's name
 *   (Liquid `contains`), so "Oud" lists its notes on a category "Oud" or
 *   "Oud oils", and a category no family matches shows its name only. A
 *   seller who renames or reorders categories never gets another family's
 *   notes. Notes are one text, separated by commas (Arabic or Latin), each
 *   shown on its own line under a small label (`notes_label`).
 * - The heading block (`eyebrow`, `heading`, `line`, and "view all" with
 *   `button` and `link`) is the kit category heading's, so the theme binds
 *   it with `collectionBinds`.
 * - `columns` (3–6) sets how many niches stand in one row on a computer; a
 *   phone swipes them sideways, a tablet shows three across.
 *
 * Every part hides on its own; no categories draws nothing. The words are
 * the seller's: nothing here states how long a scent lasts, how far it
 * carries or what an ingredient does. Logical properties only; no `:has()`;
 * no script (CLAUDE.md rule 9). Motion marks: the heading and line reveal,
 * each niche reveals as one item (its photo unmasks with it); no scroll
 * effect. No React here.
 */
import type { KitSection } from "../../../kit/compose";
import { bi } from "../../../kit/snippets/i18n";
import { MO, moWords } from "../../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../../kit/styles/base";

/** How many family blocks a board holds. */
export const SCENT_FAMILIES = 8;
/** How many categories it shows by default (the demo has five families). */
export const SCENT_TILES = 5;
const COLUMNS = [3, 4, 5, 6] as const;

const LINE = "var(--sf-line, color-mix(in srgb, var(--sf-ink) 18%, transparent))";
const GILT = "var(--sf-sun, var(--sf-brand))";
const PAD = "clamp(20px, 4vw, 64px)";
const ARCH = "border-start-start-radius: 999px; border-start-end-radius: 999px;";

/** The notes of the first family whose name is in the category's name: `f_notes`, empty when none matches. */
const MATCH = `{%- assign f_notes = "" -%}
{%- for b in section.blocks -%}{%- if b.type == "family" and b.settings.name != blank and b.settings.notes != blank -%}{%- if c.title contains b.settings.name -%}{%- assign f_notes = b.settings.notes -%}{%- break -%}{%- endif -%}{%- endif -%}{%- endfor -%}`;

const NOTES = `{%- if f_notes != blank -%}<span class="sb__notes">
{%- if s.notes_label != blank -%}<span class="sb__label" data-setting="notes_label">{{ s.notes_label }}</span>{%- endif -%}
{%- assign f_list = f_notes | replace: "،", "," | split: "," -%}
<span class="sb__list-notes">{%- for f_n in f_list -%}{%- assign f_t = f_n | strip -%}{%- if f_t != blank -%}<span class="sb__note">{{ f_t }}</span>{%- endif -%}{%- endfor -%}</span>
</span>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
{%- assign has_all = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_all = true -%}{%- endif -%}
<section class="sb sb--cols-{{ s.columns }}" dir="{{ shop.dir }}">
<div class="wrap sb__top">
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}<div class="sb__head">
{%- if s.eyebrow != blank -%}<p class="sb__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="sb__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="sb__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>{%- endif -%}
</div>
<ul class="sb__list">
{%- for c in s.categories -%}
${MATCH}
<li class="sb__item"${MO.item}><a class="sb__tile" href="{{ c.url }}">
<span class="sb__arch">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 1000px) {{ 100 | divided_by: s.columns }}vw, (min-width: 700px) 32vw, 64vw">{%- endif -%}</span>
<span class="sb__name">{{ c.title }}</span>
${NOTES}
</a></li>
{%- endfor -%}
</ul>
{%- if has_all -%}<div class="sb__foot"><a class="sb__all" href="{{ s.link }}" data-setting="button">{{ s.button }}</a></div>{%- endif -%}
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.sb { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.sb *, .sb *::before, .sb *::after { box-sizing: border-box; }
.sb__top { padding-block-end: 0; }
.sb__head { display: flex; flex-direction: column; align-items: center; gap: 12px; max-inline-size: 40rem; margin-inline: auto; text-align: center; }
.sb__head::after { content: ""; inline-size: 56px; block-size: 1px; margin-block-start: 6px; background: ${GILT}; }
.sb__eyebrow { color: var(--sf-brand); font-size: 15px; font-weight: 600; }
.sb__title { font-weight: 500; }
.sb__line { color: var(--sf-muted); font-size: clamp(15px, 1.15vw, 17px); }
.sb__list { display: flex; gap: clamp(14px, 2vw, 28px); margin: 0; padding-block: clamp(28px, 3.5vw, 52px) clamp(36px, 4.5vw, 72px); padding-inline: ${PAD}; list-style: none; overflow-x: auto; scroll-snap-type: x mandatory; scroll-padding-inline: ${PAD}; scrollbar-width: none; }
.sb__list::-webkit-scrollbar { display: none; }
.sb__item { flex: 0 0 auto; inline-size: clamp(190px, 62vw, 260px); scroll-snap-align: start; }
.sb__tile { display: flex; flex-direction: column; align-items: center; gap: 14px; block-size: 100%; color: inherit; text-align: center; text-decoration: none; }
.sb__arch { position: relative; display: block; inline-size: 100%; aspect-ratio: 3 / 4; overflow: hidden; ${ARCH} background: color-mix(in srgb, var(--sf-ink) 8%, var(--sf-paper, #fff)); }
.sb__arch img { inline-size: 100%; block-size: 100%; object-fit: cover; transition: transform 0.7s ease; }
.sb__arch::after { content: ""; position: absolute; inset: 7px; ${ARCH} border: 1px solid color-mix(in srgb, ${GILT} 70%, transparent); pointer-events: none; }
.sb__tile:hover .sb__arch img { transform: scale(1.04); }
.sb__tile:focus-visible { outline: 3px solid var(--sf-ink); outline-offset: 4px; }
.sb__name { font-family: var(--sf-font-heading); font-size: clamp(19px, 1.7vw, 26px); font-weight: 500; line-height: 1.35; overflow-wrap: anywhere; }
.sb__tile:hover .sb__name { color: var(--sf-brand); }
.sb__notes { display: flex; flex-direction: column; align-items: center; gap: 8px; inline-size: 100%; }
.sb__label { color: var(--sf-muted); font-size: 13px; font-weight: 500; }
.sb__list-notes { display: flex; flex-direction: column; inline-size: 100%; border-block-start: 1px solid ${LINE}; }
.sb__note { padding-block: 7px; border-block-end: 1px solid ${LINE}; font-size: 15px; line-height: 1.5; overflow-wrap: anywhere; }
.sb__foot { display: flex; justify-content: center; padding-block-end: clamp(36px, 4.5vw, 72px); padding-inline: ${PAD}; }
.sb__all { display: inline-flex; align-items: center; min-block-size: 44px; padding-inline: 28px; border: 1px solid var(--sf-ink); border-radius: var(--sf-radius); color: var(--sf-ink); font-weight: 600; text-decoration: none; }
.sb__all:hover { background: var(--sf-ink); color: var(--sf-paper, #fff); }
@media (min-width: 700px) {
  .sb__list { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); overflow-x: visible; scroll-snap-type: none; max-inline-size: var(--sf-max-width); margin-inline: auto; }
  .sb__item { inline-size: auto; }
}
${COLUMNS.map((n) => `@media (min-width: 1000px) { .sb--cols-${n} .sb__list { grid-template-columns: repeat(${n}, minmax(0, 1fr)); } }`).join("\n")}
@media (prefers-reduced-motion: reduce) { .sb__arch img { transition: none; } .sb__tile:hover .sb__arch img { transform: none; } }`;

const TEXT = (id: string, ar: string, en: string, value: [string, string] = ["", ""]) => ({ id, type: "text", label: bi(ar, en), default: bi(...value) });

export function scentBoard(): KitSection {
  return {
    // The heading block (`.wrap.sb__top`) holds the top space, the list the bottom.
    style: { space: { start: ".sb__top", end: ".sb__list" }, width: ".sb__top, .sb__list" },
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("عائلات العطور", "Scent families"),
      settings: [
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line over the heading"),
        TEXT("heading", "العنوان", "Heading", ["عائلات العطور", "Scent families"]),
        TEXT("line", "الوصف", "Description"),
        TEXT("button", "نص رابط عرض الكل", "View-all text", ["عرض الكل", "View all"]),
        { id: "link", type: "url", label: bi("رابط عرض الكل", "View-all link") },
        { id: "categories", type: "collection_list", label: bi("الأقسام", "Categories"), default: { source: "all", limit: SCENT_TILES }, limit: SCENT_FAMILIES },
        { id: "columns", type: "range", label: bi("عدد الأقسام في الصف (على الكمبيوتر)", "Categories per row (computer)"), min: COLUMNS[0], max: COLUMNS.at(-1), step: 1, default: SCENT_TILES },
        TEXT("notes_label", "عنوان النفحات", "Notes label", ["أبرز النفحات", "Key notes"]),
      ],
      blocks: [
        {
          type: "family",
          name: bi("عائلة عطرية", "Scent family"),
          settings: [
            TEXT("name", "الاسم (يظهر تحت القسم الذي يحتويه اسمه)", "Name (shown under the category whose name holds it)"),
            { id: "notes", type: "textarea", label: bi("النفحات، تفصل بينها فاصلة", "Notes, separated by commas"), default: bi("", "") },
          ],
        },
      ],
      max_blocks: SCENT_FAMILIES,
    },
  };
}
