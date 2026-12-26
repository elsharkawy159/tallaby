/**
 * Ajenda's hero: the promise beside a weekly page on graph paper, filled in
 * with real text (`task` blocks, one per day from Sunday) and a yellow note.
 * No photo needed. With no task the page hides and the copy takes the row.
 * No script. No React here.
 */
import { textSetting as T } from "../../_digital";
import type { KitSection } from "../../kit/compose";
import { bi, tr } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";

const DAYS: [string, string][] = [["الأحد", "Sun"], ["الاثنين", "Mon"], ["الثلاثاء", "Tue"], ["الأربعاء", "Wed"], ["الخميس", "Thu"], ["الجمعة", "Fri"], ["السبت", "Sat"]];
const DAY = `{%- case i -%}${DAYS.map(([ar, en], i) => `{%- when ${i + 1} -%}${tr(ar, en)}`).join("")}{%- endcase -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n = 0 -%}{%- for b in section.blocks -%}{%- if b.settings.text != blank -%}{%- assign n = n | plus: 1 -%}{%- endif -%}{%- endfor -%}
<section class="jh{% if n == 0 %} jh--solo{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}">
<div class="jh__in">
<div class="jh__copy">
<h1 class="jh__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>
{%- if s.line != blank -%}<p class="jh__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="button jh__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}
</div>
{%- if n > 0 -%}<div class="jh__desk"><div class="jh__page">
{%- if s.page_title != blank -%}<p class="jh__head" data-setting="page_title">{{ s.page_title }}</p>{%- endif -%}
<ul class="jh__days">{%- assign i = 0 -%}{%- for b in section.blocks -%}{%- if b.settings.text != blank -%}{%- assign i = i | plus: 1 -%}<li><b>${DAY}</b><span data-setting="{{ b.id }}.text">{{ b.settings.text }}</span><i class="jh__box{% if i <= 2 %} jh__box--done{% endif %}" aria-hidden="true"></i></li>{%- endif -%}{%- endfor -%}</ul>
</div>
{%- if s.note != blank -%}<p class="jh__note" data-setting="note">{{ s.note }}</p>{%- endif -%}
</div>{%- endif -%}
</div>
</section>`;

const GRID = "color-mix(in srgb, var(--sf-brand) 13%, transparent)";

const CSS = `${BASE_CSS}
.jh { box-sizing: border-box; overflow: hidden; background: linear-gradient(${GRID} 1px, transparent 1px) 0 0 / 28px 28px, linear-gradient(90deg, ${GRID} 1px, transparent 1px) 0 0 / 28px 28px, var(--sf-paper, #fff); color: var(--sf-ink); }
.jh *, .jh *::before, .jh *::after { box-sizing: border-box; }
.jh__in { display: grid; gap: 40px; align-items: center; max-inline-size: var(--sf-max-width); margin-inline: auto; padding: clamp(36px, 5vw, 76px) clamp(20px, 4vw, 64px) clamp(56px, 6vw, 92px); }
.jh__copy { display: flex; flex-direction: column; align-items: flex-start; gap: 20px; min-inline-size: 0; }
.jh__title { max-inline-size: 11em; color: var(--sf-brand); font-size: clamp(44px, 6vw, 92px); font-weight: 800; line-height: 1.2; }
.jh__line { max-inline-size: 32em; font-size: clamp(17px, 1.45vw, 21px); }
.jh__btn { min-block-size: 54px; padding-inline: 32px; font-size: 18px; }
.jh__btn:hover { filter: brightness(1.1); }
.jh__desk { position: relative; min-inline-size: 0; }
.jh__page { padding: clamp(30px, 3vw, 44px) clamp(18px, 2.6vw, 40px) 74px; border-radius: 6px; background: #fff; box-shadow: 0 0 0 1px color-mix(in srgb, var(--sf-ink) 10%, transparent), 0 20px 50px rgb(16 40 80 / 0.16); }
.jh__page::before { content: ""; position: absolute; inset-block-start: -9px; inset-inline: 40px; block-size: 22px; background: radial-gradient(circle at 50% 50%, var(--sf-ink) 0 7px, transparent 7.6px) 0 0 / 44px 22px round no-repeat; }
.jh__head { padding-block-end: 10px; border-block-end: 3px solid var(--sf-brand); font-family: var(--sf-font-heading); font-size: clamp(24px, 2.2vw, 32px); font-weight: 700; line-height: 1.4; }
.jh__days { margin: 0; padding: 0; list-style: none; }
.jh__days li { display: grid; grid-template-columns: 5.2em minmax(0, 1fr) auto; align-items: center; gap: 12px; min-block-size: 50px; border-block-end: 1px solid color-mix(in srgb, var(--sf-brand) 26%, #fff); }
.jh__days b { color: var(--sf-brand); }
.jh__box { position: relative; inline-size: 20px; aspect-ratio: 1; border: 2px solid var(--sf-brand); border-radius: 5px; }
.jh__box--done { background: linear-gradient(#fff, #fff) center / 10px 3px no-repeat, var(--sf-brand); }
.jh__note { position: absolute; inset-block-end: -26px; inset-inline-end: -6px; max-inline-size: 13em; padding: 16px; background: var(--sf-sun, #ffdc63); color: #1b2733; font-family: var(--sf-font-heading); font-size: 19px; font-weight: 600; line-height: 1.4; box-shadow: 0 10px 22px rgb(0 0 0 / 0.14); transform: rotate(-4deg); }
@media (min-width: 900px) {
  .jh:not(.jh--solo) .jh__in { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: clamp(40px, 6vw, 100px); }
  .jh__note { inset-inline-end: -30px; }
}`;

export function weekHero(): KitSection {
  return {
    style: false,
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("هيرو صفحة الأسبوع", "Hero, weekly page"),
      settings: [
        T("heading", "العنوان", "Heading", ["نظّم أسبوعك على الورق", "Your week, on paper"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تصفّح الملفات", "Browse the files"]),
        { id: "link", type: "url", label: bi("رابط الزر", "Button link"), default: "/products" },
        T("page_title", "عنوان الصفحة المرسومة", "Heading of the drawn page"),
        T("note", "الورقة الملوّنة", "Coloured note"),
      ],
      blocks: [{ type: "task", name: bi("مهمة يوم", "A day's task"), settings: [T("text", "المهمة", "Task")] }],
      max_blocks: 7,
    },
  };
}
