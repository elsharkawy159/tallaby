import { z } from "zod";
import { BULK_SKIP_REASONS } from "../../products/bulk-edit.lib";
import { currencySchema, moneyInputSchema, moneySchema } from "../common.dto";

/** One price change on many products (ROADMAP.md F-17b): preview, then apply. */

/** Most products one change may touch. */
export const PRICE_CHANGE_MAX_PRODUCTS = 2000;

const changeFields = {
  productIds: z.array(z.guid()).min(1).max(500).optional().describe("Change these products. Send exactly one of productIds, storeCategoryId and all."),
  storeCategoryId: z.guid().optional().describe("Change every product of this store category and of every category inside it."),
  all: z.literal(true).optional().describe("Change every product of the store."),
  direction: z.enum(["increase", "decrease"]).describe("Raise or lower the prices."),
  mode: z.enum(["percent", "amount"]).describe("percent of each price, or a fixed amount."),
  value: moneyInputSchema
    .refine((value) => Number(value) > 0, "must be above 0")
    .refine((value) => Number(value) <= 1_000_000, "is too high")
    .describe('"10" with percent is 10%; with amount it is 10 in the store\'s currency. At most "1000" percent.'),
  roundWhole: z
    .boolean()
    .default(true)
    .describe("Round each new price to a whole number. The store's own price rounding rule, when it has one, is applied after it."),
};

type Target = { productIds?: string[]; storeCategoryId?: string; all?: true; mode: string; value: string };
const oneTarget = (v: Target) => [v.productIds, v.storeCategoryId, v.all].filter((x) => x !== undefined).length === 1;
const percentInRange = (v: Target) => v.mode !== "percent" || Number(v.value) <= 1000;

export const previewPriceChangeInputSchema = z
  .object({
    ...changeFields,
    sampleSize: z.coerce.number().int().min(1).max(100).default(20).describe("How many changed products to show, 1 to 100. The counts always cover all of them."),
  })
  .refine(oneTarget, { message: "Send exactly one of productIds, storeCategoryId and all." })
  .refine(percentInRange, { path: ["value"], message: "can't be more than 1000 percent" });
export type PreviewPriceChangeInput = z.input<typeof previewPriceChangeInputSchema>;

export const applyPriceChangeInputSchema = z
  .object({
    ...changeFields,
    previewHash: z
      .string()
      .regex(/^[0-9a-f]{64}$/)
      .optional()
      .describe("The preview's `previewHash`. When the products changed since, nothing is saved and the answer is a conflict. Always send it after a preview."),
  })
  .refine(oneTarget, { message: "Send exactly one of productIds, storeCategoryId and all." })
  .refine(percentInRange, { path: ["value"], message: "can't be more than 1000 percent" });
export type ApplyPriceChangeInput = z.input<typeof applyPriceChangeInputSchema>;

const priceSchema = z.object({
  price: moneySchema.describe("What the customer pays."),
  compareAtPrice: moneySchema.nullable().describe("The crossed-out price, or null."),
});

const counts = {
  matched: z.number().int().describe("Products found."),
  changed: z.number().int().describe("Products whose price, or a variant's price, changes."),
  unchanged: z.number().int().describe("Products whose prices stay the same after rounding."),
  skipped: z
    .array(
      z.object({
        productId: z.string().describe("The product."),
        title: z.string().describe("Its title; empty when it isn't in this store."),
        reason: z.enum(BULK_SKIP_REASONS).describe("priceTooLow: a price would be 0 or less. noPrice: it has no price. notFound: it isn't in this store or is in Trash."),
      }),
    )
    .describe("Products left out whole, with the reason. At most 100 are listed; `skippedCount` counts all."),
  skippedCount: z.number().int().describe("Products left out."),
};

export const previewPriceChangeOutputSchema = z.object({
  ...counts,
  currency: currencySchema,
  sample: z
    .array(
      z.object({
        productId: z.string().describe("The product."),
        title: z.string().describe("Its title."),
        before: priceSchema.describe("Its price now."),
        after: priceSchema.describe("Its price after the change. A crossed-out price moves by the same step, so a discount stays a discount."),
        variantsChanged: z.number().int().describe("Variants with their own price that change too."),
      }),
    )
    .describe("The first changed products."),
  previewHash: z.string().describe("Send it to the apply call to save exactly this."),
});

export const applyPriceChangeOutputSchema = z.object({ ...counts, variantsChanged: z.number().int().describe("Variant prices that changed.") });
