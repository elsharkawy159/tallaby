"use server";

import { getLocale } from "next-intl/server";
import { isPaymentItem, readChatBilling, startChatPayment, type ChatPaymentError } from "@workspace/chat-agent";
import { chatOrigin } from "@workspace/lib/storefront/platform-hosts";
import { createSharedRateLimiter } from "@workspace/redis";
import { localePath, resolveLocale } from "@/i18n/routing";
import { asUser, TEN_MINUTES, type Failed } from "@/lib/own-site-action.server";

const pages = createSharedRateLimiter({ name: "chat-payment", limit: 10, windowMs: TEN_MINUTES });

export type PayResult = { ok: true; /** Paymob's page, or ours when credit paid for all of it. */ url: string } | Failed<ChatPaymentError>;

/** Opens the payment page for the signed-in person's own account. Only the item comes from the page, never a price. */
export const pay = async (item: string): Promise<PayResult> =>
  asUser(
    "payment",
    async (userId): Promise<PayResult> => {
      const billing = isPaymentItem(item) ? await readChatBilling(userId) : null;
      if (!billing || !isPaymentItem(item)) return { ok: false, error: "not_found" };
      const here = localePath("/plan", resolveLocale(await getLocale()));
      const started = await startChatPayment({ accountId: billing.accountId, item, returnUrl: `${chatOrigin()}${here}` });
      return started.ok ? { ok: true, url: started.checkoutUrl ?? `${here}?payment=${started.paymentId}` } : started;
    },
    pages,
  );
