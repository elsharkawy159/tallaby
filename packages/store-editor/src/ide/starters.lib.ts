/**
 * The examples a seller starts from when they replace the header, footer or
 * product card with code (ROADMAP F-119f). Each is a whole, working file that
 * reads the store's own data in the page's language and follows its theme
 * through the `--sf-*` variables; `starters.lib.test.ts` runs every one through
 * the server's checks, engine and cleaner.
 */
import { splitSectionFile } from "@workspace/store-sections/code-file";
import type { CodeProps } from "@workspace/lib/store-sites/blocks";
import { joinSectionFile, starterCodeProps } from "../code/code-file.lib";
import type { IdePart } from "./ide-adapter.types";

const HEADER = `<div class="top">
  <button class="top__icon top__menu" data-tl-action="toggle" data-tl-target="phone-menu" aria-label="{{ section.settings.menu_label }}">
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
  </button>

  <a class="top__brand" href="{{ routes.root_url }}">
    {% if shop.logo %}
      <img class="top__logo" src="{{ shop.logo | image_url }}" alt="{{ shop.name }}" loading="eager">
    {% else %}
      {{ shop.name }}
    {% endif %}
  </a>

  <nav class="top__links" aria-label="{{ section.settings.menu_label }}">
    {% for link in menu.links %}
      <a href="{{ link.url }}">{{ link.title }}</a>
    {% endfor %}
  </nav>

  <div class="top__tools">
    {% if section.settings.language_link %}
      <a class="top__language" href="{% if routes.root_url != '/' %}/{% elsif request.locale == 'ar' %}/en{% else %}/ar{% endif %}">
        {% if request.locale == 'ar' %}English{% else %}العربية{% endif %}
      </a>
    {% endif %}
    <a class="top__icon" href="{{ routes.cart_url }}" aria-label="{{ section.settings.cart_label }}">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8h12l-1 12H7L6 8Z"/><path d="M9 8a3 3 0 0 1 6 0"/></svg>
      <span class="top__count" data-tl-cart-count></span>
    </a>
  </div>

  <nav class="top__panel" id="phone-menu" aria-label="{{ section.settings.menu_label }}">
    {% for link in menu.links %}
      <a href="{{ link.url }}">{{ link.title }}</a>
    {% endfor %}
  </nav>
</div>

{% stylesheet %}
.top { position: relative; display: flex; align-items: center; gap: 24px; max-width: var(--sf-max-width, 1200px); margin: 0 auto; padding: 14px 20px; }
.top a { color: var(--sf-ink); text-decoration: none; }
.top__brand { font-family: var(--sf-font-heading); font-size: 20px; font-weight: 700; }
.top__logo { display: block; width: auto; height: 40px; }
.top__links { display: flex; flex: 1; flex-wrap: wrap; gap: 4px 22px; font-size: 15px; }
.top__links a:hover, .top__language:hover { color: var(--sf-brand); }
.top__tools { display: flex; align-items: center; gap: 12px; }
.top__language { font-size: 14px; }
.top__icon { position: relative; display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 0; background: none; color: var(--sf-ink); cursor: pointer; }
.top__count { position: absolute; top: 2px; inset-inline-end: 0; min-width: 18px; padding: 0 5px; border-radius: 9px; background: var(--sf-brand); color: var(--sf-brand-ink); font-size: 11px; font-weight: 700; line-height: 18px; text-align: center; }
.top__menu, .top__panel { display: none; }
@media (max-width: 800px) {
  .top { justify-content: space-between; gap: 8px; padding: 8px 12px; }
  .top__menu { display: grid; }
  .top__links { display: none; }
  .top__panel { position: absolute; z-index: 20; top: 100%; inset-inline: 0; display: grid; padding: 8px 20px 16px; background: var(--sf-paper); border-bottom: 1px solid var(--sf-line); }
  .top__panel a { padding: 12px 0; border-bottom: 1px solid var(--sf-line); }
  .top__panel a:last-child { border-bottom: 0; }
}
{% endstylesheet %}

{% schema %}
{
  "name": { "ar": "رأس الموقع", "en": "Header" },
  "settings": [
    { "type": "text", "id": "menu_label", "label": { "ar": "اسم القائمة لقارئ الشاشة", "en": "Menu name for screen readers" }, "default": { "ar": "القائمة", "en": "Menu" } },
    { "type": "text", "id": "cart_label", "label": { "ar": "اسم السلة لقارئ الشاشة", "en": "Cart name for screen readers" }, "default": { "ar": "السلة", "en": "Cart" } },
    { "type": "checkbox", "id": "language_link", "label": { "ar": "رابط اللغة الأخرى", "en": "Link to the other language" }, "default": false }
  ]
}
{% endschema %}
`;

