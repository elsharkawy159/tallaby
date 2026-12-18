/**
 * The first list (Mahd's signature section, `KitSection` shape; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §3.2): parents of a
 * newborn shop from a list (the first bodysuits, sleepsuits, a swaddle, soft
 * shoes), so the home hands them one: a paper card with a stitched edge,
 * clipped at its top by a wooden peg and laid over a photo, each row a kind of
 * garment, ticked, and each row the way into its category.
 *
 * - The head (`eyebrow`, `heading`, `line`) and an optional link at the foot
 *   (needs both `button` and `link`).
 * - Up to six rows (`item_N_title`, `item_N_note`). Row N opens the Nth
 *   category of `categories` (a `collection_list` the seller picks; by default
 *   the store's first six), and under its words names that category after the
 *   word `cta` (unless the row's name is that category's name). A row with no
 *   title of its own takes its category's name (and then names it once), so with nothing written the list still
 *   reads as the store's kinds. A row with neither a title nor a category is
 *   skipped; a row with no category is plain text, not a link.
 * - A photo (`image`, `image_alt`) beside the card on a computer (`media_side`)
 *   and above it on a phone, the card tucked over its edge. It can drift as the
 *   page scrolls (Motion: parallax). With no photo the card stands alone,
 *   centred.
 * - `tone`: the soft shelf colour (default), the page or a light brand tint.
 *
 * The ticks are drawings, not checkboxes: nothing is ticked or saved, no
 * script runs (`CLAUDE.md` rule 9). Nothing here states an age, a fabric, a
 * count or a size: every word is the seller's (settings). With no heading and
 * no row nothing is drawn. Logical properties only (RTL-safe); no `:has()`.
 * Motion marks (F-148a): the heading (word by word when asked), the lines, the
 * photo (its frame can drift) and each row in turn. No React here.
 */
import type { KitSection } from "../../kit/compose";
import { choice } from "../../kit/snippets/hero-parts";
import { bi, tr } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";

/** The most rows the list holds. */
export const LIST_ROWS = 6;
export const LIST_TONES = ["shelf", "page", "tint"] as const;

