import { nicheForIndustry } from "@workspace/lib/stores/niche";
import { STORE_INDUSTRIES, type StoreIndustry } from "@/lib/stores/industries.lib";

export type NewStoreIndustryResult =
  | { ok: true; industry: StoreIndustry; niche: string }
  | { ok: false; error: "industryRequired" | "nicheRequired" };

/**
 * The industry and niche of a store made from the "create a new store" dialog.
 * Both are required: a known STORE_INDUSTRIES id, and a known niche of that
 * same industry (another industry's niche, "Something else" or a made-up id is
 * rejected). Checked on the server; the client's values are never trusted.
 */
export function newStoreIndustry(input: { industry?: unknown; niche?: unknown }): NewStoreIndustryResult {
  const industry =
    typeof input.industry === "string" ? STORE_INDUSTRIES.find((option) => option.id === input.industry) : undefined;
  if (!industry) return { ok: false, error: "industryRequired" };
  const niche = nicheForIndustry(input.niche, industry.id);
  if (!niche) return { ok: false, error: "nicheRequired" };
  return { ok: true, industry, niche };
}
