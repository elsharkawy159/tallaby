/**
 * The hoop hero (Sinnara's first screen, `KitSection` shape; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §3.2): the words,
 * and one round photo held in a wooden embroidery hoop, with the hoop's
 * clasp at its top and a running stitch around it.
 *
 * - The text is the kit hero's own (`heroText`: eyebrow, heading as the
 *   page's only `h1`, line, two buttons), so "Switch look" keeps every
 *   setting a kit hero has.
 * - The photo is cropped to a circle inside the hoop. The hoop is drawn in
 *   CSS only: two rings of wood mixed from the theme's accent (`--sf-sun`)
 *   and a brown, a brushed-metal clasp, and a dashed ring in the brand colour
 *   (`stitch`), so it follows any palette. All of it is decoration
 *   (`aria-hidden`); no text ever sits on the photo.
 * - Phone: the hoop first (up to 78% of the screen), then the words. From
 *   900px the two sit side by side; `media_side` puts the hoop at the start
 *   or the end. `tone`: the page, the soft shelf or the brand colour.
 *
 * Every part hides on its own (the kit's hero flags): no hoop without a
 * photo, no button without its text and link, nothing at all with neither
 * words nor a photo. The photo is eager (it is the page's biggest picture),
 * with `sizes`. The heading is on screen at first paint: the level's entrance
 * is `none` on a page's first section, and the load-time rise is off inside
 * `.mo`. Nothing scrolls or drifts: fabric in a hoop stays still. Logical
 * properties only; no `:has()`, no script. No React here.
 */
import type { KitSection } from "../../../kit/compose";
import { choice, HERO_CSS, heroMarkup, heroPicture, heroSettings, heroText } from "../../../kit/snippets/hero-parts";
import { bi } from "../../../kit/snippets/i18n";
import { BASE_CSS } from "../../../kit/styles/base";

/** The wood of the hoop: the theme's accent warmed with a brown, so it reads as wood on any palette. */
const WOOD = "color-mix(in srgb, var(--sf-sun, #e8a33d) 42%, #9a6a3c)";
const WOOD_DARK = "color-mix(in srgb, var(--sf-sun, #e8a33d) 18%, #5e3d1f)";
const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
/** How thick the hoop's wood is, and how far the stitch ring sits outside it. */
const RIM = "clamp(10px, 1.4vw, 16px)";
const GAP = "clamp(9px, 1.2vw, 14px)";

const CSS = `${BASE_CSS}
${HERO_CSS}
.hr--hoop { background: var(--sf-paper, #fff); }
.hr--hoop .hr__inner { box-sizing: border-box; display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(28px, 5vw, 72px); align-items: center; max-inline-size: var(--sf-max-width); margin-inline: auto; padding-block: clamp(28px, 6vw, 96px); padding-inline: clamp(20px, 4vw, 64px); }
.hr--hoop .hr__title { font-size: clamp(34px, 5.2vw, 78px); line-height: 1.3; }
.hr--hoop .hr__media { display: grid; place-items: center; padding: calc(${GAP} + 22px) calc(${GAP} + 4px) calc(${GAP} + 4px); }
.hp__hoop { position: relative; inline-size: min(100%, 78vw, 540px); aspect-ratio: 1 / 1; padding: ${RIM}; border-radius: 50%; background: linear-gradient(160deg, color-mix(in srgb, ${WOOD} 78%, #fff) 0%, ${WOOD} 46%, ${WOOD_DARK} 100%); box-shadow: inset 0 0 0 1px ${WOOD_DARK}, 0 22px 44px -24px rgb(0 0 0 / 0.45); outline: 2px dashed var(--hp-stitch, var(--sf-brand)); outline-offset: ${GAP}; }
.hr--hoop.hr--nostitch .hp__hoop { outline: 0; }
.hp__hoop::before { content: ""; position: absolute; z-index: 2; inset: calc(${RIM} * 0.45); border: 2px solid ${WOOD_DARK}; border-radius: 50%; opacity: 0.55; pointer-events: none; }
.hp__hoop picture { position: relative; z-index: 1; display: block; inline-size: 100%; block-size: 100%; overflow: hidden; border-radius: 50%; box-shadow: 0 0 0 1px ${WOOD_DARK}; }
.hp__hoop .hr__img { border-radius: 50%; }
.hp__clasp { position: absolute; z-index: 3; inset-block-start: calc(-1 * (${RIM} + 12px)); inset-inline: 0; margin-inline: auto; inline-size: clamp(26px, 2.6vw, 34px); aspect-ratio: 4 / 5; border-radius: 6px; background: linear-gradient(to bottom, #e4dfd6, #a59f95 55%, #7e786e); box-shadow: 0 2px 6px rgb(0 0 0 / 0.28); }
.hp__clasp::before { content: ""; position: absolute; inset-block-start: -10px; inset-inline: 0; margin-inline: auto; inline-size: 36%; aspect-ratio: 2 / 3; border-radius: 3px; background: #b6b0a6; }
.hr--hoop.hr--tone-shelf { background: ${SHELF}; }
.hr--hoop.hr--tone-brand { background: var(--sf-brand); color: var(--sf-brand-ink); --hp-stitch: var(--sf-brand-ink); }
.hr--tone-brand .hr__title, .hr--tone-brand .hr__eyebrow { color: var(--sf-brand-ink); }
.hr--tone-brand .hr__line { color: color-mix(in srgb, var(--sf-brand-ink) 84%, transparent); }
.hr--tone-brand .hr__btn { background: var(--sf-brand-ink); color: var(--sf-brand); }
.hr--tone-brand a:focus-visible { outline-color: var(--sf-brand-ink); }
@media (min-width: 900px) {
  .hr--hoop:not(.hr--noimg) .hr__inner { grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr); }
  .hr--hoop.hr--side-end .hr__media { order: 2; }
  .hp__hoop { inline-size: min(100%, 540px); }
}`;

const VARIANT = `hoop hr--side-{{ s.media_side }} hr--tone-{{ s.tone }}{% unless s.stitch %} hr--nostitch{% endunless %}`;

const HOOP = `<div class="hp__hoop"><span class="hp__clasp" aria-hidden="true"></span>${heroPicture("(min-width: 900px) 540px, 78vw", "78vw")}</div>`;

export function hoopHero(): KitSection {
  return {
    // A hero keeps its own height: it takes the background only. Nothing drifts.
    style: { space: false, width: false },
    markup: heroMarkup(VARIANT, { media: HOOP, inner: true, mediaFirst: true, text: heroText() }),
    css: CSS,
    schema: {
      name: bi("هيرو بإطار تطريز", "Hero, embroidery hoop"),
      settings: [
        ...heroSettings(false),
        choice("media_side", ["مكان الصورة على الكمبيوتر", "Photo side on a computer"], [["start", "في البداية", "At the start"], ["end", "في النهاية", "At the end"]], "end"),
        choice("tone", ["اللون", "Colour"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"], ["brand", "لون المتجر", "Brand"]]),
        { id: "stitch", type: "checkbox", label: bi("غرزة متقطعة حول الإطار", "Running stitch around the hoop"), default: true },
      ],
    },
  };
}
