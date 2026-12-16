/**
 * Hero, editorial: the heading is the picture. The `layout` setting (F-146f;
 * was the build-time `media` option, `heroEditorial({ media })` now sets its
 * default) picks one of four compositions:
 *
 * - `below`: oversized type spans the page and a small framed photo sits off
 *   to one side, lopsided on purpose. On a phone: heading, photo (tucked to
 *   the end), words.
 * - `beside`: from 768px the photo stands at the end beside the whole text
 *   column and the words are centred on it, so the first screen shows heading,
 *   line, button and photo together.
 * - `inline`: a giant headline in three parts (`heading`, `heading_mid`,
 *   `heading_end`) with two capsule photos (`image`, `image_2`) inside the
 *   line, then the description and buttons beside up to six `chip` links.
 * - `poster`: a top line (`eyebrow`, `meta`), a wide photo with a round
 *   sticker on its edge (`sticker_*`, hidden while `sticker_big` is empty),
 *   then the giant heading beside the description and buttons.
 *
 * The eyebrow shows in `inline` and `poster` only. `tone: brand` sets the whole section on the brand colour.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { MO, moWords } from "../snippets/motion-parts";
import { choice, HERO_BUTTONS, HERO_CSS, HERO_FLAGS, heroMarkup, heroPicture, heroSettings, heroText } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";

const LINE = "var(--sf-line, color-mix(in srgb, var(--sf-ink) 22%, transparent))";
const ACCENT = "var(--sf-accent, var(--sf-paper, #fff))";

const CSS = `${BASE_CSS}
${HERO_CSS}
.hr--editorial .hr__inner { display: grid; grid-template-columns: minmax(0, 1fr); row-gap: clamp(18px, 3vw, 28px); max-inline-size: var(--sf-max-width); margin-inline: auto; padding-block: clamp(36px, 7vw, 104px); padding-inline: clamp(20px, 4vw, 64px); }
.hr--editorial .hr__text { display: contents; }
.hr--editorial .hr__title { order: 1; max-inline-size: none; font-size: clamp(44px, 11.5vw, 176px); font-weight: 700; line-height: 1.05; letter-spacing: -0.02em; }
.hr--editorial[dir="rtl"] .hr__title { line-height: 1.3; letter-spacing: 0; }
.hr--editorial .hr__media { order: 2; inline-size: 62%; margin-inline-start: auto; padding: 8px; border: 1px solid ${LINE}; }
.hr--editorial .hr__media picture { aspect-ratio: 4 / 5; }
.hr--editorial .hr__line { order: 3; max-inline-size: 30em; }
.hr--editorial .hr__btn { order: 4; justify-self: start; }
.hr--editorial.hr--noimg .hr__media { display: none; }
.hr--editorial .hr__actions { order: 4; justify-self: start; }
@media (min-width: 768px) {
  .hr--editorial .hr__inner { grid-template-columns: repeat(12, minmax(0, 1fr)); column-gap: clamp(12px, 2vw, 32px); align-items: end; }
  .hr--editorial .hr__title { grid-column: 1 / span 11; grid-row: 1; }
  .hr--editorial .hr__media { grid-column: 8 / -1; grid-row: 2 / span 2; inline-size: auto; margin-inline-start: 0; }
  .hr--editorial .hr__line { grid-column: 1 / span 6; grid-row: 2; align-self: end; }
  .hr--editorial .hr__btn { grid-column: 1 / span 6; grid-row: 3; align-self: start; }
  .hr--editorial.hr--noimg .hr__line, .hr--editorial.hr--noimg .hr__btn { grid-column: 1 / span 8; }
  .hr--editorial .hr__actions { grid-column: 1 / span 6; grid-row: 3; align-self: start; }
}
@media (min-width: 768px) {
  .hr--beside .hr__inner { grid-template-rows: minmax(0, 1fr) auto auto minmax(0, 1fr); align-items: start; row-gap: clamp(16px, 2vw, 28px); padding-block: clamp(28px, 4vw, 72px); }
  .hr--beside .hr__title { grid-column: 1 / span 7; grid-row: 2; font-size: clamp(44px, 6.4vw, 112px); }
  .hr--beside .hr__media { grid-column: 9 / -1; grid-row: 1 / -1; align-self: center; }
  .hr--beside .hr__line { grid-column: 1 / span 6; grid-row: 3; align-self: start; }
  .hr--beside .hr__btn { grid-column: 1 / span 6; grid-row: 4; align-self: start; }
  .hr--beside.hr--noimg .hr__title { grid-column: 1 / span 11; }
  .hr--beside .hr__actions { grid-column: 1 / span 6; grid-row: 4; align-self: start; }
}
.hr--tone-brand { background: var(--sf-brand); color: var(--sf-brand-ink); }
.hr--tone-brand .hr__title, .hr--tone-brand .hr__type, .hr--tone-brand .hr__eyebrow, .hr--tone-brand .hr__meta { color: var(--sf-brand-ink); }
.hr--tone-brand .hr__line { color: color-mix(in srgb, var(--sf-brand-ink) 84%, transparent); }
.hr--tone-brand .hr__btn { background: var(--sf-brand-ink); color: var(--sf-brand); }
.hr--tone-brand a:focus-visible { outline-color: var(--sf-brand-ink); }
.hr--type .hr__wrap { max-inline-size: var(--sf-max-width); margin-inline: auto; padding-block: clamp(40px, 6vw, 80px); padding-inline: clamp(20px, 4vw, 64px); }
.hr__top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; margin-block-end: clamp(18px, 3vw, 28px); }
.hr--type .hr__eyebrow { margin: 0; padding: 6px 14px; border-radius: 999px; background: color-mix(in srgb, var(--sf-brand) 12%, transparent); color: var(--sf-brand); }
.hr--tone-brand.hr--type .hr__eyebrow { padding: 0; background: none; color: var(--sf-brand-ink); }
.hr__meta { font-size: 15px; color: var(--sf-muted); }
.hr__type { margin: 0; max-inline-size: none; font-size: clamp(40px, 7.4vw, 112px); font-weight: 800; line-height: 1.12; letter-spacing: -0.02em; text-wrap: pretty; }
.hr[dir="rtl"] .hr__type { line-height: 1.4; letter-spacing: 0; }
.hr__end { color: var(--sf-brand); }
.hr--tone-brand .hr__end { color: inherit; opacity: 0.8; }
.hr__cap { display: inline-block; inline-size: clamp(84px, 11vw, 160px); aspect-ratio: 16 / 9; margin-inline: 0.12em; overflow: hidden; border-radius: 999px; vertical-align: middle; }
.hr__cap img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.hr__low { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(20px, 3vw, 32px); align-items: end; margin-block-start: clamp(28px, 4vw, 48px); }
.hr__pitch { display: flex; flex-direction: column; align-items: flex-start; gap: 18px; }
.hr__pitch .hr__btn { margin-block-start: 0; }
.hr__chips { display: flex; flex-wrap: wrap; gap: 10px; margin: 0; padding: 0; list-style: none; }
.hr__chip { display: inline-flex; align-items: center; min-block-size: 44px; padding-inline: 18px; border: 1px solid ${LINE}; border-radius: 999px; font-weight: 600; text-decoration: none; }
.hr__chip:hover { border-color: var(--sf-brand); }
.hr--poster .hr__top { padding-block-end: 14px; border-block-end: 1px solid color-mix(in srgb, currentColor 22%, transparent); }
.hr--poster .hr__frame { position: relative; margin-block-end: clamp(36px, 5vw, 48px); }
.hr--poster .hr__frame picture { display: block; aspect-ratio: 4 / 3; overflow: hidden; border-radius: 16px; }
.hr--poster .hr__frame img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.hr__sticker { position: absolute; z-index: 2; inset-block-end: -28px; inset-inline-end: 16px; display: grid; place-content: center; justify-items: center; inline-size: 104px; aspect-ratio: 1; padding: 10px; border-radius: 50%; background: ${ACCENT}; color: var(--sf-ink); text-align: center; box-shadow: 0 12px 30px rgb(0 0 0 / 0.16); }
.hr__sticker b { font-family: var(--sf-font-heading); font-size: clamp(24px, 3vw, 34px); font-weight: 800; line-height: 1.15; }
.hr__sticker span { font-size: 12px; font-weight: 600; line-height: 1.3; }
@media (min-width: 768px) {
  .hr__low { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .hr__chips { justify-content: flex-end; }
  .hr--poster .hr__low { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 40px; }
  .hr--poster .hr__frame picture { aspect-ratio: 16 / 9; border-radius: 24px; }
  .hr__sticker { inset-block-end: -36px; inset-inline-end: 40px; inline-size: 136px; }
}`;

const SIZES = `{% if s.layout == "beside" %}(min-width: 768px) 32vw, 62vw{% else %}(min-width: 768px) 38vw, 62vw{% endif %}`;

/** The words of `inline` and `poster`: line and buttons, each only when set. */
const PITCH = `{%- if s.line != blank or has_btn or has_btn2 -%}<div class="hr__pitch">{%- if s.line != blank -%}<p class="hr__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
${HERO_BUTTONS}
</div>{%- endif -%}`;

