/**
 * Classic's header and footer (`sections/header.liquid`, `sections/footer.liquid`,
 * ROADMAP F-148): the look of `../chrome.ts` value for value (CLAUDE.md rule
 * 12), with the seller's Header & footer settings read from Liquid's `header`
 * and `footer` (`code/chrome-liquid.ts`). The Tallaby credit is drawn after the
 * footer by the store, never here.
 */
import type { ThemeSection } from "../../../config/theme-files";
import { L } from "../../../designs/_kit";

const EASE = "transition: color .2s, background-color .2s, border-color .2s, box-shadow .2s, opacity .2s, transform .6s cubic-bezier(.16, 1, .3, 1);";
const WHERE = L("القائمة والأيقونات والألوان في صفحة الهيدر والفوتر.", "The menu, icons and colors are on the Header & footer page.");

const HEADER = `
{% assign bar = header.announcement %}
{% capture look %}{% if header.colors.background %}--header-paper: {{ header.colors.background }};{% endif %}{% if header.colors.text %}--header-ink: {{ header.colors.text }};{% endif %}{% if header.space != nil %}--header-space: {{ header.space }}px;{% endif %}--logo-height: {{ header.logo.height }}px; --logo-width: {{ header.logo.max_width }}px; --logo-height-phone: {{ header.logo.height_mobile }}px; --logo-width-phone: {{ header.logo.max_width_mobile }}px{% endcapture %}
<header class="site-header{% if header.colors.text %} site-header--ink{% endif %}" style="{{ look }}">

  {% if bar %}
    {% capture messages %}
      {% if bar.is_custom %}
        {% for message in bar.messages %}
          <p class="site-header__message">{% if bar.url %}<a href="{{ bar.url }}">{{ message }}</a>{% else %}{{ message }}{% endif %}</p>
        {% endfor %}
      {% else %}
        {% for i in (1..6) %}<p class="site-header__message{% if i > 4 %} site-header__message--wide{% endif %}">{{ bar.messages[0] }}</p>{% endfor %}
      {% endif %}
    {% endcapture %}
    <div class="site-header__notice{% if bar.is_custom %} site-header__notice--own{% endif %}{% unless bar.desktop %} site-header__only-phone{% endunless %}{% unless bar.mobile %} site-header__not-phone{% endunless %}" style="{% if bar.background %}background: {{ bar.background }};{% endif %}{% if bar.color %}color: {{ bar.color }}{% endif %}">
      {% if bar.moving %}
        <div class="site-header__moving" style="--sf-marquee: {% if bar.is_custom %}30{% else %}{{ section.settings.speed }}{% endif %}s">
          <div class="site-header__track" data-marquee-track>
            <div class="site-header__row" data-marquee-row>{{ messages | raw }}</div>
            <div class="site-header__row" data-marquee-row data-marquee-copy aria-hidden="true" inert>{{ messages | raw }}</div>
          </div>
        </div>
      {% else %}
        <div class="site-header__still">{{ messages | raw }}</div>
      {% endif %}
    </div>
  {% endif %}

  <div class="container{% if header.full_width %} site-header__full{% endif %}">
    <div class="site-header__bar">

      <div class="site-header__start">
        {% render 'phone-menu', links: header.phone_menu, shop: shop %}
        {% if header.search.mobile %}{% store_element 'search', class: 'site-header__icon' %}{% endif %}
        {% if header.language_switch %}{% store_element 'language_switch' %}{% endif %}
        {% if header.theme_switch %}{% store_element 'theme_switch' %}{% endif %}
      </div>

      <a class="site-header__logo" href="{{ routes.root_url }}">
        {% if shop.logo and header.logo.show %}<img class="site-header__logo-image" src="{{ shop.logo | image_url }}" sizes="{{ header.logo.max_width }}px" alt="{{ shop.name }}" decoding="async">{% endif %}
        {% if header.store_name %}<p class="site-header__name">{{ header.store_name }}</p>{% endif %}
      </a>

      <div class="site-header__end">
        <nav class="site-header__menu" aria-label="{{ 'menu' | t }}">{% render 'header-menu', menu: header.menu %}</nav>
        <div class="site-header__tools">
          {% if header.search.desktop %}
            {% if section.settings.search_box and header.search.placeholder %}
              {% store_element 'search', placeholder: header.search.placeholder, class: 'site-header__search' %}
              {% store_element 'search', class: 'site-header__icon site-header__only-tablet' %}
            {% else %}
              {% store_element 'search', class: 'site-header__icon site-header__not-phone' %}
            {% endif %}
          {% endif %}
          {% if header.account.desktop or header.account.mobile %}
            <a class="site-header__icon{% unless header.account.desktop %} site-header__only-phone{% endunless %}{% unless header.account.mobile %} site-header__not-phone{% endunless %}" href="{{ routes.root_url | append: '/profile' | replace: '//', '/' }}" aria-label="{{ 'header.account' | t }}">{% render 'icon-user', class: 'site-header__svg' %}</a>
          {% endif %}
          {% if header.wishlist.desktop or header.wishlist.mobile %}
            <a class="site-header__icon{% unless header.wishlist.desktop %} site-header__only-phone{% endunless %}{% unless header.wishlist.mobile %} site-header__not-phone{% endunless %}" href="{{ routes.root_url | append: '/profile/wishlist' | replace: '//', '/' }}" aria-label="{{ 'header.wishlist' | t }}">{% render 'icon-heart', class: 'site-header__svg' %}</a>
          {% endif %}
          {% if header.language_switch %}{% store_element 'language_switch', class: 'site-header__not-phone' %}{% endif %}
          {% if header.theme_switch %}{% store_element 'theme_switch', class: 'site-header__not-phone' %}{% endif %}
          {% if header.account_button %}{% store_element 'account_button' %}{% endif %}
          <a class="site-header__icon" href="{{ routes.cart_url }}" aria-label="{{ 'header.cart' | t }}">{% render 'icon-bag', class: 'site-header__svg' %}<span class="site-header__count" data-tl-cart-count></span></a>
        </div>
      </div>

    </div>
    <nav class="site-header__menu site-header__menu--tablet" aria-label="{{ 'menu' | t }}">{% render 'header-menu', menu: header.menu %}</nav>
  </div>
  {% if section.settings.line %}<hr class="site-header__line">{% endif %}
</header>`;

