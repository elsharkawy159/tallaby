/**
 * The snippets of the flagships and library themes that Classic doesn't have
 * or draws another way (`snippets/<name>.liquid`): the icons of the contact
 * form's points, a class for a card with a heart, and the cart button, which
 * two card looks draw as a round icon.
 */
import { iconShapes } from "../../code/from-tree/icons";
import { CLASSIC_SNIPPETS } from "../classic/theme/snippets";

const icon = (name: string) =>
  `<svg class="{{ class }}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconShapes(name)}</svg>`;

export const FLAGSHIP_SNIPPETS: Readonly<Record<string, string>> = {
  "icon-chat": icon("chat"),
  "icon-clock": icon("clock"),
  "icon-shield": icon("shield"),

  // Classic's, which says when the heart is there (the "compact" look then moves the cart button), and marks a sold-out product on the shop pages (`mark_sold`) when no cart button does.
  "product-card": CLASSIC_SNIPPETS["product-card"]!.replace('<div class="product-card', '<div class="product-card{% if wishlist %} product-card--heart{% endif %}').replace(
    "{% if product.discount_percent and",
    "{% if mark_sold %}{% unless settings.card_add_button or product.available or product.has_options %}<span class=\"product-card__sold\">{{ 'out_of_stock' | t }}</span>{% endunless %}{% endif %}\n    {% if product.discount_percent and",
  ),

  // product, label. Round in the card looks "icon" and "compact": the label is then for screen readers.
  "add-to-cart": `{% if settings.card_look == 'icon' or settings.card_look == 'compact' %}{% assign round = true %}{% else %}{% assign round = false %}{% endif %}
<div class="card-cart">
  {% if product.available or product.has_options %}
    <button class="card-cart__button" data-tl-action="add-to-cart" data-tl-product="{{ product.id }}"{% if round %} aria-label="{{ label }}"{% endif %}>{% render 'icon-cart', class: 'card-cart__icon' %}{% unless round %}<span data-setting="add_to_cart">{{ label }}</span>{% endunless %}</button>
  {% elsif round %}
    <button class="card-cart__button" aria-disabled="true" aria-label="{{ 'out_of_stock' | t }}">{% render 'icon-cart', class: 'card-cart__icon' %}</button>
  {% else %}
    <button class="card-cart__button" aria-disabled="true">{{ 'out_of_stock' | t }}</button>
  {% endif %}
</div>`,
};