const TOP = `{%- if s.eyebrow != blank or s.meta != blank -%}<div class="hr__top"${MO.text}>{%- if s.eyebrow != blank -%}<p class="hr__eyebrow" data-setting="eyebrow">{{ s.eyebrow }}</p>{%- endif -%}{%- if s.meta != blank -%}<span class="hr__meta" data-setting="meta">{{ s.meta }}</span>{%- endif -%}</div>{%- endif -%}`;

/** A capsule photo inside the headline (decorative). Plain tags here: a trimming tag would eat the spaces between the words. */
const capsule = (key: string) => `{% if s.${key} != blank %} <span class="hr__cap"><img data-setting="${key}" src="{{ s.${key} | image_url }}" alt="" loading="eager" decoding="async" sizes="160px"></span>{% endif %}`;

const INLINE = `{%- assign has_chip = false -%}{%- for b in section.blocks -%}{%- if b.type == "chip" and b.settings.label != blank and b.settings.link != blank -%}{%- assign has_chip = true -%}{%- endif -%}{%- endfor -%}
{%- if has_copy or has_chip or s.meta != blank -%}
<section class="hr hr--type hr--inline hr--tone-{{ s.tone }}" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}"${MO.track}><div class="hr__wrap"${MO.copy}>
${TOP}
{%- if s.heading != blank or s.heading_mid != blank or s.heading_end != blank -%}<h1 class="hr__type" data-setting="heading"${MO.head}>{{ s.heading }}${capsule("image")}{% if s.heading_mid != blank %} <span data-setting="heading_mid">{{ s.heading_mid }}</span>{% endif %}${capsule("image_2")}{% if s.heading_end != blank %} <span class="hr__end" data-setting="heading_end">{{ s.heading_end }}</span>{% endif %}</h1>{%- endif -%}
{%- if s.line != blank or has_btn or has_btn2 or has_chip -%}<div class="hr__low">${PITCH}
{%- if has_chip -%}<ul class="hr__chips"${MO.text}>{%- for b in section.blocks -%}{%- if b.type == "chip" and b.settings.label != blank and b.settings.link != blank -%}<li><a class="hr__chip" href="{{ b.settings.link }}" data-setting="{{ b.id }}.label">{{ b.settings.label }}</a></li>{%- endif -%}{%- endfor -%}</ul>{%- endif -%}
</div>{%- endif -%}
</div></section>
{%- endif -%}`;

