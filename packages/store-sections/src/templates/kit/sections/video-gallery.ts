/**
 * Video gallery: several videos, one `video` block each (F-146f). Players are
 * the renderer's own store elements. As the element, a video with no link
 * draws nothing on the storefront (the editor canvas, `request.design_mode`,
 * shows its "add a link" still); with none left the section draws nothing.
 *
 * - `layout`: `grid` (16:9 players with their titles), `reels` (9:16
 *   players with a caption; a sideways row on phones while `rail_phone`) or
 *   `playlist` (the `video_playlist` element: one player and the list, at
 *   `list` = `end`, `start` or `below`).
 * - `columns` (2–6; tablet at most 3), `tone` (`page`, `shelf`, `dark`),
 *   `align`; the heading row's `button`/`link` (empty by default).
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";
import { SHELF_BG } from "../snippets/product-parts";
import { VIDEO_ACCEPT } from "./video-feature";

const RADIUS = "max(14px, calc(var(--sf-radius, 8px) * 1.6))";
const cols = (n: number) => `grid-template-columns: repeat(${n}, minmax(0, 1fr));`;

const DRAWN = `{%- assign d = false -%}{%- if b.type == "video" -%}{%- if b.settings.url != blank or request.design_mode -%}{%- assign d = true -%}{%- endif -%}{%- endif -%}`;

const PLAYER = `<div class="vg__player" data-setting="{{ b.id }}.poster">{%- if t.poster != blank -%}{% store_element 'video', url: t.url, title: t.title, poster: t.poster, thumbnail: 'custom' %}{%- else -%}{% store_element 'video', url: t.url, title: t.title %}{%- endif -%}</div>`;

const ITEM = `{%- assign t = b.settings -%}<li class="vg__item"${MO.item}>${PLAYER}
{%- if t.title != blank or t.duration != blank -%}<div class="vg__meta">{%- if t.title != blank -%}<h3 class="vg__title" data-setting="{{ b.id }}.title">{{ t.title }}</h3>{%- endif -%}{%- if t.duration != blank -%}<span class="vg__dur" dir="ltr" data-setting="{{ b.id }}.duration">{{ t.duration }}</span>{%- endif -%}</div>{%- endif -%}
</li>`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n = 0 -%}{%- for b in section.blocks -%}${DRAWN}{%- if d -%}{%- assign n = n | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- if n > 0 -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
<section class="vg vg--{{ s.layout }} vg--cols-{{ s.columns }} vg--tone-{{ s.tone }} vg--align-{{ s.align }}{% if s.rail_phone %} vg--rail{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("فيديوهات", "Videos")}">
<div class="wrap vg__wrap">
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank or has_btn -%}<header class="vg__head"><div class="vg__intro">
{%- if s.eyebrow != blank -%}<p class="vg__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="vg__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="vg__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>{%- if has_btn -%}<a class="link vg__all" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}</header>{%- endif -%}
{%- if s.layout == "playlist" -%}<div class="vg__playlist">{% store_element 'video_playlist', videos: section.blocks, list: s.list %}</div>
{%- else -%}<ul class="vg__list">{%- for b in section.blocks -%}${DRAWN}{%- if d -%}${ITEM}{%- endif -%}{%- endfor -%}</ul>{%- endif -%}
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.vg { box-sizing: border-box; --vg-ink: var(--sf-ink); --vg-muted: var(--sf-muted); background: var(--sf-paper, #fff); color: var(--vg-ink); }
.vg *, .vg *::before, .vg *::after { box-sizing: border-box; }
.vg--tone-shelf { background: ${SHELF_BG}; }
.vg--tone-dark { --vg-ink: #fff; --vg-muted: rgb(255 255 255 / 0.74); background: #14110d; }
.vg--tone-dark a:focus-visible { outline-color: #fff; }
.vg__wrap { display: grid; gap: clamp(20px, 3vw, 36px); }
.vg__head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px 24px; }
.vg__intro { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; max-inline-size: 44rem; }
.vg--align-center .vg__head { flex-direction: column; align-items: center; text-align: center; }
.vg--align-center .vg__intro { align-items: center; }
.vg__eyebrow { font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.vg--tone-dark .vg__eyebrow { color: color-mix(in srgb, var(--sf-brand) 45%, #fff); }
.vg__heading, .vg__title { color: var(--vg-ink); }
.vg__line { max-inline-size: 36em; color: var(--vg-muted); }
.vg__all { font-weight: 600; transition: color 0.2s ease; }
.vg__all:hover { color: var(--sf-brand); }
.vg__list { display: grid; ${cols(1)} gap: clamp(20px, 2.4vw, 28px) clamp(12px, 1.6vw, 20px); margin: 0; padding: 0; list-style: none; }
.vg__item { display: flex; flex-direction: column; gap: 10px; min-inline-size: 0; }
.vg__player { position: relative; overflow: hidden; aspect-ratio: 16 / 9; border-radius: ${RADIUS}; background: #000; }
.vg__player > * { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; }
.vg--reels .vg__player { aspect-ratio: 9 / 16; }
.vg__meta { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.vg__title { font-size: clamp(16px, 1.3vw, 19px); }
.vg--reels .vg__title { font-size: 15px; }
.vg__dur { flex: 0 0 auto; font-size: 13px; font-weight: 600; color: var(--vg-muted); font-variant-numeric: tabular-nums; }
.vg--reels .vg__list { ${cols(2)} }
@media (max-width: 699px) {
  .vg--rail.vg--reels .vg__list { display: flex; gap: 12px; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; overscroll-behavior-x: contain; margin-inline: calc(-1 * clamp(20px, 4vw, 64px)); padding-inline: clamp(20px, 4vw, 64px); scroll-padding-inline: clamp(20px, 4vw, 64px); }
  .vg--rail.vg--reels .vg__item { flex: 0 0 clamp(150px, 58vw, 240px); scroll-snap-align: start; }
}
.vg__list::-webkit-scrollbar { display: none; }
@media (min-width: 700px) { .vg__list, .vg--reels .vg__list { ${cols(3)} } .vg--cols-2 .vg__list { ${cols(2)} } }
@media (min-width: 1024px) { ${[4, 5, 6].map((n) => `.vg--cols-${n} .vg__list { ${cols(n)} }`).join(" ")} }
.vg__playlist { min-inline-size: 0; }
@media (prefers-reduced-motion: reduce) { .vg__all { transition: none; } }`;

export function videoGallery(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("فيديوهات", "Videos"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [["grid", "شبكة فيديوهات", "Video grid"], ["reels", "فيديوهات طولية (ريلز)", "Tall videos (Reels)"], ["playlist", "مشغل وقائمة", "Player and list"]]),
        { id: "columns", type: "range", label: bi("الأعمدة (على الكمبيوتر)", "Columns (computer)"), min: 2, max: 6, step: 1, default: 3 },
        { id: "rail_phone", type: "checkbox", label: bi("الفيديوهات الطولية تتحرك للجنب على الهاتف", "Tall videos swipe sideways on phones"), default: true },
        choice("list", ["مكان القائمة (مشغل وقائمة)", "List position (player and list)"], [["end", "في النهاية", "At the end"], ["start", "في البداية", "At the start"], ["below", "تحت المشغل", "Under the player"]]),
        choice("tone", ["الخلفية", "Background"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"], ["dark", "غامق", "Dark"]]),
        choice("align", ["محاذاة العنوان", "Heading alignment"], [["start", "في البداية", "Start"], ["center", "في المنتصف", "Centre"]]),
        { id: "eyebrow", type: "text", label: bi("سطر صغير فوق العنوان", "Small line above the heading"), default: bi("", "") },
        { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("فيديوهات", "Videos") },
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        { id: "button", type: "text", label: bi("نص الرابط", "Link text"), default: bi("", "") },
        { id: "link", type: "url", label: bi("الرابط (مثل قناة المتجر)", "Link (like the store's channel)") },
      ],
      blocks: [
        {
          type: "video", name: bi("فيديو", "Video"),
          settings: [
            { id: "url", type: "video_url", label: bi("الرابط (يوتيوب أو تيك توك أو ريلز أو ملف)", "Link (YouTube, TikTok, Reels or a file)"), accept: VIDEO_ACCEPT },
            { id: "title", type: "text", label: bi("العنوان", "Title"), default: bi("", "") },
            { id: "duration", type: "text", label: bi("المدة (مثل 1:30)", "Length (like 1:30)"), default: bi("", "") },
            { id: "poster", type: "image_picker", label: bi("صورة الغلاف", "Cover photo") },
          ],
        },
      ],
      max_blocks: 12,
    },
  };
}
