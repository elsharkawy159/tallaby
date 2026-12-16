/**
 * Blog posts: the store's own published posts (an `article_list` setting,
 * newest first), under an optional heading with an "all articles" link. With
 * no post the section draws nothing, so a heading never stands alone. A post
 * with no cover gets a tinted frame with its first letter, never an empty
 * `<img>`. Each post is one link (its title, stretched over the card).
 *
 * - `layout`: `cards` (cover, date, title, excerpt), `tiles` (tall covers, the
 *   title on a paper plate inside the photo), `rail` (tall covers, the plate
 *   overlapping the cover's bottom edge), `list` (ruled rows: date, title,
 *   arrow; no covers), `lead` (the newest post large, the next ones as rows
 *   with a thumbnail), `bento` (the newest in a large tile, two smaller tiles
 *   and a brand tile with `panel_heading` and the button), `feature` (the
 *   newest post in one wide tinted panel with a read button) or `headline`
 *   (the newest post as a very large title beside a slim cover).
 * - `columns` (2–4): cards, tiles and rail on large screens. `tone`: `page` or
 *   `shelf`. `align`: the heading `start` or `center`. `show_date`,
 *   `show_excerpt`: the post's date and summary.
 * - `link` blocks: topic links over the posts (a tag page, a category).
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";

const ARROW = `<svg class="bp__arrow" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>`;

/** The cover of `article`, or a tinted frame with the title's first letter. */
const COVER = (sizes: string) =>
  `<span class="bp__cover">{%- if article.image -%}<img src="{{ article.image | image_url }}" alt="{{ article.image.alt }}" loading="lazy" decoding="async" sizes="${sizes}">{%- else -%}<span class="bp__letter" aria-hidden="true">{{ article.title | slice: 0 }}</span>{%- endif -%}</span>`;

const DATE = `{%- if s.show_date and article.date != blank -%}<time class="bp__date" datetime="{{ article.published_at }}">{{ article.date }}</time>{%- endif -%}`;
const EXCERPT = `{%- if s.show_excerpt and article.excerpt != blank -%}<p class="bp__excerpt">{{ article.excerpt }}</p>{%- endif -%}`;
const TITLE = (cls: string) => `<h3 class="${cls}"><a class="bp__link" href="{{ article.url }}">{{ article.title }}</a></h3>`;
const READ = `{%- if s.read != blank -%}<span class="bp__read" data-setting="read">{{ s.read }}${ARROW}</span>{%- endif -%}`;

/** A post card: cards, tiles, rail, bento and the lead post. */
const CARD = (sizes: string, extra = "") =>
  `<article class="bp__card${extra}">${COVER(sizes)}<div class="bp__body">${DATE}${TITLE("bp__title")}${EXCERPT}</div></article>`;

/** A ruled row with a small thumbnail (lead) or none (list). */
const ROW = (thumb: boolean) =>
  `<article class="bp__row">${thumb ? COVER("96px") : ""}<div class="bp__body">${DATE}${TITLE("bp__title")}</div>${thumb ? "" : ARROW}</article>`;

/** The newest post on its own: feature and headline. */
const SINGLE = `{%- for article in s.posts limit: 1 -%}<article class="bp__single">${COVER("(min-width: 900px) 40vw, 100vw")}<div class="bp__body">
{%- if s.layout == "feature" and s.eyebrow != blank -%}<p class="bp__badge" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
${DATE}${TITLE("bp__title bp__title--big")}${EXCERPT}${READ}</div></article>{%- endfor -%}`;

const HEAD_TEXT = `{%- if s.eyebrow != blank -%}<p class="bp__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="bp__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="bp__intro" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}`;

const ALL = `<a class="bp__all" href="{{ s.link }}" data-setting="button">{{ s.button }}${ARROW}</a>`;

