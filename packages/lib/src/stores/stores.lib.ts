/**
 * Pure store rules shared by the dashboard and server code (PLAN.md §8.0,
 * P1-04). No database imports.
 */
import { storeAddressSchema } from "./store-address.lib";
import { z } from "zod";
import { CURRENCY_LABELS, STORE_CURRENCY_CODES, isCurrencyLabelFor } from "../utils/formatPrice";
import { SOCIAL_PLATFORM_KEYS, SOCIAL_VALUE_MAX, formatPhone, getSocialPlatform, normalizeSocialLink } from "@workspace/store-sections/social";
import { SUBDOMAIN_MAX_LENGTH, normalizeSubdomain, validateSubdomain, type SubdomainProblem } from "../storefront";
import { readSeoKeywords, seoKeywordsSchema } from "@workspace/store-sections/seo-keywords";
import { TITLE_TEMPLATE_TOKEN } from "./seo-defaults.lib";
import { DEFAULT_CAPABLE_LANGUAGES, STORE_LANGUAGE_CODES, type StoreLanguage } from "../i18n/store-languages";
import { canUseStoreLanguages } from "../plans";

// The niche id pattern only: a regex, no niche data in this file.
const STORE_NICHE_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,62}$/;

export * from "./seo-defaults.lib";
export {
  SEO_KEYWORDS_MAX,
  SEO_KEYWORD_MAX_LENGTH,
  normalizeSeoKeywords,
  readSeoKeywords,
  seoKeywordsSchema,
} from "@workspace/store-sections/seo-keywords";

export const STORE_STATUSES = ["active", "archived", "suspended"] as const;
export type StoreStatus = (typeof STORE_STATUSES)[number];

/**
 * A store's content languages: every registry code (ROADMAP.md F-144a). Not
 * Tallaby's own app languages (`AppLocale`, ar/en). Adding one other than
 * ar/en is gated on the server (`languageChangeDecision`).
 */
export const STORE_LOCALES = STORE_LANGUAGE_CODES;
export type StoreLocale = StoreLanguage;

export type StoreSubdomainStatus = "available" | "taken" | SubdomainProblem;

const SUFFIXES = ["store", "shop", "eg", "online", "2", "3"];

/**
 * Alternative subdomains to offer when `base` is taken: `{base}-store`,
 * `{base}-shop`, … trimmed to the length limit and validated. The caller
 * filters out the ones that are taken too.
 */
export function subdomainCandidates(base: string): string[] {
  const clean = normalizeSubdomain(base).replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  if (!clean) return [];
  const out: string[] = [];
  for (const suffix of SUFFIXES) {
    const head = clean.slice(0, SUBDOMAIN_MAX_LENGTH - suffix.length - 1).replace(/-$/, "");
    const candidate = `${head}-${suffix}`;
    if (candidate !== clean && !out.includes(candidate) && validateSubdomain(candidate) === null) {
      out.push(candidate);
    }
  }
  return out;
}

export const storeNameSchema = z.string().trim().min(2).max(80);

export const createStoreInputSchema = z.object({
  name: storeNameSchema,
  subdomain: z.string().transform(normalizeSubdomain),
  /**
   * The industry and niche picked on the new-store form, saved with the row
   * so the starting site already knows the trade (ROADMAP F-139). The niche
   * is kept only when it belongs to the category's industry, like Store
   * settings › General.
   */
  storeCategory: z.string().trim().max(80).optional(),
  storeCategoryAr: z.string().trim().max(80).optional(),
  niche: z.string().trim().max(64).optional(),
});
export type CreateStoreInput = z.input<typeof createStoreInputSchema>;

// An https URL, or a path inside a Tallaby storage bucket (older logos are
// stored as `logos/abc.png` in the `sellers` bucket). Never other schemes.
const STORAGE_PATH = /^(?!.*\.\.)[A-Za-z0-9][A-Za-z0-9/_.-]{0,500}$/;
const httpUrl = z
  .string()
  .trim()
  .max(2048)
  .refine(
    (v) => /^https:\/\/[^\s]+$/i.test(v) || /^http:\/\/localhost[:/]/i.test(v) || STORAGE_PATH.test(v),
    "invalid_url",
  );

const optionalText = (max: number) => z.string().trim().max(max).nullable().optional();

