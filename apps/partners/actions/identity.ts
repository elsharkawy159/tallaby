"use server";

import { refresh } from "next/cache";
import type { IdentityInput } from "@workspace/lib/partners";
import { submitIdentity } from "@workspace/lib/partners/server";
import { fewTries, ownAction, type OwnActionError } from "@/lib/own-action.server";

export type IdentityError = OwnActionError | "invalid_input" | "id_pending" | "id_verified";

const REFUSED = { invalid_input: "invalid_input", pending: "id_pending", verified: "id_verified" } as const;
const tries = fewTries("identity");

/** Sends the ID to check. A suspended or closed partner is told so before `submitIdentity`, which only calls their input invalid. */
export async function submitId(input: IdentityInput): Promise<{ error: IdentityError | null }> {
  return ownAction(
    "ID check",
    async (partnerId) => {
      const result = await submitIdentity(partnerId, input);
      refresh();
      return { error: result.success ? null : REFUSED[result.error] };
    },
    { fresh: true, tries },
  );
}
