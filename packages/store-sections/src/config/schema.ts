/**
 * SiteConfig v1: the versioned JSON shape of a store website (PLAN.md §3 item 8,
 * §12, P1-01). Stored in `store_pages` drafts, `store_site_revisions` snapshots
 * and `template_versions`. The section and node shapes mirror the Valorcy
 * reference (`components/sections/registry.types.ts`,
 * `lib/builder/component-node.ts`) so ported editor code reads them unchanged.
 *
 * No React here: the dashboard and ecommerce apps both import this.
 */
import { themeFilesSchema } from "./theme-files";
import { z } from "zod";
import { animationDefaultSchema, animationSpeedSchema } from "@workspace/motion/presets";
import { isHttpOrRelativeUrl } from "./url";
import { isTemplatePageSlug, PAGE_KINDS, pageKindOf, TEMPLATE_PAGE_KINDS, templatePageSlug } from "./product-page.lib";
import { seoKeywordsSchema } from "./seo-keywords";
import { isStoreLanguage, STORE_LANGUAGE_CODES } from "./store-languages";

export const SITE_CONFIG_VERSION = 1 as const;

export const SUPPORTED_LOCALES = ["ar", "en"] as const;
export type SiteLocale = (typeof SUPPORTED_LOCALES)[number];

/** A store content language key (ROADMAP.md F-144a); `SUPPORTED_LOCALES` stays the app languages and the site default. */
const storeLanguageSchema = z.enum(STORE_LANGUAGE_CODES);

/** Only the store language keys of a map, Arabic and English first (the key order a `{ ar, en }` object always had). */
function languageKeysOnly(value: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of ["ar", "en", ...Object.keys(value)]) if (isStoreLanguage(key) && Object.hasOwn(value, key) && !Object.hasOwn(out, key)) out[key] = value[key];
  return out;
}

/**
 * Free-form node types the builder may store. The reference list minus
 * `customCode` (seller HTML/JS, never allowed: CLAUDE.md rule 9) and `map`
 * (renders a third-party iframe).
 */
export const ALLOWED_NODE_TYPES = [
  "div", "section", "article", "main", "header", "footer", "nav", "aside", "span",
  "stack", "flex", "card", "button", "text", "heading", "image", "icon", "link",
  "container", "quickStack", "vFlex", "hFlex", "grid", "pageSlot", "list", "listItem",
  "linkBlock", "paragraph", "textLink", "blockQuote", "richText", "video", "form",
  "label", "input", "textarea", "colorInput", "radio", "select", "checkbox", "search",
  "tabs", "dropdown",
  "shadcn-accordion", "shadcn-carousel", "shadcn-calendar", "shadcn-dialog",
  "shadcn-badge", "shadcn-card", "shadcn-tabs", "shadcn-alert", "shadcn-avatar",
  "shadcn-progress", "shadcn-tooltip",
  // Custom-section elements (P4B-01); additive, schema version unchanged.
  "divider", "spacer", "badge",
  // Tree sections (tree-sections plan 1); additive.
  "pattern", "accordion", "accordionItem",
  // Data nodes (tree-sections spec §5.3); additive.
  "productList", "categoryList", "postList", "storeForm", "addToCart",
  // Wishlist toggle inside a product card (storefront templates, 2026-10-19); additive.
  "wishlistButton",
  // Video playlist (owner request 2026-10-19); additive.
  "videoPlaylist", "videoItem",
  // Banner carousel (Claude Design templates 101–110, 2026-10-23); additive.
  "carousel", "slide",
  // Header language switch of translated stores (owner, 2026-10-23); additive.
  "languageSwitcher",
  // Header/footer options: store logo, theme toggle, sign-in (owner, 2026-10-24); drawn, never saved by hand; additive.
  "storeLogo", "themeToggle", "accountLink",
  // Mobile burger menu of every header (owner, 2026-10-27); drawn, never saved by hand; additive.
  "mobileMenu",
  // Drop-down menu item and footer column of the seller's header and footer settings (ROADMAP.md F-134); drawn, never saved by hand; additive.
  "navItem", "navColumn",
  // Store app (PWA) download button of every footer (ROADMAP.md F-36, owner 2026-10-29); drawn, never saved by hand; additive.
  "appInstall",
  // Product page elements (template product page, 2026-10-23); additive.
  "productGallery", "productPrice", "productStock", "productRating", "productVariants",
  "productBuyBox", "productDetails", "productContent", "productSeller", "productReviews",
  // Product page breadcrumbs (product page upgrade, 2026-10-28); additive.
  "productBreadcrumbs",
  // Low-stock badge of the product page (ROADMAP.md F-34d, 2026-10-30); additive.
  "productStockBadge",
  // Cross-sell offers of the product page (ROADMAP.md F-32d, 2026-11-04); additive.
  "productCrossSell",
  // Scrolling marquee and live countdown (Claude Design premium sections, 2026-10-27); additive.
  "marquee", "countdown",
  // Before/after slider and photo dots (look-first pilot L5, 2026-11-11); additive.
  "beforeAfter", "hotspot",
  // Code sections: seller HTML + Liquid + CSS, rendered and cleaned on the server, never JS (ROADMAP.md F-101, rule 9); additive.
  "code",
] as const;
export type AllowedNodeType = (typeof ALLOWED_NODE_TYPES)[number];

