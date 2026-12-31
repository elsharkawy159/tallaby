/**
 * The seller's own XPay, PayTabs, Fawaterak, MyFatoorah or OPay account
 * (ROADMAP.md F-209). Pure: no DB, no fetch; the calls are in
 * hosted-gateways.server.ts.
 *
 * All five work the same way: we create a hosted payment page, the gateway
 * tells us when something changed, and we then ask the gateway itself, with the
 * seller's key, what was paid. Only that answer moves an order: the message is
 * checked (signature) but its amounts are never used. A payment that isn't
 * paid yet changes nothing, so a shopper can fail once and pay on the same page.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import type { GatewayEvent, GatewayInputError, GatewayMode, GatewayWebhookRequest } from "./store-gateways.lib";

export const HOSTED_GATEWAY_PROVIDERS = ["xpay", "paytabs", "fawaterak", "myfatoorah", "opay"] as const;
export type HostedGatewayProvider = (typeof HOSTED_GATEWAY_PROVIDERS)[number];

export function isHostedGatewayProvider(value: unknown): value is HostedGatewayProvider {
  return typeof value === "string" && (HOSTED_GATEWAY_PROVIDERS as readonly string[]).includes(value);
}

/** `webhookId` and `webhookSecret` come from XPay when we register our address, never from the seller. */
export type XpaySecret = { secretKey: string; webhookId?: string; webhookSecret?: string };
export type PaytabsRegion = keyof typeof PAYTABS_HOSTS;
export type PaytabsSecret = { profileId: string; serverKey: string; region: PaytabsRegion };
export type FawaterakSecret = { apiKey: string; vendorKey: string };
export type MyfatoorahSecret = { apiKey: string; webhookSecret: string };
export type OpaySecret = { merchantId: string; publicKey: string; secretKey: string };

export type HostedGatewaySecrets = {
  xpay: XpaySecret;
  paytabs: PaytabsSecret;
  fawaterak: FawaterakSecret;
  myfatoorah: MyfatoorahSecret;
  opay: OpaySecret;
};
export type HostedGatewaySecret = HostedGatewaySecrets[HostedGatewayProvider];

/** https://docs.paytabs.com, "What is my (Region)/(endpoint URL)?": a key works on its own region's host only. */
export const PAYTABS_HOSTS = {
  egypt: "https://secure-egypt.paytabs.com",
  saudi: "https://secure.paytabs.sa",
  uae: "https://secure.paytabs.com",
  global: "https://secure-global.paytabs.com",
} as const;

export function isPaytabsRegion(value: unknown): value is PaytabsRegion {
  return typeof value === "string" && Object.hasOwn(PAYTABS_HOSTS, value);
}

/* ------------------------------------------------------------------ */
/* Keys                                                                */
/* ------------------------------------------------------------------ */

const KEY = /^\S{8,2000}$/;
const XPAY_SECRET = /^sk_(test|live)_\S{8,}$/;

export type ValidatedHostedGateway =
  | { success: true; secret: HostedGatewaySecret; mode: GatewayMode; keyHint: string }
  | { success: false; error: GatewayInputError };

const fail = (error: GatewayInputError): ValidatedHostedGateway => ({ success: false, error });

/** `pick` reads a typed field, or the saved one when it was left blank. */
export function validateHostedGateway(
  provider: HostedGatewayProvider,
  pick: (key: string) => string,
  rawMode: string,
): ValidatedHostedGateway {
  if (provider === "xpay") {
    const secretKey = pick("secretKey");
    const mode = XPAY_SECRET.exec(secretKey)?.[1] as GatewayMode | undefined;
    if (!mode) return fail("invalid_secret_key");
    // The registered address belongs to the key's account and mode: kept only while the key is the same (server).
    return { success: true, secret: { secretKey }, mode, keyHint: secretKey.slice(-4) };
  }

  if (rawMode !== "test" && rawMode !== "live") return fail("invalid_mode");
  const done = (secret: HostedGatewaySecret, key: string): ValidatedHostedGateway => ({
    success: true,
    secret,
    mode: rawMode,
    keyHint: key.slice(-4),
  });

  switch (provider) {
    case "paytabs": {
      const profileId = pick("profileId");
      if (!/^\d{3,12}$/.test(profileId)) return fail("invalid_profile_id");
      const serverKey = pick("serverKey");
      if (!KEY.test(serverKey)) return fail("invalid_secret_key");
      const region = pick("region");
      if (!isPaytabsRegion(region)) return fail("invalid_region");
      return done({ profileId, serverKey, region }, serverKey);
    }
    case "fawaterak": {
      const apiKey = pick("apiKey");
      if (!KEY.test(apiKey)) return fail("invalid_api_key");
      const vendorKey = pick("vendorKey");
      if (!KEY.test(vendorKey)) return fail("invalid_hmac_secret");
      return done({ apiKey, vendorKey }, apiKey);
    }
    case "myfatoorah": {
      const apiKey = pick("apiKey");
      if (!KEY.test(apiKey)) return fail("invalid_api_key");
      const webhookSecret = pick("webhookSecret");
      if (!KEY.test(webhookSecret)) return fail("invalid_hmac_secret");
      return done({ apiKey, webhookSecret }, apiKey);
    }
    case "opay": {
      const merchantId = pick("merchantId");
      if (!/^\d{6,20}$/.test(merchantId)) return fail("invalid_merchant_id");
      const publicKey = pick("publicKey");
      if (!KEY.test(publicKey)) return fail("invalid_public_key");
      const secretKey = pick("secretKey");
      if (!KEY.test(secretKey) || secretKey === publicKey) return fail("invalid_secret_key");
      return done({ merchantId, publicKey, secretKey }, secretKey);
    }
  }
}