const FOOTER = `<div class="end">
  <div class="end__grid">
    <div class="end__about">
      <p class="end__name">{{ shop.name }}</p>
      {% if shop.description %}<p class="end__text">{{ shop.description | truncate: 180 }}</p>{% endif %}
    </div>

    <nav aria-label="{{ section.settings.pages_title }}">
      <p class="end__title">{{ section.settings.pages_title }}</p>
      {% for link in menu.links %}
        <a class="end__link" href="{{ link.url }}">{{ link.title }}</a>
      {% endfor %}
    </nav>

    {% if shop.phone or shop.whatsapp or shop.email %}
      <div>
        <p class="end__title">{{ section.settings.contact_title }}</p>
        {% if shop.phone %}<a class="end__link" href="tel:{{ shop.phone | remove: ' ' }}"><bdi dir="ltr">{{ shop.phone }}</bdi></a>{% endif %}
        {% if shop.whatsapp %}<a class="end__link" href="https://wa.me/{{ shop.whatsapp | remove: ' ' | remove: '+' }}">{{ section.settings.whatsapp_label }}</a>{% endif %}
        {% if shop.email %}<a class="end__link" href="mailto:{{ shop.email }}">{{ shop.email }}</a>{% endif %}
      </div>
    {% endif %}

    {% if shop.social.size > 0 %}
      <div>
        <p class="end__title">{{ section.settings.social_title }}</p>
        {% for item in shop.social %}
          <a class="end__link" href="{{ item.url }}" target="_blank">{{ item.platform | capitalize }}</a>
        {% endfor %}
      </div>
    {% endif %}
  </div>
</div>

{% stylesheet %}
.end { padding: 48px 20px 24px; border-top: 1px solid var(--sf-line); background: var(--sf-shelf); color: var(--sf-ink); }
.end p { margin: 0; }
.end__grid { display: grid; grid-template-columns: 2fr 1fr 1fr 1fr; gap: 32px; max-width: var(--sf-max-width, 1200px); margin: 0 auto; }
.end__name { font-family: var(--sf-font-heading); font-size: 20px; font-weight: 700; }
.end .end__text { max-width: 40ch; margin-top: 10px; color: var(--sf-muted); line-height: 1.8; }
.end .end__title { margin-bottom: 8px; font-weight: 700; }
.end__link { display: block; width: fit-content; padding: 6px 0; color: var(--sf-muted); text-decoration: none; }
.end__link:hover { color: var(--sf-brand); }
@media (max-width: 800px) {
  .end { padding-top: 32px; }
  .end__grid { grid-template-columns: 1fr 1fr; gap: 24px; }
  .end__about { grid-column: 1 / -1; }
}
{% endstylesheet %}

{% schema %}
{
  "name": { "ar": "تذييل الموقع", "en": "Footer" },
  "settings": [
    { "type": "text", "id": "pages_title", "label": { "ar": "عنوان الصفحات", "en": "Pages heading" }, "default": { "ar": "الصفحات", "en": "Pages" } },
    { "type": "text", "id": "contact_title", "label": { "ar": "عنوان التواصل", "en": "Contact heading" }, "default": { "ar": "تواصل معنا", "en": "Contact us" } },
    { "type": "text", "id": "whatsapp_label", "label": { "ar": "نص رابط WhatsApp", "en": "WhatsApp link text" }, "default": { "ar": "واتساب", "en": "WhatsApp" } },
    { "type": "text", "id": "social_title", "label": { "ar": "عنوان حسابات التواصل الاجتماعي", "en": "Social accounts heading" }, "default": { "ar": "تابعنا", "en": "Follow us" } }
  ]
}
{% endschema %}
`;

