/**
 * Store elements in code sections (ROADMAP F-121, design
 * docs/superpowers/specs/2026-12-02-convert-to-code-design.md): the parts that
 * need our own components (a form, a video player, a countdown…), asked for
 * with one Liquid tag and drawn in that exact place by the same renderer Drag
 * & Drop uses, with all its server rules:
 *
 *   {% store_element 'form', form: section.settings.form, layout: 'inline', class: 'join__form' %}
 *
 * `STORE_ELEMENTS` is the fixed list of types and their checked arguments.
 * Every type also takes `class` (class names on the element's own root, for
 * the section's stylesheet) and `reveal` (its entrance on scroll). An empty
 * argument is left out; a wrong literal is a save-time issue, and a wrong
 * value from a setting counts as empty.
 *
 * How it stays safe: the tag prints only a placeholder (a random word made for
 * this render plus a number); the type and arguments stay on the server in a
 * list beside the HTML, so HTML can never carry, change or fake an element.
 * `code-output.ts` accepts the cleaned HTML only when every placeholder is in
 * it exactly once, as text, where an element can stand.
 *
 * To add a type: 1. its arguments here; 2. its node in `ELEMENT_NODES`
 * (`draw-store-elements.tsx`): an element the renderer already draws; 3. where
 * the renderer writes that element's root, `cn("…", attrs.className)`
 * (`elements/render.tsx`; forms, video, countdown, search, language, theme,
 * account, app and menu buttons have it), so `class` reaches it. The engine,
 * the editor's suggestions, the agent's prompt and the previews read this list.
 *
 * Pure and browser-safe (no Liquid engine, no React).
 */
import type { TemplatePageKind } from "../config/product-page.lib";
import { hasDangerousScheme, isHttpOrRelativeUrl } from "../config/url";

/** Most store elements one code element draws. */
export const MAX_STORE_ELEMENTS = 20;
const MAX_ITEMS = 24;

export type ElementArg =
  | { type: "text"; max: number }
  | { type: "boolean" }
  | { type: "number"; min: number; max: number }
  | { type: "choice"; values: readonly string[] }
  /** A web address or a page path. */
  | { type: "url" }
  /** An `image_picker` setting, or an image's address. */
  | { type: "image" }
  /** An id: what a `form` setting gives. */
  | { type: "id" }
  /** The section's blocks: of each one, the settings named in `fields`. */
  | { type: "blocks"; fields: Readonly<Record<string, ElementArg>> };

const REVEALS = ["fade", "fade-up", "slide-start", "slide-end", "zoom-in"] as const;

/** Taken by every type. */
const COMMON_ARGS = { class: { type: "text", max: 200 }, reveal: { type: "choice", values: REVEALS } } as const satisfies Record<string, ElementArg>;

const BOOLEAN = { type: "boolean" } as const;
const SECONDS = { type: "number", min: 0, max: 86_400 } as const;

export const STORE_ELEMENTS = {
  /** A form of this store (Website › Forms). */
  form: { form: { type: "id" }, layout: { type: "choice", values: ["stacked", "inline"] } },
  /** A video: YouTube, Vimeo, TikTok, Instagram, Facebook or a video file. `background` fills its box, muted and looping. */
  video: {
    url: { type: "url" },
    title: { type: "text", max: 120 },
    poster: { type: "image" },
    thumbnail: { type: "choice", values: ["auto", "custom", "none"] },
    background: BOOLEAN,
    autoplay: BOOLEAN,
    muted: BOOLEAN,
    loop: BOOLEAN,
    controls: BOOLEAN,
    start: SECONDS,
    end: SECONDS,
  },
  /** Videos with one player: `videos: section.blocks`, each block with `url`, `title`, `duration` and `poster`. */
  video_playlist: {
    videos: { type: "blocks", fields: { url: { type: "url" }, title: { type: "text", max: 120 }, duration: { type: "text", max: 12 }, poster: { type: "image" } } },
    list: { type: "choice", values: ["end", "start", "below"] },
    controls: BOOLEAN,
  },
  /** The time left until `ends_at` (a `datetime` setting). Nothing once it has passed. */
  countdown: { ends_at: { type: "text", max: 40 }, caption: { type: "text", max: 80 } },
  /** The store's product search: a box with `placeholder` in it, or without one an icon button that opens it. */
  search: { placeholder: { type: "text", max: 120 }, icon: { type: "choice", values: ["start", "end"] } },
  /** Sign in, or the signed-in shopper's account. */
  account_button: {},
  /** The switch to the store's other language. Nothing in a store with one language. */
  language_switch: {},
  /** The light and dark switch. */
  theme_switch: {},
  /** The store app's Download application button. */
  app_button: {},
} as const satisfies Record<string, Readonly<Record<string, ElementArg>>>;