/** Page slugs that would shadow storefront routes (`apps/ecommerce/lib/storefront-routing.ts`). */
export const RESERVED_PAGE_SLUGS = [
  "products", "product", "cart", "checkout", "auth", "login", "signup", "orders",
  "profile", "payment", "api", "storefront", "search", "sitemap", "robots", "_next",
  // Store blog routes (/blog, /blog/[slug], P4-16).
  "blog",
] as const;

/**
 * Pages a store site answers with built-in text (or a redirect home) when the
 * store has no page with that slug (ROADMAP.md F-46, `storePageFallback` in
 * `apps/ecommerce/lib/store-site/store-policy.lib.ts`). Template footers link
 * to them; the editor's Pages panel offers to make each one a real page.
 */
export const BUILT_IN_PAGE_SLUGS = ["shipping", "returns", "privacy", "terms", "contact", "about", "faq"] as const;
export type BuiltInPageSlug = (typeof BUILT_IN_PAGE_SLUGS)[number];

export const MAX_PAGES = 50;
export const MAX_SECTIONS_PER_PAGE = 80;
export const MAX_NODES_PER_LIST = 200;

const ELEMENT_TAGS = [
  "div", "section", "article", "header", "footer", "nav", "aside", "main",
  "h1", "h2", "h3", "h4", "h5", "h6", "p", "span", "ul", "ol", "li",
] as const;

const idSchema = z.string().min(1).max(64).regex(/^[A-Za-z0-9_:-]+$/);
const looseRecord = z.record(z.string(), z.unknown());
const styleSchema = looseRecord;

// Colors end up in CSS custom properties, so only accept plain color syntax.
const COLOR_RE =
  /^(?:#[0-9a-f]{3,4}|#[0-9a-f]{6}|#[0-9a-f]{8}|(?:rgba?|hsla?|oklch|oklab)\([0-9.,%\s/+-]+\))$/i;
const colorSchema = z.string().trim().max(64).regex(COLOR_RE, "invalid_color");

// Font names end up in `font-family`; no quotes, semicolons or braces.
const fontSchema = z.string().trim().min(1).max(60).regex(/^[\p{L}\p{N} _-]+$/u, "invalid_font");

const safeImageUrl = z.string().trim().max(2048).refine(isHttpOrRelativeUrl, "unsafe_url");

const slugFormatSchema = z.string().max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "invalid_slug");

/** Slug rules for normal pages (format plus reserved storefront routes). */
export const slugSchema = z
  .string()
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "invalid_slug")
  .refine((s) => !(RESERVED_PAGE_SLUGS as readonly string[]).includes(s) && !isTemplatePageSlug(s), "reserved_slug");