const REQUIRED: { [P in HostedGatewayProvider]: readonly (keyof HostedGatewaySecrets[P])[] } = {
  // Without its webhook secret an XPay payment could never be confirmed.
  xpay: ["secretKey", "webhookSecret"],
  paytabs: ["profileId", "serverKey", "region"],
  fawaterak: ["apiKey", "vendorKey"],
  myfatoorah: ["apiKey", "webhookSecret"],
  opay: ["merchantId", "publicKey", "secretKey"],
};

export function isCompleteHostedSecret(provider: HostedGatewayProvider, secret: Record<string, unknown>): boolean {
  if (provider === "paytabs" && !isPaytabsRegion(secret.region)) return false;
  return (REQUIRED[provider] as readonly string[]).every((key) => typeof secret[key] === "string" && secret[key] !== "");
}

/* ------------------------------------------------------------------ */
/* Messages from the gateway                                           */
/* ------------------------------------------------------------------ */

/** What to ask the gateway about. `ignored`: genuine or harmless, but nothing to do. */
export type HostedNotice =
  | { kind: "lookup"; id: string }
  | { kind: "ignored" }
  | { kind: "invalid_signature" }
  | { kind: "invalid_payload" };

type Json = Record<string, unknown>;
const obj = (value: unknown): Json => (value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : {});
const text = (value: unknown): string => (typeof value === "string" ? value.trim() : typeof value === "number" ? String(value) : "");

function sameDigest(expected: string, received: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  return a.length === b.length && timingSafeEqual(a, b);
}

function hmac(algorithm: string, key: string, data: string, encoding: "hex" | "base64"): string {
  return createHmac(algorithm, key).update(data, "utf8").digest(encoding);
}

const XPAY_TOLERANCE_SECONDS = 300;

export function readHostedNotice(
  provider: HostedGatewayProvider,
  secret: HostedGatewaySecret,
  req: GatewayWebhookRequest,
  nowMs: number = Date.now(),
): HostedNotice {
  const body = obj(req.body);
  switch (provider) {
    case "xpay": {
      // `XPay-Signature: t=…,v1=…` over `${t}.${rawBody}`.
      const parts = (req.headers["xpay-signature"] ?? "").split(",").map((p) => p.trim().split("="));
      const t = parts.find(([k]) => k === "t")?.[1] ?? "";
      const { webhookSecret } = secret as XpaySecret;
      if (!webhookSecret || !/^\d+$/.test(t) || !req.rawBody) return { kind: "invalid_signature" };
      if (Math.abs(nowMs / 1000 - Number(t)) > XPAY_TOLERANCE_SECONDS) return { kind: "invalid_signature" };
      const expected = hmac("sha256", webhookSecret, `${t}.${req.rawBody}`, "hex");
      if (!parts.some(([k, v]) => k === "v1" && !!v && sameDigest(expected, v))) return { kind: "invalid_signature" };
      if (!text(body.type).startsWith("checkout.session.")) return { kind: "ignored" };
      const id = text(obj(obj(body.data).object).id);
      return id ? { kind: "lookup", id } : { kind: "invalid_payload" };
    }
    case "paytabs": {
      const signature = (req.headers.signature ?? "").toLowerCase();
      if (!req.rawBody || !signature) return { kind: "invalid_signature" };
      if (!sameDigest(hmac("sha256", (secret as PaytabsSecret).serverKey, req.rawBody, "hex"), signature)) return { kind: "invalid_signature" };
      const id = text(body.tran_ref);
      return id ? { kind: "lookup", id } : { kind: "invalid_payload" };
    }
    case "fawaterak": {
      const id = text(body.invoice_id);
      // Expired vouchers and failed tries carry no paid invoice; they change nothing here.
      if (!id || text(body.invoice_status).toLowerCase() !== "paid") return { kind: "ignored" };
      const signed = `InvoiceId=${id}&InvoiceKey=${text(body.invoice_key)}&PaymentMethod=${text(body.payment_method)}`;
      const expected = hmac("sha256", (secret as FawaterakSecret).vendorKey, signed, "hex");
      return sameDigest(expected, text(body.hashKey).toLowerCase()) ? { kind: "lookup", id } : { kind: "invalid_signature" };
    }
    case "myfatoorah": {
      const event = obj(body.Event);
      const data = obj(body.Data);
      const invoice = obj(data.Invoice);
      const transaction = obj(data.Transaction);
      if (Number(event.Code) !== 1) return { kind: "ignored" };
      const signed = [
        `Invoice.Id=${text(invoice.Id)}`,
        `Invoice.Status=${text(invoice.Status)}`,
        `Transaction.Status=${text(transaction.Status)}`,
        `Transaction.PaymentId=${text(transaction.PaymentId)}`,
        `Invoice.ExternalIdentifier=${text(invoice.ExternalIdentifier)}`,
      ].join(",");
      const expected = hmac("sha256", (secret as MyfatoorahSecret).webhookSecret, signed, "base64");
      if (!sameDigest(expected, req.headers["myfatoorah-signature"] ?? "")) return { kind: "invalid_signature" };
      const id = text(invoice.ExternalIdentifier);
      return id ? { kind: "lookup", id } : { kind: "ignored" };
    }
    case "opay": {
      const p = obj(body.payload);
      const id = text(p.reference);
      if (!id) return { kind: "invalid_payload" };
      const signed =
        `{Amount:"${text(p.amount)}",Currency:"${text(p.currency)}",Reference:"${id}",Refunded:${p.refunded === true ? "t" : "f"},` +
        `Status:"${text(p.status)}",Timestamp:"${text(p.timestamp)}",Token:"${text(p.token)}",TransactionID:"${text(p.transactionId)}"}`;
      const expected = hmac("sha3-512", (secret as OpaySecret).secretKey, signed, "hex");
      return sameDigest(expected, text(body.sha512).toLowerCase()) ? { kind: "lookup", id } : { kind: "invalid_signature" };
    }
  }
}