const HEADER_CSS = `
.site-header { position: relative; background: var(--header-paper, var(--sf-surface, #ffffff)); color: var(--header-ink, var(--sf-ink)); }
.site-header__full { max-width: 100%; }

/* Announcement bar */
.site-header__notice { min-width: 0; padding-block: 6px; background: var(--sf-ink); color: var(--sf-paper); }
.site-header__notice--own { padding: 8px 16px; }
.site-header__message { font-size: 0.875rem; font-weight: 500; line-height: calc(1.25 / 0.875); text-align: center; }
.site-header__message a:hover { opacity: 0.75; }
.site-header__still { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 32px; }
.site-header__moving { --sf-mg: 64px; min-width: 0; padding-block: 0.12em; overflow-x: clip; }
.site-header__notice--own .site-header__moving { --sf-mg: 48px; }
.site-header__track { display: flex; gap: var(--sf-mg); width: max-content; }
.site-header__row { display: flex; flex-shrink: 0; align-items: center; justify-content: space-around; gap: var(--sf-mg); min-width: 100vw; }
.site-header__moving:hover .site-header__track, .site-header__moving:focus-within .site-header__track { animation-play-state: paused; }

/* Bar */
.site-header__bar { display: flex; min-width: 0; align-items: center; justify-content: space-between; gap: 12px; padding-block: var(--header-space, 14px); }
.site-header__start { display: none; min-width: 0; align-items: center; }
.site-header__end { display: contents; }
.site-header__logo { display: flex; min-width: 0; align-items: center; gap: 10px; }
.site-header__logo-image { display: block; flex-shrink: 0; width: auto; height: var(--logo-height); max-width: var(--logo-width); object-fit: contain; }
.site-header__name { font-size: 1.25rem; font-weight: 800; line-height: 1.15; }
.site-header__tools { display: flex; min-width: 0; align-items: center; gap: 2px; }
.site-header__icon { position: relative; display: block; width: 44px; min-width: 0; padding-block: 11px 9px; border-radius: 999px; font-size: 1.125rem; line-height: 1; text-align: center; ${EASE} }
a.site-header__icon { display: grid; place-items: center; }
.site-header__icon:hover { background: var(--sf-shelf); }
.site-header--ink .site-header__icon:hover { background: none; opacity: 0.7; }
.site-header__svg { width: 1em; height: 1em; }
.site-header__icon [data-node-type="icon"] { font-size: 1.125rem; }
.site-header__search { position: relative; display: block; min-width: 0; padding: 10px 14px; padding-inline-end: 22px; border-radius: 999px; background: var(--sf-shelf); }
.site-header__search [data-node-type="icon"] { color: var(--sf-muted); }
.site-header__count { position: absolute; z-index: 10; top: -4px; inset-inline-end: -4px; display: inline-grid; place-items: center; height: 20px; min-width: 20px; padding-inline: 4px; border-radius: 999px; background: var(--sf-brand); box-shadow: 0 0 0 2px var(--sf-paper, #fff); color: var(--sf-brand-ink, #fff); font-size: 11px; font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums; pointer-events: none; }
.site-header__count:empty { display: none; }
.site-header__line { margin-block: 0; border-color: var(--sf-line); }

/* Menu */
.site-header__menu { display: flex; min-width: 0; flex-wrap: wrap; align-items: center; gap: 2px; }
.site-header__menu--tablet { display: none; padding-block-end: 10px; }
.header-link { display: block; min-width: 0; padding: 8px 14px; border-radius: 999px; font-size: 0.875rem; font-weight: 600; line-height: calc(1.25 / 0.875); ${EASE} }
.header-link:hover { background: var(--sf-shelf); }
.site-header--ink .header-link:hover { background: none; opacity: 0.7; }
.header-link--first, .header-link--first:hover { background: var(--sf-shelf); color: var(--sf-brand); }
.header-link--md { font-size: 1rem; line-height: 1.5; }
.header-link--lg { font-size: 1.125rem; line-height: calc(1.75 / 1.125); }
.header-link--normal { font-weight: 400; }
.header-link--bold { font-weight: 700; }
.header-link--stand-out { color: #dc2626; font-weight: 700; }

/* Drop-downs: open on hover, and while a key moves the focus inside */
.header-item { display: flex; flex-shrink: 0; align-items: center; }
.header-item--list { position: relative; }
.header-item__arrow { width: 14px; height: 14px; flex-shrink: 0; margin-inline-start: -10px; opacity: 0.6; transition: rotate .15s; }
.header-item:hover .header-item__arrow { rotate: 180deg; }
.header-item__panel { position: absolute; z-index: 50; top: 100%; inset-inline-start: 0; padding-top: 8px; visibility: hidden; opacity: 0; transition: opacity .15s .15s, visibility .15s .15s; }
.header-item--columns .header-item__panel { inset-inline: 0; padding-top: 0; }
.header-item:hover .header-item__panel, .header-item:has(:focus-visible) .header-item__panel { visibility: visible; opacity: 1; transition-delay: 0s; }
.header-item__box { max-height: 70vh; overflow-y: auto; border: 1px solid var(--sf-line); background: var(--sf-paper); box-shadow: 0 16px 40px rgb(0 0 0 / 0.14); color: var(--sf-ink); text-align: start; }
.header-item--list .header-item__box { width: max-content; min-width: 208px; max-width: 288px; padding: 6px; border-radius: var(--sf-radius, 12px); }
.header-item--columns .header-item__box { border-inline: 0; }
.header-item__columns { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 24px 32px; padding-block: 28px; font-size: 0.875rem; }
.header-item__column a { display: flex; align-items: center; gap: 10px; padding-block: 4px; color: var(--sf-muted); }
.header-item__column a:first-child { color: var(--sf-ink); font-weight: 600; }
.header-item__column a:hover { color: var(--sf-brand); }

/* Rows of a drop-down and of the phone menu; one with links in it opens in place */
.menu-row { display: flex; align-items: center; gap: 10px; min-height: 36px; padding: 6px 12px; border-radius: 6px; font-size: 0.875rem; cursor: pointer; }
.menu-row:hover { background: var(--sf-shelf); }
.menu-row--all { font-weight: 600; }
.menu-row__logo { width: 28px; height: 28px; flex-shrink: 0; border-radius: 6px; background: #ffffff; object-fit: contain; }
.menu-row__arrow { width: 16px; height: 16px; flex-shrink: 0; margin-inline-start: auto; opacity: 0.6; transition: rotate .15s; }
.menu-group summary { list-style: none; }
.menu-group summary::-webkit-details-marker { display: none; }
.menu-group[open] > summary > .menu-row__arrow { rotate: 180deg; }
.menu-group__rows { padding-inline-start: 12px; }

/* Phone menu */
.phone-menu { display: flex; flex-shrink: 0; }
.phone-menu__button { display: inline-grid; place-items: center; width: 44px; height: 44px; flex-shrink: 0; padding: 0; border: 0; border-radius: 999px; background: none; color: inherit; cursor: pointer; }
.phone-menu__button:hover { background: color-mix(in oklab, currentColor 10%, transparent); }
.phone-menu__button:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
.phone-menu__svg { width: 24px; height: 24px; }
.phone-menu__panel { position: fixed; z-index: 60; inset: 0; display: none; }
.phone-menu__backdrop { position: absolute; inset: 0; width: 100%; padding: 0; border: 0; background: rgb(0 0 0 / 0.45); cursor: default; touch-action: none; }
.phone-menu__sheet { position: absolute; inset-block: 0; inset-inline-start: 0; width: 85%; max-width: 24rem; height: 100dvh; padding: 20px; overflow-y: auto; background: var(--sf-paper); box-shadow: 0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1); color: var(--sf-ink); }
.phone-menu__top { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-bottom: 12px; }
.phone-menu__title { min-width: 0; overflow: hidden; font-size: 1.125rem; font-weight: 700; line-height: calc(1.75 / 1.125); text-overflow: ellipsis; white-space: nowrap; }
.phone-menu__links { display: flex; flex-direction: column; }
.phone-menu__links .menu-row { min-height: 48px; padding: 0; border-bottom: 1px solid var(--sf-line); border-radius: 0; font-weight: 500; line-height: calc(1.25 / 0.875); }
.phone-menu__links .menu-row:hover { background: none; color: var(--sf-brand); }
.phone-menu__links .menu-row--all { font-weight: 600; }
.phone-menu__account { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--sf-line); }
.phone-menu__account > * { display: block; }

/* What each device shows */
@media (min-width: 1024px) {
  .site-header__only-tablet { display: none !important; }
}
@media (min-width: 768px) {
  .site-header__only-phone { display: none !important; }
}
@media (min-width: 768px) and (max-width: 1023px) {
  .site-header__end .site-header__menu, .site-header__search { display: none; }
  .site-header__menu--tablet { display: flex; }
}
@media (max-width: 767px) {
  .site-header__not-phone, .site-header__only-tablet, .site-header__message--wide { display: none !important; }
  .site-header__menu, .site-header__search { display: none; }
  .site-header__bar { display: grid; grid-template-columns: 1fr auto 1fr; gap: 8px; padding-block: 10px; }
  .site-header__start { display: flex; }
  .site-header__end { display: flex; min-width: 0; align-items: center; justify-content: flex-end; }
  .site-header__tools { gap: 4px; }
  .site-header__logo-image { height: var(--logo-height-phone); max-width: var(--logo-width-phone); }
  .site-header__name { font-size: 1.125rem; }
}
@media (prefers-reduced-motion: reduce) {
  .site-header__icon, .header-link, .header-item__arrow, .header-item__panel, .menu-row__arrow { transition: none; }
}`;