const POSTER = `{%- if has_copy or has_img -%}
<section class="hr hr--type hr--poster hr--tone-{{ s.tone }}{% unless has_img %} hr--noimg{% endunless %}" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}"${MO.track}><div class="hr__wrap">
${TOP}
{%- if has_img -%}<div class="hr__frame"${MO.media}>${heroPicture("(min-width: 768px) 90vw, 100vw")}
{%- if s.sticker_big != blank -%}<div class="hr__sticker" aria-hidden="true">{%- if s.sticker_top != blank -%}<span data-setting="sticker_top">{{ s.sticker_top }}</span>{%- endif -%}<b data-setting="sticker_big">{{ s.sticker_big }}</b>{%- if s.sticker_bottom != blank -%}<span data-setting="sticker_bottom">{{ s.sticker_bottom }}</span>{%- endif -%}</div>{%- endif -%}
</div>{%- endif -%}
{%- if s.heading != blank or s.line != blank or has_btn or has_btn2 -%}<div class="hr__low"${MO.copy}>{%- if s.heading != blank -%}<h1 class="hr__type" data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>{%- endif -%}${PITCH}</div>{%- endif -%}
</div></section>
{%- endif -%}`;

/** `below` and `beside`: the kit's original editorial hero (its markup unchanged but for the layout class). */
const CLASSIC = heroMarkup(`editorial hr--{{ s.layout }} hr--tone-{{ s.tone }}`, { media: heroPicture(SIZES, "62vw"), inner: true, text: heroText("", { eyebrow: false }) });