const CARD = `<article class="card">
  <a class="card__photo" href="{{ product.url }}">
    {% if product.featured_image %}
      <img src="{{ product.featured_image | image_url }}" alt="{{ product.title }}" loading="lazy">
    {% else %}
      {{ 'product' | placeholder_svg_tag: 'card__empty' }}
    {% endif %}
    {% if product.on_sale %}
      <span class="card__sale">-{{ product.compare_at_price | minus: product.price | times: 100 | divided_by: product.compare_at_price | round }}%</span>
    {% endif %}
  </a>

  <a class="card__title" href="{{ product.url }}">{{ product.title }}</a>

  <p class="card__price">
    <b>{{ product.price | money }}</b>
    {% if product.on_sale %}<s>{{ product.compare_at_price | money }}</s>{% endif %}
  </p>

  {% if product.available %}
    <button class="card__button" data-tl-action="add-to-cart" data-tl-product="{{ product.id }}">{{ 'add_to_cart' | t }}</button>
  {% else %}
    <span class="card__button card__button--off">{{ 'sold_out' | t }}</span>
  {% endif %}
</article>

{% stylesheet %}
.card { display: flex; flex-direction: column; gap: 8px; height: 100%; color: var(--sf-ink); }
.card__photo { position: relative; display: block; overflow: hidden; border-radius: var(--sf-radius, 12px); background: var(--sf-shelf); aspect-ratio: 1; }
.card__photo img, .card__empty { display: block; width: 100%; height: 100%; object-fit: cover; transition: transform 0.4s ease; }
.card:hover .card__photo img { transform: scale(1.04); }
.card__sale { position: absolute; top: 10px; inset-inline-start: 10px; padding: 3px 9px; border-radius: 999px; background: var(--sf-brand); color: var(--sf-brand-ink); font-size: 12px; font-weight: 700; direction: ltr; }
.card__title { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; color: inherit; font-weight: 600; line-height: 1.6; text-decoration: none; }
.card__price { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; margin: 0; }
.card__price s { color: var(--sf-muted); font-size: 14px; }
.card__button { margin-top: auto; padding: 11px 16px; border: 1px solid var(--sf-brand); border-radius: var(--sf-radius, 12px); background: none; color: var(--sf-brand); font: inherit; font-weight: 600; text-align: center; cursor: pointer; transition: background 0.2s, color 0.2s; }
.card__button:hover { background: var(--sf-brand); color: var(--sf-brand-ink); }
.card__button--off, .card__button--off:hover { border-color: var(--sf-line); background: none; color: var(--sf-muted); cursor: default; }
@media (prefers-reduced-motion: reduce) {
  .card__photo img, .card__button { transition: none; }
}
{% endstylesheet %}

{% schema %}
{
  "name": { "ar": "بطاقة المنتج", "en": "Product card" },
  "settings": []
}
{% endschema %}
`;

export const PART_STARTERS: Record<IdePart, string> = { header: HEADER, footer: FOOTER, card: CARD };

/** An example's code element props; the settings keep their defaults, but a store in two languages gets the header's link to the other one. */
export function starterPart(part: IdePart, { translated = false }: { translated?: boolean } = {}): CodeProps {
  const { source, css, schema } = splitSectionFile(PART_STARTERS[part]);
  return { apiVersion: 1, source, css, schema, settings: part === "header" && translated ? { language_link: true } : {}, blocks: [] };
}

/** A new shared section of the theme: the same start as a new code section. */
export function starterFile(): string {
  const { source, css, schema } = starterCodeProps();
  return joinSectionFile({ source: String(source ?? ""), css: String(css ?? ""), schema });
}
export const starterSnippet = (name: string): string => `{% comment %}
  A small part to use in any section, with the render tag and this file's name:
  ${name}
{% endcomment %}
<div>${name}</div>
`;
