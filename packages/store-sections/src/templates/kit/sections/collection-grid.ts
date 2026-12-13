/**
 * Categories as a grid of tall tiles: 2 across on a phone, 3 or 4 on a
 * computer (`columns`). Quiet cards: the photo, then the name underneath.
 * The 4-across grid stays 2 across until it has room for 4 (never 3 + 1).
 * `label: "on"` sets each name on a paper tag over its photo.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { collectionCss, collectionMarkup, collectionSettings } from "../snippets/collection-parts";
import { bi } from "../snippets/i18n";

/**
 * `label: "on"` puts each name on a paper tag over the bottom of its photo
 * instead of under it (Loaf); the default, `below`, is unchanged.
 */
const LABEL_ON = `
.cg--label-on .cg__tile { position: relative; }
.cg--label-on .cg__name { position: absolute; inset-inline-start: 12px; inset-block-end: 12px; max-inline-size: calc(100% - 24px); margin: 0; padding-block: 6px; padding-inline: 14px; border-radius: max(6px, calc(var(--sf-radius) * 0.6)); background: var(--sf-paper, #fff); color: var(--sf-ink); line-height: 1.35; overflow-wrap: anywhere; box-shadow: 0 6px 18px -10px color-mix(in srgb, var(--sf-ink) 45%, transparent); }`;

export function collectionGrid(opts: { columns?: 3 | 4; label?: "below" | "on" } = {}): KitSection {
  const columns = opts.columns === 4 ? 4 : 3;
  const on = opts.label === "on";
  const css = `${BASE_CSS}
${collectionCss("cg")}
.cg__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(12px, 2vw, 28px) clamp(10px, 1.6vw, 24px); max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: clamp(20px, 4vw, 64px); padding-block: clamp(20px, 3vw, 36px) clamp(36px, 4.5vw, 72px); }
.cg__frame { aspect-ratio: 4 / 5; border-radius: var(--sf-radius); }
${columns === 3 ? "@media (min-width: 700px) { .cg__list { grid-template-columns: repeat(3, minmax(0, 1fr)); } }" : ""}
${columns === 4 ? "@media (min-width: 1000px) { .cg__list { grid-template-columns: repeat(4, minmax(0, 1fr)); } }" : ""}${on ? LABEL_ON : ""}`;
  return {
    markup: collectionMarkup("cg", `cols-${columns}${on ? " cg--label-on" : ""}`, columns === 4 ? "(min-width: 1000px) 25vw, 50vw" : "(min-width: 700px) 33vw, 50vw"),
    css,
    schema: { name: on ? bi(`شبكة الأقسام (${columns} أعمدة، الاسم على الصورة)`, `Category grid (${columns} columns, names on photos)`) : bi(`شبكة الأقسام (${columns} أعمدة)`, `Category grid (${columns} columns)`), settings: collectionSettings(columns === 4 ? 8 : 6) },
  };
}
