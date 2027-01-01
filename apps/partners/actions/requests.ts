"use server";

import { refresh } from "next/cache";
import type { RequestInput } from "@workspace/lib/sales";
import type { LeadErrorCode } from "@workspace/lib/sales/leads";
import { askForMerchant } from "@workspace/lib/sales/server";
import { fewTries } from "@/lib/own-action.server";
import { teamAction, type TeamActionError } from "@/lib/team-action.server";

export type RequestError = LeadErrorCode | TeamActionError;
export type RequestAnswer = { error: null } | { error: RequestError; fields?: string[] };

const tries = fewTries("team-requests", 30);

/** An employee asks for a merchant. The answer is the same whether or not there is one. */
export async function requestMerchant(input: RequestInput): Promise<RequestAnswer> {
  return teamAction(
    "ask for merchant",
    "merchants.own",
    async (_, userId): Promise<RequestAnswer> => {
      const result = await askForMerchant(userId, input);
      if (!result.ok) return { error: result.error, ...(result.fields && { fields: result.fields }) };
      // The list under the form.
      refresh();
      return { error: null };
    },
    tries,
  );
}
