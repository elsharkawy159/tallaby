"use server";

import { applyInvalidation } from "@workspace/cache";
import { wholeStoreInvalidation } from "@workspace/lib/stores/cache/server";
import { createSharedRateLimiter } from "@workspace/redis";
import { isAccessError, requireStore, resolveStaffStore } from "@/lib/auth/require-seller.server";

/** Once every 10 minutes per store, whoever asks: each refresh makes the next visits rebuild their pages. */
const limiter = createSharedRateLimiter({ name: "store-cache-clear", limit: 1, windowMs: 10 * 60_000 });

export type ClearStoreCacheResult =
  | { success: true }
  | { success: false; error: "wait"; minutes: number }
  | { success: false; error: "generic" };

/** Store settings › General › Clear store cache (F-192). Changes no data. */
export async function clearStoreCacheAction(storeId: string): Promise<ClearStoreCacheResult> {
  try {
    const shared = await resolveStaffStore(String(storeId), "store.settings", { forWrite: true });
    const { seller, store } = shared ?? (await requireStore(String(storeId), { forWrite: true }));
    const allowed = await limiter.consume(store.id);
    if (!allowed.ok) return { success: false, error: "wait", minutes: Math.max(1, Math.ceil(allowed.retryAfterSeconds / 60)) };
    await applyInvalidation(await wholeStoreInvalidation({ id: store.id, sellerId: seller.sellerId, subdomain: store.subdomain }), {
      from: "dashboard",
      mode: "action",
    });
    return { success: true };
  } catch (error) {
    if (!isAccessError(error)) console.error("[store-cache] clear failed", error);
    return { success: false, error: "generic" };
  }
}
