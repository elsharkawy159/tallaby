/**
 * Classic's snippets (`snippets/<name>.liquid`, ROADMAP F-148): small parts its
 * section files share through `{% render 'name' %}`. Their styles are in
 * `./theme-css.ts` (a snippet has no stylesheet of its own).
 */
const svg = (body: string) =>
  `<svg class="{{ class }}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const CLASSIC_SNIPPETS: Readonly<Record<string, string>> = {
  "icon-arrow": svg(`<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>`),
  "icon-cart": svg(`<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>`),
  "icon-heart": svg(`<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/>`),
  "icon-grid": svg(`<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>`),
  "icon-flame": svg(`<path d="M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4"/>`),
  "icon-leaf": svg(`<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>`),

  // eyebrow: the small line with its amber dot. title: the heading.
  "section-heading": `<div class="section-heading" data-reveal="fade-up">
  {% if eyebrow != blank %}
    <p class="section-heading__eyebrow"><span class="section-heading__dot"></span><span data-setting="eyebrow">{{ eyebrow }}</span></p>
  {% endif %}
  <h2 class="section-heading__title" data-setting="title">{{ title }}</h2>
</div>`,

  // label, url. bold: the brand-coloured link of the product page.
  "view-all": `{% if label != blank and url != blank %}
<a class="view-all{% if bold %} view-all--bold{% endif %}" href="{{ url }}">
  <span class="view-all__inner" data-reveal="fade-up"><span class="view-all__label" data-setting="link_label">{{ label }}</span>{% render 'icon-arrow', class: 'view-all__icon' %}</span>
</a>
{% endif %}`,

  price: `<div class="price">
  <p class="price__now">{{ product.price | money_with_symbol }}</p>
  {% if product.on_sale %}<p class="price__was">{{ product.compare_at_price | money_without_currency }}</p>{% endif %}
</div>`,

  "add-to-cart": `<div class="card-cart">
  {% if product.available or product.has_options %}
    <button class="card-cart__button" data-tl-action="add-to-cart" data-tl-product="{{ product.id }}">{% render 'icon-cart', class: 'card-cart__icon' %}<span data-setting="add_to_cart">{{ label }}</span></button>
  {% else %}
    <button class="card-cart__button" aria-disabled="true">{{ 'out_of_stock' | t }}</button>
  {% endif %}
</div>`,

  // product, step (its place in the list, for the entrance), add_label, framed (a white card with a border), wishlist (the heart).
  "product-card": `<div class="product-card{% if framed %} product-card--framed{% endif %}" data-reveal="fade-up" data-reveal-step="{{ step | at_most: 5 }}">
  <div class="product-card__media">
    <a class="product-card__link" href="{{ product.url }}">
      <span class="product-card__photo sf-zoom">
        {% if product.featured_image %}
          {% if product.images[1] and settings.card_second_photo %}
            <span class="product-card__photos">
              <img class="product-card__image product-card__image--front" src="{{ product.featured_image | image_url }}" alt="{{ product.title }}" loading="lazy" decoding="async" sizes="(min-width: 1024px) 25vw, 50vw">
              <img class="product-card__image product-card__image--back" src="{{ product.images[1] | image_url }}" alt="" aria-hidden="true" loading="lazy" decoding="async" sizes="(min-width: 1024px) 25vw, 50vw">
            </span>
          {% else %}
            <img class="product-card__image" src="{{ product.featured_image | image_url }}" alt="{{ product.title }}" loading="lazy" decoding="async" sizes="(min-width: 1024px) 25vw, 50vw">
          {% endif %}
        {% endif %}
        {% if product.trending or product.seasonal %}
          <span class="product-card__flags">
            {% if product.trending %}<span class="product-card__flag">{% render 'icon-flame', class: 'product-card__flag-icon' %}{{ 'trending' | t }}</span>{% endif %}
            {% if product.seasonal %}<span class="product-card__flag product-card__flag--seasonal">{% render 'icon-leaf', class: 'product-card__flag-icon' %}{{ 'seasonal' | t }}</span>{% endif %}
          </span>
        {% endif %}
      </span>
    </a>
    {% if product.discount_percent and settings.card_sale_badge %}
      <span class="product-card__sale">{{ 'product.sale' | t | replace: '[percent]', product.discount_percent }}</span>
    {% endif %}
    {% if wishlist %}
      <button class="product-card__heart" data-tl-action="wishlist" data-tl-product="{{ product.id }}" aria-label="{{ 'add_to_wishlist' | t }}">{% render 'icon-heart', class: 'product-card__heart-icon' %}</button>
    {% endif %}
  </div>
  <div class="product-card__details">
    <a class="product-card__link" href="{{ product.url }}"><p class="product-card__title">{{ product.title }}</p></a>
    {% render 'price', product: product %}
    {% if framed and settings.card_add_button %}{% render 'add-to-cart', product: product, label: add_label %}{% endif %}
  </div>
  {% if settings.card_add_button and framed != true %}{% render 'add-to-cart', product: product, label: add_label %}{% endif %}
</div>`,

  // article: a post of a list.
  "post-card": `<article class="post-card">
  {% if article.image %}
    <a class="post-card__photo" href="{{ article.url }}" tabindex="-1" aria-hidden="true"><img src="{{ article.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"></a>
  {% endif %}
  <div class="post-card__text">
    {% if article.date %}<p class="post-card__meta">{{ article.date }}</p>{% endif %}
    <h3 class="post-card__title"><a href="{{ article.url }}">{{ article.title }}</a></h3>
    {% if article.excerpt %}<p class="post-card__excerpt">{{ article.excerpt }}</p>{% endif %}
  </div>
</article>`,
};
