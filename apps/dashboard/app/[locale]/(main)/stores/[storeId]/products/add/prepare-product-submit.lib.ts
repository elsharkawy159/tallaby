import slugify from "slugify"
import type { AddProductFormData, LocalizedFields } from "./add-product.schema"
import { richTextToPlainText } from "@workspace/tiptap/plain-text"
import { cleanKeywords } from "./meta-keywords.lib"
import { splitSellerTaxonomy } from "../categories-brands/categories-brands.lib"

export const toSlug = (value: string) => slugify(value, { lower: true, strict: true })

/** The automatic link: from the English name, else the Arabic name (slugify writes it in Latin letters). */
export const slugFromNames = (localized: { en?: { title?: string }; ar?: { title?: string } }) =>
  toSlug(localized.en?.title?.trim() || localized.ar?.title?.trim() || "")

/** Search-engine limits for the meta title and description. */
export const META_TITLE = { min: 50, max: 60 }
export const META_DESCRIPTION = { min: 150, max: 160 }

/** True when rich-text HTML holds no text and no media (e.g. a bare `<p></p>`). */
export function isEmptyHtml (html: string | undefined): boolean {
  if (!html) return true
  if (/<(img|video|iframe)\b/i.test(html)) return false
  return html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim().length === 0
}

/** Rich text (or plain text) as one line of plain text. */
export function htmlToPlainText (html: string | undefined): string {
  return richTextToPlainText(html).replace(/\s*\n\s*/g, " ")
}

/** Shortens text to `max` characters at a word break, ending with "…". */
export function clip (text: string, max: number) {
  const clean = text.replace(/\s+/g, " ").trim()
  if (clean.length <= max) return clean
  const cut = clean.slice(0, max - 1)
  const lastSpace = cut.lastIndexOf(" ")
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}…`
}

/** The meta title the form fills in until the seller writes their own: the product name. */
export function autoMetaTitle (fields: Pick<LocalizedFields, "title">): string {
  return clip(fields.title ?? "", META_TITLE.max)
}

/** The automatic meta description: the short description, else the detailed description (both rich text). */
export function autoMetaDescription (fields: Pick<LocalizedFields, "description" | "content">): string {
  const source = htmlToPlainText(fields.description) || htmlToPlainText(fields.content)
  return clip(source, META_DESCRIPTION.max)
}

function cleanLocale (fields: LocalizedFields): LocalizedFields {
  const title = fields.title?.trim() ?? ""
  // Rich text (plain text from older products and imports); an emptied editor leaves "<p></p>".
  const description = isEmptyHtml(fields.description) ? "" : (fields.description ?? "").trim()
  return {
    ...fields,
    title,
    description,
    content: isEmptyHtml(fields.content) ? "" : fields.content,
    bulletPoints: (fields.bulletPoints ?? []).map((point) => point.trim()).filter(Boolean),
    metaKeywords: cleanKeywords(fields.metaKeywords),
    // Left empty, SEO comes from the name and description, as the form shows.
    metaTitle: fields.metaTitle?.trim() || autoMetaTitle({ title }),
    metaDescription: fields.metaDescription?.trim() || autoMetaDescription({ description, content: fields.content }),
  }
}

/**
 * A product written only in Arabic: the English version (always saved, and
 * what the English store shows) takes the Arabic text instead of "Untitled".
 * The slug stays the form's single English slug.
 */
function fillEnglishFromArabic (en: LocalizedFields, ar: LocalizedFields): LocalizedFields {
  if (en.title) return en
  return {
    ...en,
    title: ar.title,
    description: en.description || ar.description,
    content: en.content || ar.content,
    bulletPoints: en.bulletPoints?.length ? en.bulletPoints : ar.bulletPoints,
    metaTitle: ar.metaTitle,
    metaDescription: en.metaDescription || ar.metaDescription,
    metaKeywords: en.metaKeywords?.length ? en.metaKeywords : ar.metaKeywords,
  }
}

/** Final tidy-up between the validated form values and the server action. */
export function prepareProductForSubmit (data: AddProductFormData): AddProductFormData {
  const ar = cleanLocale(data.localized.ar)
  return {
    ...data,
    localized: {
      en: fillEnglishFromArabic(cleanLocale(data.localized.en), ar),
      ar,
    },
  }
}

/**
 * Product fields for createProduct / updateProduct. The product cost, the store category, the
 * reviews, live views, stock tracking, customer fields and the product type
 * with its files are saved by their own actions, never written to the row
 * from the form. How it was added (0199) goes with createProduct only.
 */
export function toProductPayload (data: AddProductFormData) {
  const { rest, taxonomy } = splitSellerTaxonomy(prepareProductForSubmit(data))
  const {
    addedVia: _addedVia,
    cost: _cost,
    sellerCategoryName: _typedCategory,
    sellerBrandName: _typedBrand,
    showLiveViews: _liveViews,
    trackStock: _trackStock,
    showLowStockBadge: _lowStockBadge,
    lowStockThreshold: _lowStockThreshold,
    minOrderQuantity: _minOrderQuantity,
    preorderEnabled: _preorderEnabled,
    preorderShipsAt: _preorderShipsAt,
    preorderShipsInDays: _preorderShipsInDays,
    hideWhenOutOfStock: _hideWhenOutOfStock,
    videos: _videos,
    pageOptions: _pageOptions,
    directCheckout: _directCheckout,
    hideFromListings: _hideFromListings,
    sellerReviews: _reviews,
    customerFields: _customerFields,
    productType,
    digitalFiles: _digitalFiles,
    ...payload
  } = rest
  // F-108e: the type the category is for, checked on the server (assertCategoryKindForProduct); not a column, never written.
  const categoryKind = productType === "digital" ? "digital" : "physical"
  // A digital product (F-108a) has no options: an edit removes any it had.
  if (productType === "digital") return { payload: { ...payload, categoryKind, variants: [], variantTypes: [] }, taxonomy }
  // Variant weight (F-150f): always sent, so an emptied field clears it (null = the product's weight).
  const variants = payload.variants?.map((v) => ({ ...v, weightGrams: v.weightGrams ?? null }))
  return { payload: { ...payload, categoryKind, ...(variants && { variants }) }, taxonomy }
}
