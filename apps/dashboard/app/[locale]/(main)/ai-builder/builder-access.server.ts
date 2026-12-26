import { aiConfigured } from "@workspace/ai";
import { readRenderSwitch } from "@/lib/stores/platform-switches.server";

/**
 * The switch for the AI Store Builder (ROADMAP.md F-54). Off unless set: the
 * entry links are hidden and the routes answer 404. It stays off in production
 * until 0141 is applied there and the live cost measurement has run (docs/ai.md
 * rule 12; design note §2, §9).
 */
// On by default (owner, 2026-11-09); STORE_BUILDER_AI_ENABLED=0 is the kill switch.
export const builderEnabled = () => process.env.STORE_BUILDER_AI_ENABLED !== "0";

/** Sellers who get the home input before everyone (ids, comma separated), to try it on production. */
const testSellers = () => new Set((process.env.AI_STORE_HOME_SELLERS ?? "").split(",").map((id) => id.trim().toLowerCase()).filter(Boolean));

/** "Create my store with AI" on the dashboard home (F-158e): the `ai_store_home` switch, or a test seller. */
export async function aiStoreHomeOn(sellerId: string): Promise<boolean> {
  if (!builderEnabled() || !aiConfigured()) return false;
  return testSellers().has(sellerId.toLowerCase()) || (await readRenderSwitch("ai_store_home").catch(() => false));
}
