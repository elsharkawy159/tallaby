import type { AmountProblem, SheetOptionProblem } from "./product-sheet.lib";
import { z } from "zod";

/** Products in a seller's file: the limits and the columns. The browser reads the file; a server checks every row again. */

export const BULK_LIMITS = {
  maxFileBytes: 5 * 1024 * 1024,
  maxProducts: 500,
  maxPdfPages: 20,
  /**
   * Every PDF page is billed like an image, so a call reads a few at a time. A call
   * costs creditsForItems(pages, PDF_PAGES_PER_CREDIT) (F-136): 2 for a full call.
   */
  pdfPagesPerCall: 4,
  /** Under Vercel's 4.5 MB request body limit. */
  maxPdfChunkBytes: 4.4 * 1024 * 1024,
  /** Rows one PDF call may return (output is billed at six times the input). */
  maxRowsPerPdfCall: 60,
  maxColumns: 40,
  /** What the mapping call sees: headers and a few cut samples, never the sheet. */
  samplesPerColumn: 3,
  maxSampleChars: 60,
  maxHeaderChars: 60,
  /**
   * Rows sent to the server, and to the model, at a time. A whole number of
   * credit groups (BULK_PRODUCTS_PER_CREDIT), so a full batch wastes no credit.
   */
  batchSize: 10,
  maxCellChars: 5000,
  /** Sheet row numbers the server accepts: the 500 products plus blank lines between them. */
  maxRowNumber: 20_000,
  maxImagesPerProduct: 3,
  /** Photos already in Tallaby, as Export writes them: nothing to download. */
  maxStoredImages: 20,
  maxVariantsPerProduct: 30,
  maxPrice: 10_000_000,
  maxStock: 1_000_000,
  maxSkuLength: 100,
  /** Characters of a seller's text the copy call reads for one row. */
  promptNameChars: 150,
  promptDescriptionChars: 400,
  promptHintChars: 60,
} as const;

/** The columns a file can fill. `cost` is read so it is never taken for the price; products have no cost field yet. */
export const BULK_FIELDS = [
  "name",
  "nameAr",
  "nameEn",
  "description",
  "descriptionAr",
  "descriptionEn",
  "price",
  "salePrice",
  "cost",
  "stock",
  "sku",
  "category",
  "brand",
  "images",
  "colors",
  "sizes",
  "option1",
  "values1",
  "option2",
  "values2",
  "option3",
  "values3",
  "weight",
  "condition",
  "seoTitle",
  "seoDescription",
  "status",
] as const;
export type BulkField = (typeof BULK_FIELDS)[number];

/** Column index per field; null = not in this file. */
export type ColumnMapping = Record<BulkField, number | null>;

const cell = z.string().max(BULK_LIMITS.maxCellChars).optional();

/** One row after the mapping: still the seller's text, checked again on the server. */
export const mappedRowSchema = z
  .object({
    row: z.number().int().min(1).max(BULK_LIMITS.maxRowNumber),
    name: cell,
    nameAr: cell,
    nameEn: cell,
    description: cell,
    descriptionAr: cell,
    descriptionEn: cell,
    price: cell,
    salePrice: cell,
    cost: cell,
    stock: cell,
    sku: cell,
    category: cell,
    brand: cell,
    images: cell,
    colors: cell,
    sizes: cell,
    option1: cell,
    values1: cell,
    option2: cell,
    values2: cell,
    option3: cell,
    values3: cell,
    weight: cell,
    condition: cell,
    seoTitle: cell,
    seoDescription: cell,
    status: cell,
  })
  .strict();
export type MappedRow = z.infer<typeof mappedRowSchema>;

/** Why a row can't be added. Labels: `bulkFileImport.problems.*`. */
export type BulkProblem = "noName" | "noPrice" | "badPrice" | "badSku" | "duplicateSku" | "duplicateRow" | "noCategory" | SheetOptionProblem | AmountProblem;

/** Why a product was saved as a draft, or what it lost. Labels: `bulkFileImport.notes.*`. */
export type BulkNote =
  | "noImage"
  | "imageFailed"
  | "imageNotHttps"
  | "noStock"
  /** The code isn't sure of the category: hidden until the seller checks it. */
  | "checkCategory"
  /** The same, but the file says Active: live, with our closest category. */
  | "categoryGuessed"
  /** The name doesn't look like a product, or the AI's translation looks borrowed: hidden until checked. */
  | "checkName"
  | "saleIgnored"
  | "variantsIgnored"
  | "accountRestricted";