const TOPICS = `{%- if has_topics -%}<nav class="bp__topics" aria-label="${tr("مواضيع المدونة", "Blog topics")}">{%- for b in section.blocks -%}{%- if b.type == "link" and b.settings.label != blank and b.settings.url != blank -%}<a class="bp__topic" href="{{ b.settings.url }}" data-setting="{{ b.id }}.label">{{ b.settings.label }}</a>{%- endif -%}{%- endfor -%}</nav>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n = s.posts | size -%}
{%- if n > 0 -%}
{%- assign single = false -%}{%- if s.layout == "feature" or s.layout == "headline" -%}{%- assign single = true -%}{%- endif -%}
{%- assign has_all = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_all = true -%}{%- endif -%}
{%- assign head_all = has_all -%}{%- if s.layout == "bento" -%}{%- assign head_all = false -%}{%- endif -%}
{%- assign has_head = false -%}{%- if s.heading != blank or s.line != blank or head_all -%}{%- assign has_head = true -%}{%- elsif s.eyebrow != blank and s.layout != "feature" -%}{%- assign has_head = true -%}{%- endif -%}
{%- assign has_topics = false -%}{%- for b in section.blocks -%}{%- if b.type == "link" and b.settings.label != blank and b.settings.url != blank -%}{%- assign has_topics = true -%}{%- endif -%}{%- endfor -%}
<section class="bp bp--{{ s.layout }} bp--c{{ s.columns }} bp--tone-{{ s.tone }} bp--align-{{ s.align }}" dir="{{ shop.dir }}" aria-label="${tr("المدونة", "Blog")}">
<div class="wrap bp__wrap">
{%- if has_head -%}<header class="bp__head"><div class="bp__titles">{%- if s.layout == "feature" -%}{%- if s.heading != blank -%}<h2 class="bp__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}{%- if s.line != blank -%}<p class="bp__intro" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}{%- else -%}${HEAD_TEXT}{%- endif -%}</div>{%- if head_all -%}${ALL}{%- endif -%}</header>{%- endif -%}
${TOPICS}
{%- if single -%}${SINGLE}
{%- elsif s.layout == "list" -%}<ol class="bp__rows" role="list">{%- for article in s.posts -%}<li>${ROW(false)}</li>{%- endfor -%}</ol>
{%- elsif s.layout == "lead" -%}<ul class="bp__list" role="list" style="--bp-rest: {{ n | minus: 1 | at_least: 1 }}">{%- for article in s.posts -%}{%- if forloop.first -%}<li class="bp__item bp__item--lead">${CARD("(min-width: 900px) 55vw, 100vw")}</li>{%- else -%}<li class="bp__item bp__item--row">${ROW(true)}</li>{%- endif -%}{%- endfor -%}</ul>
{%- elsif s.layout == "bento" -%}<ul class="bp__list" role="list">{%- for article in s.posts limit: 3 -%}<li class="bp__item{% if forloop.first %} bp__item--lead{% endif %}">${CARD("(min-width: 900px) 45vw, 100vw")}</li>{%- endfor -%}
{%- if s.panel_heading != blank or has_all -%}<li class="bp__panel"${MO.item}>{%- if s.panel_heading != blank -%}<h3 class="bp__panel-title" data-setting="panel_heading">{{ s.panel_heading }}</h3>{%- endif -%}{%- if has_all -%}<a class="button bp__panel-btn" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}</li>{%- endif -%}</ul>
{%- else -%}<ul class="bp__list" role="list">{%- for article in s.posts -%}<li class="bp__item"${MO.item}>${CARD("(min-width: 1024px) 30vw, (min-width: 700px) 45vw, 50vw")}</li>{%- endfor -%}</ul>
{%- endif -%}
</div>
</section>
{%- endif -%}`;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const PAPER = "var(--sf-paper, #fff)";
const LINE = "color-mix(in srgb, var(--sf-ink) 12%, transparent)";
const RADIUS = "calc(var(--sf-radius, 8px) + 8px)";

