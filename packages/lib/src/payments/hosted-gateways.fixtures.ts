/** Sample keys, signed messages and answers of the hosted gateways (F-209), for the unit and database tests. */
import { createHmac } from "node:crypto";
import type { HostedGatewayProvider } from "./hosted-gateways.lib";
import type { GatewayWebhookRequest } from "./store-gateways.lib";

export const SECRETS = {
  xpay: { secretKey: "sk_test_12345678", webhookId: "we_1", webhookSecret: "whsec_12345678" },
  paytabs: { profileId: "123456", serverKey: "SERVERKEY-123", region: "egypt" },
  fawaterak: { apiKey: "fawaterak-api", vendorKey: "fawaterak-vendor" },
  myfatoorah: { apiKey: "myfatoorah-api", webhookSecret: "myfatoorah-hook" },
  opay: { merchantId: "256612345678901", publicKey: "OPAYPUB12345", secretKey: "OPAYPRV12345" },
} as const;

export const hex = (alg: string, key: string, data: string) => createHmac(alg, key).update(data).digest("hex");
/** A genuine message of each gateway, signed the way its docs say. */
export function signedNotice(
  provider: HostedGatewayProvider,
  REF: string,
  { nowMs = Date.now(), xpaySecret = SECRETS.xpay.webhookSecret as string } = {},
): GatewayWebhookRequest & { id: string } {
  const t = String(Math.floor(nowMs / 1000));
  const make = (id: string, body: unknown, headers: Record<string, string> = {}) => ({ id, body, rawBody: JSON.stringify(body), query: {}, headers });
  switch (provider) {
    case "xpay": {
      const body = { type: "checkout.session.completed", data: { object: { id: "cs_test_1" } } };
      return make("cs_test_1", body, { "xpay-signature": `t=${t},v1=${hex("sha256", xpaySecret, `${t}.${JSON.stringify(body)}`)}` });
    }
    case "paytabs": {
      const body = { tran_ref: "TST1", cart_id: REF };
      return make("TST1", body, { signature: hex("sha256", SECRETS.paytabs.serverKey, JSON.stringify(body)) });
    }
    case "fawaterak": {
      const hashKey = hex("sha256", SECRETS.fawaterak.vendorKey, "InvoiceId=77&InvoiceKey=k1&PaymentMethod=Fawry");
      return make("77", { hashKey, invoice_id: 77, invoice_key: "k1", payment_method: "Fawry", invoice_status: "paid" });
    }
    case "myfatoorah": {
      const data = `Invoice.Id=5,Invoice.Status=PAID,Transaction.Status=SUCCESS,Transaction.PaymentId=9,Invoice.ExternalIdentifier=${REF}`;
      return make(
        REF,
        { Event: { Code: 1 }, Data: { Invoice: { Id: "5", Status: "PAID", ExternalIdentifier: REF }, Transaction: { Status: "SUCCESS", PaymentId: "9" } } },
        { "myfatoorah-signature": createHmac("sha256", SECRETS.myfatoorah.webhookSecret).update(data).digest("base64") },
      );
    }
    case "opay": {
      const p = { amount: "30000", currency: "EGP", reference: REF, refunded: false, status: "SUCCESS", timestamp: "2026-12-31T00:00:00Z", token: "2", transactionId: "3" };
      const text = `{Amount:"30000",Currency:"EGP",Reference:"${REF}",Refunded:f,Status:"SUCCESS",Timestamp:"2026-12-31T00:00:00Z",Token:"2",TransactionID:"3"}`;
      return make(REF, { payload: p, sha512: hex("sha3-512", SECRETS.opay.secretKey, text), type: "transaction-status" });
    }
  }
}

/** Each gateway's status answer for a paid order, EGP 300 unless said otherwise. */
export const paidAnswer = (REF: string, piastres = 30000): Record<HostedGatewayProvider, Record<string, unknown>> => ({
  xpay: { id: "cs_test_1", status: "complete", paymentStatus: "paid", amountTotal: piastres, currency: "EGP", metadata: { reference: REF } },
  paytabs: { tran_ref: "TST1", tran_type: "Sale", cart_id: REF, cart_amount: (piastres / 100).toFixed(2), cart_currency: "EGP", payment_result: { response_status: "A" } },
  fawaterak: { status: "success", data: { invoice_id: 77, paid: 1, total: piastres / 100, currency: "EGP", pay_load: { reference: REF } } },
  myfatoorah: { IsSuccess: true, Data: { Invoice: { Id: "5", Status: "PAID", ExternalIdentifier: REF }, Amount: { DisplayCurrency: "EGP", ValueInDisplayCurrency: String(piastres / 100) } } },
  opay: { code: "00000", data: { reference: REF, orderNo: "2", status: "SUCCESS", amount: { total: piastres, currency: "EGP" } } },
});
