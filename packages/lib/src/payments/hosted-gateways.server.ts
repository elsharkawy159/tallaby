/**
 * Calls to the seller's own XPay, PayTabs, Fawaterak, MyFatoorah and OPay
 * accounts (ROADMAP.md F-209). Server-only. Nothing here reads or writes the
 * database, and no key, answer body or buyer detail is ever logged: errors
 * carry the HTTP status only.
 *
 * Sources: docs.xpay.app, docs.paytabs.com, fawaterak-api.readme.io,
 * docs.myfatoorah.com (API v3), doc.opaycheckout.com. Read 2026-12-31; not yet
 * tried against a live account.
 */
import { createHmac, randomUUID } from "node:crypto";
import {
  PAYTABS_HOSTS,
  readHostedPayment,
  type FawaterakSecret,
  type HostedGatewayProvider,
  type HostedGatewaySecret,
  type HostedPayment,
  type MyfatoorahSecret,
  type OpaySecret,
  type PaytabsSecret,
  type XpaySecret,
} from "./hosted-gateways.lib";
import type { GatewayMode } from "./store-gateways.lib";

type CallOptions = { fetch?: typeof fetch; timeoutMs?: number };

const XPAY_URL = "https://api.xpay.app";
const FAWATERAK_URLS = { live: "https://app.fawaterk.com/api/v2", test: "https://staging.fawaterk.com/api/v2" } as const;
/** MyFatoorah has one host per country: Egypt only for now (GATEWAY_CURRENCIES). */
const MYFATOORAH_URLS = { live: "https://api-eg.myfatoorah.com", test: "https://apitest.myfatoorah.com" } as const;
const OPAY_URLS = { live: "https://api.opaycheckout.com", test: "https://sandboxapi.opaycheckout.com" } as const;

export class HostedGatewayError extends Error {
  constructor(
    readonly status: number,
    /** The gateway refused the keys, whatever status it used. */
    readonly rejected = status === 401 || status === 403,
  ) {
    super(`Gateway answered ${status}`);
    this.name = "HostedGatewayError";
  }
}

type Json = Record<string, unknown>;

