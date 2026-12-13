import { cache } from "react";
import { getStoreShippingMode } from "@workspace/lib/stores/server";

/**
 * Whether the selected store ships its orders itself: the sidebar shows "Your own riders" and the
 * command palette lists it only then (owner, 2026-11-27; the page stays open by URL). Scoped to the
 * seller and the store (CLAUDE.md rule 5), memoized per request only (never cached, rule 8): the
 * sidebar and the header read it once. A failed read hides the link.
 */
export const storeShipsItself = cache(
  async (sellerId: string, storeId: string | null): Promise<boolean> =>
    storeId ? getStoreShippingMode(sellerId, storeId).then((mode) => mode === "self", () => false) : false,
);