const FOOTER = `
{% capture look %}{% if footer.colors.background %}--footer-paper: {{ footer.colors.background }};{% endif %}{% if footer.colors.text %}--footer-ink: {{ footer.colors.text }};{% endif %}--footer-columns: {{ footer.columns.size | plus: 1 }}; --logo-height: {{ footer.logo.height }}px; --logo-width: {{ footer.logo.max_width }}px; --logo-height-phone: {{ footer.logo.height_mobile }}px; --logo-width-phone: {{ footer.logo.max_width_mobile }}px{% endcapture %}
<footer class="site-footer{% if footer.space %} site-footer--{{ footer.space }}{% endif %}{% if footer.accordion %} site-footer--accordion{% endif %}" style="{{ look }}">
  <div class="container">
    <div class="site-footer__columns">

      <div class="site-footer__brand">
        <a class="site-footer__logo" href="{{ routes.root_url }}">
          {% if shop.logo and footer.logo.show %}<img class="site-footer__logo-image" src="{{ shop.logo | image_url }}" sizes="{{ footer.logo.max_width }}px" alt="{{ shop.name }}" loading="lazy" decoding="async">{% endif %}
          {% if footer.store_name %}<p class="site-footer__name">{{ footer.store_name }}</p>{% endif %}
        </a>
        {% if footer.about %}<p class="site-footer__about">{{ footer.about }}</p>{% endif %}
        {% if footer.show_social and shop.social.size > 0 %}
          <div class="site-footer__social">
            {% for link in shop.social %}
              <a class="site-footer__circle" href="{{ link.url }}" target="_blank" rel="noopener" aria-label="{{ link.name }}">{{ link.icon }}</a>
            {% endfor %}
          </div>
        {% endif %}
        {% if footer.language_switch or footer.theme_switch or footer.account_button or footer.app_button %}
          <div class="site-footer__tools">
            {% if footer.language_switch %}{% store_element 'language_switch' %}{% endif %}
            {% if footer.theme_switch %}{% store_element 'theme_switch' %}{% endif %}
            {% if footer.account_button %}{% store_element 'account_button' %}{% endif %}
            {% if footer.app_button %}{% store_element 'app_button' %}{% endif %}
          </div>
        {% endif %}
      </div>

      {% for column in footer.columns %}
        {% assign list_id = 'footer-column-' | append: forloop.index %}
        <div class="site-footer__column">
          <h4 class="site-footer__title">{{ column.title }}</h4>
          {% if footer.accordion %}<button class="site-footer__open" data-tl-action="toggle" data-tl-target="{{ list_id }}">{{ column.title }}{% render 'icon-chevron', class: 'site-footer__arrow' %}</button>{% endif %}
          <div class="site-footer__links" id="{{ list_id }}">
            {% if column.text %}<p class="site-footer__text">{{ column.text }}</p>{% endif %}
            {% for link in column.links %}<a class="site-footer__link" href="{{ link.url }}">{{ link.title }}</a>{% endfor %}
          </div>
        </div>
      {% endfor %}

    </div>
    <hr class="site-footer__line">
    <div class="site-footer__bottom">
      {% if footer.copyright %}<p class="site-footer__copyright">{{ footer.copyright }}</p>{% endif %}
      {% if footer.show_payments and shop.payment_methods.size > 0 %}
        <div class="site-footer__payments">
          {% for method in shop.payment_methods %}
            <span class="site-footer__payment{% if method.is_card %} site-footer__payment--card{% endif %}" title="{{ method.name }}">
              {% if method.image %}<img src="{{ method.image }}" alt="{{ method.name }}" loading="lazy" decoding="async">{% else %}{{ method.icon }}<span>{{ method.name }}</span>{% endif %}
            </span>
          {% endfor %}
        </div>
      {% endif %}
    </div>
  </div>
</footer>`;