/* ------------------------------------------------------------------ */
/* The gateway's own answer                                            */
/* ------------------------------------------------------------------ */

/** The paid payment in a status answer, `not_paid`, or null when the answer can't be read (ask again later). */
export type HostedPayment = GatewayEvent | "not_paid" | null;

/** "50", "50.00" or 50 → 5000; null for anything else, and for more than two decimals. */
export function majorToPiastres(value: unknown): number | null {
  const raw = text(value).replace(/,/g, "");
  if (!/^\d{1,12}(\.\d+)?$/.test(raw)) return null;
  const minor = Number(raw) * 100;
  const rounded = Math.round(minor);
  return Math.abs(minor - rounded) < 1e-6 ? rounded : null;
}

function paid(provider: HostedGatewayProvider, id: string, reference: string, amountPiastres: number | null, currency: string): HostedPayment {
  if (!id || !reference || amountPiastres === null || !Number.isSafeInteger(amountPiastres) || !/^[A-Z]{3}$/.test(currency)) return null;
  return { transactionId: `${provider}:${id}`, reference, status: "SUCCESS", amountPiastres, currency };
}

export function readHostedPayment(provider: HostedGatewayProvider, answer: unknown): HostedPayment {
  const a = obj(answer);
  switch (provider) {
    case "xpay": {
      if (!text(a.id) || !text(a.status)) return null;
      // `complete` alone may be an unpaid Fawry code: only `paid` means the money arrived.
      if (a.status !== "complete" || a.paymentStatus !== "paid") return "not_paid";
      return paid(provider, text(a.id), text(obj(a.metadata).reference), typeof a.amountTotal === "number" ? a.amountTotal : null, text(a.currency));
    }
    case "paytabs": {
      const status = text(obj(a.payment_result).response_status);
      if (!text(a.tran_ref) || !status) return null;
      if (status !== "A" || text(a.tran_type).toLowerCase() !== "sale") return "not_paid";
      return paid(provider, text(a.tran_ref), text(a.cart_id), majorToPiastres(a.cart_amount), text(a.cart_currency));
    }
    case "fawaterak": {
      const d = obj(a.data);
      if (a.status !== "success" || !text(d.invoice_id)) return null;
      if (Number(d.paid) !== 1) return "not_paid";
      let payload: unknown = d.pay_load;
      if (typeof payload === "string") {
        try {
          payload = JSON.parse(payload);
        } catch {
          return null;
        }
      }
      return paid(provider, text(d.invoice_id), text(obj(payload).reference), majorToPiastres(d.total), text(d.currency));
    }
    case "myfatoorah": {
      const d = obj(a.Data);
      const invoice = obj(d.Invoice);
      if (a.IsSuccess !== true || !text(invoice.Id)) return null;
      if (text(invoice.Status) !== "PAID") return "not_paid";
      const amount = obj(d.Amount);
      return paid(
        provider,
        text(invoice.Id),
        text(invoice.ExternalIdentifier),
        majorToPiastres(amount.ValueInDisplayCurrency),
        text(amount.DisplayCurrency),
      );
    }
    case "opay": {
      const d = obj(a.data);
      if (a.code !== "00000" || !text(d.status)) return null;
      if (d.status !== "SUCCESS" || d.isVoided === true) return "not_paid";
      const amount = obj(d.amount);
      const total = Number(amount.total);
      return paid(provider, text(d.orderNo), text(d.reference), Number.isInteger(total) ? total : null, text(amount.currency));
    }
  }
}
