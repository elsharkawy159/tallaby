"use server";

import { refresh } from "next/cache";
import { updatePartnerSettings } from "@workspace/lib/partners/server";
import { ownAction, type OwnActionError } from "@/lib/own-action.server";

export type Settings = { name?: string; phone?: string; locale?: string; emailMerchants?: boolean; emailPayouts?: boolean };

/** Saves what is given and keeps the rest. `updatePartnerSettings` checks it and drops anything that isn't a setting. */
export async function saveSettings(input: Settings): Promise<{ error: OwnActionError | "invalid_input" | null }> {
  return ownAction(
    "settings",
    async (partnerId) => {
      const { success } = await updatePartnerSettings(partnerId, input);
      if (!success) return { error: "invalid_input" as const };
      // The name is in the page's header too.
      refresh();
      return { error: null };
    },
    { whenSuspended: "allow" },
  );
}
