/**
 * Hero, editorial: the heading is the picture. Oversized type spans the page
 * and a small framed photo sits off to one side, so the layout is lopsided on
 * purpose. On a phone the order is heading, photo (tucked to the end), words.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { HERO_CSS, heroMarkup, heroPicture, heroSettings } from "../snippets/hero-parts";
import { bi } from "../snippets/i18n";

const LINE = "var(--sf-line, color-mix(in srgb, var(--sf-ink) 22%, transparent))";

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
@media (min-width: 768px) {
  .hr--editorial .hr__inner { grid-template-columns: repeat(12, minmax(0, 1fr)); column-gap: clamp(12px, 2vw, 32px); align-items: end; }
  .hr--editorial .hr__title { grid-column: 1 / span 11; grid-row: 1; }
  .hr--editorial .hr__media { grid-column: 8 / -1; grid-row: 2 / span 2; inline-size: auto; margin-inline-start: 0; }
  .hr--editorial .hr__line { grid-column: 1 / span 6; grid-row: 2; align-self: end; }
  .hr--editorial .hr__btn { grid-column: 1 / span 6; grid-row: 3; align-self: start; }
  .hr--editorial.hr--noimg .hr__line, .hr--editorial.hr--noimg .hr__btn { grid-column: 1 / span 8; }
}`;

export function heroEditorial(): KitSection {
  return {
    markup: heroMarkup("editorial", { media: heroPicture("(min-width: 768px) 38vw, 62vw", "62vw"), inner: true }),
    css: CSS,
    schema: { name: bi("هيرو بعنوان كبير", "Hero, editorial"), settings: heroSettings(true) },
  };
}
