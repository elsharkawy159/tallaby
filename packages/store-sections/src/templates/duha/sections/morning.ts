/**
 * Duha's hero (bespoke, `hr--morning`, spec §3.2): the words centred on the
 * soft (shelf) band, with two shafts of window light falling across it
 * (`light`, drawn in CSS: no photo, no script), and under them the photo in a
 * wide window frame: softly arched top corners and a thin pane line inside.
 * The band turns to the page colour behind the lower part of the photo, so the
 * window seems to stand in the room.
 *
 * Same settings as the kit heroes (`snippets/hero-parts.ts`): heading (the
 * page's only `h1`), line, button and link, eyebrow, a second button, the
 * photo and its phone crop (each its own `<img>`, never a `<source>`), so a
 * theme binds it with `heroBinds`. Every part hides when empty; with no words
 * and no photo nothing is drawn. The words are on screen at first paint; the
 * photo may drift as the page scrolls (Motion: parallax). RTL-safe: logical
 * properties only, and the light falls from the start side in both
 * directions.
 */
import type { KitSection } from "../../kit/compose";
import { choice, HERO_CSS, HERO_FLAGS, heroPicture, heroSettings, heroText } from "../../kit/snippets/hero-parts";
import { bi, tr } from "../../kit/snippets/i18n";
import { MO } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 6%, var(--sf-paper, #fff)))";
const PAPER = "var(--sf-paper, #fff)";

const MARKUP = `${HERO_FLAGS}
{%- if has_copy or has_img -%}
<section class="hr hr--morning hr--light-{{ s.light }}{% unless has_img %} hr--noimg{% endunless %}" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}"${MO.track}>
<div class="hr__inner">
${heroText()}
{%- if has_img -%}<div class="hr__media"${MO.media}>${heroPicture("(min-width: 1320px) 1200px, 92vw", "92vw")}</div>{%- endif -%}
</div>
</section>
{%- endif -%}`;

/** Two soft shafts of light; the angle mirrors in Arabic so the window is always at the start. */
const LIGHT = (angle: string) =>
  `linear-gradient(${angle}, transparent 14%, rgb(255 255 255 / 0.5) 22%, transparent 31%, transparent 40%, rgb(255 255 255 / 0.36) 46%, transparent 54%)`;

const CSS = `${BASE_CSS}
${HERO_CSS}
.hr--morning { background-color: ${PAPER}; background-image: linear-gradient(to bottom, ${SHELF} 0 66%, ${PAPER} 66%); }
.hr--morning.hr--noimg { background-image: none; background-color: ${SHELF}; }
.hr--morning.hr--light-on { background-image: ${LIGHT("112deg")}, linear-gradient(to bottom, ${SHELF} 0 66%, ${PAPER} 66%); }
.hr--morning.hr--light-on[dir="rtl"] { background-image: ${LIGHT("248deg")}, linear-gradient(to bottom, ${SHELF} 0 66%, ${PAPER} 66%); }
.hr--morning.hr--light-on.hr--noimg { background-image: ${LIGHT("112deg")}; background-color: ${SHELF}; }
.hr--morning.hr--light-on.hr--noimg[dir="rtl"] { background-image: ${LIGHT("248deg")}; }
.hr--morning .hr__inner { display: grid; justify-items: center; gap: clamp(24px, 3.6vw, 52px); max-inline-size: var(--sf-max-width); margin-inline: auto; padding-block: clamp(28px, 5vw, 76px) clamp(16px, 3vw, 40px); padding-inline: clamp(16px, 4vw, 64px); }
.hr--morning.hr--noimg .hr__inner { padding-block-end: clamp(36px, 5vw, 76px); }
.hr--morning .hr__text { align-items: center; text-align: center; gap: clamp(12px, 1.4vw, 20px); }
.hr--morning .hr__title { max-inline-size: 13em; font-size: clamp(40px, 6.4vw, 100px); font-weight: 700; line-height: 1.16; }
.hr--morning[dir="rtl"] .hr__title { line-height: 1.42; }
.hr--morning .hr__line { max-inline-size: 32em; }
.hr--morning .hr__btn { margin-block-start: 4px; }
.hr--morning .hr__actions { justify-content: center; }
.hr--morning .hr__media { inline-size: 100%; }
.hr--morning .hr__media picture { position: relative; inline-size: 100%; aspect-ratio: 4 / 5; max-block-size: 68svh; overflow: hidden; border-radius: clamp(44px, 11vw, 150px) clamp(44px, 11vw, 150px) var(--sf-radius) var(--sf-radius); background: color-mix(in srgb, var(--sf-ink) 8%, ${PAPER}); }
.hr--morning .hr__media picture::after { content: ""; position: absolute; inset: clamp(8px, 1.2vw, 14px); border: 1px solid rgb(255 255 255 / 0.55); border-radius: clamp(36px, 10vw, 138px) clamp(36px, 10vw, 138px) calc(var(--sf-radius) * 0.6) calc(var(--sf-radius) * 0.6); pointer-events: none; }
@media (min-width: 700px) {
  .hr--morning .hr__media picture { aspect-ratio: 16 / 9; max-block-size: min(74svh, 720px); }
}`;

export function morningHero(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    style: { space: false, width: false },
    motion: { scroll: ["parallax"] },
    schema: {
      name: bi("هيرو بضوء النافذة", "Hero with window light"),
      settings: [
        ...heroSettings(true),
        choice("light", ["ضوء النافذة", "Window light"], [["on", "ظاهر", "On"], ["off", "بدون", "Off"]]),
      ],
    },
  };
}
