import { adCampaignRequests, and, db, eq, walletTransactions } from "@workspace/db";
import { legacyUsdCentsToPiastres } from "../billing/billing.lib";
import { getBillingState } from "../billing/billing.server";
import { postStoreWalletEntryOnce } from "@workspace/db/wallet";

/**
 * Gives back the wallet charge of a rejected ad request (PLAN.md P6-11): one
 * compensating `adjustment` per request (reference ad_request:<id>), so a
 * repeated call does nothing. Only for requests paid from the store wallet
 * and already rejected. Proper refunds come with the Kashier refunds work (D3).
 *
 * There is no admin review screen for ad requests yet; whatever rejects one
 * must call this in the same flow.
 */
export async function refundRejectedWalletAdRequest(
  requestId: string,
  actorId: string | null,
): Promise<"refunded" | "already_refunded" | "not_applicable"> {
  return db.transaction(async (tx) => {
    const [request] = await tx
      .select({
        sellerId: adCampaignRequests.sellerId,
        amount: adCampaignRequests.amount,
        status: adCampaignRequests.status,
        paymentMethod: adCampaignRequests.paymentMethod,
      })
      .from(adCampaignRequests)
      .where(and(eq(adCampaignRequests.id, requestId)))
      .for("update");
    if (!request || request.paymentMethod !== "wallet" || request.status !== "rejected") return "not_applicable";

    // What the wallet actually paid, in the currency it paid in (0136).
    const [charge] = await tx
      .select({ amount: walletTransactions.amount, currency: walletTransactions.currency })
      .from(walletTransactions)
      .where(
        and(
          eq(walletTransactions.sellerId, request.sellerId),
          eq(walletTransactions.type, "service_charge"),
          eq(walletTransactions.referenceType, "ad_request"),
          eq(walletTransactions.referenceId, requestId),
        ),
      );
    const charged = charge ? Math.abs(Number(charge.amount)) : Number(request.amount);
    // The wallet is EGP. A charge posted in USD (while wallets were USD) is given back at the
    // rate the wallet was converted at (billing_settings.egp_conversion_rate), rounded up to a piastre.
    let refundPiastres = Math.round(charged * 100);
    if (charge?.currency === "USD") {
      const converted = legacyUsdCentsToPiastres(Math.round(charged * 100), (await getBillingState()).egpConversionRate);
      if (converted === null) throw new Error("refundRejectedWalletAdRequest: a USD ad charge needs billing_settings.egp_conversion_rate");
      refundPiastres = converted;
    }
    const refund = refundPiastres / 100;

    const entry = await postStoreWalletEntryOnce(tx, {
      sellerId: request.sellerId,
      type: "adjustment",
      amount: refund.toFixed(2),
      currency: "EGP",
      referenceType: "ad_request",
      referenceId: requestId,
      description: "Refund of a rejected product ad",
      metadata: { reason: "ad_request_rejected" },
      createdBy: actorId,
    });
    return entry ? "refunded" : "already_refunded";
  });
}
