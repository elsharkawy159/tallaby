/**
 * Scrolling words: short phrases (one `phrase` block each) in very large type
 * that loop across the page, with a small mark between them. Plain CSS: the
 * phrases are drawn twice (the copy hidden from screen readers) and the track
 * moves by half its length, so the loop has no seam. It moves only when the
 * visitor allows motion (`prefers-reduced-motion: no-preference`) and stops
 * on hover; otherwise the phrases stand still, centred and wrapped. A phrase
 * with no text is skipped; with none left the section draws nothing.
 *
 * - `size`: `large` or `huge`. `tone`: `page`, `shelf` or `brand`.
 *   `separator`: `spark`, `dot`, `star` or `none`. `speed`: seconds per loop.
 */
import type { KitSection } from "../compose";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";

const SEP = `{%- case s.separator -%}{%- when "spark" -%}<span class="mq__sep" aria-hidden="true">✦</span>{%- when "dot" -%}<span class="mq__sep" aria-hidden="true">●</span>{%- when "star" -%}<span class="mq__sep" aria-hidden="true">★</span>{%- endcase -%}`;

/** One pass of the phrases; `hidden` marks the seamless copy. */
const GROUP = (hidden: boolean) =>
  `<ul class="mq__group"${hidden ? ` aria-hidden="true"` : ""}>{%- for b in section.blocks -%}{%- if b.type == "phrase" and b.settings.text != blank -%}<li class="mq__item"><span class="mq__text" data-setting="{{ b.id }}.text">{{ b.settings.text }}</span>${SEP}</li>{%- endif -%}{%- endfor -%}</ul>`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n = 0 -%}{%- for b in section.blocks -%}{%- if b.type == "phrase" and b.settings.text != blank -%}{%- assign n = n | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- if n > 0 -%}
<section class="mq mq--{{ s.size }} mq--tone-{{ s.tone }}" dir="{{ shop.dir }}" aria-label="${tr("كلمات متحركة", "Scrolling words")}" style="--mq-speed: {{ s.speed }}s">
<div class="mq__viewport"><div class="mq__track">${GROUP(false)}${GROUP(true)}</div></div>
</section>
{%- endif -%}`;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";

const CSS = `
.mq { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.mq *, .mq *::before, .mq *::after { box-sizing: border-box; }
.mq--tone-shelf { background: ${SHELF}; }
.mq--tone-brand { background: var(--sf-brand); color: var(--sf-brand-ink); }
.mq__viewport { overflow: hidden; padding-block: clamp(24px, 3.4vw, 44px); }
.mq__track { display: flex; justify-content: center; }
.mq__group { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 12px clamp(20px, 3vw, 44px); margin: 0; padding-inline: 20px; list-style: none; }
.mq__group[aria-hidden="true"] { display: none; }
.mq__item { display: inline-flex; align-items: center; gap: clamp(20px, 3vw, 44px); }
.mq__text { font-family: var(--sf-font-heading); font-size: clamp(30px, 4.6vw, 64px); font-weight: 700; line-height: 1.2; white-space: nowrap; }
.mq--huge .mq__text { font-size: clamp(40px, 7.4vw, 112px); line-height: 1.1; }
.mq__sep { font-size: clamp(16px, 1.8vw, 26px); opacity: 0.7; }
@media (prefers-reduced-motion: no-preference) {
  .mq__track { inline-size: max-content; justify-content: flex-start; animation: mq-loop var(--mq-speed, 36s) linear infinite; }
  .mq[dir="rtl"] .mq__track { animation-name: mq-loop-rtl; }
  .mq__group { flex-wrap: nowrap; padding-inline: 0 clamp(20px, 3vw, 44px); }
  .mq__group[aria-hidden="true"] { display: flex; }
  .mq:hover .mq__track { animation-play-state: paused; }
}
@keyframes mq-loop { from { transform: translate3d(0, 0, 0); } to { transform: translate3d(-50%, 0, 0); } }
@keyframes mq-loop-rtl { from { transform: translate3d(0, 0, 0); } to { transform: translate3d(50%, 0, 0); } }`;

export function textMarquee(): KitSection {
  return {
    // The words run the full width already: space only.
    style: { space: ".mq__viewport", width: false },
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("كلمات متحركة", "Scrolling words"),
      settings: [
        choice("size", ["حجم الخط", "Type size"], [["large", "كبير", "Large"], ["huge", "كبير جدًا", "Huge"]]),
        choice("tone", ["الخلفية", "Background"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"], ["brand", "لون المتجر", "Brand colour"]]),
        choice("separator", ["الفاصل بين العبارات", "Mark between phrases"], [["spark", "نجمة رباعية", "Spark"], ["dot", "نقطة", "Dot"], ["star", "نجمة", "Star"], ["none", "بدون", "None"]]),
        { id: "speed", type: "range", label: bi("مدة الدورة بالثواني", "Seconds per loop"), min: 10, max: 80, step: 2, default: 36 },
      ],
      blocks: [
        {
          type: "phrase", name: bi("عبارة", "Phrase"),
          settings: [{ id: "text", type: "text", label: bi("العبارة", "Phrase"), default: bi("", "") }],
        },
      ],
      max_blocks: 8,
    },
  };
}
