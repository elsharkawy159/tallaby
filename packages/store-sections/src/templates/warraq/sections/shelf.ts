/**
 * The shelf (Warraq's signature section): the store's products as book spines
 * standing on a shelf, each titled along its spine and linking to its page.
 * Spine heights, widths and colours repeat in a fixed pattern of the theme's
 * own colours. On a phone the shelf scrolls sideways inside itself. No
 * products draws nothing. No script. No React here.
 */
import { textSetting as T } from "../../_digital";
import type { KitSection } from "../../kit/compose";
import { bi } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";

const MARKUP = `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="ws" dir="{{ shop.dir }}">
<div class="wrap ws__wrap">
{%- if s.heading != blank or s.line != blank -%}<div class="ws__head">
{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="ws__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>{%- endif -%}
<div class="ws__shelf"><ul class="ws__books">
{%- for p in s.items -%}<li><a class="ws__spine" href="{{ p.url }}"><span>{{ p.title }}</span></a></li>{%- endfor -%}
</ul></div>
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.ws { background: var(--sf-ink); color: var(--sf-paper, #fff); }
.ws h2 { color: inherit; }
.ws__wrap { display: flex; flex-direction: column; gap: clamp(28px, 4vw, 56px); padding-block: clamp(48px, 6vw, 96px); }
.ws__head { display: flex; flex-direction: column; gap: 10px; }
.ws__line { font-size: 18px; color: color-mix(in srgb, var(--sf-paper, #fff) 82%, var(--sf-ink)); }
.ws__shelf { overflow-x: auto; border-block-end: 14px solid color-mix(in srgb, var(--sf-paper, #fff) 26%, var(--sf-ink)); }
.ws__books { display: flex; align-items: flex-end; gap: 4px; min-block-size: 400px; margin: 0; padding: 12px 0 0; list-style: none; }
.ws__books li { flex: 1 0 58px; max-inline-size: 130px; }
.ws__spine { --bg: var(--sf-shelf); --fg: var(--sf-ink); display: flex; align-items: center; justify-content: center; inline-size: 100%; block-size: 340px; padding-block: 34px; background: linear-gradient(90deg, rgb(0 0 0 / 0.18), transparent 16% 84%, rgb(0 0 0 / 0.14)), linear-gradient(var(--fg), var(--fg)) 0 16px / 100% 3px no-repeat, linear-gradient(var(--fg), var(--fg)) 0 calc(100% - 16px) / 100% 3px no-repeat, var(--bg); color: var(--fg); text-decoration: none; transition: transform 0.3s ease; }
.ws__spine span { writing-mode: vertical-rl; max-block-size: 100%; overflow: hidden; font-family: var(--sf-font-heading); font-size: 20px; font-weight: 700; line-height: 1.6; white-space: nowrap; text-overflow: ellipsis; }
.ws__spine:hover, .ws__spine:focus-visible { transform: translateY(-10px); }
.ws a:focus-visible { outline-color: var(--sf-paper, #fff); outline-offset: -5px; }
.ws li:nth-child(5n + 2) .ws__spine { --bg: var(--sf-sun); --fg: #fff; block-size: 372px; }
.ws li:nth-child(5n + 3) .ws__spine { --bg: #fff; block-size: 312px; }
.ws li:nth-child(5n + 4) .ws__spine { --bg: color-mix(in srgb, var(--sf-ink) 70%, #fff); --fg: #fff; block-size: 356px; }
.ws li:nth-child(5n) .ws__spine { --bg: color-mix(in srgb, var(--sf-sun) 26%, #fff); block-size: 328px; }
.ws li:nth-child(3n) { flex-basis: 74px; }
@media (prefers-reduced-motion: reduce) { .ws__spine { transition: none; } }`;

export function shelf(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("رف كتب", "Book shelf"),
      settings: [
        T("heading", "العنوان", "Heading"),
        T("line", "سطر تحت العنوان", "Line under the heading"),
        { id: "items", type: "product_list", label: bi("الكتب", "Books"), limit: 12, default: { source: "newest", limit: 12 } },
      ],
    },
  };
}
