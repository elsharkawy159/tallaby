import { generateStructured, type GenerateContentPart } from "@workspace/ai"
import type { TaxonomyScope } from "@workspace/lib/stores/scope/server"
import { loadSellerTaxonomyOptions } from "../../categories-brands/categories-brands.data"
import {
  AUTOFILL_CALL_OPTIONS,
  AUTOFILL_FEATURE,
  productAutofillOutputSchema,
  type AutofillInput,
  type ProductAutofillOutput,
} from "./ai-autofill.dto"
import { cairoToday, cleanAutofillOutput } from "./ai-autofill.lib"
import { AUTOFILL_SYSTEM_RULES, autofillRequestText } from "./ai-autofill-prompt.lib"

/**
 * Server side of the AI product autofill (PLAN.md AI-1). Called only by the
 * route handler, after the session, limits and input have been checked. The
 * output only fills a form the seller reviews; nothing is saved here.
 * Cost rules: docs/ai.md.
 */

/** Store category names in the prompt: what a full list was before F-125. */
const PROMPT_STORE_CATEGORIES = 300

export type AutofillRun = {
  output: ProductAutofillOutput
  /** True when the answer came from the result cache (no model call, not counted toward the cap). */
  cached: boolean
  /** The logged answer (0225), for Like or Dislike. */
  messageId?: string
}

export async function autofillProduct(
  /**
   * The seller and the checked store (F-87d): the prompt names that store's own
   * category names only (a short list the seller owns, docs/ai.md rule 2; the
   * Tallaby category is matched in code from `categoryHint`). The names are part
   * of the prompt, so the result cache never mixes stores.
   */
  taxonomy: TaxonomyScope,
  input: AutofillInput,
  /** Its own usage-log name when another feature calls this (the AI Store Builder). */
  options: { feature?: string; refId?: string } = {},
): Promise<AutofillRun> {
  const { sellerId } = taxonomy
  const today = cairoToday()
  // Brands are matched in code on the client from the output's brandName, never listed in the prompt.
  const owned = await loadSellerTaxonomyOptions(taxonomy, { brands: false })
  // A store may have 1,000 categories (F-125); the prompt names the first ones only, each once (docs/ai.md: every input is capped).
  const storeCategories = [...new Set(owned.categories.map((c) => c.nameAr || c.name).filter(Boolean))].slice(0, PROMPT_STORE_CATEGORIES)

  const content: GenerateContentPart[] = [
    {
      type: "text",
      text: autofillRequestText(
        { ...input, imageCount: input.images.length, hasPdf: Boolean(input.pdf) },
        { today, storeCategories },
      ),
    },
    ...input.images.map((image) => ({ type: "image" as const, data: image.data, mediaType: image.mediaType })),
    ...(input.pdf ? [{ type: "file" as const, data: input.pdf.data, mediaType: input.pdf.mediaType }] : []),
  ]

  const { object, cached, messageId } = await generateStructured({
    feature: options.feature ?? AUTOFILL_FEATURE,
    refId: options.refId,
    // The seller's own words, not the whole prompt; a fill from photos alone says so in the media count.
    messageLog: { request: input.text, storeId: taxonomy.storeId },
    sellerId,
    // Fast tier, medium media resolution, minimal thinking, 10-minute result cache (shared with Admin).
    ...AUTOFILL_CALL_OPTIONS,
    schema: productAutofillOutputSchema,
    system: AUTOFILL_SYSTEM_RULES,
    content,
  })

  return {
    cached: Boolean(cached),
    ...(messageId && { messageId }),
    output: cleanAutofillOutput(object, {
      // In edit mode the current price and stock are the seller's own figures.
      sellerText: input.current ? `${input.text}\n${input.current}` : input.text,
      hasPdf: Boolean(input.pdf),
      imageCount: input.images.length,
      today,
    }),
  }
}