/** Cap of one element's or section's custom CSS (F-101b, design note §3.3). */
export const MAX_CUSTOM_CSS_BYTES = 8 * 1024;

export type ComponentNode = {
  id: string;
  type: AllowedNodeType;
  props: Record<string, unknown>;
  children: ComponentNode[];
  style?: Record<string, unknown>;
  breakpointStyles?: Record<string, Record<string, unknown>>;
  layout?: "grid" | "absolute";
  /** Seller CSS for this element, scoped to it at render (F-101b). */
  customCss?: string;
};

export const componentNodeSchema: z.ZodType<ComponentNode> = z.lazy(() =>
  z.object({
    id: idSchema,
    type: z.enum(ALLOWED_NODE_TYPES),
    props: looseRecord.default({}),
    children: z.array(componentNodeSchema).max(MAX_NODES_PER_LIST),
    style: styleSchema.optional(),
    breakpointStyles: z.record(z.string(), styleSchema).optional(),
    layout: z.enum(["grid", "absolute"]).optional(),
    customCss: z.string().max(MAX_CUSTOM_CSS_BYTES).optional(),
  }),
);

const slotLayoutSchema = z.object({
  order: z.array(z.string().max(128)).max(MAX_NODES_PER_LIST).optional(),
  hidden: z.array(z.string().max(128)).max(MAX_NODES_PER_LIST).optional(),
});

/** Text in both languages, or one string for both (a template's copy swap). */
const patchTextSchema = z.union([z.string().max(2000), z.object({ ar: z.string().max(2000), en: z.string().max(2000) })]);
const patchUrlSchema = z.string().max(2048);
const patchScalar = z.union([z.string().max(2000), z.number(), z.boolean()]);

/**
 * What a template changes in a section-library design (`templates/library-ref.ts`):
 * its photos, copy, links, list settings, per-layer props and styles, the
 * ready-made form and the corner cap. Plain JSON (a missing photo is `null`).
 */
export const libraryPatchSchema = z.object({
  photo: z.array(patchUrlSchema.nullable()).max(100).optional(),
  person: z.array(patchUrlSchema.nullable()).max(100).optional(),
  text: z.record(z.string().max(2000), patchTextSchema).optional(),
  links: z.record(z.string().max(2048), z.union([patchUrlSchema, z.array(patchUrlSchema.nullable()).max(100)])).optional(),
  lists: z
    .array(
      z
        .object({
          source: z.string().max(100).nullable().optional(),
          sort: z.string().max(100).nullable().optional(),
          limit: z.number().int().min(0).max(1000).nullable().optional(),
          offset: z.number().int().min(0).max(10).nullable().optional(),
          categoryIndex: z.number().int().min(1).max(8).nullable().optional(),
        })
        .nullable(),
    )
    .max(50)
    .optional(),
  nodes: z
    .record(
      z.string().max(200),
      z.object({ props: z.record(z.string(), patchScalar).optional(), style: styleSchema.optional(), tablet: styleSchema.optional(), mobile: styleSchema.optional() }),
    )
    .optional(),
  form: z.string().max(64).optional(),
  corners: z.number().min(0).max(999).optional(),
});
export type LibraryPatchData = z.output<typeof libraryPatchSchema>;

/** A field of a library section (`templates/library-fields.ts`), optionally one of its props: `heading`, `cta.href`. */
const fieldNameSchema = z.string().min(1).max(80).regex(/^[a-z][a-z0-9-]*$/);
const fieldKeySchema = z.string().min(1).max(120).regex(/^[a-z][a-z0-9-]*(?:\.[a-zA-Z][a-zA-Z0-9]*)?$/);
/** Props a template value can never set (computed, data bindings, or the name itself). */
export const LIBRARY_LOCKED_PROPS = ["role", "bind", "translations", "field", "formTemplate"] as const;
const fieldValueSchema = z.union([patchTextSchema, z.number(), z.boolean(), z.null()]);

