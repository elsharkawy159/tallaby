"use server";

import { refresh } from "next/cache";
import { getSavedDestination, requestPartnerPayout, type RequestPartnerPayoutError } from "@workspace/lib/partners/server";
import type { PayoutDestination } from "@workspace/lib/referrals";
import { fewTries, ownAction, type OwnActionError } from "@/lib/own-action.server";

export type PayoutError = OwnActionError | RequestPartnerPayoutError | "store_inactive" | "saved_changed";
/** A new account, or the saved one by the key the page was given: the browser never has it in full. */
export type PayoutInput = PayoutDestination | { saved: string };

const tries = fewTries("payout");

/** Asks for the whole available balance. The amount and every rule are `requestPartnerPayout`'s. */
export async function requestPayout(input: PayoutInput): Promise<{ error: null; amount: string } | { error: PayoutError }> {
  return ownAction(
    "withdrawal request",
    async (partnerId) => {
      let destination: unknown = input;
      if ("saved" in input) {
        const saved = await getSavedDestination(partnerId, process.env.REVALIDATE_SECRET ?? "", input.saved);
        // Changed in another tab: they must see where the money goes before they confirm.
        if (!saved) {
          refresh();
          return { error: "saved_changed" as const };
        }
        destination = saved;
      }
      const result = await requestPartnerPayout(partnerId, destination);
      // Also after a refusal: the page then shows the state that refused it.
      refresh();
      if (result.success) return { error: null, amount: result.amount };
      // `ownAction` already refused a suspended partner: this is their store account.
      return { error: result.error === "suspended" ? ("store_inactive" as const) : result.error };
    },
    { fresh: true, tries },
  );
}
