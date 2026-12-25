/**
 * The deck (Kotshena's signature section): question cards lying face down. The
 * shopper taps one, it turns over and shows its question; another tap turns it
 * back. A taste of the product before paying for a file nobody can hold.
 *
 * - Each card is a `card` block (a question, and a small label such as the
 *   game's name), up to eight. It is a native `<details>`: it works with a
 *   keyboard and no script; the turn is CSS, off with reduced motion.
 * - Under the cards, a line and links to the first `categories` (a
 *   `collection_list`), so a shopper who liked a question goes on to the games.
 * - `tone`: the accent colour (default), the soft colour, the brand or the page.
 *
 * A card with no text is skipped, and with no card nothing is drawn. Logical
 * properties only. No React here.
 */
import type { KitSection } from "../../kit/compose";
import { choice } from "../../kit/snippets/hero-parts";
import { bi, tr } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";
import { BACK_CSS, BUBBLES } from "./cards";

/** The cards the theme's own content fills. */
export const DECK_CARDS = 4;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n = 0 -%}{%- for b in section.blocks -%}{%- if b.type == "card" and b.settings.text != blank -%}{%- assign n = n | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- if n > 0 -%}
<section class="dk dk--{{ s.tone }}" dir="{{ shop.dir }}" aria-label="{% if s.heading != blank %}{{ s.heading }}{% else %}${tr("بطاقات الأسئلة", "Question cards")}{% endif %}">
<div class="wrap dk__wrap">
{%- if s.heading != blank or s.line != blank -%}<div class="dk__head">
{%- if s.heading != blank -%}<h2 class="dk__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="dk__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>{%- endif -%}
<ul class="dk__cards">
{%- for b in section.blocks -%}{%- if b.type == "card" and b.settings.text != blank -%}<li class="dk__item"${MO.item}><details class="dk__card">
<summary class="dk__back"><span class="dk__suit">${BUBBLES}</span><span class="dk__turn">${tr("اقلب البطاقة", "Turn the card")}</span></summary>
<div class="dk__face">{%- if b.settings.label != blank -%}<span class="dk__label" data-setting="{{ b.id }}.label">{{ b.settings.label }}</span>{%- endif -%}<p class="dk__q" data-setting="{{ b.id }}.text">{{ b.settings.text }}</p></div>
</details></li>{%- endif -%}{%- endfor -%}
</ul>
{%- if s.categories.size > 0 -%}<div class="dk__foot"${MO.text}>
{%- if s.more != blank -%}<p class="dk__more" data-setting="more">{{ s.more }}</p>{%- endif -%}
<div class="dk__links">{%- for c in s.categories -%}<a class="dk__link" href="{{ c.url }}">{{ c.title }}</a>{%- endfor -%}</div>
</div>{%- endif -%}
</div>
</section>
{%- endif -%}`;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 6%, var(--sf-paper, #fff)))";

const CSS = `${BASE_CSS}
.dk { --dk-bg: var(--sf-sun, #f7bd3f); --dk-fg: #160d0f; box-sizing: border-box; background: var(--dk-bg); color: var(--dk-fg); }
.dk--shelf { --dk-bg: ${SHELF}; --dk-fg: var(--sf-ink); }
.dk--page { --dk-bg: var(--sf-paper, #fff); --dk-fg: var(--sf-ink); }
.dk--brand { --dk-bg: var(--sf-brand); --dk-fg: var(--sf-brand-ink); }
.dk *, .dk *::before, .dk *::after { box-sizing: border-box; }
.dk__wrap { display: flex; flex-direction: column; gap: clamp(28px, 3.6vw, 48px); padding-block: clamp(48px, 6vw, 96px); }
.dk__head { display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; }
.dk__title { color: var(--dk-fg); font-size: clamp(38px, 4.4vw, 64px); font-weight: 400; line-height: 1.2; }
.dk__line { max-inline-size: 44ch; font-size: clamp(16px, 1.3vw, 19px); }
.dk__cards { display: flex; flex-wrap: wrap; justify-content: center; gap: 14px; margin: 0; padding: 0; list-style: none; }
.dk__item { flex: 0 1 calc(50% - 7px); min-inline-size: 0; max-inline-size: 300px; perspective: 1200px; }
.dk__card { position: relative; aspect-ratio: 5 / 7; transition: transform 0.3s ease; }
.dk__item:nth-child(odd) .dk__card { transform: rotate(-1.6deg); }
.dk__item:nth-child(even) .dk__card { transform: rotate(1.4deg); }
.dk__item .dk__card:hover { transform: translateY(-6px) rotate(0deg); }
.dk__back, .dk__face { position: absolute; inset: 0; border: 4px solid #160d0f; border-radius: clamp(16px, 2vw, 24px); }
.dk__back { --back: var(--sf-brand); --back-ink: color-mix(in srgb, var(--sf-brand-ink) 20%, var(--sf-brand)); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; padding: 12px; ${BACK_CSS} color: var(--sf-brand-ink); cursor: pointer; list-style: none; }
.dk__back::-webkit-details-marker { display: none; }
.dk__item:nth-child(even) .dk__back { --back: ${SHELF}; --back-ink: color-mix(in srgb, var(--sf-brand) 26%, ${SHELF}); color: #160d0f; }
.dk--brand .dk__item:nth-child(odd) .dk__back { --back: var(--sf-sun, #f7bd3f); --back-ink: color-mix(in srgb, #fff 45%, var(--back)); color: #160d0f; }
.dk__suit { display: grid; place-items: center; inline-size: clamp(72px, 7vw, 100px); aspect-ratio: 1; border: 4px solid #160d0f; border-radius: 50%; background: #fff; color: #160d0f; }
.dk__suit svg { display: block; inline-size: 56%; block-size: 56%; }
.dk__turn { padding: 4px 14px; border-radius: 999px; background: var(--back); font-size: 15px; font-weight: 700; text-align: center; }
.dk__back:focus-visible { outline: 4px solid var(--dk-fg); outline-offset: 4px; }
.dk__face { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 16px 12px; background: #fff; color: #160d0f; text-align: center; pointer-events: none; }
.dk__card[open] .dk__face { animation: dk-turn 0.42s cubic-bezier(0.2, 0.8, 0.2, 1); }
.dk__label { font-size: 13px; font-weight: 700; color: #684148; }
.dk__q { font-family: var(--sf-font-heading); font-size: clamp(20px, 2.1vw, 31px); line-height: 1.4; text-wrap: balance; }
.dk__foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 12px 18px; }
.dk__more { font-weight: 700; }
.dk__links { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; }
.dk__link { display: inline-flex; align-items: center; min-block-size: 46px; padding-inline: 20px; border: 3px solid #160d0f; border-radius: 999px; background: #fff; color: #160d0f; font-weight: 700; text-decoration: none; }
.dk__link:hover { background: #160d0f; color: #fff; }
@keyframes dk-turn { from { transform: rotateY(-88deg); } to { transform: rotateY(0); } }
@media (min-width: 860px) {
  .dk__cards { gap: clamp(18px, 2.2vw, 30px); }
  .dk__item { flex-basis: calc(25% - 23px); }
}
@media (prefers-reduced-motion: reduce) { .dk__card { transition: none; } .dk__card[open] .dk__face { animation: none; } }`;

const TEXT = (id: string, ar: string, en: string, value: [string, string] = ["", ""], type = "text") => ({ id, type, label: bi(ar, en), default: bi(...value) });

export function deck(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("بطاقات تُقلب", "Cards to turn over"),
      settings: [
        TEXT("heading", "العنوان", "Heading", ["جرّب بطاقة", "Try a card"]),
        TEXT("line", "سطر تحت العنوان", "Line under the heading", ["", ""], "textarea"),
        choice("tone", ["اللون", "Colour"], [["accent", "اللون المميز", "Accent colour"], ["shelf", "لون هادئ", "Soft"], ["brand", "لون المتجر", "Brand colour"], ["page", "لون الصفحة", "Page"]]),
        TEXT("more", "سطر قبل روابط الأقسام", "Line before the category links"),
        { id: "categories", type: "collection_list", label: bi("روابط الأقسام تحت البطاقات", "Category links under the cards"), limit: 4, default: { source: "all", limit: 3 } },
      ],
      blocks: [
        {
          type: "card",
          name: bi("بطاقة", "Card"),
          settings: [
            TEXT("text", "السؤال أو التحدي", "Question or challenge", ["ما أجمل ذكرى بيننا؟", "What is our best memory together?"], "textarea"),
            TEXT("label", "سطر صغير (مثل اسم اللعبة)", "Small line (such as the game's name)"),
          ],
        },
      ],
      max_blocks: 8,
    },
  };
}