/**
 * A template section that points at a `library_sections` row instead of
 * holding its element tree: the tree is built from the library's current
 * tree plus the template's values whenever the template is read, so a
 * library edit reaches every template that uses the section. Only template
 * configs hold refs; a store's drafts always get the built tree.
 *
 * - `props`: values per named field (`templates/library-fields.ts`). The bare
 *   field sets the node's main prop (a heading's text, an image's src); a
 *   `field.prop` key sets another (`cta.href`, `image.alt`, `products.limit`).
 *   Copy is `{ ar, en }` or one string for both; `null` removes the prop.
 * - `styles`: the template's style changes per field (design, not content).
 * - `form` / `corners`: the ready-made form of its `storeForm` nodes and the
 *   template's corner cap.
 * - `plain`: the library tree is the template's own design (Classic,
 *   Atelier), built as it is (no accent or role adaptation).
 * - `patch`: the earlier form (TR-01), read only; never with `props`/`styles`.
 */
export const libraryRefSchema = z
  .object({
    key: z.string().min(1).max(100).regex(/^[a-z0-9-]+$/),
    props: z
      .record(fieldKeySchema, fieldValueSchema)
      .refine((props) => Object.keys(props).every((key) => !(LIBRARY_LOCKED_PROPS as readonly string[]).includes(key.split(".")[1] ?? "")), "locked_prop")
      .optional(),
    styles: z
      .record(fieldNameSchema, z.object({ style: styleSchema.optional(), tablet: styleSchema.optional(), mobile: styleSchema.optional() }))
      .optional(),
    form: z.string().max(64).optional(),
    corners: z.number().min(0).max(999).optional(),
    plain: z.boolean().optional(),
    patch: libraryPatchSchema.optional(),
  })
  .refine((ref) => !(ref.patch && (ref.props || ref.styles)), "patch_with_props");
export type LibraryRef = z.output<typeof libraryRefSchema>;

export const sectionInstanceSchema = z.object({
  id: idSchema,
  sectionId: z.string().min(1).max(100).regex(/^[A-Za-z0-9][A-Za-z0-9_.-]*$/),
  version: z.number().int().min(1).max(1000),
  props: looseRecord.default({}),
  /** Overlays of the store's other languages (any store language since F-144a; `props` holds the default language). */
  translations: z.partialRecord(storeLanguageSchema, looseRecord).optional(),
  style: styleSchema.optional(),
  breakpointStyles: z.record(z.string(), styleSchema).optional(),
  animation: looseRecord.optional(),
  componentTree: z.array(componentNodeSchema).max(MAX_NODES_PER_LIST).optional(),
  slots: z.record(z.string(), slotLayoutSchema).optional(),
  savedBlockRef: z.string().max(64).optional(),
  /**
   * The design a tree section started from (`<design-id>@<version>`), or the Liquid library entry a
   * Liquid section was inserted from (`liquid:<entry-id>@<8 hex hash of the kit file>`, F-146); never affects rendering.
   */
  source: z.string().max(100).regex(/^(?:[a-z0-9-]+@\d{1,4}|liquid:[a-z][a-z0-9-]{1,47}@[0-9a-f]{8})$/).optional(),
  /** Template configs only: the library section this one is built from (`componentTree` then comes from the library). */
  libraryRef: libraryRefSchema.optional(),
  /** Seller CSS for the whole section, scoped to it at render (F-101b). */
  customCss: z.string().max(MAX_CUSTOM_CSS_BYTES).optional(),
});
export type SectionInstance = z.output<typeof sectionInstanceSchema>;

const elementAttributesSchema = z.object({
  htmlId: z.string().regex(/^[A-Za-z][\w-]{0,63}$/).optional(),
  tag: z.enum(ELEMENT_TAGS).optional(),
  visibility: z.enum(["visible", "hidden"]).optional(),
});

export const pageContentSchema = z.object({
  sections: z.array(sectionInstanceSchema).max(MAX_SECTIONS_PER_PAGE),
  elementStyles: z.record(z.string(), styleSchema).optional(),
  elementAttributes: z.record(z.string(), elementAttributesSchema).optional(),
  injectedChildren: z.record(z.string(), z.array(componentNodeSchema).max(MAX_NODES_PER_LIST)).optional(),
});
export type PageContent = z.output<typeof pageContentSchema>;