/** The design's section space: 64 is the whole of it, and none is above 80 (`SECTION_MAX_PADDING`). */
const y = (px: number) => `calc(var(--sf-section-y, clamp(56px, 4.5vw, 64px)) * ${Math.min(px, 80) / 64})`;

const FOOTER_CSS = `
.site-footer { background: var(--sf-brand); color: var(--sf-brand-ink, #fff); }
.site-footer { position: relative; margin-block-start: 72px; padding-block: ${y(72)} ${y(28)}; background: var(--footer-paper, var(--sf-brand)); color: var(--footer-ink, var(--sf-brand-ink, #fff)); }
.site-footer--compact { padding-block: ${y(32)} ${y(20)}; }
.site-footer--normal { padding-block: ${y(64)} ${y(28)}; }
.site-footer--roomy { padding-block: ${y(104)} ${y(40)}; }
.site-footer__columns { display: grid; min-width: 0; grid-template-columns: repeat(var(--footer-columns), minmax(0, 1fr)); gap: 48px; }

/* The store */
.site-footer__brand { display: flex; min-width: 0; flex-direction: column; align-items: flex-start; gap: 14px; }
.site-footer__logo { display: flex; min-width: 0; align-items: center; gap: 10px; }
.site-footer__logo-image { display: block; flex-shrink: 0; width: auto; height: var(--logo-height); max-width: var(--logo-width); object-fit: contain; }
.site-footer__name { font-size: 1.25rem; font-weight: 800; line-height: 1.15; }
.site-footer__about { max-width: 320px; font-size: 0.875rem; line-height: 1.75; opacity: 0.85; text-wrap: pretty; white-space: pre-line; }
.site-footer__social { display: flex; min-width: 0; flex-wrap: wrap; gap: 8px; }
.site-footer__circle { display: grid; flex-shrink: 0; place-items: center; width: 40px; padding-block: 10px 8px; aspect-ratio: 1 / 1; border: 1px solid currentColor; border-radius: 999px; background-color: color-mix(in oklab, currentColor 8%, transparent); font-size: 1rem; line-height: 1; ${EASE} }
.site-footer__circle:hover { translate: 0 -2px; background-color: color-mix(in oklab, currentColor 15%, transparent); opacity: 0.7; }
.site-footer__tools { display: flex; min-width: 0; flex-wrap: wrap; align-items: center; gap: 8px; margin-block-start: 16px; }

/* Columns */
.site-footer__column { display: flex; min-width: 0; flex-direction: column; gap: 6px; }
.site-footer__title { margin-block-end: 6px; font-size: 0.875rem; font-weight: 600; line-height: 1.375; opacity: 0.6; text-wrap: balance; }
.site-footer__links { display: flex; min-width: 0; flex-direction: column; gap: 6px; }
.site-footer__link { display: block; min-width: 0; padding-block: 5px; font-size: 0.875rem; line-height: calc(1.25 / 0.875); opacity: 0.9; ${EASE} }
.site-footer__link:hover { opacity: 0.7; }
.site-footer__text { font-size: 0.875rem; line-height: 1.625; white-space: pre-line; }
.site-footer__open { display: none; }

/* Last line */
.site-footer__line { margin-block: 56px 20px; border-color: currentColor; opacity: 0.2; }
.site-footer__bottom { display: flex; min-width: 0; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px; }
.site-footer__copyright { font-size: 0.75rem; line-height: calc(1.25 / 0.875); opacity: 0.7; }
.site-footer__payments { display: flex; min-width: 0; flex-wrap: wrap; align-items: center; gap: 6px; }
.site-footer__payment { display: inline-flex; flex-shrink: 0; align-items: center; gap: 6px; height: 32px; padding-inline: 8px; overflow: hidden; border-radius: 6px; background: #ffffff; box-shadow: 0 0 0 1px rgb(0 0 0 / 0.1); color: #262626; font-size: 11px; font-weight: 600; line-height: 1; white-space: nowrap; }
.site-footer__payment img { display: block; width: auto; height: 22px; }
.site-footer__payment svg { width: 16px; height: 16px; color: #007a55; }
.site-footer__payment--card { padding: 0; }
.site-footer__payment--card img { height: 32px; }

@media (max-width: 1023px) {
  .site-footer__columns { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 767px) {
  .site-footer { margin-block-start: 48px; padding-block: ${y(48)} ${y(40)}; }
  .site-footer--compact { padding-block: ${y(28)} ${y(16)}; }
  .site-footer--normal { padding-block: ${y(40)} ${y(20)}; }
  .site-footer--roomy { padding-block: ${y(64)} ${y(28)}; }
  .site-footer__columns { grid-template-columns: minmax(0, 1fr); gap: 28px; }
  .site-footer__logo-image { height: var(--logo-height-phone); max-width: var(--logo-width-phone); }
  .site-footer__name { font-size: 1.125rem; }
  .site-footer__line { margin-block-start: 36px; }
  .site-footer--accordion .site-footer__columns { gap: 12px; }
  .site-footer--accordion .site-footer__column { gap: 0; border-bottom: 1px solid color-mix(in oklab, currentColor 15%, transparent); }
  .site-footer--accordion .site-footer__title { display: none; }
  .site-footer--accordion .site-footer__links { padding-bottom: 16px; }
  .site-footer__open { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 48px; padding: 0; border: 0; background: none; color: inherit; font-size: 0.875rem; font-weight: 600; text-align: start; cursor: pointer; }
  .site-footer__arrow { width: 16px; height: 16px; flex-shrink: 0; opacity: 0.7; transition: rotate .15s; }
  .site-footer__open[aria-expanded="true"] .site-footer__arrow { rotate: 180deg; }
}
@media (prefers-reduced-motion: reduce) {
  .site-footer__circle, .site-footer__link, .site-footer__arrow { transition: none; }
  .site-footer__circle:hover { translate: none; }
}`;

