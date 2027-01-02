"use server";

import { refresh } from "next/cache";
import type { IdentityInput, IdUploadInput } from "@workspace/lib/identity";
import { signIdentityUploads, submitIdentityCheck, type SignedIdUploads } from "@workspace/lib/identity/server";
import { createSharedRateLimiter } from "@workspace/redis";
import { ownAction } from "@/lib/own-action.server";
import type { ActionResult } from "@/lib/own-action.types";

const uploads = createSharedRateLimiter({ name: "talent-identity-photos", limit: 5, windowMs: 10 * 60_000 });
const tries = createSharedRateLimiter({ name: "talent-identity", limit: 5, windowMs: 10 * 60_000 });

const REFUSED = {
  invalid_input: "invalid_input",
  not_allowed: "not_found",
  pending: "id_pending",
  verified: "id_verified",
  photo_missing: "upload_failed",
  photo_invalid: "photo_type",
} as const;
const refused = <E extends string>(error: E) => ({ success: false, error }) as const;

/** Addresses the browser may send the photos of one ID to. */
export async function signIdPhotos(input: IdUploadInput): Promise<ActionResult<SignedIdUploads>> {
  return ownAction<SignedIdUploads>("ID photos", async (userId) => ((await uploads.consume(userId)).ok ? signIdentityUploads(userId, input) : refused("rate_limited")));
}

/** Sends a freelancer's ID to check, for the badge on their profile. */
export async function submitId(input: IdentityInput): Promise<ActionResult> {
  const result = await ownAction<object>("ID check", async (userId) => {
    if (!(await tries.consume(userId)).ok) return refused("rate_limited");
    const sent = await submitIdentityCheck(userId, "talent", input);
    return sent.success ? sent : refused(REFUSED[sent.error]);
  });
  if (!result.error) refresh();
  return result;
}
