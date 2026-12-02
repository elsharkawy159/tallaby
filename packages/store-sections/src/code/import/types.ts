/**
 * Pasted HTML pages → code sections (ROADMAP F-119c, code-blocks design §4):
 * the result types and codes. Browser-safe: types and constants only, so the
 * dashboard can show every code in ar/en. The converter itself is server only
 * (`convert.server.ts`, package entry `@workspace/store-sections/code-import`).
 */
import type { CodeNodeIssue, CodeNodeProps } from "../code-node";

export const IMPORT_MAX_BYTES = 512 * 1024;
export const IMPORT_MAX_SECTIONS = 20;
export const IMPORT_MAX_ELEMENTS = 5000;
export const IMPORT_MAX_DEPTH = 100;

/** Why a paste is refused. `params` in brackets. */
export const IMPORT_ERROR_CODES = [
  /** Nothing was pasted. */
  "empty",
  /** Over IMPORT_MAX_BYTES (`kb`). */
  "too_large",
  /** Over IMPORT_MAX_ELEMENTS (`max`). */
  "too_many_elements",
  /** Nested deeper than IMPORT_MAX_DEPTH (`max`). */
  "too_deep",
  /** More than IMPORT_MAX_SECTIONS parts (`max`). */
  "too_many_sections",
  /** More CSS rules or utility classes than a real page has. */
  "too_complex",
  /** React/JSX: ask for one plain HTML file. */
  "react_code",
  /** There is no HTML in the text. */
  "not_html",
  /** HTML with nothing to show (a script draws the page, or it is empty). */
  "no_content",
] as const;
export type ImportErrorCode = (typeof IMPORT_ERROR_CODES)[number];

/** What changed, or what the seller should look at. `params.count` is how many, unless said otherwise. */
export const IMPORT_NOTE_CODES = [
  // --- Notes of the page ---
  "scripts_removed",
  /** `names`: the fonts the storefront doesn't load, comma-separated. */
  "fonts_removed",
  /** A linked stylesheet (Bootstrap, animate.css, a `styles.css`) can't be loaded: its look is missing. */
  "stylesheets_not_loaded",
  /** CSS a section can't hold (`@page`, `:has()`…). */
  "css_removed",
  /** The stylesheet has a syntax error; what follows it was left out. */
  "css_invalid",
  "tailwind_config_ignored",
  /** The page loads Tailwind plugins (typography, forms), which aren't available. */
  "tailwind_plugins_ignored",
  /** A pop-up, cart drawer or chat box that only a script opened. */
  "popups_removed",
  // --- Notes of a section ---
  /** Content a script revealed on scroll shows at once. */
  "animations_shown",
  /** Tabs and other hidden parts are all visible. */
  "hidden_content_shown",
  /** Questions open and close without a script. */
  "faq_converted",
  /** The menu button opens its menu. */
  "menu_converted",
  /** Sliders became a row to swipe. */
  "slider_converted",
  /** A script filled this part; it is empty now. */
  "script_content_missing",
  /** Buttons and links that go nowhere yet. */
  "buttons_need_link",
  /** Buy buttons with no product picked: they open the products page. */
  "buy_buttons_need_product",
  /** Pictures without a usable link: their field is empty. */
  "images_missing",
  /** Forms: the text stays, the inputs don't. The store's form element replaces them. */
  "form_removed",
  /** Inputs outside a form (search, quantity…). */
  "fields_removed",
  "icons_removed",
  /** Maps, players and other embedded pages. */
  "embeds_removed",
  "videos_removed",
  /** Parts of a drawing (text, masks, filters) that can't be kept. */
  "svg_simplified",
  /** The section has as many fields as it can; `count` texts, links or images stay in the HTML. */
  "fields_limited",
  /** Product cards now show the store's products (`count` cards were replaced). */
  "store_products_used",
  /** Product cards that could show the store's products (`useStoreProducts` is off). */
  "product_cards_found",
] as const;
export type ImportNoteCode = (typeof IMPORT_NOTE_CODES)[number];

export type ImportNote = { code: ImportNoteCode; params?: Record<string, string | number> };

export const IMPORTED_SECTION_KINDS = ["header", "section", "footer"] as const;
export type ImportedSectionKind = (typeof IMPORTED_SECTION_KINDS)[number];

export type ImportedSection = {
  /** Stable for the same page ("s1", "s2"…). */
  key: string;
  /** The seller's own words when the section has a heading, else a short name in the page's language. */
  name: string;
  kind: ImportedSectionKind;
  /** The one-file format of the Code tab (`joinSectionFile`). */
  file: string;
  /** Ready for a `code` node: source, css, schema, filled settings and blocks. */
  props: CodeNodeProps;
  /** Problems that would stop a save; a section with any must not be offered. */
  issues: CodeNodeIssue[];
  notes: ImportNote[];
  uses: {
    /** A product grid shows the store's products. */
    storeProducts: boolean;
    /** It has buy or add-to-cart buttons for one picked product (the `product` setting). */
    buyProduct: boolean;
  };
};

export type ConvertHtmlOptions = {
  /** The store's product ids, newest first: the first ones fill the product grids. */
  productIds?: readonly string[];
  /** Product cards become the store's products. Default: true when `productIds` has any. */
  useStoreProducts?: boolean;
  /** The product of the page's buy buttons. */
  buyProductId?: string;
};

export type ConvertHtmlResult =
  | { ok: true; title: string; locale: "ar" | "en"; sections: ImportedSection[]; notes: ImportNote[] }
  | { ok: false; code: ImportErrorCode; params?: Record<string, string | number> };