/**
 * The parts of a shop page that stay ours (theme files, F-148): what a shopper
 * buys, filters and signs in with. A theme places and styles them, never
 * changes how they work. Only a theme's own files may ask for one (a render
 * given snippets), so they are not in `STORE_ELEMENTS`, the list every code
 * section, the agent and the help pages read. Each is drawn on its own pages
 * only (`pageElementKinds`), once.
 */
export const PAGE_ELEMENTS = {
  product_breadcrumbs: { category: BOOLEAN, home_label: { type: "text", max: 40 } },
  product_gallery: { thumbnails: { type: "choice", values: ["side", "bottom", "none"] }, zoom: BOOLEAN },
  product_price: { discount: BOOLEAN, countdown: BOOLEAN },
  product_stock: {},
  /** The seller's low-stock alert in its own place; the stock line then leaves it out. */
  product_stock_badge: {},
  product_rating: { count: BOOLEAN, brand: BOOLEAN, category: BOOLEAN },
  /** Colours, sizes and other choices. */
  product_options: {},
  /** Quantity, "Add to cart" and "Buy now". */
  product_buy_box: {
    add_label: { type: "text", max: 60 },
    buy_label: { type: "text", max: 60 },
    buy_now: BOOLEAN,
    style: { type: "choice", values: ["solid", "outline"] },
    sticky_mobile: BOOLEAN,
    perks: BOOLEAN,
  },
  product_details: { description: BOOLEAN, features: BOOLEAN, delivery: BOOLEAN, delivery_text: { type: "text", max: 600 } },
  /** The product's long content, made in the product editor. */
  product_content: {},
  product_reviews: {},
  /** Offers with the product in their own place; the buy box then leaves them out. */
  product_offers: {},
  /** The products of a category, a brand or a search, with filters, sort and pages. */
  catalog: {},
  cart: {},
  /** The store's posts, with categories, tags and pages. */
  blog_posts: {},
  article: {},
  login_form: {},
  account: {},
} as const satisfies Record<string, Readonly<Record<string, ElementArg>>>;

export type PageElementType = keyof typeof PAGE_ELEMENTS;
export const PAGE_ELEMENT_TYPES = Object.keys(PAGE_ELEMENTS) as PageElementType[];

const OTHER_PAGES: Partial<Record<PageElementType, readonly TemplatePageKind[]>> = {
  catalog: ["collection", "search"],
  cart: ["cart"],
  blog_posts: ["blog"],
  article: ["article"],
  login_form: ["login"],
  account: ["account"],
};
/** The page kinds each part is drawn on: a `product_…` part on the product page. */
export const pageElementKinds = (type: PageElementType): readonly TemplatePageKind[] => OTHER_PAGES[type] ?? ["product"];

/**
 * What a shop page can't be without, so a shopper can always choose, buy,
 * filter, read or sign in. A page that lacks one is not the theme's to draw:
 * the storefront shows its fixed page.
 */
export function neededPageParts(kind: TemplatePageKind, { hasOptions = false }: { hasOptions?: boolean } = {}): readonly PageElementType[] {
  if (kind === "product") return ["product_price", "product_buy_box", ...(hasOptions ? (["product_options"] as const) : [])];
  return (Object.keys(OTHER_PAGES) as PageElementType[]).filter((type) => OTHER_PAGES[type]!.includes(kind));
}

/**
 * Pages with a password, an address or an order on them. Their part is never
 * drawn inside the theme's code: the section that asks for it only says where
 * it goes, and shows nothing of its own (the theme's CSS can't reach outside
 * its own code either).
 */