// Any way an Egyptian types a number (01…, +20…, Arabic digits) is accepted
// and saved as `01xxxxxxxxx`; other countries as `+<code><number>`.
const contactPhone = z
  .string()
  .max(40)
  .transform((v, ctx) => {
    const phone = formatPhone(v);
    if (!phone) ctx.addIssue({ code: "custom", message: "invalid_phone" });
    return phone ?? v;
  });

export const storeContactSchema = z
  .object({
    phone: contactPhone.optional(),
    whatsapp: contactPhone.optional(),
    email: z.email().max(254).optional(),
    /** The store's address; absent keeps the saved one, null (or nothing filled) removes it. */
    address: storeAddressSchema.nullable().optional(),
  })
  .strict();

/**
 * Store settings › General (PLAN.md §7.3). `.strict()` refuses keys that are
 * not settings, so a client can never set seller_id, status, is_primary, …
 */
export const storeGeneralSettingsSchema = z
  .object({
    name: storeNameSchema.optional(),
    description: optionalText(2000),
    storeCategory: optionalText(80),
    storeCategoryAr: optionalText(80),
    logoUrl: httpUrl.nullable().optional(),
    faviconUrl: httpUrl.nullable().optional(),
    bannerUrl: httpUrl.nullable().optional(),
    contact: storeContactSchema.optional(),
    /** Arabic or English only until F-144b (DEFAULT_CAPABLE_LANGUAGES); extra languages can be any registry code. */
    defaultLocale: z.enum(DEFAULT_CAPABLE_LANGUAGES).optional(),
    /** Registry codes, duplicates dropped (first one kept). */
    supportedLocales: z
      .array(z.enum(STORE_LOCALES))
      .min(1)
      .max(STORE_LOCALES.length)
      .transform((codes) => [...new Set(codes)])
      .optional(),
    /** The website currency (stores.settings.currency); display only, amounts are not converted. */
    currency: z.enum(STORE_CURRENCY_CODES).optional(),
    /** How prices are labelled on this store's site (stores.settings.currencyLabel); one of the currency's symbols. */
    currencyLabel: z.enum(CURRENCY_LABELS).optional(),
    /**
     * What the store sells most (stores.settings.niche), a niche id; null
     * removes it, absent keeps it. Only its shape is checked here: the server
     * drops an unknown niche or one of another industry (store-niche.lib.ts).
     */
    niche: z.string().trim().regex(STORE_NICHE_ID_PATTERN).nullable().optional(),
    // The catalog mode is set with its product selection (storeCatalogInputSchema).
  })
  .strict()
  .refine(
    (s) => !s.defaultLocale || !s.supportedLocales || s.supportedLocales.includes(s.defaultLocale),
    { message: "default_locale_not_supported", path: ["defaultLocale"] },
  )
  // Currency and label are saved together, and the label must belong to the currency.
  .refine((s) => (!s.currency && !s.currencyLabel) || (s.currency && isCurrencyLabelFor(s.currency, s.currencyLabel)), {
    message: "currency_label_mismatch",
    path: ["currencyLabel"],
  });
export type StoreGeneralSettings = z.output<typeof storeGeneralSettingsSchema>;

export type LanguageChangeDecision =
  | {
      ok: true;
      /** Languages other than ar/en this save adds; their shared storefront UI words are requested. */
      addedExtra: StoreLanguage[];
    }
  | { ok: false; error: "invalid_input" | "language_limit" };

/**
 * Whether a store may go from `before` to `after` content languages
 * (ROADMAP.md F-144a; the server reads `plan` and `switchOn` in the save's
 * transaction):
 * - adding a language other than ar/en needs the `store_languages_any` switch;
 * - the plan limit (Free 2, Pro unlimited) applies only when the count grows,
 *   so a lapsed Pro store keeps what it has and removing is always allowed.
 * `plan` is the plan that applies now (`effectivePlanId(seller)`).
 */
