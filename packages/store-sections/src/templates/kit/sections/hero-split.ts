/**
 * Hero, split: the words on one side, a photo on the other. On a phone the
 * photo comes first, then the words. From 768px the hero is its own height
 * and the photo fills its half (a tall photo never stretches it).
 *
 * Runtime settings (F-146f; were build-time options):
 * - `media_side`: the photo at the `start` or `end` of the reading direction.
 *   `heroSplit({ mediaSide })` sets its default, so theme call sites still work.
 * - `frame`: `bleed` edge to edge with square corners, or a rounded `panel`
 *   inside the page width.
 * - `tone`: the section's colour, `page`, `shelf` (`--sf-shelf`) or `brand`.
 * - `image_shape`: `fill` (the photo fills its half), `arch` (a tall rounded
 *   photo with a white border, centred) or `stage` (a rounded photo on a
 *   tinted stage). With `arch` and `stage` the words come first on a phone.
 * - `accent_shape`: a circle behind the photo's corner; `tag_*`: a tag that
 *   hangs over the photo's corner (hidden while `tag_title` is empty).
 * - `eyebrow_style`: the small line as plain `text` or a `badge`.
 * `highlight` blocks (up to 4) draw small tiles under the description.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice, HERO_CSS, heroMarkup, heroPicture, heroSettings, heroText } from "../snippets/hero-parts";
import { bi } from "../snippets/i18n";
import { MO } from "../snippets/motion-parts";

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
/** Kit tokens have no accent colour yet (F-146f risk 5): a theme may set `--sf-accent`, else a light brand tint. */
const ACCENT = "var(--sf-accent, color-mix(in srgb, var(--sf-brand) 45%, var(--sf-paper, #fff)))";

