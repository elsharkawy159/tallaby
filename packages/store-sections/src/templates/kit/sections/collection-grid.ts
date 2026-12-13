/**
 * Categories as a grid of tall tiles: 2 across on a phone, 3 or 4 on a
 * computer (`columns`). Quiet cards: the photo, then the name underneath.
 * The 4-across grid stays 2 across until it has room for 4 (never 3 + 1).
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { collectionCss, collectionMarkup, collectionSettings } from "../snippets/collection-parts";
import { bi } from "../snippets/i18n";

export function collectionGrid(opts: { columns?: 3 | 4 } = {}): KitSection {
  const columns = opts.columns === 4 ? 4 : 3;
  const css = `${BASE_CSS}
${collectionCss("cg")}
.cg__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(12px, 2vw, 28px) clamp(10px, 1.6vw, 24px); max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: clamp(20px, 4vw, 64px); padding-block: clamp(20px, 3vw, 36px) clamp(36px, 4.5vw, 72px); }
.cg__frame { aspect-ratio: 4 / 5; border-radius: var(--sf-radius); }
${columns === 3 ? "@media (min-width: 700px) { .cg__list { grid-template-columns: repeat(3, minmax(0, 1fr)); } }" : ""}
${columns === 4 ? "@media (min-width: 1000px) { .cg__list { grid-template-columns: repeat(4, minmax(0, 1fr)); } }" : ""}`;
  return {
    markup: collectionMarkup("cg", `cols-${columns}`, columns === 4 ? "(min-width: 1000px) 25vw, 50vw" : "(min-width: 700px) 33vw, 50vw"),
    css,
    schema: { name: bi(`شبكة الأقسام (${columns} أعمدة)`, `Category grid (${columns} columns)`), settings: collectionSettings(columns === 4 ? 8 : 6) },
  };
}
