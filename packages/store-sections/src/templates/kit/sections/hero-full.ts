/**
 * Hero, full: one photo edge to edge with the words laid over it, at the
 * bottom on the reading side. A dark gradient (the scrim) sits between photo
 * and words, so white text stays readable on any photo; with no photo the
 * section is the same dark colour. Shorter under 700px, so the button clears
 * the platform's fixed bottom bar on a phone's first screen.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { HERO_CSS, heroMarkup, heroPicture, heroSettings } from "../snippets/hero-parts";
import { bi } from "../snippets/i18n";

/**
 * The scrim never drops below `SCRIM_MIN_ALPHA` anywhere, so white text keeps 4.5:1
 * wherever it sits, even over a pure white photo (pinned in the test).
 */
export const SCRIM_MIN_ALPHA = 0.64;
export const SCRIM_BOTTOM_ALPHA = 0.84;

const CSS = `${BASE_CSS}
${HERO_CSS}
.hr--full { display: grid; align-items: end; min-block-size: clamp(480px, 86svh, 800px); background: #14110d; color: #fff; }
.hr--full .hr__media { position: absolute; inset: 0; }
.hr--full .hr__media::after { content: ""; position: absolute; inset: 0; background: linear-gradient(to top, rgb(10 8 6 / ${SCRIM_BOTTOM_ALPHA}) 0%, rgb(10 8 6 / ${SCRIM_MIN_ALPHA}) 100%); }
.hr--full .hr__text { position: relative; z-index: 1; inline-size: min(100%, 48rem); margin-inline: max(0px, calc((100% - var(--sf-max-width)) / 2)); padding-block: clamp(40px, 8vw, 96px); padding-inline: clamp(20px, 4vw, 64px); }
.hr--full .hr__title { color: #fff; font-size: clamp(36px, 5.6vw, 92px); }
.hr--full .hr__line { color: rgb(255 255 255 / 0.9); }
.hr--full .hr__btn { background: #fff; color: #14110d; }
.hr--full .hr__btn:focus-visible { outline-color: #fff; }
@media (max-width: 699px) { .hr--full { min-block-size: clamp(420px, 72svh, 620px); } }`;

export function heroFull(): KitSection {
  return {
    markup: heroMarkup("full", { media: heroPicture("100vw"), mediaFirst: true }),
    css: CSS,
    schema: { name: bi("هيرو بصورة كاملة", "Hero, full image"), settings: heroSettings(true) },
  };
}
