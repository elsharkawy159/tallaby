/**
 * The mood picker (Razaz's signature section, `KitSection` shape; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §3.2): a young
 * shopper picks a body mist or a perfume by mood first (fresh, sweet, floral,
 * soft musk), so the store's categories are shown as moods.
 *
 * - A heading (`eyebrow`, `heading`, `line`), then up to four mood tiles.
 *   Mood N has a name (`mood_N_name`), a short note the seller writes (the
 *   notes it smells of, `mood_N_note`) and a colour (`mood_N_color`, a
 *   `color` setting with no default: the theme writes it) that tints its tile.
 * - Mood N links to the Nth category of `moods` (a `collection_list` the
 *   seller picks; by default the store's first four): the whole tile is the
 *   link, it shows the category's photo in a round frame, and its chip names
 *   the category. A mood with no name shows the category's name; a mood with
 *   no category shows its words only, not as a link.
 * - Phone: two by two. Computer (900px+): four across. Headings centred.
 * - `button` + `link` (no default) draw one "all products" button under them.
 *
 * Every part hides on its own: a mood with no name, no note and no category
 * is skipped, the heading hides when empty, and the section draws nothing with
 * neither a heading nor a mood. Text always sits on a pale tint of the mood
 * colour (at most 34% of it over the page), never on the colour itself.
 * Nothing here states how long a scent lasts or how far it carries: every
 * word is the seller's (settings) or the category's own name. Logical
 * properties only; no `:has()`, no script. Motion marks (F-148a): the heading
 * (word by word when asked), the line and each tile in turn; nothing scrolls
 * or pins. No React here.
 */
import type { KitSection } from "../../../kit/compose";
import { bi, tr } from "../../../kit/snippets/i18n";
import { MO, moWords } from "../../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../../kit/styles/base";

export const MOOD_COUNT = 4;

const range = (count: number) => Array.from({ length: count }, (_, i) => i + 1);
const moodShown = (n: number) => `s.mood_${n}_name != blank or s.mood_${n}_note != blank or m_cat`;