const PRIVATE_KINDS: readonly TemplatePageKind[] = ["login", "account"];
export const isPrivatePageKind = (kind: TemplatePageKind | undefined): boolean => kind !== undefined && PRIVATE_KINDS.includes(kind);

export type StoreElementType = keyof typeof STORE_ELEMENTS;
export const STORE_ELEMENT_TYPES = Object.keys(STORE_ELEMENTS) as StoreElementType[];
/** What a theme's own file may ask for. */
export type ThemeElementType = StoreElementType | PageElementType;

export type ElementArgValue = string | number | boolean | Record<string, string | number | boolean>[];
/** One element a render asked for: plain, checked data, kept beside the HTML. */
export type StoreElementCall = { type: ThemeElementType; args: Record<string, ElementArgValue> };
/** What one render collected: `token` is made for that render only. */
export type CollectedElements = { token: string; calls: StoreElementCall[] };

export const isStoreElementType = (value: unknown): value is StoreElementType => typeof value === "string" && Object.hasOwn(STORE_ELEMENTS, value);

export const isPageElementType = (value: unknown): value is PageElementType => typeof value === "string" && Object.hasOwn(PAGE_ELEMENTS, value);

/** The arguments of a type, the common ones last. */
export const storeElementArgs = (type: ThemeElementType): Readonly<Record<string, ElementArg>> => ({ ...(isPageElementType(type) ? PAGE_ELEMENTS[type] : STORE_ELEMENTS[type]), ...COMMON_ARGS });

const CLASS_NAMES = /^[A-Za-z0-9_ -]*$/;
const ID = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_URL = 2048;

const safeUrl = (value: string) => value.length <= MAX_URL && !hasDangerousScheme(value) && isHttpOrRelativeUrl(value);
const own = (value: unknown, key: string): unknown => (value != null && typeof value === "object" && Object.hasOwn(value, key) ? (value as Record<string, unknown>)[key] : undefined);

/** `value` as the argument holds it, or undefined when it is empty or not valid for it. */
export function readElementArg(name: string, arg: ElementArg, value: unknown): ElementArgValue | undefined {
  if (value == null || value === "") return undefined;
  switch (arg.type) {
    case "text": {
      if (typeof value !== "string" && typeof value !== "number") return undefined;
      const text = String(value).trim().slice(0, arg.max);
      return name === "class" && !CLASS_NAMES.test(text) ? undefined : text || undefined;
    }
    case "boolean":
      return typeof value === "boolean" ? value : undefined;
    case "number":
      return typeof value === "number" && value >= arg.min && value <= arg.max ? value : undefined;
    case "choice":
      return typeof value === "string" && arg.values.includes(value) ? value : undefined;
    case "url":
      return typeof value === "string" && safeUrl(value.trim()) ? value.trim() : undefined;
    case "image": {
      const src = typeof value === "string" ? value : own(value, "src");
      return typeof src === "string" && src.trim() && safeUrl(src.trim()) ? src.trim() : undefined;
    }
    case "id":
      return typeof value === "string" && ID.test(value) ? value : undefined;
    case "blocks":
      if (!Array.isArray(value)) return undefined;
      return value.slice(0, MAX_ITEMS).map((block) => {
        const settings = own(block, "settings");
        const item: Record<string, string | number | boolean> = {};
        for (const [key, field] of Object.entries(arg.fields)) {
          const read = readElementArg(key, field, own(settings, key));
          if (read !== undefined && typeof read !== "object") item[key] = read;
        }
        return item;
      });
  }
}

/** The checked arguments of one call; anything else is left out. */
export function readElementArgs(type: ThemeElementType, values: Record<string, unknown>): StoreElementCall["args"] {
  const out: StoreElementCall["args"] = {};
  for (const [name, arg] of Object.entries(storeElementArgs(type))) {
    const value = readElementArg(name, arg, own(values, name));
    if (value !== undefined) out[name] = value;
  }
  return out;
}

/** The text an element's tag prints: letters and digits only, so escaping and cleaning leave it as it is. */
export const elementPlaceholder = (token: string, index: number) => `${token}n${index}z`;
/** Every placeholder of a render in a text, with its number. */
export const elementPlaceholders = (token: string) => new RegExp(`${token}n(\\d+)z`, "g");
