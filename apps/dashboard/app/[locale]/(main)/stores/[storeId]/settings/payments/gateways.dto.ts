/** Error keys live under `storePayments.gateways.errors`. */
export type GatewayErrorKey =
  | "invalidSecretKey"
  | "invalidPublicKey"
  | "modeMismatch"
  | "invalidIntegrationId"
  | "invalidHmacSecret"
  | "invalidMerchantId"
  | "invalidApiKey"
  | "invalidMode"
  | "invalidProfileId"
  | "invalidRegion"
  | "keysRejected"
  | "gatewayUnreachable"
  | "otherGatewayConnected"
  | "webhooksNotConfigured"
  | "notAvailable"
  | "tallabyPayNotLive"
  | "tallabyPayPlanRequired"
  | "termsRequired"
  | "currencyNotSupported"
  | "readOnly"
  | "notFound"
  | "rateLimited"
  | "generic";

export type GatewayResult<T> = { success: true; data: T } | { success: false; error: GatewayErrorKey };

/** Form fields per gateway, in display order. Secrets are never pre-filled. */
export const GATEWAY_FIELDS = {
  paymob: [
    { name: "secretKey", secret: true, placeholder: "egy_sk_live_…" },
    { name: "publicKey", secret: false, placeholder: "egy_pk_live_…" },
    { name: "hmacSecret", secret: true, placeholder: "" },
    { name: "cardIntegrationId", secret: false, placeholder: "1234567", numeric: true },
    { name: "walletIntegrationId", secret: false, placeholder: "1234568", numeric: true, optional: true },
  ],
  kashier: [
    { name: "merchantId", secret: false, placeholder: "MID-12345-678" },
    { name: "paymentApiKey", secret: true, placeholder: "" },
    { name: "secretKey", secret: true, placeholder: "" },
  ],
  // EasyKash (F-98): always live, so no mode picker; the sheet also shows the seller's Callback URL.
  easykash: [
    { name: "apiKey", secret: true, placeholder: "" },
    { name: "hmacSecret", secret: true, placeholder: "" },
  ],
  // F-209. XPay's key says test or live itself; the others have the mode picker.
  xpay: [{ name: "secretKey", secret: true, placeholder: "sk_live_…" }],
  paytabs: [
    { name: "profileId", secret: false, placeholder: "123456", numeric: true },
    { name: "serverKey", secret: true, placeholder: "" },
  ],
  fawaterak: [
    { name: "apiKey", secret: true, placeholder: "" },
    { name: "vendorKey", secret: true, placeholder: "" },
  ],
  myfatoorah: [
    { name: "apiKey", secret: true, placeholder: "" },
    { name: "webhookSecret", secret: true, placeholder: "" },
  ],
  opay: [
    { name: "merchantId", secret: false, placeholder: "256612345678901", numeric: true },
    { name: "publicKey", secret: false, placeholder: "OPAYPUB…" },
    { name: "secretKey", secret: true, placeholder: "OPAYPRV…" },
  ],
  // Tallaby Pay (F-100): no keys; it has its own Turn on sheet with the terms.
  tallaby_pay: [],
} as const;

/** Their keys don't say whether they are test or live, so the seller picks. */
export const GATEWAYS_WITH_MODE: readonly string[] = ["kashier", "paytabs", "fawaterak", "myfatoorah", "opay"];

/** Where the seller's PayTabs account is: its key works on that country's address only. */
export const PAYTABS_REGIONS = ["egypt", "saudi", "uae", "global"] as const;

export type GatewayFieldName = (typeof GATEWAY_FIELDS)[keyof typeof GATEWAY_FIELDS][number]["name"];