export const CLASSIC_CHROME = {
  header: {
    source: HEADER.trim(),
    css: HEADER_CSS.trim(),
    schema: {
      name: L("الهيدر", "Header"),
      settings: [
        { type: "paragraph", id: "about", content: WHERE },
        { type: "checkbox", id: "search_box", label: L("مربع بحث على الكمبيوتر", "Search box on computers"), info: L("بدونه تظهر أيقونة البحث.", "Without it, the search icon shows."), default: true },
        { type: "range", id: "speed", label: L("سرعة شريط الترحيب", "Welcome bar speed"), info: L("الثواني التي تأخذها الدورة الكاملة.", "Seconds for one full turn."), min: 10, max: 90, step: 5, unit: "s", default: 40 },
        { type: "checkbox", id: "line", label: L("خط تحت الهيدر", "Line under the header"), default: true },
      ],
    },
  },
  footer: {
    source: FOOTER.trim(),
    css: FOOTER_CSS.trim(),
    schema: { name: L("الفوتر", "Footer"), settings: [{ type: "paragraph", id: "about", content: WHERE }] },
  },
} satisfies Record<"header" | "footer", ThemeSection>;

const svg = (body: string) =>
  `<svg class="{{ class }}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const LOGO = `{% if link.image %}<img class="menu-row__logo" src="{{ link.image }}" alt="" loading="lazy" decoding="async">{% endif %}`;
/** One row; with links in it, a group that opens in place, a link to all of it first. */
const row = (next: string) => `{% if link.links.size > 0 %}
  <details class="menu-group">
    <summary class="menu-row">{{ link.title }}{% render 'icon-chevron', class: 'menu-row__arrow' %}</summary>
    <div class="menu-group__rows">
      <a class="menu-row menu-row--all" href="{{ link.url }}">{{ 'menu.all' | t | replace: '[name]', link.title }}</a>
      {% for child in link.links %}${next}{% endfor %}
    </div>
  </details>
{% else %}
  <a class="menu-row" href="{{ link.url }}">${LOGO}{{ link.title }}</a>
{% endif %}`;

export const CLASSIC_CHROME_SNIPPETS: Readonly<Record<string, string>> = {
  "icon-user": svg(`<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>`),
  "icon-bag": svg(`<path d="M16 10a4 4 0 0 1-8 0"/><path d="M3.103 6.034h17.794"/><path d="M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z"/>`),
  "icon-menu": svg(`<path d="M4 5h16"/><path d="M4 12h16"/><path d="M4 19h16"/>`),
  "icon-close": svg(`<path d="M18 6 6 18"/><path d="m6 6 12 12"/>`),
  "icon-chevron": svg(`<path d="m6 9 6 6 6-6"/>`),

  // link: one row of a drop-down or of the phone menu, with up to two levels of links in it.
  "menu-row": row(`{% render 'menu-subrow', link: child %}`),
  "menu-subrow": row(`<a class="menu-row" href="{{ child.url }}">{{ child.title }}</a>`),

  // menu: the header's menu, each item with its drop-down.
  "header-menu": `{% for link in menu.links %}
  {% capture kind %}{% if menu.size %} header-link--{{ menu.size }}{% endif %}{% if menu.weight %} header-link--{{ menu.weight }}{% endif %}{% if link.highlight %} header-link--stand-out{% endif %}{% if forloop.first and menu.is_custom != true %} header-link--first{% endif %}{% endcapture %}
  {% if link.links.size > 0 %}
    <div class="header-item header-item--{{ menu.panel }}">
      <a class="header-link{{ kind }}" href="{{ link.url }}">{{ link.title }}</a>
      {% render 'icon-chevron', class: 'header-item__arrow' %}
      <div class="header-item__panel">
        <div class="header-item__box">
          {% if menu.panel == 'columns' %}
            <div class="container header-item__columns">
              {% for group in link.links %}
                <div class="header-item__column">
                  <a href="{{ group.url }}">{% if group.image %}<img class="menu-row__logo" src="{{ group.image }}" alt="" loading="lazy" decoding="async">{% endif %}{{ group.title }}</a>
                  {% for child in group.links %}<a href="{{ child.url }}">{{ child.title }}</a>{% endfor %}
                </div>
              {% endfor %}
            </div>
          {% else %}
            {% for child in link.links %}{% render 'menu-row', link: child %}{% endfor %}
          {% endif %}
        </div>
      </div>
    </div>
  {% else %}
    <a class="header-link{{ kind }}" href="{{ link.url }}">{{ link.title }}</a>
  {% endif %}
{% endfor %}`,

  // links: the rows. The button opens the sheet on phones.
  "phone-menu": `<div class="phone-menu">
  <button class="phone-menu__button" data-tl-action="toggle" data-tl-target="phone-menu" aria-label="{{ 'open_menu' | t }}">{% render 'icon-menu', class: 'phone-menu__svg' %}</button>
  <div class="phone-menu__panel" id="phone-menu">
    <button class="phone-menu__backdrop" data-tl-action="toggle" data-tl-target="phone-menu" aria-label="{{ 'close_menu' | t }}"></button>
    <div class="phone-menu__sheet">
      <div class="phone-menu__top">
        <p class="phone-menu__title">{{ shop.name }}</p>
        <button class="phone-menu__button" data-tl-action="toggle" data-tl-target="phone-menu" aria-label="{{ 'close_menu' | t }}">{% render 'icon-close', class: 'phone-menu__svg' %}</button>
      </div>
      <nav class="phone-menu__links" aria-label="{{ 'menu' | t }}">{% for link in links %}{% render 'menu-row', link: link %}{% endfor %}</nav>
      <div class="phone-menu__account">{% store_element 'account_button' %}</div>
    </div>
  </div>
</div>`,
};

export const CLASSIC_CHROME_WORDS = {
  ar: { "header.account": "حسابي", "header.wishlist": "المفضلة", "header.cart": "السلة", "menu.all": "كل [name]" },
  en: { "header.account": "Account", "header.wishlist": "Wishlist", "header.cart": "Cart", "menu.all": "All [name]" },
} as const;
