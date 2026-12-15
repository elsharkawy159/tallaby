/**
 * Tallaby Classic's policy text (Privacy, Terms) as a Liquid section: Classic's
 * one bespoke section (kit README "Bespoke sections"). The kit's `text-list`
 * draws a policy with a list of its parts beside it from 900px; Classic's
 * Privacy and Terms pages are one readable column (a muted "last updated"
 * line, then a heading and its paragraphs per part), so this section keeps
 * that look (spec 2026-12-13 §8: Classic is a faithful copy).
 *
 * Everything is a setting: the `updated` line (empty hides it) and one `part`
 * block per heading and text (one paragraph per line). A part with no title
 * and no text is skipped; with none left the section draws nothing.
 */
import type { KitSection } from "../../kit/compose";
import { bi, tr } from "../../kit/snippets/i18n";
import { paragraphs } from "../../kit/snippets/page-parts";
import { BASE_CSS } from "../../kit/styles/base";

const DRAWN = `{%- assign d = false -%}{%- if b.type == "part" -%}{%- if b.settings.title != blank or b.settings.text != blank -%}{%- assign d = true -%}{%- endif -%}{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n = 0 -%}{%- for b in section.blocks -%}${DRAWN}{%- if d -%}{%- assign n = n | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- if n > 0 -%}
<section class="cp" dir="{{ shop.dir }}" aria-label="${tr("النص", "Text")}">
<div class="wrap cp__wrap"><article class="cp__article">
{%- if s.updated != blank -%}<p class="cp__updated" data-setting="updated">{{ s.updated }}</p>{%- endif -%}
{%- for b in section.blocks -%}${DRAWN}{%- if d -%}{%- assign f = b.settings -%}<div class="cp__part" {{ b.attributes }}>
{%- if f.title != blank -%}<h2 class="cp__title" data-setting="{{ b.id }}.title">{{ f.title }}</h2>{%- endif -%}
{%- if f.text != blank -%}<div class="cp__text" data-setting="{{ b.id }}.text">${paragraphs("f.text", "cp")}</div>{%- endif -%}
</div>{%- endif -%}{%- endfor -%}
</article></div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.cp { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.cp *, .cp *::before, .cp *::after { box-sizing: border-box; }
.cp__wrap { padding-block-start: 28px; }
.cp__article { display: flex; flex-direction: column; gap: 10px; max-inline-size: 720px; }
.cp__updated { font-size: 14px; color: var(--sf-muted); }
.cp__part { display: flex; flex-direction: column; gap: 10px; margin-block-start: 18px; }
.cp__title { font-size: clamp(22px, 2vw, 26px); font-weight: 700; }
.cp__text { display: flex; flex-direction: column; gap: 10px; color: color-mix(in srgb, var(--sf-ink) 88%, transparent); }`;

const TEXT = (id: string, ar: string, en: string) => ({ id, type: "text", label: bi(ar, en), default: bi("", "") });

/** Classic's policy article: a "last updated" line, then a heading and its paragraphs per `part`. */
export function classicPolicy(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("نص سياسة", "Policy text"),
      settings: [TEXT("updated", "سطر آخر تحديث", "Last updated line")],
      blocks: [
        {
          type: "part",
          name: bi("جزء", "Part"),
          settings: [TEXT("title", "العنوان", "Heading"), { id: "text", type: "textarea", label: bi("النص (فقرة لكل سطر)", "Text (one paragraph per line)"), default: bi("", "") }],
        },
      ],
      max_blocks: 20,
    },
  };
}
