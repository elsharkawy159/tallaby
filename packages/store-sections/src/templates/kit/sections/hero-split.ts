/**
 * Hero, split: the words on one side, a tall photo on the other. The photo
 * side is the `mediaSide` option (`start` or `end` of the reading direction);
 * on a phone the photo comes first, then the words. From 768px the hero is
 * its own height and the photo fills its half (a tall photo never stretches it).
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { HERO_CSS, heroMarkup, heroPicture, heroSettings } from "../snippets/hero-parts";
import { bi } from "../snippets/i18n";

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
}`;

export function heroSplit(opts: { mediaSide?: "start" | "end" } = {}): KitSection {
  const side = opts.mediaSide === "start" ? "start" : "end";
  return {
    markup: heroMarkup(`split hr--media-${side}`, { media: heroPicture("(min-width: 768px) 50vw, 100vw") }),
    css: CSS,
    schema: { name: bi(`هيرو منقسم (الصورة ${side === "start" ? "في البداية" : "في النهاية"})`, `Hero, split (image at ${side})`), settings: heroSettings(true) },
  };
}