const range = (count: number) => Array.from({ length: count }, (_, i) => i + 1);
const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 6%, var(--sf-paper, #fff)))";
const LINE = "var(--sf-line, color-mix(in srgb, var(--sf-ink) 16%, transparent))";

/** The tick: a ring and a check, drawn in the brand colour. */
const TICK = `<svg class="ck__tick" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="16" cy="16" r="13.5"/><path d="M10 16.5 L14.2 20.5 L22 11.8"/></svg>`;

const ROW = (n: number) => `{%- assign k_cat = nil -%}{%- for c in s.categories -%}{%- if forloop.index == ${n} -%}{%- assign k_cat = c -%}{%- endif -%}{%- endfor -%}
{%- assign k_name = s.item_${n}_title -%}{%- if k_name == blank and k_cat -%}{%- assign k_name = k_cat.title -%}{%- endif -%}
{%- if k_name != blank -%}<li class="ck__item"${MO.item}>{%- if k_cat -%}<a class="ck__row" href="{{ k_cat.url }}">{%- else -%}<div class="ck__row">{%- endif -%}
${TICK}
<span class="ck__words"><span class="ck__name"{% if s.item_${n}_title != blank %} data-setting="item_${n}_title"{% endif %}>{{ k_name }}</span>
{%- if s.item_${n}_note != blank -%}<span class="ck__note" data-setting="item_${n}_note">{{ s.item_${n}_note }}</span>{%- endif -%}
{%- if k_cat and s.item_${n}_title != blank and s.item_${n}_title != k_cat.title -%}<span class="ck__cat">{%- if s.cta != blank -%}<span data-setting="cta">{{ s.cta }}</span> {% endif -%}{{ k_cat.title }}</span>{%- endif -%}
</span>
{%- if k_cat -%}</a>{%- else -%}</div>{%- endif -%}</li>{%- endif -%}`;

const hasRows = `${range(LIST_ROWS).map((n) => `s.item_${n}_title != blank`).join(" or ")} or s.categories.size > 0`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- assign has_rows = false -%}{%- if ${hasRows} -%}{%- assign has_rows = true -%}{%- endif -%}
{%- if s.heading != blank or has_rows -%}
<section class="ck ck--{{ s.tone }} ck--media-{{ s.media_side }}" dir="{{ shop.dir }}" aria-label="{% if s.heading != blank %}{{ s.heading }}{% else %}${tr("القائمة", "The list")}{% endif %}">
<div class="wrap ck__wrap">
{%- if s.image != blank -%}<figure class="ck__media"${MO.media}><div class="ck__pic"${MO.frame}><img class="ck__img" data-setting="image" src="{{ s.image | image_url }}" alt="{{ s.image_alt }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 60vw, 100vw"${MO.scroll}></div></figure>{%- endif -%}
<div class="ck__card{% if s.image == blank %} ck__card--alone{% endif %}">
<span class="ck__peg" aria-hidden="true"></span>
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}<div class="ck__head">
{%- if s.eyebrow != blank -%}<p class="ck__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="ck__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="ck__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>{%- endif -%}
{%- if has_rows -%}<ul class="ck__list">
${range(LIST_ROWS).map(ROW).join("\n")}
</ul>{%- endif -%}
{%- if has_btn -%}<p class="ck__foot"${MO.text}><a class="button ck__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}</a></p>{%- endif -%}
</div>
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.ck { --ck-bg: ${SHELF}; box-sizing: border-box; background: var(--ck-bg); color: var(--sf-ink); }
.ck--page { --ck-bg: var(--sf-paper, #fff); }
.ck--tint { --ck-bg: color-mix(in srgb, var(--sf-brand) 12%, var(--sf-paper, #fff)); }
.ck *, .ck *::before, .ck *::after { box-sizing: border-box; }
.ck__wrap { display: grid; grid-template-columns: minmax(0, 1fr); }
.ck__media { margin: 0; min-inline-size: 0; }
.ck__pic { overflow: hidden; aspect-ratio: 4 / 3; border-radius: calc(var(--sf-radius) * 1.4); background: color-mix(in srgb, var(--sf-ink) 8%, transparent); }
.ck__img { display: block; inline-size: 100%; block-size: 100%; object-fit: cover; }
.ck__card { position: relative; z-index: 1; min-inline-size: 0; margin-block-start: calc(-1 * clamp(40px, 10vw, 72px)); margin-inline: clamp(10px, 3vw, 24px); padding: clamp(34px, 3.6vw, 52px) clamp(20px, 3vw, 44px) clamp(22px, 3vw, 40px); border-radius: var(--sf-radius); background: var(--sf-paper, #fff); box-shadow: 0 18px 44px color-mix(in srgb, var(--sf-ink) 12%, transparent); outline: 1.5px dashed color-mix(in srgb, var(--sf-brand) 42%, transparent); outline-offset: -10px; }
.ck__card--alone { margin: 0 auto; max-inline-size: 46rem; inline-size: 100%; }
.ck__peg { position: absolute; inset-block-start: -22px; inset-inline-start: calc(50% - 9px); inline-size: 18px; block-size: 46px; border-radius: 5px; background: linear-gradient(to bottom, var(--sf-sun, var(--sf-brand)) 0 44%, color-mix(in srgb, var(--sf-sun, var(--sf-brand)) 62%, var(--sf-ink)) 44% 50%, var(--sf-sun, var(--sf-brand)) 50%); box-shadow: 0 3px 6px color-mix(in srgb, var(--sf-ink) 22%, transparent); }
.ck__head { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; margin-block-end: clamp(16px, 2vw, 24px); }
.ck__eyebrow { font-size: 15px; font-weight: 700; color: var(--sf-muted); }
.ck__title { font-size: clamp(28px, 3.4vw, 46px); line-height: 1.2; overflow-wrap: anywhere; text-wrap: balance; }
.ck__line { max-inline-size: 34em; color: var(--sf-muted); }
.ck__list { margin: 0; padding: 0; list-style: none; border-block-start: 1px solid ${LINE}; }
.ck__item { min-inline-size: 0; }
.ck__row { display: flex; align-items: center; gap: 14px; min-block-size: 60px; padding-block: 12px; border-block-end: 1px solid ${LINE}; color: inherit; text-decoration: none; }
.ck__tick { flex: none; inline-size: 30px; block-size: 30px; color: var(--sf-brand); }
.ck__words { display: flex; flex: 1; flex-direction: column; align-items: flex-start; gap: 2px; min-inline-size: 0; }
.ck__name { font-family: var(--sf-font-heading); font-size: clamp(17px, 1.5vw, 20px); font-weight: 700; line-height: 1.4; overflow-wrap: anywhere; }
.ck__note { font-size: 15px; line-height: 1.5; color: var(--sf-muted); overflow-wrap: anywhere; }
.ck__cat { font-size: 15px; font-weight: 700; color: var(--sf-brand); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.28em; overflow-wrap: anywhere; }
.ck__cat span { padding-inline-end: 0.3em; }
a.ck__row:hover .ck__name { text-decoration: underline; text-underline-offset: 0.22em; }
a.ck__row:hover .ck__tick { color: var(--sf-ink); }
.ck__row:focus-visible { outline: 2px solid var(--sf-ink); outline-offset: 2px; }
.ck__foot { margin-block-start: clamp(18px, 2vw, 26px); }
.ck__btn { min-block-size: 48px; }
@media (min-width: 900px) {
  .ck__wrap { grid-template-columns: repeat(12, minmax(0, 1fr)); align-items: center; }
  .ck__media { grid-column: 1 / 8; grid-row: 1; }
  .ck__card { grid-column: 7 / 13; grid-row: 1; margin: 0; }
  .ck--media-end .ck__media { grid-column: 6 / 13; }
  .ck--media-end .ck__card { grid-column: 1 / 7; }
  .ck__card--alone, .ck--media-end .ck__card--alone { grid-column: 3 / 11; }
  .ck__pic { aspect-ratio: 5 / 4; }
}`;

const TEXT = (id: string, ar: string, en: string, value: [string, string] = ["", ""]) => ({ id, type: "text", label: bi(ar, en), default: bi(...value) });

export function firstList(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    motion: { scroll: ["parallax"] },
    schema: {
      name: bi("القائمة الأولى", "The first list"),
      settings: [
        choice("tone", ["اللون", "Colour"], [["shelf", "لون هادئ", "Soft"], ["page", "لون الصفحة", "Page"], ["tint", "لون المتجر الفاتح", "Light brand colour"]]),
        choice("media_side", ["مكان الصورة", "Photo side"], [["start", "في البداية", "At the start"], ["end", "في النهاية", "At the end"]]),
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading", ["القطع الأولى", "The first pieces"]),
        { id: "line", type: "textarea", label: bi("سطر تحت العنوان", "Line under the heading"), default: bi("", "") },
        { id: "image", type: "image_picker", label: bi("الصورة", "Photo") },
        TEXT("image_alt", "وصف الصورة", "Image description"),
        {
          id: "categories", type: "collection_list", label: bi("قسم كل سطر بالترتيب", "Each row's category, in order"),
          limit: LIST_ROWS, default: { source: "all", limit: LIST_ROWS },
        },
        TEXT("cta", "كلمة قبل اسم القسم", "Word before the category name", ["تسوّق", "Shop"]),
        ...range(LIST_ROWS).flatMap((n) => [
          TEXT(`item_${n}_title`, `السطر ${n}: الاسم (وإلا اسم القسم)`, `Row ${n}: name (else the category's)`),
          TEXT(`item_${n}_note`, `السطر ${n}: سطر صغير`, `Row ${n}: small line`),
        ]),
        TEXT("button", "نص الرابط في الأسفل", "Link text at the foot"),
        { id: "link", type: "url", label: bi("الرابط", "Link") },
      ],
    },
  };
}
