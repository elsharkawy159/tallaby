import { z } from "zod";
import { MAX_BLOCK_NAME_LENGTH } from "@workspace/lib/store-sites/blocks";
import { IMPORT_MAX_BYTES } from "@workspace/store-sections/code-import-types";

/** Most products a pasted product grid can be given (a `product_list` setting's own limit). */
export const IMPORT_MAX_PRODUCTS = 24;

/** Whether the pasted text is over the converter's cap, counted before anything reads it. */
export function isImportTooLarge(html: unknown): boolean {
  // A UTF-16 unit is at least one byte, so a very long text is refused without counting it.
  return typeof html === "string" && (html.length > IMPORT_MAX_BYTES || Buffer.byteLength(html, "utf8") > IMPORT_MAX_BYTES);
}

/** The input of `importHtml` (ROADMAP F-119e). The html is only capped here; the converter treats it as untrusted. */
export const importHtmlInputSchema = z.object({
  html: z.string().refine((html) => !isImportTooLarge(html)),
  useStoreProducts: z.boolean().optional(),
  productIds: z.array(z.string().uuid()).max(IMPORT_MAX_PRODUCTS).optional(),
  buyProductId: z.string().uuid().optional(),
  locale: z.enum(["ar", "en"]),
});

/** A little over the real limit: the service trims the name, then checks it. */
export const blockNameSchema = z.string().max(MAX_BLOCK_NAME_LENGTH * 2);
export const blockIdSchema = z.string().uuid();

/** My Blocks. `instance` is only checked to be an object: the service validates it like a draft and caps its size. */
export const saveBlockInputSchema = z.object({ name: blockNameSchema, instance: z.record(z.string(), z.unknown()) });