export const pageSeoSchema = z.object({
  title: z.string().trim().max(120).optional(),
  description: z.string().trim().max(320).optional(),
  ogImage: safeImageUrl.optional(),
  noindex: z.boolean().optional(),
  /** `<meta name="keywords">` of this page; without them the page uses the store's. */
  keywords: seoKeywordsSchema.optional(),
});

export const sitePageSchema = z.object({
  id: idSchema.optional(),
  kind: z.enum(PAGE_KINDS).optional(),
  slug: slugFormatSchema,
  isHome: z.boolean().default(false),
  name: z.string().trim().min(1).max(80),
  /**
   * The page's name in each language it has, so live menus name it in the
   * visitor's language (`name` is the default language's). Absent from
   * revisions published before 2026-11-14: menus then use `name`. Any store
   * language since F-144a; other keys are dropped, as before.
   */
  names: z
    .preprocess(
      (value) => (value && typeof value === "object" && !Array.isArray(value) ? languageKeysOnly(value as Record<string, unknown>) : value),
      z.partialRecord(storeLanguageSchema, z.string().trim().min(1).max(80).optional()),
    )
    .optional(),
  showInNav: z.boolean().optional(),
  seo: pageSeoSchema.default({}),
  content: pageContentSchema,
});
export type SitePage = z.output<typeof sitePageSchema>;

/** Theme › Motion intensity (motion v2); unset means `normal`. */
export const MOTION_INTENSITIES = ["subtle", "normal", "expressive"] as const;
export type MotionIntensity = (typeof MOTION_INTENSITIES)[number];

/** Theme tokens. Seller custom CSS is intentionally not part of the schema (stripped). */
/** The product stage ratios (width:height). */
export const PRODUCT_STAGE_RATIOS = ["1:1", "4:5", "3:4"] as const;
export type ProductStageRatio = (typeof PRODUCT_STAGE_RATIOS)[number];

export const designSystemSchema = z.object({
  colors: z
    .object({
      primary: colorSchema.optional(),
      secondary: colorSchema.optional(),
      background: colorSchema.optional(),
      foreground: colorSchema.optional(),
      muted: colorSchema.optional(),
      border: colorSchema.optional(),
      accent: colorSchema.optional(),
      destructive: colorSchema.optional(),
    })
    .default({}),
  typography: z
    .object({
      headingFont: fontSchema.optional(),
      bodyFont: fontSchema.optional(),
      arabicFont: fontSchema.optional(),
      /** The English storefront's fonts (owner, 2026-11-28); unset = `headingFont` / `bodyFont`. */
      headingFontEn: fontSchema.optional(),
      bodyFontEn: fontSchema.optional(),
      baseFontSize: z.number().min(10).max(32).optional(),
      scaleRatio: z.number().min(1).max(2).optional(),
    })
    .default({}),
  spacing: z
    .object({
      containerMaxWidth: z.number().int().min(320).max(2560).optional(),
      sectionPaddingY: z.number().min(0).max(400).optional(),
      borderRadius: z.number().min(0).max(64).optional(),
      /**
       * Product stage (docs/systems/plan.md §4.5): one frame for every product
       * photo in a product list, so photos with any background and shape look
       * uniform. Unset = each design keeps its own frame (every site saved
       * before 2026-11-11). A value that is not known is dropped, never an
       * error. It lives under `spacing` because that is a stored column of
       * `store_design_systems`: a new top-level key is dropped on every save
       * until it gets a column of its own (what happened to `motion`, 0162).
       */
      productStage: z
        .object({
          ratio: z.enum(PRODUCT_STAGE_RATIOS).optional().catch(undefined),
          fit: z.enum(["contain", "cover"]).optional().catch(undefined),
          background: colorSchema.optional().catch(undefined),
          /** Space between the frame and the photo, in px (contain only). */
          padding: z.number().int().min(0).max(48).optional().catch(undefined),
        })
        .optional()
        .catch(undefined),
    })
    .default({}),
  /**
   * Theme › Animations (docs/section-rules.md §6.6): both switches on unless
   * set to false (`reveal` is the master switch). `default`: what a section
   * set to Inherit plays (`auto`, each element's own reveal, when unset);
   * `speed`: normal when unset. A value that isn't known is dropped, never
   * an error, so an old or hand-edited site still loads.
   */
  motion: z
    .object({
      reveal: z.boolean().optional(),
      hoverZoom: z.boolean().optional(),
      default: animationDefaultSchema.optional().catch(undefined),
      speed: animationSpeedSchema.optional().catch(undefined),
      /** Motion v2 (docs/motion-v2-plan.md): normal when unset (the editor stores nothing for normal). */
      intensity: z.enum(MOTION_INTENSITIES).optional().catch(undefined),
    })
    .optional(),
});
export type DesignSystem = z.output<typeof designSystemSchema>;

