"use server";

import { applyInvalidation, souqTags } from "@workspace/cache";
import { getSouqExclusionTables, setSouqProductsListed } from "@workspace/lib/souq/seller/server";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import { souqListingInputSchema } from "./souq.dto";

/**
 * Store settings › Tallaby Souq (docs/plans/souq-marketplace.md §8, F-118f): the
 * per-product "List on Tallaby Souq" switch. `storeId` is explicit and checked
 * against the session (CLAUDE.md rule 5); the SQL touches only that store's
 * products and only the seller's own rows (an Admin hide stays). Saving purges
 * the public Souq catalog (`souq:catalog`, broadcast to the other apps).
 */

const saveLimiter = createRateLimiter({ limit: 60, windowMs: 10 * 60_000 });

export type SouqListingResult =
  | { success: true; count: number }
  | { success: false; error: "invalid" | "readOnly" | "notFound" | "rateLimited" | "unavailable" | "generic" };

export async function setSouqListingAction(storeId: string, input: unknown): Promise<SouqListingResult> {
  try {
    const { seller, store } = await requireStoreOrStaff(String(storeId), "store.settings", { forWrite: true });
    const parsed = souqListingInputSchema.safeParse(input);
    if (!parsed.success) return { success: false, error: "invalid" };
    if (!saveLimiter.check(`store-souq:${seller.sellerId}`)) return { success: false, error: "rateLimited" };
    if (!(await getSouqExclusionTables()).products) return { success: false, error: "unavailable" };

    const value = parsed.data;
    const count = await setSouqProductsListed({
      sellerId: seller.sellerId,
      storeId: store.id,
      listed: value.listed,
      target: "all" in value ? { all: true, q: value.q ?? null } : { ids: [...new Set(value.productIds)] },
    });

    if (count > 0) await applyInvalidation({ tags: [souqTags.catalog()], paths: [] }, { from: "dashboard", mode: "action" });
    revalidateDashboardPath(`/stores/${store.id}/settings/souq`);
    return { success: true, count };
  } catch (error) {
    if (isAccessError(error)) {
      return { success: false, error: error.code === "store_read_only" ? "readOnly" : "notFound" };
    }
    console.error("[store-souq] save failed", (error as Error)?.message);
    return { success: false, error: "generic" };
  }
}