const CSS = `${BASE_CSS}
.bp { --bp-bg: ${PAPER}; --bp-card: ${SHELF}; --bp-line: ${LINE}; box-sizing: border-box; background: var(--bp-bg); color: var(--sf-ink); }
.bp *, .bp *::before, .bp *::after { box-sizing: border-box; }
.bp--tone-shelf { --bp-bg: ${SHELF}; --bp-card: ${PAPER}; }
.bp__wrap { display: grid; gap: clamp(22px, 3vw, 40px); }
.bp__head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px 24px; }
.bp__titles { display: flex; flex-direction: column; gap: 8px; max-inline-size: 44rem; }
.bp--align-center .bp__head { flex-direction: column; align-items: center; text-align: center; }
.bp--align-center .bp__titles { align-items: center; }
.bp__eyebrow { font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.bp__intro { color: var(--sf-muted); max-inline-size: 36em; }
.bp__all { display: inline-flex; align-items: center; gap: 8px; min-block-size: 44px; font-weight: 600; text-decoration: none; }
.bp__all:hover { color: var(--sf-brand); }
.bp__arrow { flex: none; transition: transform 0.2s ease; }
.bp[dir="rtl"] .bp__arrow { transform: scaleX(-1); }
/* Topics */
.bp__topics { display: flex; flex-wrap: wrap; gap: 8px; }
.bp--align-center .bp__topics { justify-content: center; }
.bp__topic { display: inline-flex; align-items: center; min-block-size: 40px; padding-inline: 16px; border: 1px solid var(--bp-line); border-radius: 999px; font-size: 14px; font-weight: 600; text-decoration: none; }
.bp__topic:first-child { background: var(--sf-ink); border-color: var(--sf-ink); color: ${PAPER}; }
.bp__topic:hover { border-color: var(--sf-ink); }
/* A post: one link stretched over the card */
.bp__list, .bp__rows { display: grid; margin: 0; padding: 0; list-style: none; }
.bp__list { grid-template-columns: minmax(0, 1fr); gap: clamp(24px, 3vw, 36px) clamp(14px, 2vw, 28px); }
.bp__card, .bp__row, .bp__single { position: relative; min-inline-size: 0; }
.bp__card { display: flex; flex-direction: column; gap: 14px; }
.bp__body { display: flex; flex-direction: column; gap: 6px; min-inline-size: 0; }
.bp__link { text-decoration: none; }
.bp__link::after { content: ""; position: absolute; inset: 0; z-index: 1; }
.bp__link:focus-visible { outline: none; }
.bp__card:focus-within, .bp__row:focus-within, .bp__single:focus-within { outline: 3px solid var(--sf-ink); outline-offset: 4px; border-radius: ${RADIUS}; }
.bp__title { font-size: clamp(17px, 1.4vw, 20px); line-height: 1.4; }
.bp__card:hover .bp__title, .bp__row:hover .bp__title, .bp__single:hover .bp__title { text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.2em; }
.bp__date { font-size: 13px; font-weight: 600; color: var(--sf-brand); }
.bp__excerpt { font-size: 15px; color: var(--sf-muted); display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.bp__cover { position: relative; display: block; overflow: hidden; aspect-ratio: 16 / 10; border-radius: ${RADIUS}; background: var(--bp-card); }
.bp__cover img { inline-size: 100%; block-size: 100%; object-fit: cover; transition: transform 0.5s ease; }
.bp__card:hover .bp__cover img, .bp__single:hover .bp__cover img { transform: scale(1.03); }
.bp__letter { position: absolute; inset: 0; display: grid; place-items: center; font-family: var(--sf-font-heading); font-size: clamp(40px, 6vw, 88px); font-weight: 700; color: color-mix(in srgb, var(--sf-brand) 45%, transparent); background: color-mix(in srgb, var(--sf-brand) 8%, var(--bp-card)); }
/* Tiles: tall covers, the title on a plate inside the photo */
.bp--tiles .bp__list, .bp--rail .bp__list { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.bp--tiles .bp__card { display: block; overflow: hidden; border-radius: calc(var(--sf-radius, 8px) + 12px); }
.bp--tiles .bp__cover, .bp--rail .bp__cover { aspect-ratio: 3 / 4; }
.bp--tiles .bp__cover { border-radius: 0; }
.bp--tiles .bp__body { position: absolute; inset-inline: 10px; inset-block-end: 10px; padding: 12px 14px; border-radius: calc(var(--sf-radius, 8px) + 4px); background: ${PAPER}; }
.bp--tiles .bp__excerpt, .bp--rail .bp__excerpt { display: none; }
.bp--tiles .bp__title, .bp--rail .bp__title { font-size: clamp(15px, 1.2vw, 18px); }
/* Rail: the plate overlaps the cover's edge */
.bp--rail .bp__card { gap: 0; }
.bp--rail .bp__body { position: relative; margin-block-start: -44px; margin-inline: 8px; padding: 14px 16px; border-radius: calc(var(--sf-radius, 8px) + 6px); background: ${PAPER}; box-shadow: 0 8px 24px color-mix(in srgb, var(--sf-ink) 10%, transparent); }
/* List: ruled rows, no covers */
.bp__rows { border-block: 1px solid var(--bp-line); }
.bp__rows > li + li { border-block-start: 1px solid var(--bp-line); }
.bp--list .bp__row { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 6px 20px; padding-block: clamp(16px, 2vw, 24px); }
.bp--list .bp__body { gap: 4px; }
.bp--list .bp__title { font-size: clamp(18px, 1.8vw, 26px); }
.bp--list .bp__date { color: var(--sf-muted); font-weight: 500; }
.bp--list .bp__arrow { color: var(--sf-brand); }
.bp--list .bp__row:hover .bp__arrow { transform: translateX(4px); }
.bp--list[dir="rtl"] .bp__row:hover .bp__arrow { transform: scaleX(-1) translateX(4px); }
/* Lead: the newest post large, the next ones as rows */
.bp--lead .bp__item--lead .bp__title { font-size: clamp(22px, 2.4vw, 34px); }
.bp--lead .bp__item--lead .bp__cover { aspect-ratio: 4 / 3; }
.bp__item--row .bp__row { display: grid; grid-template-columns: 88px minmax(0, 1fr); align-items: center; gap: 14px; }
.bp__item--row .bp__cover { aspect-ratio: 1; border-radius: calc(var(--sf-radius, 8px) + 4px); }
.bp__item--row .bp__letter { font-size: 32px; }
.bp__item--row .bp__title { font-size: 16px; }
.bp--lead .bp__item--row + .bp__item--row { padding-block-start: 18px; border-block-start: 1px solid var(--bp-line); }
/* Bento: tiles and a brand tile */
.bp--bento .bp__list { gap: 12px; }
.bp--bento .bp__card { block-size: 100%; padding: 12px 12px 20px; border-radius: calc(var(--sf-radius, 8px) + 12px); background: var(--bp-card); }
.bp--bento .bp__body { padding-inline: 6px; }
.bp--bento .bp__item--lead .bp__title { font-size: clamp(22px, 2.2vw, 32px); }
.bp--bento .bp__excerpt { display: none; }
.bp__panel { display: flex; flex-direction: column; align-items: flex-start; justify-content: flex-end; gap: 16px; min-block-size: 200px; padding: clamp(22px, 2.8vw, 34px); border-radius: calc(var(--sf-radius, 8px) + 12px); background: var(--sf-brand); color: var(--sf-brand-ink); }
.bp__panel-title { color: inherit; font-size: clamp(22px, 2.2vw, 32px); }
.bp__panel-btn { background: ${PAPER}; color: var(--sf-ink); }
/* Feature and headline: the newest post on its own */
.bp__single { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(18px, 3vw, 40px); align-items: center; }
.bp__single .bp__body { gap: 12px; align-items: flex-start; }
.bp__title--big { font-size: clamp(26px, 3.2vw, 46px); line-height: 1.25; }
.bp__read { position: relative; z-index: 2; pointer-events: none; display: inline-flex; align-items: center; gap: 8px; margin-block-start: 6px; font-weight: 600; }
.bp--feature .bp__single { padding: clamp(18px, 3vw, 36px); border-radius: calc(var(--sf-radius, 8px) + 20px); background: var(--bp-card); }
.bp--feature .bp__read { min-block-size: 44px; padding-inline: 22px; border-radius: var(--sf-radius); background: var(--sf-brand); color: var(--sf-brand-ink); }
.bp--feature .bp__read .bp__arrow { display: none; }
.bp__badge { padding: 6px 12px; border-radius: 999px; background: ${PAPER}; color: var(--sf-brand); font-size: 13px; font-weight: 600; }
.bp--headline .bp__title--big { font-size: clamp(32px, 5vw, 72px); line-height: 1.1; }
.bp--headline .bp__excerpt { max-inline-size: 52ch; font-size: 17px; -webkit-line-clamp: 4; }
.bp--headline .bp__read { color: var(--sf-brand); }
.bp--headline .bp__cover { aspect-ratio: 3 / 4; border-radius: calc(var(--sf-radius, 8px) + 16px); }
@media (min-width: 700px) {
  .bp--cards .bp__list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .bp--list .bp__row { grid-template-columns: 9rem minmax(0, 1fr) auto; }
  .bp--list .bp__body { display: contents; }
  .bp--list .bp__date { grid-column: 1; }
  .bp--list .bp__title { grid-column: 2; }
  .bp--list .bp__body > .bp__title:first-child { grid-column: 1 / 3; }
  .bp--bento .bp__list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .bp--bento .bp__item--lead, .bp--bento .bp__panel { grid-column: 1 / -1; }
  .bp--rail .bp__list { gap: 20px; }
}
@media (min-width: 900px) {
  .bp--lead .bp__list { grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); align-items: start; column-gap: clamp(28px, 4vw, 56px); }
  .bp--lead .bp__item--lead { grid-row: 1 / span var(--bp-rest, 1); }
  .bp--lead .bp__item--row:nth-child(2) { padding-block-start: 0; border-block-start: 0; }
  .bp__single { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .bp--feature .bp__cover { order: 2; }
  .bp--headline .bp__single { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: clamp(32px, 5vw, 72px); }
  .bp--headline .bp__cover { order: 2; }
  .bp--bento .bp__list { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .bp--bento .bp__item--lead { grid-column: span 2; grid-row: span 2; }
  .bp--bento .bp__panel { grid-column: span 2; }
  .bp--bento .bp__item--lead .bp__cover { aspect-ratio: 4 / 3; }
}
@media (min-width: 1024px) {
  .bp--c3.bp--cards .bp__list, .bp--c3.bp--tiles .bp__list, .bp--c3.bp--rail .bp__list { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .bp--c4.bp--cards .bp__list, .bp--c4.bp--tiles .bp__list, .bp--c4.bp--rail .bp__list { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
@media (prefers-reduced-motion: reduce) {
  .bp__arrow, .bp__cover img { transition: none; }
  .bp__card:hover .bp__cover img, .bp__single:hover .bp__cover img { transform: none; }
}`;