export const siteSettingsSchema = z
  .object({
    defaultLocale: z.enum(SUPPORTED_LOCALES).default("ar"),
    locales: z.array(z.enum(SUPPORTED_LOCALES)).min(1).max(SUPPORTED_LOCALES.length).default(["ar", "en"]),
  })
  .refine((s) => new Set(s.locales).size === s.locales.length, {
    message: "duplicate_locale",
    path: ["locales"],
  })
  .refine((s) => s.locales.includes(s.defaultLocale), {
    message: "default_locale_not_enabled",
    path: ["defaultLocale"],
  });
export type SiteSettings = z.output<typeof siteSettingsSchema>;

export const siteConfigSchema = z
  .object({
    schemaVersion: z.literal(SITE_CONFIG_VERSION),
    designSystem: designSystemSchema.default({ colors: {}, typography: {}, spacing: {} }),
    header: sectionInstanceSchema.nullable().default(null),
    footer: sectionInstanceSchema.nullable().default(null),
    settings: siteSettingsSchema.default({ defaultLocale: "ar", locales: ["ar", "en"] }),
    pages: z.array(sitePageSchema).min(1).max(MAX_PAGES),
    /** The files all pages share (F-148); absent on every site made before them. */
    theme: themeFilesSchema.optional(),
  })
  .superRefine((config, ctx) => {
    const homes = config.pages.filter((p) => p.isHome).length;
    if (homes !== 1) {
      ctx.addIssue({ code: "custom", message: "exactly_one_home_page", path: ["pages"] });
    }
    for (const kind of TEMPLATE_PAGE_KINDS) {
      if (config.pages.filter((p) => p.kind === kind).length > 1) {
        ctx.addIssue({ code: "custom", message: kind === "product" ? "one_product_page" : "one_template_page", path: ["pages"] });
      }
    }
    const seen = new Set<string>();
    config.pages.forEach((page, index) => {
      if (seen.has(page.slug)) {
        ctx.addIssue({ code: "custom", message: "duplicate_slug", path: ["pages", index, "slug"] });
      }
      seen.add(page.slug);
      const kind = pageKindOf(page.kind);
      const isProduct = kind === "product";
      if (kind !== "page" && page.slug !== templatePageSlug(kind)) {
        ctx.addIssue({ code: "custom", message: isProduct ? "product_page_slug" : "template_page_slug", path: ["pages", index, "slug"] });
      } else if (kind === "page" && ((RESERVED_PAGE_SLUGS as readonly string[]).includes(page.slug) || isTemplatePageSlug(page.slug))) {
        ctx.addIssue({ code: "custom", message: "reserved_slug", path: ["pages", index, "slug"] });
      }
      if (kind !== "page" && page.isHome) {
        ctx.addIssue({ code: "custom", message: isProduct ? "product_page_not_home" : "template_page_not_home", path: ["pages", index, "isHome"] });
      }
    });
  });

export type SiteConfig = z.output<typeof siteConfigSchema>;
export type SiteConfigInput = z.input<typeof siteConfigSchema>;
