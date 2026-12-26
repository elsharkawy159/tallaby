/**
 * Naghma's hero: a dark stage with a very large heading, a sound wave across
 * the whole width in two colours, and the line and button under it. Text and
 * drawn bars only, no photo; nothing plays, so there is no play button.
 * No script. No React here.
 */
import { textSetting as T } from "../../_digital";
import type { KitSection } from "../../kit/compose";
import { bi, tr } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";
import { wave } from "./wave";

const MARKUP = `{%- assign s = section.settings -%}
<section class="nh" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}">
<div class="nh__top"><h1 class="nh__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h1></div>
<div class="nh__wave" aria-hidden="true">${wave(44, 1, "nh__part nh__part--on", 230)}${wave(76, 4, "nh__part nh__part--off", 230)}</div>
<div class="nh__foot">
{%- if s.line != blank -%}<p class="nh__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="button nh__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}
</div>
</section>`;

const CSS = `${BASE_CSS}
.nh { box-sizing: border-box; overflow: hidden; padding-block: clamp(36px, 5vw, 76px) clamp(40px, 5vw, 72px); background: var(--sf-ink); color: var(--sf-paper, #fff); }
.nh *, .nh *::before { box-sizing: border-box; }
.nh__top, .nh__foot { max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: clamp(20px, 4vw, 64px); }
.nh__title { max-inline-size: 11em; color: inherit; font-size: clamp(46px, 8vw, 128px); font-weight: 800; line-height: 1.16; }
.nh__wave { position: relative; display: flex; inline-size: 210%; margin-block: clamp(26px, 3vw, 44px); }
.nh__part { display: block; block-size: auto; min-inline-size: 0; }
.nh__part--on { flex: 44 1 0; color: var(--sf-sun); }
.nh__part--off { flex: 76 1 0; color: color-mix(in srgb, var(--sf-paper, #fff) 34%, var(--sf-ink)); }
.nh__wave::after { content: ""; position: absolute; inset-block: -10px; inset-inline-start: 36.67%; inline-size: 3px; background: var(--sf-paper, #fff); }
.nh__foot { display: flex; flex-direction: column; align-items: flex-start; gap: 22px; }
.nh__line { max-inline-size: 36em; font-size: clamp(17px, 1.5vw, 22px); color: color-mix(in srgb, var(--sf-paper, #fff) 86%, var(--sf-ink)); }
.nh__btn { flex: none; min-block-size: 56px; padding-inline: 36px; background: var(--sf-sun); color: #1b1016; font-size: 18px; }
.nh__btn:hover { background: color-mix(in srgb, var(--sf-sun) 82%, #fff); }
.nh a:focus-visible { outline-color: var(--sf-paper, #fff); }
@media (min-width: 700px) { .nh__wave { inline-size: 100%; } }
@media (min-width: 860px) { .nh__foot { flex-direction: row; align-items: center; justify-content: space-between; gap: 48px; } }`;

export function waveHero(): KitSection {
  return {
    style: false,
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("هيرو موجة الصوت", "Hero, sound wave"),
      settings: [
        T("heading", "العنوان", "Heading", ["ملفات صوتية لمشروعك", "Audio for your project"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تصفّح الأصوات", "Browse audio"]),
        { id: "link", type: "url", label: bi("رابط الزر", "Button link"), default: "/products" },
      ],
    },
  };
}
