"use server";

import { refresh } from "next/cache";
import type { IdentityInput, IdUploadInput } from "@workspace/lib/identity";
import { signIdentityUploads, submitIdentityCheck, type SignedIdUploads } from "@workspace/lib/identity/server";
import { fewTries, ownAction, type OwnActionError } from "@/lib/own-action.server";

export type IdentityError = OwnActionError | "invalid_input" | "id_pending" | "id_verified" | "upload_failed" | "photo_type" | "photo_size";

const REFUSED = {
  invalid_input: "invalid_input",
  not_allowed: "invalid_input",
  pending: "id_pending",
  verified: "id_verified",
  photo_missing: "upload_failed",
  photo_invalid: "photo_type",
} as const;
const uploads = fewTries("identity-photos");
const tries = fewTries("identity");

/** Addresses the browser may send the photos of one ID to. */
export async function signIdPhotos(input: IdUploadInput): Promise<({ error: null } & SignedIdUploads) | { error: IdentityError }> {
  return ownAction<({ error: null } & SignedIdUploads) | { error: IdentityError }>(
    "ID photos",
    async (partnerId) => {
      const signed = await signIdentityUploads(partnerId, input);
      return signed.success ? { error: null, checkId: signed.checkId, uploads: signed.uploads } : { error: signed.error };
    },
    { fresh: true, tries: uploads },
  );
}

/** Sends the ID to check. A suspended or closed partner is told so before `submitIdentityCheck`. */
export async function submitId(input: IdentityInput): Promise<{ error: IdentityError | null }> {
  return ownAction(
    "ID check",
    async (partnerId) => {
      const result = await submitIdentityCheck(partnerId, "partners", input);
      refresh();
      return { error: result.success ? null : REFUSED[result.error] };
    },
    { fresh: true, tries },
  );
}
