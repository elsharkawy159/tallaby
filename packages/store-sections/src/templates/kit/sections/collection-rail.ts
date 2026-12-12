/**
 * Categories as round tiles on a rail: on a phone it scrolls sideways and each
 * tile snaps to the start edge (the next one peeks, so it reads as scrollable);
 * on a computer the tiles wrap and centre. No JavaScript.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { collectionCss, collectionMarkup, collectionSettings } from "../snippets/collection-parts";
import { bi } from "../snippets/i18n";

const PAD = "clamp(20px, 4vw, 64px)";

const CSS = `${BASE_CSS}
${collectionCss("cr")}
.cr__list { display: flex; gap: clamp(14px, 2vw, 28px); overflow-x: auto; scroll-snap-type: x mandatory; scroll-padding-inline: ${PAD}; scrollbar-width: none; max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: ${PAD}; padding-block: clamp(20px, 3vw, 36px) clamp(36px, 4.5vw, 72px); }
.cr__list::-webkit-scrollbar { display: none; }
.cr__item { flex: 0 0 auto; inline-size: clamp(108px, 30vw, 176px); scroll-snap-align: start; }
.cr__tile { text-align: center; }
.cr__frame { aspect-ratio: 1; border-radius: 50%; }
.cr__name { overflow-wrap: anywhere; }
@media (min-width: 900px) {
  .cr__list { flex-wrap: wrap; justify-content: center; overflow-x: visible; scroll-snap-type: none; }
}`;

export function collectionRail(): KitSection {
  return {
    markup: collectionMarkup("cr", "rail", "(min-width: 900px) 176px, 30vw"),
    css: CSS,
    schema: { name: bi("شريط الأقسام", "Category rail"), settings: collectionSettings(8) },
  };
}