const TEXT = (id: string, ar: string, en: string) => ({ id, type: "text", label: bi(ar, en), default: bi("", "") });

export function blogPosts(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("المدونة", "Blog"),
      settings: [
        { id: "posts", type: "article_list", label: bi("المقالات (أحدث مقالات المدونة)", "Posts (the newest blog posts)"), limit: 8, default: { source: "newest", limit: 3 } },
        choice("layout", ["الترتيب", "Layout"], [
          ["cards", "بطاقات", "Cards"], ["tiles", "صور طولية بعناوين", "Cover tiles"], ["rail", "صور طولية ولوحة تحتها", "Story rail"],
          ["list", "قائمة عناوين بدون صور", "Headline list"], ["lead", "مقال كبير وقائمة", "Lead and list"], ["bento", "مربعات بينتو", "Bento tiles"],
          ["feature", "أحدث مقال في لوحة", "Newest post in a panel"], ["headline", "أحدث مقال بعنوان كبير", "Newest post, big title"],
        ]),
        { id: "columns", type: "range", label: bi("عدد الأعمدة على الشاشة الكبيرة", "Columns on large screens"), min: 2, max: 4, step: 1, default: 3 },
        choice("tone", ["الخلفية", "Background"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"]]),
        choice("align", ["مكان العنوان", "Heading position"], [["start", "في البداية", "Start"], ["center", "في المنتصف", "Centre"]]),
        { id: "show_date", type: "checkbox", label: bi("تاريخ المقال", "Post date"), default: true },
        { id: "show_excerpt", type: "checkbox", label: bi("ملخص المقال", "Post summary"), default: true },
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading"),
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        TEXT("button", "نص رابط كل المقالات", "All articles link text"),
        { id: "link", type: "url", label: bi("رابط كل المقالات", "All articles link"), default: "/blog" },
        TEXT("read", "نص زر القراءة (أحدث مقال)", "Read button text (newest post)"),
        TEXT("panel_heading", "عنوان المربع الملون (بينتو)", "Brand tile heading (bento)"),
      ],
      blocks: [
        {
          type: "link", name: bi("رابط موضوع", "Topic link"),
          settings: [
            { id: "label", type: "text", label: bi("النص", "Text"), default: bi("", "") },
            { id: "url", type: "url", label: bi("الرابط (مثل صفحة وسم في المدونة)", "Link (such as a blog tag page)") },
          ],
        },
      ],
      max_blocks: 6,
    },
  };
}
