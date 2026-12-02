import { z } from "zod";
import { SOUQ_SELLER_MAX_IDS } from "@workspace/lib/souq";

/**
 * Store settings › Tallaby Souq (docs/plans/souq-marketplace.md §8, F-118f): the
 * switch input. Either named products (one, or a page's selection), or every
 * product matching the page's search ("select all N"). The store comes as its
 * own argument and is checked against the session; these ids are re-checked
 * against that store in SQL.
 */
export const souqListingInputSchema = z.union([
  z
    .object({
      listed: z.boolean(),
      productIds: z.array(z.string().uuid()).min(1).max(SOUQ_SELLER_MAX_IDS),
    })
    .strict(),
  z
    .object({
      listed: z.boolean(),
      all: z.literal(true),
      q: z.string().max(100).nullable().optional(),
    })
    .strict(),
]);

export type SouqListingInput = z.infer<typeof souqListingInputSchema>;

/** The page's search and page number from the URL, cleaned. */
export function parseSouqSettingsQuery(params: { q?: string | string[]; page?: string | string[] }): {
  q: string | null;
  page: number;
} {
  const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const q = (first(params.q) ?? "").trim().slice(0, 100);
  const page = Number.parseInt(first(params.page) ?? "1", 10);
  return { q: q === "" ? null : q, page: Number.isFinite(page) && page >= 1 && page <= 10_000 ? page : 1 };
}