export function languageChangeDecision(input: {
  before: readonly string[];
  after: readonly StoreLanguage[];
  plan: string | null | undefined;
  switchOn: boolean;
}): LanguageChangeDecision {
  const before = new Set(input.before);
  const after = [...new Set(input.after)];
  const appLanguages: readonly string[] = DEFAULT_CAPABLE_LANGUAGES;
  const addedExtra = after.filter((code) => !before.has(code) && !appLanguages.includes(code));
  if (addedExtra.length > 0 && !input.switchOn) return { ok: false, error: "invalid_input" };
  if (after.length > before.size && !canUseStoreLanguages(input.plan, after.length)) {
    return { ok: false, error: "language_limit" };
  }
  return { ok: true, addedExtra };
}

export const STORE_CATALOG_MODES = ["all", "selected"] as const;
export type StoreCatalogMode = (typeof STORE_CATALOG_MODES)[number];
export const STORE_CATALOG_MAX_PRODUCTS = 1000;

/**
 * Store settings › Catalog (PLAN.md D24). "all" = every active product of the
 * seller; "selected" = only `productIds`, in this order. Duplicates are dropped.
 */
export const storeCatalogInputSchema = z
  .object({
    mode: z.enum(STORE_CATALOG_MODES),
    productIds: z
      .array(z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i))
      .max(STORE_CATALOG_MAX_PRODUCTS)
      .transform((ids) => [...new Set(ids.map((id) => id.toLowerCase()))]),
  })
  .strict();
export type StoreCatalogInput = z.input<typeof storeCatalogInputSchema>;

/**
 * Website › Social media (PLAN.md §8.8, P4-15): `stores.contact.social`.
 * One entry per platform; every value is normalized to the platform's https
 * URL (`normalizeSocialLink`), so a link can only point at that platform.
 */
export const storeSocialLinkSchema = z
  .object({
    platform: z.enum(SOCIAL_PLATFORM_KEYS),
    value: z.string().trim().min(1).max(SOCIAL_VALUE_MAX),
    enabled: z.boolean(),
    order: z.number().int().min(0).max(100),
  })
  .strict()
  .transform((link, ctx) => {
    const url = normalizeSocialLink(link.platform, link.value);
    if (!url) {
      ctx.addIssue({ code: "custom", message: "invalid_social_link", path: ["value"] });
      return z.NEVER;
    }
    return { ...link, value: url };
  });

export const storeSocialLinksSchema = z
  .array(storeSocialLinkSchema)
  .max(SOCIAL_PLATFORM_KEYS.length)
  .refine((links) => new Set(links.map((l) => l.platform)).size === links.length, "duplicate_platform")
  .transform((links) => [...links].sort((a, b) => a.order - b.order).map((link, order) => ({ ...link, order })));
export type StoreSocialLink = z.output<typeof storeSocialLinkSchema>;

/**
 * The stored social list of a `stores.contact` value, re-validated on read
 * (entries that no longer validate are dropped), in display order.
 */
export function readStoreSocialLinks(contact: unknown): StoreSocialLink[] {
  const raw = (contact as { social?: unknown } | null)?.social;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => storeSocialLinkSchema.safeParse(entry))
    .filter((r) => r.success)
    .map((r) => r.data)
    .sort((a, b) => a.order - b.order);
}

export { getSocialPlatform };

/** Enabled links as the storefront renders them (`RenderContext.store.social`). */
export function publicStoreSocialLinks(contact: unknown): { platform: string; url: string }[] {
  return readStoreSocialLinks(contact)
    .filter((link) => link.enabled)
    .map((link) => ({ platform: link.platform, url: link.value }));
}

/**
 * Google Search Console "HTML tag" token. The storefront renders it only as
 * the content of `<meta name="google-site-verification">` through Next
 * metadata (escaped), never as raw HTML; the pattern also rules out quotes
 * and angle brackets.
 */
export const GOOGLE_SITE_VERIFICATION_RE = /^[A-Za-z0-9_-]{10,100}$/;
/**
 * Meta Business Manager "Meta-tag" domain verification token (Apps › Meta
 * Pixel), kept in `stores.seo.facebookDomainVerification`. Rendered the same
 * way, only as the content of `<meta name="facebook-domain-verification">`.
 */
export const FACEBOOK_DOMAIN_VERIFICATION_RE = /^[A-Za-z0-9]{10,100}$/;

const blankToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);

const titleTemplate = z
  .string()
  .trim()
  .max(120)
  .refine((v) => v.split(TITLE_TEMPLATE_TOKEN).length === 2, "invalid_title_template");
