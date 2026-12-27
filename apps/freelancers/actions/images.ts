"use server";

import { signFreelancerUpload } from "@workspace/lib/freelancers/server";
import { createSharedRateLimiter } from "@workspace/redis";
import { ownAction } from "@/lib/own-action.server";
import type { ActionResult } from "@/lib/own-action.types";

/** About three times what a full profile holds: one free account can't fill the storage. */
const uploads = createSharedRateLimiter({ name: "freelancers-upload", limit: 100, windowMs: 24 * 60 * 60_000 });

/** An address the browser may send one picture to. */
export async function signImage(file: { type: string; size: number }): Promise<ActionResult<{ path: string; token: string }>> {
  return ownAction("upload", async (userId) =>
    (await uploads.consume(userId)).ok
      ? signFreelancerUpload(userId, { type: String(file?.type), size: Number(file?.size) })
      : { success: false as const, error: "upload_limit" as const },
  );
}
