/** Error keys live under `storeApps.errors`. */
export type StoreAppsErrorKey =
  | "invalidId"
  | "tooManyPixels"
  | "notAvailable"
  | "readOnly"
  | "notFound"
  | "rateLimited"
  | "generic"
  // Google Search Console before the first top-up (F-126)
  | "topUpRequired"
  // Meta Conversions API (P7-05)
  | "invalidToken"
  | "invalidTestCode"
  | "pixelRequired"
  | "tokenRequired"
  | "notConnected"
  | "testFailed"
  // Shopify import (P7-07)
  | "invalidShopDomain"
  | "shopifyAuth"
  | "shopifyScope"
  | "shopifyUnreachable"
  | "invalidCategory"
  // Google Sheets (P7-06)
  | "googleFailed"
  | "noSheet"
  // Not in the owner's plan (F-204)
  | "planRequired"
  // Bosta (BS-06)
  | "bostaInvalidKey"
  | "bostaKeyRequired"
  | "bostaKeyRejected"
  | "bostaUnreachable"
  | "bostaUnknownLocation"
  | "invalidSettings"
  // ShipBlu (F-210)
  | "shipbluInvalidKey"
  | "shipbluKeyRequired"
  | "shipbluKeyRejected"
  | "shipbluUnreachable"
  // Install and charges (F-47)
  | "notLive"
  | "alreadyInstalled"
  | "notInstalled"
  | "insufficientBalance"
  | "walletInactive";

export type StoreAppsResult<T> =
  | { success: true; data: T }
  /** `message` is an already-redacted provider error (never a secret). */
  | { success: false; error: StoreAppsErrorKey; message?: string };
