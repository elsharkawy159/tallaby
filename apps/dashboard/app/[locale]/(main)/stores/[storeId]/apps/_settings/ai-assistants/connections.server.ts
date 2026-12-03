"use server";

import { z } from "zod";
import { logServerError } from "@workspace/db/log";
import { revokeAgentGrant } from "@workspace/lib/agents/server";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";

/** Its own limit, so a busy seller can always disconnect an assistant. */
const limiter = createRateLimiter({ limit: 60, windowMs: 60_000 });

export type DisconnectResult = { success: true } | { success: false; error: "notFound" | "rateLimited" | "generic" };

/**
 * Disconnects one assistant from the seller's account (F-29d). It stops at
 * once, in every store. The seller comes from the session and the lib looks
 * the connection up by seller (rule 5); an assistant belongs to the account,
 * so no store is asked for.
 */
export async function disconnectAssistant(grantId: string): Promise<DisconnectResult> {
  try {
    const seller = await requireSeller();
    if (!limiter.check(seller.sellerId)) return { success: false, error: "rateLimited" };
    const id = z.uuid().safeParse(grantId);
    if (!id.success || !(await revokeAgentGrant(seller.sellerId, id.data))) return { success: false, error: "notFound" };
    return { success: true };
  } catch (error) {
    if (isAccessError(error)) return { success: false, error: "notFound" };
    logServerError("integration", "assistant disconnect failed", {}, error);
    return { success: false, error: "generic" };
  }
}