const CSS = `${BASE_CSS}
${HERO_CSS}
.hr--split { display: grid; grid-template-columns: minmax(0, 1fr); }
.hr--split .hr__media { order: -1; aspect-ratio: 4 / 5; max-block-size: 72svh; inline-size: 100%; }
.hr--split .hr__text { padding-block: clamp(32px, 7vw, 80px); padding-inline: clamp(20px, 4vw, 64px); }
.hr--split .hr__title { font-size: clamp(34px, 5.2vw, 84px); }
@media (min-width: 768px) {
  .hr--split:not(.hr--noimg) { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); min-block-size: min(82svh, 760px); }
  .hr--split .hr__text { align-self: center; padding-inline: clamp(32px, 5vw, 96px); }
  .hr--split .hr__media { position: relative; order: 1; aspect-ratio: auto; max-block-size: none; block-size: 100%; }
  .hr--split .hr__media picture { position: absolute; inset: 0; }
  .hr--media-start .hr__media { order: -1; }
}
.hr--split .hr__media { position: relative; }
.hr--tone-shelf { background: ${SHELF}; }
.hr--tone-brand { background: var(--sf-brand); color: var(--sf-brand-ink); }
.hr--tone-brand .hr__title, .hr--tone-brand .hr__eyebrow { color: var(--sf-brand-ink); }
.hr--tone-brand .hr__line { color: color-mix(in srgb, var(--sf-brand-ink) 84%, transparent); }
.hr--tone-brand .hr__btn { background: var(--sf-brand-ink); color: var(--sf-brand); }
.hr--tone-brand a:focus-visible { outline-color: var(--sf-brand-ink); }
.hr--split.hr--frame-panel { inline-size: min(100% - 2 * clamp(16px, 3vw, 40px), var(--sf-max-width)); margin: clamp(12px, 2vw, 24px) auto; border-radius: max(18px, calc(var(--sf-radius) * 2)); }
.hr--eb-badge .hr__eyebrow { align-self: flex-start; margin-block-end: 0; padding: 6px 14px; border-radius: 999px; background: var(--sf-paper, #fff); color: var(--sf-brand); }
.hr--tone-page.hr--eb-badge .hr__eyebrow { background: ${SHELF}; }
.hr--tone-brand.hr--eb-badge .hr__eyebrow { background: color-mix(in srgb, var(--sf-brand-ink) 16%, transparent); color: var(--sf-brand-ink); }
.hr--split.hr--shape-arch, .hr--split.hr--shape-stage { gap: clamp(28px, 4vw, 56px); padding: clamp(24px, 4vw, 56px); }
.hr--split.hr--shape-arch .hr__text, .hr--split.hr--shape-stage .hr__text { padding: 0; }
.hr--split.hr--shape-arch .hr__media, .hr--split.hr--shape-stage .hr__media { order: 1; display: grid; place-items: center; aspect-ratio: auto; max-block-size: none; }
.hr--split.hr--shape-arch .hr__media { padding-block: clamp(8px, 3vw, 32px); }
.hr--split.hr--shape-arch .hr__media picture { position: relative; z-index: 1; inline-size: min(72%, 260px); block-size: auto; aspect-ratio: 3 / 4; overflow: hidden; border: 8px solid #fff; border-radius: 999px; }
.hr--split.hr--shape-stage .hr__media { padding: clamp(16px, 2.4vw, 24px); border-radius: max(20px, calc(var(--sf-radius) * 2.5)); background: ${SHELF}; }
.hr--tone-shelf.hr--shape-stage .hr__media { background: var(--sf-paper, #fff); }
.hr--split.hr--shape-stage .hr__media picture { position: relative; inline-size: 100%; block-size: auto; aspect-ratio: 1 / 1; overflow: hidden; border-radius: max(14px, calc(var(--sf-radius) * 2)); }
@media (min-width: 768px) {
  .hr--split.hr--frame-panel:not(.hr--noimg) { min-block-size: min(72svh, 620px); }
  .hr--split.hr--shape-arch:not(.hr--noimg), .hr--split.hr--shape-stage:not(.hr--noimg) { min-block-size: 0; }
  .hr--split.hr--shape-arch .hr__media, .hr--split.hr--shape-stage .hr__media { align-self: center; block-size: auto; }
  .hr--split.hr--shape-arch.hr--media-start .hr__media, .hr--split.hr--shape-stage.hr--media-start .hr__media { order: -1; }
  .hr--split.hr--shape-arch .hr__media picture { inline-size: min(100%, 360px); }
  .hr--split.hr--shape-stage .hr__media { min-block-size: 420px; }
}
.hr--accent .hr__media::before { content: ""; position: absolute; z-index: 0; inset-block-start: 8%; inset-inline-end: 6%; inline-size: clamp(64px, 8vw, 96px); aspect-ratio: 1; border-radius: 50%; background: ${ACCENT}; }
.hr__tag { position: absolute; z-index: 2; inset-block-start: 12px; inset-inline-start: 12px; display: flex; flex-direction: column; gap: 2px; max-inline-size: calc(100% - 24px); padding: 14px 18px; border-radius: 16px; background: ${ACCENT}; color: var(--sf-ink); box-shadow: 0 12px 32px rgb(0 0 0 / 0.12); }
.hr__tag-kicker { font-size: 12px; color: var(--sf-muted); }
.hr__tag-title { font-family: var(--sf-font-heading); font-size: clamp(20px, 2vw, 26px); font-weight: 800; line-height: 1.3; }
.hr__tag-line { font-size: 12px; font-weight: 600; color: var(--sf-ink); }
@media (min-width: 768px) { .hr--shape-stage .hr__tag { inset-block-start: 24px; inset-inline-start: -20px; } }
.hr__facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(92px, 1fr)); gap: 8px; inline-size: 100%; max-inline-size: 30rem; margin: 0; padding: 0; list-style: none; }
.hr__fact { display: flex; flex-direction: column; gap: 2px; min-inline-size: 0; padding: 12px 14px; border-radius: 14px; background: ${SHELF}; }
.hr--tone-shelf .hr__fact { background: var(--sf-paper, #fff); }
.hr--tone-brand .hr__fact { background: color-mix(in srgb, var(--sf-brand-ink) 14%, transparent); }
.hr__fact b { font-size: 17px; line-height: 1.4; overflow-wrap: anywhere; }
.hr__fact span { font-size: 12px; opacity: 0.75; }`;