/** The classic layouts come first in the file: `themeKitParts` reads a theme hero's variant from its first class (`hr--editorial`). */
const MARKUP = `${HERO_FLAGS}
{%- if s.layout != "inline" and s.layout != "poster" -%}
${CLASSIC}
{%- elsif s.layout == "inline" -%}
${INLINE}
{%- else -%}
${POSTER}
{%- endif -%}`;

export function heroEditorial(opts: { media?: "below" | "beside" } = {}): KitSection {
  const layout = opts.media === "beside" ? "beside" : "below";
  return {
    // A hero keeps its own height: it takes the background only.
    style: { space: false, width: false },
    motion: { scroll: ["parallax", "fade-exit"] },
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("هيرو بعنوان كبير", "Hero, editorial"),
      settings: [
        ...heroSettings(true),
        choice("layout", ["التخطيط", "Layout"], [
          ["below", "الصورة تحت العنوان", "Photo below the heading"],
          ["beside", "الصورة بجانب الكلام", "Photo beside the text"],
          ["inline", "صور صغيرة داخل العنوان", "Small photos in the heading"],
          ["poster", "بوستر بصورة عريضة", "Poster with a wide photo"],
        ], layout),
        choice("tone", ["اللون", "Colour"], [["page", "لون الصفحة", "Page"], ["brand", "لون المتجر", "Brand"]]),
        { id: "meta", type: "text", label: bi("سطر صغير في الأعلى", "Small top line"), default: bi("", "") },
        { id: "heading_mid", type: "text", label: bi("العنوان: الجزء الثاني", "Heading: second part"), default: bi("", "") },
        { id: "heading_end", type: "text", label: bi("العنوان: الجزء الأخير (بلون المتجر)", "Heading: last part (brand colour)"), default: bi("", "") },
        { id: "image_2", type: "image_picker", label: bi("الصورة الصغيرة الثانية", "Second small photo") },
        { id: "sticker_top", type: "text", label: bi("الملصق: السطر الأول", "Sticker: first line"), default: bi("", "") },
        { id: "sticker_big", type: "text", label: bi("الملصق: الكلمة الكبيرة", "Sticker: big word"), default: bi("", "") },
        { id: "sticker_bottom", type: "text", label: bi("الملصق: السطر الأخير", "Sticker: last line"), default: bi("", "") },
      ],
      blocks: [
        {
          type: "chip", name: bi("رابط سريع", "Quick link"),
          settings: [
            { id: "label", type: "text", label: bi("النص", "Text"), default: bi("", "") },
            { id: "link", type: "url", label: bi("الرابط", "Link") },
          ],
        },
      ],
      max_blocks: 6,
    },
  };
}
