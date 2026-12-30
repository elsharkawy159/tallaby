/**
 * What a code section's Liquid knows, by name (ROADMAP F-119f): the tags, the
 * filters and the objects' fields. Browser-safe, so the Code Editor's
 * autocomplete and help, the engine (`liquid.server.ts`) and the agent's
 * prompt read one list. `liquid-vocabulary.test.ts` compares the filters with
 * the real engine; `prompt.lib.test.ts` compares the objects with a real scope.
 */

/** Tags a code section may use (liquidjs names; `#` is the inline comment). */
export const ALLOWED_TAGS = [
  "if", "unless", "case", "for", "break", "continue", "assign", "capture", "comment", "#",
  "raw", "cycle", "increment", "decrement", "liquid", "echo", "store_element",
] as const;

/** The end tag of each block tag, and the tags only used inside one. */
export const BLOCK_END_TAGS: Partial<Record<(typeof ALLOWED_TAGS)[number], string>> = {
  if: "endif", unless: "endunless", case: "endcase", for: "endfor", capture: "endcapture", comment: "endcomment", raw: "endraw",
};
export const INNER_TAGS = ["elsif", "else", "when"] as const;

/** Every filter a code section can use: the standard ones the engine keeps, then Tallaby's own. */
export const LIQUID_FILTER_NAMES = [
  "abs", "append", "array_to_sentence_string", "at_least", "at_most", "base64_decode", "base64_encode", "capitalize", "ceil",
  "cgi_escape", "compact", "concat", "date", "date_to_long_string", "date_to_rfc822", "date_to_string", "date_to_xmlschema",
  "default", "divided_by", "downcase", "escape", "escape_once", "find", "find_index", "first", "floor", "group_by", "has",
  "hmac_sha256", "inspect", "join", "json", "jsonify", "last", "lstrip", "map", "minus", "modulo", "newline_to_br",
  "normalize_whitespace", "number_of_words", "plus", "pop", "prepend", "push", "raw", "reject", "remove", "remove_first",
  "remove_last", "replace", "replace_first", "replace_last", "reverse", "round", "rstrip", "sample", "sha256", "shift", "size",
  "slice", "slugify", "sort", "sort_natural", "split", "squish", "strip", "strip_html", "strip_newlines", "sum", "times",
  "to_integer", "truncate", "truncatewords", "uniq", "unshift", "upcase", "uri_escape", "url_decode", "url_encode", "where",
  "xml_escape",
  "money", "money_with_currency", "money_without_trailing_zeros", "money_without_currency", "money_with_symbol", "format_number", "image_url", "image_tag", "link_to", "placeholder_svg_tag",
  "t", "handleize",
] as const;

/**
 * The objects and fields a code section's Liquid reads (`liquid-objects.ts`,
 * built by `buildCodeScope`). `x[]` is one item of the list `x`.
 */
export const LIQUID_OBJECT_FIELDS = {
  section: ["id", "settings", "blocks"],
  block: ["id", "type", "settings", "attributes"],
  product: [
    "id", "title", "handle", "url", "price", "compare_at_price", "price_min", "price_max", "available",
    "featured_image", "images", "variants", "vendor", "type", "on_sale", "rating", "review_count", "question_count",
    "discount_percent", "has_options", "trending", "seasonal",
  ],
  "product.variants[]": ["id", "title", "price", "available"],
  image: ["src", "alt", "width", "height"],
  collection: ["id", "title", "handle", "url", "image", "products", "products_count"],
  article: ["id", "title", "url", "excerpt", "image", "published_at", "date", "author", "tags"],
  shop: ["name", "url", "logo", "currency", "locale", "dir", "description", "phone", "email", "whatsapp", "phone_url", "email_url", "whatsapp_url", "whatsapp_number", "address", "social", "payment_methods"],
  "shop.social[]": ["platform", "url", "name", "icon"],
  "shop.payment_methods[]": ["type", "name", "image", "is_card", "icon"],
  menu: ["links"],
  "menu.links[]": ["title", "url", "active"],
  request: ["locale", "page_type", "design_mode"],
  routes: ["root_url", "collections_url", "cart_url", "search_url", "blog_url"],
  settings: ["colors", "font_heading", "font_body", "font_arabic", "border_radius", "container_max_width", "section_padding_y"],
  localization: ["language", "direction"],
} as const;

export { CODE_FILTER_NAMES, STOREFRONT_STRINGS } from "./liquid-filters";
export { CODE_ACTION_ATTR, CODE_ACTIONS, CODE_CART_COUNT_ATTR, CODE_PRODUCT_ATTR, CODE_TARGET_ATTR, CODE_TL_ATTRS } from "./code-actions";
// Motion (F-148a): the v2 scope mark, the reveals and the scroll marks code may write, with their values.
export { CODE_MARKS, CODE_MOTION_ATTR, CODE_MOTION_MARK, CODE_REVEALS, CODE_SCROLL_EFFECTS } from "./code-actions";
export { SETTING_TYPES } from "./section-schema";
export * from "./list-source";
export { STORE_ELEMENT_TYPES, isStoreElementType, storeElementArgs } from "./store-elements";