/** Small tiles under the description; a block with no value is skipped. */
const FACTS = `
{%- assign n_fact = 0 -%}{%- for b in section.blocks -%}{%- if b.type == "highlight" and b.settings.value != blank -%}{%- assign n_fact = n_fact | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- if n_fact > 0 -%}<ul class="hr__facts">{%- for b in section.blocks -%}{%- if b.type == "highlight" and b.settings.value != blank -%}<li class="hr__fact"${MO.item}><b data-setting="{{ b.id }}.value">{{ b.settings.value }}</b>{%- if b.settings.label != blank -%}<span data-setting="{{ b.id }}.label">{{ b.settings.label }}</span>{%- endif -%}</li>{%- endif -%}{%- endfor -%}</ul>{%- endif -%}`;

const TAG = `{%- if s.tag_title != blank -%}<div class="hr__tag">{%- if s.tag_kicker != blank -%}<span class="hr__tag-kicker" data-setting="tag_kicker">{{ s.tag_kicker }}</span>{%- endif -%}<span class="hr__tag-title" data-setting="tag_title">{{ s.tag_title }}</span>{%- if s.tag_line != blank -%}<span class="hr__tag-line" data-setting="tag_line">{{ s.tag_line }}</span>{%- endif -%}</div>{%- endif -%}`;

const VARIANT = `split hr--media-{{ s.media_side }} hr--frame-{{ s.frame }} hr--tone-{{ s.tone }} hr--shape-{{ s.image_shape }} hr--eb-{{ s.eyebrow_style }}{% if s.accent_shape %} hr--accent{% endif %}`;

export function heroSplit(opts: { mediaSide?: "start" | "end" } = {}): KitSection {
  const side = opts.mediaSide === "start" ? "start" : "end";
  return {
    // A hero keeps its own height: it takes the background only.
    style: { space: false, width: false },
    motion: { scroll: ["parallax", "fade-exit"] },
    markup: heroMarkup(VARIANT, { media: heroPicture("(min-width: 768px) 50vw, 100vw") + TAG, text: heroText(FACTS) }),
    css: CSS,
    schema: {
      name: bi("هيرو منقسم", "Hero, split"),
      settings: [
        ...heroSettings(true),
        choice("media_side", ["مكان الصورة", "Photo side"], [["start", "في البداية", "At the start"], ["end", "في النهاية", "At the end"]], side),
        choice("frame", ["الإطار", "Frame"], [["bleed", "بعرض الشاشة", "Edge to edge"], ["panel", "لوح بحواف دائرية", "Rounded panel"]]),
        choice("tone", ["اللون", "Colour"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"], ["brand", "لون المتجر", "Brand"]]),
        choice("image_shape", ["شكل الصورة", "Photo shape"], [["fill", "تملأ نصفها", "Fills its half"], ["arch", "قوس", "Arch"], ["stage", "على مسرح", "On a stage"]]),
        { id: "accent_shape", type: "checkbox", label: bi("دائرة ملونة خلف الصورة", "Coloured circle behind the photo"), default: false },
        choice("eyebrow_style", ["شكل السطر الصغير", "Small line style"], [["text", "نص", "Text"], ["badge", "شارة", "Badge"]]),
        { id: "tag_kicker", type: "text", label: bi("البطاقة: سطر صغير", "Tag: small line"), default: bi("", "") },
        { id: "tag_title", type: "text", label: bi("البطاقة: العنوان", "Tag: title"), default: bi("", "") },
        { id: "tag_line", type: "text", label: bi("البطاقة: سطر أخير", "Tag: last line"), default: bi("", "") },
      ],
      blocks: [
        {
          type: "highlight", name: bi("ميزة", "Highlight"),
          settings: [
            { id: "value", type: "text", label: bi("القيمة", "Value"), default: bi("", "") },
            { id: "label", type: "text", label: bi("الوصف", "Label"), default: bi("", "") },
          ],
        },
      ],
      max_blocks: 4,
    },
  };
}