async function call(
  url: string,
  init: { method?: string; headers: Record<string, string>; body?: string },
  { fetch: fetchImpl = fetch, timeoutMs = 15_000 }: CallOptions,
): Promise<Json> {
  const response = await fetchImpl(url, {
    method: init.method ?? "GET",
    headers: { Accept: "application/json", "Content-Type": "application/json", ...init.headers },
    body: init.body,
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new HostedGatewayError(response.status);
  const body: unknown = await response.json().catch(() => null);
  return body && typeof body === "object" ? (body as Json) : {};
}

const xpayHeaders = (secret: XpaySecret) => ({ Authorization: `Bearer ${secret.secretKey}` });
const bearer = (key: string) => ({ Authorization: `Bearer ${key}` });

/** OPay answers 200 with a `code`; 02000 is "authentication failed". */
async function opayCall(path: string, secret: OpaySecret, mode: GatewayMode, body: string, authorization: string, options: CallOptions) {
  return call(
    `${OPAY_URLS[mode]}/api/v1/international/cashier/${path}`,
    { method: "POST", headers: { Authorization: `Bearer ${authorization}`, MerchantId: secret.merchantId }, body },
    options,
  );
}

function opayStatus(secret: OpaySecret, mode: GatewayMode, reference: string, options: CallOptions) {
  // The signature is over this exact text, so it is built once and sent as is.
  const body = JSON.stringify({ country: "EG", reference });
  return opayCall("status", secret, mode, body, createHmac("sha512", secret.secretKey).update(body).digest("hex"), options);
}

/* ------------------------------------------------------------------ */
/* Checkout                                                            */
/* ------------------------------------------------------------------ */

export type HostedCheckoutInput = {
  amountPiastres: number;
  currency: string;
  /** Ours, unique per attempt; it comes back with the payment and names the order. */
  reference: string;
  description: string;
  webhookUrl: string;
  /** Where the shopper goes afterwards. Writes nothing; may be opened with GET or POST. */
  returnUrl: string;
  locale: string;
  buyer: { name?: string | null; email?: string | null; phone?: string | null; city?: string | null; address?: string | null };
};

function httpsUrl(value: unknown): string {
  if (typeof value !== "string" || !/^https:\/\//i.test(value)) throw new HostedGatewayError(502, false);
  return value;
}

/** Fawaterak accepts letters, numbers and `@ - _ .` in names; it needs a first and a last one. */
function splitName(name: string | null | undefined): [string, string] {
  const words = (name ?? "").replace(/[^\p{L}\p{M}\p{N}@\-_. ]/gu, " ").trim().split(/\s+/).filter(Boolean);
  const first = words[0] ?? "Customer";
  return [first.slice(0, 50), (words.slice(1).join(" ") || first).slice(0, 50)];
}

/** Creates the hosted payment page and returns its address. Throws when the gateway refuses. */
export async function createHostedCheckout(
  provider: HostedGatewayProvider,
  secret: HostedGatewaySecret,
  mode: GatewayMode,
  input: HostedCheckoutInput,
  options: CallOptions = {},
): Promise<string> {
  const major = (input.amountPiastres / 100).toFixed(2);
  const arabic = input.locale === "ar";
  const { buyer } = input;

  switch (provider) {
    case "xpay": {
      const answer = await call(
        `${XPAY_URL}/checkout/sessions`,
        {
          method: "POST",
          headers: xpayHeaders(secret as XpaySecret),
          body: JSON.stringify({
            afterCompletion: { type: "redirect", redirect: { url: input.returnUrl } },
            cancelUrl: input.returnUrl,
            lineItems: [
              {
                priceData: { currency: input.currency, unitAmount: input.amountPiastres, productData: { name: input.description.slice(0, 255) } },
                quantity: 1,
              },
            ],
            // The shopper pays the order's exact total, whatever the account's own fee setting is.
            feeConfig: { feesPassThrough: false, vatCollectionEnabled: false },
            allowPromotionCodes: false,
            ...((buyer.name || buyer.email || buyer.phone) && {
              customerDetails: {
                ...(buyer.name && { name: buyer.name }),
                ...(buyer.email && { email: buyer.email }),
                ...(buyer.phone && { phone: buyer.phone }),
              },
            }),
            metadata: { reference: input.reference },
            locale: arabic ? "ar" : "en",
          }),
        },
        options,
      );
      return httpsUrl(answer.url);
    }
    case "paytabs": {
      const { profileId, serverKey, region } = secret as PaytabsSecret;
      const answer = await call(
        `${PAYTABS_HOSTS[region]}/payment/request`,
        {
          method: "POST",
          headers: { authorization: serverKey },
          body: JSON.stringify({
            profile_id: Number(profileId),
            tran_type: "sale",
            tran_class: "ecom",
            cart_id: input.reference,
            cart_description: input.description,
            cart_currency: input.currency,
            cart_amount: Number(major),
            callback: input.webhookUrl,
            return: input.returnUrl,
            paypage_lang: arabic ? "ar" : "en",
            hide_shipping: true,
            // Only what we know: PayTabs asks the shopper for the rest on its page.
            customer_details: {
              ...(buyer.name && { name: buyer.name }),
              ...(buyer.email && { email: buyer.email }),
              ...(buyer.phone && { phone: buyer.phone }),
              ...(buyer.address && { street1: buyer.address }),
              ...(buyer.city && { city: buyer.city }),
            },
          }),
        },
        options,
      );
      return httpsUrl(answer.redirect_url);
    }
    case "fawaterak": {
      const [firstName, lastName] = splitName(buyer.name);
      const answer = await call(
        `${FAWATERAK_URLS[mode]}/createInvoiceLink`,
        {
          method: "POST",
          headers: bearer((secret as FawaterakSecret).apiKey),
          body: JSON.stringify({
            cartTotal: major,
            currency: input.currency,
            customer: {
              first_name: firstName,
              last_name: lastName,
              ...(buyer.email && { email: buyer.email }),
              ...(buyer.phone && { phone: buyer.phone }),
            },
            cartItems: [{ name: input.description, price: major, quantity: "1" }],
            payLoad: { reference: input.reference },
            sendEmail: false,
            sendSMS: false,
            redirectionUrls: {
              successUrl: input.returnUrl,
              failUrl: input.returnUrl,
              pendingUrl: input.returnUrl,
              // Fawaterak sends JSON only to an address that contains `_json`.
              webhookUrl: `${input.webhookUrl}?format=_json`,
            },
          }),
        },
        options,
      );
      return httpsUrl((answer.data as Json | undefined)?.url);
    }
    case "myfatoorah": {
      const answer = await call(
        `${MYFATOORAH_URLS[mode]}/v3/payments`,
        {
          method: "POST",
          headers: bearer((secret as MyfatoorahSecret).apiKey),
          body: JSON.stringify({
            // No PaymentMethod: the page shows every method the seller's account has.
            Order: { Amount: Number(major), Currency: input.currency, ExternalIdentifier: input.reference },
            ...((buyer.name || buyer.email) && {
              Customer: { ...(buyer.name && { Name: buyer.name }), ...(buyer.email && { Email: buyer.email }) },
            }),
            IntegrationUrls: { Redirection: input.returnUrl, Webhook: input.webhookUrl },
            Language: arabic ? "AR" : "EN",
          }),
        },
        options,
      );
      return httpsUrl((answer.Data as Json | undefined)?.PaymentURL);
    }
    case "opay": {
      const opay = secret as OpaySecret;
      const answer = await opayCall(
        "create",
        opay,
        mode,
        JSON.stringify({
          country: "EG",
          reference: input.reference,
          amount: { total: input.amountPiastres, currency: input.currency },
          returnUrl: input.returnUrl,
          cancelUrl: input.returnUrl,
          callbackUrl: input.webhookUrl,
          expireAt: 60,
          userInfo: {
            ...(buyer.name && { userName: buyer.name }),
            ...(buyer.email && { userEmail: buyer.email }),
            ...(buyer.phone && { userMobile: buyer.phone }),
          },
          productList: [
            { productId: "order", name: input.description, description: input.description, price: input.amountPiastres, quantity: 1 },
          ],
        }),
        opay.publicKey,
        options,
      );
      if (answer.code !== "00000") throw new HostedGatewayError(400, answer.code === "02000");
      return httpsUrl((answer.data as Json | undefined)?.cashierUrl);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Status                                                              */
/* ------------------------------------------------------------------ */

/** Asks the gateway what happened to a payment. Null when its answer can't be read. */
export async function fetchHostedPayment(
  provider: HostedGatewayProvider,
  secret: HostedGatewaySecret,
  mode: GatewayMode,
  id: string,
  options: CallOptions = {},
): Promise<HostedPayment> {
  const safeId = encodeURIComponent(id);
  switch (provider) {
    case "xpay":
      return readHostedPayment(
        provider,
        await call(`${XPAY_URL}/checkout/sessions/${safeId}`, { headers: xpayHeaders(secret as XpaySecret) }, options),
      );
    case "paytabs": {
      const { profileId, serverKey, region } = secret as PaytabsSecret;
      return readHostedPayment(
        provider,
        await call(
          `${PAYTABS_HOSTS[region]}/payment/query`,
          { method: "POST", headers: { authorization: serverKey }, body: JSON.stringify({ profile_id: Number(profileId), tran_ref: id }) },
          options,
        ),
      );
    }
    case "fawaterak":
      return readHostedPayment(
        provider,
        await call(`${FAWATERAK_URLS[mode]}/getInvoiceData/${safeId}`, { headers: bearer((secret as FawaterakSecret).apiKey) }, options),
      );
    case "myfatoorah":
      return readHostedPayment(
        provider,
        await call(
          `${MYFATOORAH_URLS[mode]}/v3/invoices/externalIdentifier/${safeId}`,
          { headers: bearer((secret as MyfatoorahSecret).apiKey) },
          options,
        ),
      );
    case "opay":
      return readHostedPayment(provider, await opayStatus(secret as OpaySecret, mode, id, options));
  }
}

/* ------------------------------------------------------------------ */
/* Connecting                                                          */
/* ------------------------------------------------------------------ */

/**
 * Checks the keys without taking money. XPay, Fawaterak and MyFatoorah: a read.
 * PayTabs: a query for a payment that never existed (only a refused key is an
 * error). OPay: a 1 EGP page that is never paid, then its status, because each
 * call uses a different key.
 */
export async function verifyHostedGateway(
  provider: HostedGatewayProvider,
  secret: HostedGatewaySecret,
  mode: GatewayMode,
  options: CallOptions = {},
): Promise<"ok" | "keys_rejected" | "gateway_unreachable"> {
  try {
    switch (provider) {
      case "xpay":
        await call(`${XPAY_URL}/account`, { headers: xpayHeaders(secret as XpaySecret) }, options);
        return "ok";
      case "paytabs": {
        const { profileId, serverKey, region } = secret as PaytabsSecret;
        try {
          await call(
            `${PAYTABS_HOSTS[region]}/payment/query`,
            {
              method: "POST",
              headers: { authorization: serverKey },
              body: JSON.stringify({ profile_id: Number(profileId), cart_id: `tallaby-keycheck-${randomUUID()}` }),
            },
            options,
          );
        } catch (error) {
          const notFound = error instanceof HostedGatewayError && !error.rejected && error.status < 500 && error.status !== 429;
          if (!notFound) throw error;
        }
        return "ok";
      }
      case "fawaterak": {
        const answer = await call(`${FAWATERAK_URLS[mode]}/getPaymentmethods`, { headers: bearer((secret as FawaterakSecret).apiKey) }, options);
        return answer.status === "success" ? "ok" : "keys_rejected";
      }
      case "myfatoorah":
        await call(`${MYFATOORAH_URLS[mode]}/v3/payment-methods`, { headers: bearer((secret as MyfatoorahSecret).apiKey) }, options);
        return "ok";
      case "opay": {
        const reference = `${randomUUID()}_keycheck`;
        const home = "https://tallaby.com";
        await createHostedCheckout(
          provider,
          secret,
          mode,
          { amountPiastres: 100, currency: "EGP", reference, description: "Key check", webhookUrl: home, returnUrl: home, locale: "en", buyer: {} },
          options,
        );
        const { code } = await opayStatus(secret as OpaySecret, mode, reference, options);
        return code === "00000" || code === "02006" ? "ok" : code === "02000" ? "keys_rejected" : "gateway_unreachable";
      }
    }
  } catch (error) {
    if (!(error instanceof HostedGatewayError)) return "gateway_unreachable";
    return error.status >= 500 || error.status === 429 ? "gateway_unreachable" : "keys_rejected";
  }
}

/** The events that can mean "paid": a card now, or a Fawry code paid later. */
const XPAY_EVENTS = ["checkout.session.completed", "checkout.session.async_payment_succeeded"];

/** Registers our address in the seller's XPay account. XPay shows its signing secret only in this answer. */
export async function registerXpayWebhook(secretKey: string, url: string, options: CallOptions = {}): Promise<Required<XpaySecret>> {
  const answer = await call(
    `${XPAY_URL}/webhook-endpoints`,
    { method: "POST", headers: xpayHeaders({ secretKey }), body: JSON.stringify({ url, enabledEvents: XPAY_EVENTS }) },
    options,
  );
  if (typeof answer.id !== "string" || typeof answer.secret !== "string" || !answer.secret) throw new HostedGatewayError(502, false);
  return { secretKey, webhookId: answer.id, webhookSecret: answer.secret };
}

/** Best effort: an address left behind only sends messages we ignore. */
export async function removeXpayWebhook(secret: XpaySecret, options: CallOptions = {}): Promise<void> {
  if (!secret.webhookId) return;
  try {
    await (options.fetch ?? fetch)(`${XPAY_URL}/webhook-endpoints/${encodeURIComponent(secret.webhookId)}`, {
      method: "DELETE",
      headers: xpayHeaders(secret),
      signal: AbortSignal.timeout(options.timeoutMs ?? 8_000),
    });
  } catch (error) {
    console.error("[store-gateway] xpay webhook not removed", (error as Error)?.name);
  }
}
