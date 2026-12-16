/**
 * About (library section, ROADMAP F-146f): the store's story, values, the
 * work behind it and a note from the store, as text and photos the seller
 * types. No people: a "team" card shows the first letter of what the seller
 * types (a role or a task), never a portrait, and the note is signed with
 * `signature` or, when that is empty, the store's own name. With nothing to
 * draw the section draws nothing. The about page (`about-page`) is separate.
 *
 * - `layout`: `story` (a large opening line, then a photo beside the
 *   paragraphs of `text`), `values` (a heavy rule, then numbered ruled rows
 *   from `item` blocks: a word and the sentence that explains it), `cards` (a
 *   card per `item` with its first letter on a coloured tile), `quote` (a
 *   brand panel with the `quote` in large type and its signature) or `scenes`
 *   (a caption tile beside a wide photo, then `photo` blocks as squares).
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";
import { paragraphs } from "../snippets/page-parts";

const HEAD = `{%- if has_head -%}<header class="au__head">
{%- if s.eyebrow != blank -%}<p class="au__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="au__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
</header>{%- endif -%}`;

const TEXT = `{%- if s.text != blank -%}<div class="au__text" data-setting="text"${MO.text}>${paragraphs("s.text", "p")}</div>{%- endif -%}`;
const SIGN = `{%- if s.signature != blank -%}<p class="au__sign" data-setting="signature">{{ s.signature }}</p>{%- endif -%}`;
const BUTTON = `{%- if s.button != blank and s.link != blank -%}<p class="au__cta"><a class="button au__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}</a></p>{%- endif -%}`;
const IMG = (sizes: string) =>
  `{%- if s.image != blank -%}<div class="au__media"${MO.media}><img data-setting="image" src="{{ s.image | image_url }}" alt="{{ s.image_alt }}" loading="lazy" decoding="async" sizes="${sizes}"></div>{%- endif -%}`;

const ITEM_OK = `b.type == "item" and b.settings.title != blank`;
const ITEM_TITLE = (cls: string) => `<h3 class="${cls}" data-setting="{{ b.id }}.title">{{ b.settings.title }}</h3>`;
const ITEM_TEXT = `{%- if b.settings.text != blank -%}<p class="au__item-text" data-setting="{{ b.id }}.text">{{ b.settings.text }}</p>{%- endif -%}`;

const VALUES = `{%- if n_items > 0 -%}<ol class="au__values" role="list">{%- for b in section.blocks -%}{%- if ${ITEM_OK} -%}<li class="au__value"${MO.item} {{ b.attributes }}><span class="au__num" aria-hidden="true"></span>${ITEM_TITLE("au__value-title")}${ITEM_TEXT}</li>{%- endif -%}{%- endfor -%}</ol>{%- endif -%}`;
const CARDS = `{%- if n_items > 0 -%}<ul class="au__cards" role="list">{%- for b in section.blocks -%}{%- if ${ITEM_OK} -%}<li class="au__card"${MO.item} {{ b.attributes }}><span class="au__initial" aria-hidden="true">{{ b.settings.title | strip | slice: 0 }}</span>${ITEM_TITLE("au__card-title")}${ITEM_TEXT}</li>{%- endif -%}{%- endfor -%}</ul>{%- endif -%}`;
const PHOTOS = `{%- if n_photos > 0 -%}<ul class="au__photos" role="list">{%- for b in section.blocks -%}{%- if b.type == "photo" and b.settings.image != blank -%}<li class="au__photo"${MO.item} {{ b.attributes }}><img data-setting="{{ b.id }}.image" src="{{ b.settings.image | image_url }}" alt="{{ b.settings.alt }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 30vw, 50vw"></li>{%- endif -%}{%- endfor -%}</ul>{%- endif -%}`;

const QUOTE = `{%- if s.quote != blank -%}<figure class="au__panel"><span class="au__quote-mark" aria-hidden="true">&ldquo;</span><blockquote class="au__quote" data-setting="quote">${paragraphs("s.quote", "q")}</blockquote>
<figcaption class="au__by"><span class="au__initial au__initial--by" aria-hidden="true">{%- if s.signature != blank -%}{{ s.signature | strip | slice: 0 }}{%- else -%}{{ shop.name | strip | slice: 0 }}{%- endif -%}</span>{%- if s.signature != blank -%}<span class="au__sign" data-setting="signature">{{ s.signature }}</span>{%- else -%}<span class="au__sign">{{ shop.name }}</span>{%- endif -%}</figcaption></figure>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign has_head = false -%}{%- if s.eyebrow != blank or s.heading != blank -%}{%- assign has_head = true -%}{%- endif -%}
{%- assign n_items = 0 -%}{%- assign n_photos = 0 -%}{%- for b in section.blocks -%}{%- if ${ITEM_OK} -%}{%- assign n_items = n_items | plus: 1 -%}{%- elsif b.type == "photo" and b.settings.image != blank -%}{%- assign n_photos = n_photos | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- assign show = false -%}
{%- case s.layout -%}
{%- when "values", "cards" -%}{%- if n_items > 0 -%}{%- assign show = true -%}{%- endif -%}
{%- when "quote" -%}{%- if s.quote != blank -%}{%- assign show = true -%}{%- endif -%}
{%- when "scenes" -%}{%- if s.image != blank or n_photos > 0 -%}{%- assign show = true -%}{%- endif -%}
{%- else -%}{%- if has_head or s.text != blank or s.image != blank -%}{%- assign show = true -%}{%- endif -%}
{%- endcase -%}
{%- if show -%}
<section class="au au--{{ s.layout }}{% if s.image != blank %} au--has-media{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("من نحن", "About us")}">
<div class="wrap au__wrap">
{%- case s.layout -%}
{%- when "values" -%}${HEAD}${VALUES}${BUTTON}
{%- when "cards" -%}${HEAD}${CARDS}${BUTTON}
{%- when "quote" -%}${QUOTE}
{%- when "scenes" -%}<div class="au__scene"><div class="au__caption">${HEAD}${TEXT}${BUTTON}</div>${IMG("(min-width: 900px) 60vw, 100vw")}</div>${PHOTOS}
{%- else -%}${HEAD}{%- if s.text != blank or s.image != blank -%}<div class="au__story">${IMG("(min-width: 900px) 40vw, 100vw")}<div class="au__copy">${TEXT}${SIGN}${BUTTON}</div></div>{%- endif -%}
{%- endcase -%}
</div>
</section>
{%- endif -%}`;

const LINE = "color-mix(in srgb, var(--sf-ink) 16%, transparent)";
const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const RADIUS = "calc(var(--sf-radius, 8px) + 12px)";

const CSS = `${BASE_CSS}
.au { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.au *, .au *::before, .au *::after { box-sizing: border-box; }
.au__wrap { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(24px, 3.4vw, 48px); }
.au__head { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; min-inline-size: 0; }
.au__eyebrow { display: inline-flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.au__eyebrow::before { content: ""; inline-size: 8px; block-size: 8px; border-radius: 50%; background: currentColor; }
.au__heading { font-size: clamp(28px, 3.6vw, 52px); line-height: 1.2; max-inline-size: 22em; }
.au__text { display: flex; flex-direction: column; gap: 1em; font-size: clamp(16px, 1.25vw, 19px); line-height: 1.8; color: var(--sf-muted); }
.au__text p { overflow-wrap: anywhere; }
.au__sign { font-family: var(--sf-font-heading); font-weight: 600; }
.au__cta { display: flex; }
.au__media { overflow: hidden; border-radius: ${RADIUS}; aspect-ratio: 4 / 3; background: ${SHELF}; }
.au__media img { inline-size: 100%; block-size: 100%; object-fit: cover; }
/* Story */
.au--story .au__heading { font-size: clamp(30px, 4.4vw, 64px); max-inline-size: 18em; }
.au__story { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(24px, 4vw, 64px); align-items: center; }
.au__copy { display: flex; flex-direction: column; align-items: flex-start; gap: 20px; min-inline-size: 0; max-inline-size: 36rem; }
.au--story .au__text p:first-child { color: var(--sf-ink); font-family: var(--sf-font-heading); font-size: clamp(19px, 1.6vw, 24px); line-height: 1.6; }
/* Values */
.au--values .au__head { padding-block-end: 16px; border-block-end: 3px solid var(--sf-ink); inline-size: 100%; }
.au--values .au__heading { font-size: clamp(22px, 2.2vw, 30px); }
.au__values { counter-reset: au; display: flex; flex-direction: column; margin: 0; padding: 0; list-style: none; }
.au__value { counter-increment: au; display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 6px 16px; align-items: baseline; padding-block: clamp(18px, 2.2vw, 28px); border-block-end: 1px solid ${LINE}; }
.au__num::before { content: counter(au, decimal-leading-zero); font-size: 14px; font-weight: 600; color: var(--sf-muted); }
.au__value-title { font-size: clamp(24px, 3vw, 44px); line-height: 1.15; }
.au__value .au__item-text { grid-column: 2; color: var(--sf-muted); max-inline-size: 34em; }
/* Cards */
.au__cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(12px, 1.6vw, 20px); margin: 0; padding: 0; list-style: none; }
.au__card { display: flex; flex-direction: column; gap: 8px; min-inline-size: 0; }
.au__initial { display: grid; place-items: center; aspect-ratio: 1; margin-block-end: 8px; border-radius: ${RADIUS}; background: var(--sf-brand); color: var(--sf-brand-ink); font-family: var(--sf-font-heading); font-size: clamp(48px, 7vw, 96px); font-weight: 700; line-height: 1; }
.au__card:nth-child(3n + 2) .au__initial { background: ${SHELF}; color: var(--sf-ink); }
.au__card:nth-child(3n + 3) .au__initial { background: color-mix(in srgb, var(--sf-accent, var(--sf-brand)) 24%, var(--sf-paper, #fff)); color: var(--sf-ink); }
.au__card-title { font-size: clamp(17px, 1.5vw, 21px); }
.au__card .au__item-text { font-size: 15px; color: var(--sf-muted); }
/* Quote */
.au__panel { position: relative; display: flex; flex-direction: column; gap: clamp(20px, 3vw, 36px); margin: 0; padding: clamp(28px, 5vw, 72px); border-radius: calc(var(--sf-radius, 8px) + 18px); background: var(--sf-brand); color: var(--sf-brand-ink); }
.au__quote-mark { font-family: var(--sf-font-heading); font-size: clamp(80px, 10vw, 140px); line-height: 0.6; opacity: 0.4; }
.au__quote { display: flex; flex-direction: column; gap: 0.6em; margin: 0; font-family: var(--sf-font-heading); font-size: clamp(22px, 3vw, 40px); font-weight: 600; line-height: 1.45; max-inline-size: 26em; }
.au__by { display: flex; align-items: center; gap: 12px; }
.au__initial--by { inline-size: 48px; block-size: 48px; aspect-ratio: auto; margin: 0; border-radius: 50%; background: color-mix(in srgb, var(--sf-brand-ink) 18%, transparent); color: inherit; font-size: 20px; }
/* Scenes */
.au__scene { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; }
.au__caption { display: flex; flex-direction: column; align-items: flex-start; justify-content: flex-end; gap: 14px; padding: clamp(22px, 3vw, 36px); border-radius: ${RADIUS}; background: ${SHELF}; }
.au--scenes .au__media { aspect-ratio: 16 / 10; }
.au__photos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; margin: 0; padding: 0; list-style: none; }
.au__photo { overflow: hidden; aspect-ratio: 1; border-radius: ${RADIUS}; background: ${SHELF}; }
.au__photo img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.au__photo:last-child:nth-child(odd) { grid-column: 1 / -1; aspect-ratio: 2 / 1; }
@media (min-width: 900px) {
  .au--story.au--has-media .au__story { grid-template-columns: minmax(0, 5fr) minmax(0, 6fr); }
  .au__value { grid-template-columns: 56px minmax(0, 4fr) minmax(0, 6fr); }
  .au__value .au__item-text { grid-column: 3; }
  .au__cards { grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr)); }
  .au__scene { grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); }
  .au__photos { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .au__photo:last-child:nth-child(odd) { grid-column: auto; aspect-ratio: 1; }
}`;

const TEXT_SETTING = (id: string, ar: string, en: string) => ({ id, type: "text", label: bi(ar, en), default: bi("", "") });

export function about(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("من نحن", "About"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [
          ["story", "قصة وصورة", "Story and photo"], ["values", "قيم مرقمة", "Numbered values"], ["cards", "بطاقات بالحرف الأول", "Cards with a first letter"],
          ["quote", "كلمة من المتجر", "A note from the store"], ["scenes", "صور من العمل", "Photos of the work"],
        ]),
        TEXT_SETTING("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT_SETTING("heading", "العنوان", "Heading"),
        { id: "text", type: "textarea", label: bi("النص (كل سطر فقرة)", "Text (one paragraph per line)"), default: bi("", "") },
        { id: "quote", type: "textarea", label: bi("الكلمة (كلمة من المتجر)", "Note (a note from the store)"), default: bi("", "") },
        TEXT_SETTING("signature", "التوقيع (فارغ = اسم المتجر)", "Signature (empty = your store name)"),
        TEXT_SETTING("button", "نص الزر", "Button text"),
        { id: "link", type: "url", label: bi("رابط الزر", "Button link"), default: "/products" },
        { id: "image", type: "image_picker", label: bi("الصورة", "Image") },
        TEXT_SETTING("image_alt", "وصف الصورة", "Image description"),
      ],
      blocks: [
        { type: "item", name: bi("قيمة أو بطاقة", "Value or card"), settings: [TEXT_SETTING("title", "العنوان", "Title"), { id: "text", type: "textarea", label: bi("النص", "Text"), default: bi("", "") }] },
        { type: "photo", name: bi("صورة", "Photo"), settings: [{ id: "image", type: "image_picker", label: bi("الصورة", "Image") }, TEXT_SETTING("alt", "وصف الصورة", "Image description")] },
      ],
      max_blocks: 12,
    },
  };
}