const seoDescription = z.string().trim().max(320);
const googleSiteVerification = z.string().trim().regex(GOOGLE_SITE_VERIFICATION_RE, "invalid_verification_token");
const facebookDomainVerification = z
  .string()
  .trim()
  .regex(FACEBOOK_DOMAIN_VERIFICATION_RE, "invalid_verification_token");

/** Apps › Google Search Console: a token, or empty to remove it. */
export const googleSiteVerificationSchema = z.preprocess(blankToNull, googleSiteVerification.nullable());

/** Apps › Meta Pixel › Domain verification: a token, or empty to remove it. */
export const facebookDomainVerificationSchema = z.preprocess(blankToNull, facebookDomainVerification.nullable());

/**
 * Website › Domain & SEO › SEO (PLAN.md §7.3, P4-14), stored in `stores.seo`.
 * Saved as a whole form; an empty field is `null` (removed). Applies at once:
 * the storefront layout reads it live; page-level builder SEO still overrides
 * the title and description of its page.
 */
export const storeSeoSchema = z
  .object({
    titleTemplate: z.preprocess(blankToNull, titleTemplate.nullable()),
    description: z.preprocess(blankToNull, seoDescription.nullable()),
    shareImageUrl: z.preprocess(blankToNull, httpUrl.nullable()),
    /** false = ask search engines not to index the store (noindex, no sitemap). */
    indexing: z.boolean(),
    /**
     * Apps › Google Search Console saves it (2026-11-27); the Website › SEO
     * form no longer sends it. Optional, so a caller that doesn't send it
     * keeps the saved token; empty removes it.
     */
    googleSiteVerification: googleSiteVerificationSchema.optional(),
    /**
     * `<meta name="keywords">` of the store (Website › SEO). Optional, so a
     * caller that doesn't send it keeps the saved list; an empty list removes it.
     */
    keywords: seoKeywordsSchema
      .nullable()
      .optional()
      .transform((list) => (list === undefined ? undefined : list?.length ? list : null)),
  })
  .strict();
export type StoreSeoInput = z.input<typeof storeSeoSchema>;

export type StoreSeo = {
  titleTemplate: string | null;
  description: string | null;
  shareImageUrl: string | null;
  indexing: boolean;
  /** Not part of the SEO form (Apps › Google Search Console saves it); the form keeps it. */
  googleSiteVerification: string | null;
  /** Not part of the SEO form (Apps › Meta Pixel saves it); the form keeps it. */
  facebookDomainVerification: string | null;
  /** Cleaned and capped; empty = the storefront uses storeDefaultKeywords. */
  keywords: string[];
};

export const DEFAULT_STORE_SEO: StoreSeo = {
  titleTemplate: null,
  description: null,
  shareImageUrl: null,
  indexing: true,
  googleSiteVerification: null,
  facebookDomainVerification: null,
  keywords: [],
};

/**
 * Reads `stores.seo` for rendering. Field by field, so one bad value (an old
 * row, a manual edit) drops only that field, and every value is re-validated
 * at render time, the verification token included.
 */
export function parseStoreSeo(raw: unknown): StoreSeo {
  const value = (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  const pick = <T>(schema: z.ZodType<T>, v: unknown): T | null => {
    const parsed = schema.safeParse(v);
    return parsed.success ? parsed.data : null;
  };
  return {
    titleTemplate: pick(titleTemplate, value.titleTemplate) || null,
    description: pick(seoDescription, value.description) || null,
    shareImageUrl: pick(httpUrl, value.shareImageUrl) || null,
    indexing: value.indexing !== false,
    googleSiteVerification: pick(googleSiteVerification, value.googleSiteVerification),
    facebookDomainVerification: pick(facebookDomainVerification, value.facebookDomainVerification),
    keywords: readSeoKeywords(value.keywords),
  };
}

/** How long a seller can restore a store they deleted (F-192). */
export const DELETED_STORE_RESTORE_DAYS = 30;

const plainName = (name: string) => name.normalize("NFC").replace(/\s+/g, " ").trim();

/** The name typed to confirm a deletion is the store's: spaces around and between words don't matter. */
export function sameStoreName(typed: string, name: string): boolean {
  return plainName(typed) === plainName(name);
}