/** A tile's fill when the seller has no colour for it: the soft shelf colour. */
const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 6%, var(--sf-paper, #fff)))";

const MOOD = (n: number) => `{%- assign m_cat = nil -%}{%- for c in s.moods -%}{%- if forloop.index == ${n} -%}{%- assign m_cat = c -%}{%- endif -%}{%- endfor -%}
{%- if ${moodShown(n)} -%}
<li class="mp__item"${MO.item}>
{%- if m_cat -%}<a class="mp__tile" href="{{ m_cat.url }}"{% if s.mood_${n}_color != blank %} style="--m: {{ s.mood_${n}_color }}"{% endif %}>{%- else -%}<div class="mp__tile"{% if s.mood_${n}_color != blank %} style="--m: {{ s.mood_${n}_color }}"{% endif %}>{%- endif -%}
{%- if m_cat and m_cat.image -%}<span class="mp__pic"><img src="{{ m_cat.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 12vw, 30vw"></span>{%- endif -%}
<span class="mp__body">
{%- if s.mood_${n}_name != blank -%}<span class="mp__name" data-setting="mood_${n}_name">{{ s.mood_${n}_name }}</span>{%- elsif m_cat -%}<span class="mp__name">{{ m_cat.title }}</span>{%- endif -%}
{%- if s.mood_${n}_note != blank -%}<span class="mp__note" data-setting="mood_${n}_note">{{ s.mood_${n}_note }}</span>{%- endif -%}
</span>
{%- if m_cat -%}<span class="mp__chip">{{ m_cat.title }}</span>{%- endif -%}
{%- if m_cat -%}</a>{%- else -%}</div>{%- endif -%}
</li>{%- endif -%}`;

const anyMood = range(MOOD_COUNT).map((n) => `s.mood_${n}_name != blank or s.mood_${n}_note != blank`).join(" or ");

const MARKUP = `{%- assign s = section.settings -%}
{%- assign has_moods = false -%}{%- if s.moods.size > 0 or ${anyMood} -%}{%- assign has_moods = true -%}{%- endif -%}
{%- assign has_all = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_all = true -%}{%- endif -%}
{%- if s.heading != blank or has_moods -%}
<section class="mp" dir="{{ shop.dir }}" aria-label="${tr("اختر حسب المزاج", "Moods")}">
<div class="wrap mp__wrap">
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}<div class="mp__head">
{%- if s.eyebrow != blank -%}<p class="mp__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="mp__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="mp__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>{%- endif -%}
{%- if has_moods -%}<ul class="mp__list">
${range(MOOD_COUNT).map(MOOD).join("\n")}
</ul>{%- endif -%}
{%- if has_all -%}<div class="mp__foot"><a class="button mp__all" href="{{ s.link }}" data-setting="button">{{ s.button }}</a></div>{%- endif -%}
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.mp { box-sizing: border-box; }
.mp *, .mp *::before, .mp *::after { box-sizing: border-box; }
.mp__wrap { display: flex; flex-direction: column; gap: clamp(24px, 3.4vw, 44px); }
.mp__head { display: flex; flex-direction: column; align-items: center; gap: 10px; max-inline-size: 40rem; margin-inline: auto; text-align: center; }
.mp__eyebrow { color: var(--sf-brand); font-size: 15px; font-weight: 600; }
.mp__title { font-size: clamp(32px, 4.6vw, 60px); font-weight: 600; line-height: 1.15; }
.mp__line { color: var(--sf-muted); font-size: clamp(15px, 1.15vw, 17px); }
.mp__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(12px, 1.8vw, 24px); margin: 0; padding: 0; list-style: none; }
.mp__item { min-inline-size: 0; }
.mp__tile { --m: ${SHELF}; display: flex; flex-direction: column; align-items: center; gap: 12px; block-size: 100%; padding: clamp(16px, 2vw, 28px) clamp(12px, 1.6vw, 22px) clamp(16px, 2vw, 24px); border-radius: max(18px, var(--sf-radius)); background: color-mix(in srgb, var(--m) 34%, var(--sf-paper, #fff)); color: var(--sf-ink); text-align: center; text-decoration: none; transition: transform 0.25s ease, background-color 0.25s ease; }
a.mp__tile:hover { transform: translateY(-4px); background: color-mix(in srgb, var(--m) 46%, var(--sf-paper, #fff)); }
a.mp__tile:focus-visible { outline: 3px solid var(--sf-ink); outline-offset: 3px; }
.mp__pic { display: block; inline-size: min(100%, 148px); aspect-ratio: 1 / 1; overflow: hidden; border-radius: 50%; background: var(--sf-paper, #fff); box-shadow: 0 0 0 6px color-mix(in srgb, var(--m) 55%, var(--sf-paper, #fff)); }
.mp__pic img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.mp__body { display: flex; flex-direction: column; align-items: center; gap: 4px; min-inline-size: 0; }
.mp__name { font-family: var(--sf-font-heading); font-size: clamp(22px, 2.2vw, 32px); font-weight: 600; line-height: 1.2; overflow-wrap: anywhere; }
.mp__note { color: var(--sf-ink); font-size: 14px; line-height: 1.55; overflow-wrap: anywhere; }
.mp__chip { display: inline-flex; align-items: center; min-block-size: 36px; margin-block-start: auto; padding-inline: 14px; border-radius: 999px; background: var(--sf-paper, #fff); color: var(--sf-brand); font-size: 14px; font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; }
.mp__foot { display: flex; justify-content: center; }
@media (min-width: 900px) {
  .mp__list { grid-template-columns: repeat(${MOOD_COUNT}, minmax(0, 1fr)); }
  .mp__note { font-size: 15px; }
}
@media (prefers-reduced-motion: reduce) { .mp__tile { transition: none; } a.mp__tile:hover { transform: none; } }`;

const TEXT = (id: string, ar: string, en: string, value: readonly [string, string] = ["", ""]) => ({ id, type: "text", label: bi(ar, en), default: bi(value[0], value[1]) });
const AREA = (id: string, ar: string, en: string) => ({ id, type: "textarea", label: bi(ar, en), default: bi("", "") });

/** The four moods of a body mist and perfume shop, as names only: the seller writes the notes. */
export const MOOD_DEFAULTS: readonly (readonly [string, string])[] = [
  ["منعش", "Fresh"],
  ["حلو", "Sweet"],
  ["زهري", "Floral"],
  ["مسك ناعم", "Soft musk"],
];

export function moodPicker(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("اختيار حسب المزاج", "Mood picker"),
      settings: [
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading", ["اختر حسب مزاجك", "Pick your mood"]),
        AREA("line", "سطر تحت العنوان", "Line under the heading"),
        { id: "moods", type: "collection_list", label: bi("قسم كل مزاج بالترتيب", "Each mood's category, in order"), limit: MOOD_COUNT, default: { source: "all", limit: MOOD_COUNT } },
        ...range(MOOD_COUNT).flatMap((n) => [
          TEXT(`mood_${n}_name`, `المزاج ${n}: الاسم`, `Mood ${n}: name`, MOOD_DEFAULTS[n - 1]!),
          AREA(`mood_${n}_note`, `المزاج ${n}: النفحات`, `Mood ${n}: notes`),
          // No default: the platform puts a default back when a setting is cleared, so a tint could never be removed.
          { id: `mood_${n}_color`, type: "color", label: bi(`المزاج ${n}: اللون`, `Mood ${n}: colour`) },
        ]),
        TEXT("button", "نص الزر", "Button text"),
        { id: "link", type: "url", label: bi("رابط الزر", "Button link") },
      ],
    },
  };
}
