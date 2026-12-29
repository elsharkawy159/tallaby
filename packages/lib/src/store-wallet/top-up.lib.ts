/**
 * Store-wallet top-ups (PLAN.md §13.4, P6-09/P6-10). Pure.
 */
import { z } from "zod";
import { TOP_UP_MAX_PIASTRES, TOP_UP_MIN_PIASTRES } from "../billing/egp-prices.lib";
import { PLAN_INTERVALS } from "../billing/plan-prices.lib";
import { EGYPT_MOBILE_REGEX } from "../fulfillment/validate";

/** EGP 300 to EGP 20,000 per top-up (owner, 2026-12-29; it was EGP 200 before). The constants live in egp-prices.lib. */
export const STORE_TOP_UP_MIN_EGP = TOP_UP_MIN_PIASTRES / 100;
export const STORE_TOP_UP_MIN_PIASTRES = TOP_UP_MIN_PIASTRES;
export const STORE_TOP_UP_MAX_PIASTRES = TOP_UP_MAX_PIASTRES;

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const REFERENCE_RE = new RegExp(`^stopup_(${UUID})$`, "i");

/**
 * Who takes a card/wallet top-up (owner, 2026-12-24): Kashier (default) or Paymob. Picked by the
 * server-only env `TOP_UP_PROVIDER` when a top-up starts; each row keeps its own `provider`, so
 * switching never strands a top-up already on its way, and each webhook only settles its own rows.
 */
export const TOP_UP_PROVIDERS = ["kashier", "paymob"] as const;
export type TopUpProvider = (typeof TOP_UP_PROVIDERS)[number];

/** `TOP_UP_PROVIDER` → the provider; anything else (unset, typo) stays on Kashier. */
export function resolveTopUpProvider(value: string | null | undefined): TopUpProvider {
  return value?.trim().toLowerCase() === "paymob" ? "paymob" : "kashier";
}

/**
 * Paymob Integration IDs for top-ups, from `PAYMOB_TOP_UP_INTEGRATION_IDS` ("123,456": card,
 * mobile wallet, kiosk…) or else the card one. Positive integers only, deduplicated, in order.
 */
export function parsePaymobIntegrationIds(...values: Array<string | null | undefined>): number[] {
  for (const value of values) {
    const ids = (value ?? "")
      .split(",")
      .map((part) => part.trim())
      .filter((part) => /^\d{1,12}$/.test(part))
      .map(Number)
      .filter((id) => id > 0);
    if (ids.length > 0) return [...new Set(ids)];
  }
  return [];
}

/** The fields of a Paymob transaction callback a top-up needs (the HMAC is checked before this). */
export type PaymobTopUpTransaction = {
  success: boolean;
  pending: boolean;
  is_refunded?: boolean;
  is_voided?: boolean;
  has_parent_transaction?: boolean;
  amount_cents: number;
};

/**
 * A verified Paymob transaction → the status `applyStoreTopUpWebhook` takes, or null for a
 * callback that is not a payment of the top-up (a refund or void, which Paymob sends as a
 * child transaction): those are acknowledged and change nothing. Pending (kiosk bill not
 * paid yet, wallet waiting) → PENDING; success → SUCCESS; anything else → FAILURE.
 */
export function paymobTopUpStatus(obj: PaymobTopUpTransaction): "SUCCESS" | "FAILURE" | "PENDING" | null {
  if (obj.has_parent_transaction || obj.is_refunded || obj.is_voided) return null;
  if (obj.pending) return "PENDING";
  return obj.success ? "SUCCESS" : "FAILURE";
}

/** Kashier merchantOrderId (and Paymob special_reference) for a top-up row. One session per row. */
export function buildStoreTopUpReference(topUpId: string): string {
  return `stopup_${topUpId}`;
}

/** The top-up id inside a Kashier merchantOrderId, or null for anything else (orders included). */
export function parseStoreTopUpReference(reference: string | null | undefined): string | null {
  const match = reference ? REFERENCE_RE.exec(reference) : null;
  return match ? match[1]!.toLowerCase() : null;
}

/**
 * What a top-up puts in the wallet: the EGP paid, always (wallets are EGP since 0217, no VAT on
 * top-ups). The USD credit columns of a top-up from before the conversion are history; `billing_switch_to_egp`
 * clears them on the ones still waiting.
 */
export function topUpCredit(topUp: { amount: string; creditAmount?: string | null; creditCurrency?: string | null }): {
  amount: string;
  currency: "EGP";
} {
  return { amount: topUp.amount, currency: "EGP" };
}

/** The EGP a referral commission is worked out on: what was paid. Top-ups carry no tax now; a leftover `taxAmount` of an old row is still taken out. */
export function topUpCommissionBase(topUp: { amount: string; taxAmount: string | null }): string {
  const paid = Math.round(Number(topUp.amount) * 100);
  const tax = topUp.taxAmount ? Math.round(Number(topUp.taxAmount) * 100) : 0;
  return ((paid - tax) / 100).toFixed(2);
}

/**
 * The plan a top-up pays for (F-161), kept in the row's `metadata.plan`. `result`
 * is written once, when the payment is credited: "started", or why the plan
 * couldn't start (the money is in the wallet then).
 */
const topUpPlanSchema = z.object({
  plan: z.enum(["basic", "pro"]),
  interval: z.enum(PLAN_INTERVALS),
  result: z.string().optional(),
});
export type TopUpPlan = z.infer<typeof topUpPlanSchema>;

/** The plan in a top-up's metadata, or null for a plain top-up. */
export function topUpPlan(metadata: unknown): TopUpPlan | null {
  const parsed = topUpPlanSchema.safeParse((metadata as { plan?: unknown } | null)?.plan);
  return parsed.success ? parsed.data : null;
}

export type TopUpAmountResult =
  | { success: true; piastres: number; amount: string }
  | { success: false; error: "invalid" | "too_small" | "too_large" };

/**
 * Test accounts (owner, 2026-12-24: a EGP 1 live payment test) may top up from this amount;
 * everyone else keeps STORE_TOP_UP_MIN_PIASTRES. The list is the server-only env
 * `TOP_UP_TEST_ACCOUNTS` (comma-separated emails), never code.
 */
export const TOP_UP_TEST_MIN_PIASTRES = 100;

/** Whether this account email is in a `TOP_UP_TEST_ACCOUNTS` value (case-insensitive, exact). */
export function isTopUpTestAccount(email: string | null | undefined, list: string | null | undefined): boolean {
  const target = email?.trim().toLowerCase();
  if (!target || !list) return false;
  return list.split(",").some((entry) => entry.trim().toLowerCase() === target);
}

/** Parses a seller-entered EGP amount (up to 2 decimals). `minPiastres` is lower only for test accounts. */
export function parseStoreTopUpAmount(raw: unknown, minPiastres: number = STORE_TOP_UP_MIN_PIASTRES): TopUpAmountResult {
  const text = typeof raw === "number" ? String(raw) : typeof raw === "string" ? raw.trim().replace(",", ".") : "";
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(text)) return { success: false, error: "invalid" };
  const piastres = Math.round(Number(text) * 100);
  if (piastres < Math.max(1, minPiastres)) return { success: false, error: "too_small" };
  if (piastres > STORE_TOP_UP_MAX_PIASTRES) return { success: false, error: "too_large" };
  return { success: true, piastres, amount: (piastres / 100).toFixed(2) };
}

// ---------------------------------------------------------------------------
// Manual top-ups (owner request 2026-10-18): the seller transfers the money,
// uploads the receipt, and the top-up stays pending until a Tallaby admin
// approves it. Only the approval credits the wallet. Kashier is the default
// since 2026-11-16; InstaPay came back beside it on 2026-11-18 (owner).
// Vodafone Cash is offered again beside InstaPay since 2026-11-29 (owner).
// ---------------------------------------------------------------------------

export const MANUAL_TOP_UP_METHODS = ["instapay", "vodafone_cash"] as const;
export type ManualTopUpMethod = (typeof MANUAL_TOP_UP_METHODS)[number];

/** The manual methods the seller dashboard offers, in order (owner, 2026-11-29). */
export const SELLER_MANUAL_TOP_UP_METHODS = ["instapay", "vodafone_cash"] as const satisfies readonly ManualTopUpMethod[];

/**
 * Tallaby's InstaPay payment link (owner-provided, 2026-11-29): the top-up
 * button opens it, so the seller pays from the InstaPay app without copying a
 * number, then comes back to upload the receipt.
 */
export const TALLABY_INSTAPAY_LINK = "https://ipn.eg/S/elsharkawy159/instapay/7w6JSs";

/** Tallaby's Vodafone Cash number for seller top-ups (owner-confirmed, 2026-11-29). Shown only in the top-up panel. */
export const TALLABY_VODAFONE_CASH_NUMBER = "01003272830";

/**
 * Tallaby's InstaPay account for seller top-ups (owner-provided, 2026-10-18;
 * restored 2026-11-18). Shown only inside the InstaPay option of the dashboard
 * Wallet › Top up panel: never in FAQ, terms, emails or other copy (owner).
 */
export const TALLABY_INSTAPAY_ACCOUNT = { number: "01152372358", holder: "Omar M****** A******* E****** M******" } as const;

/**
 * Online top-ups (card, Meeza, mobile wallets…) through Kashier, or Paymob when
 * `TOP_UP_PROVIDER=paymob` (owner, 2026-12-24); on since 2026-11-16.
 */
export const CARD_TOP_UPS_ENABLED = true;

/** Private bucket: sellers upload into their own folder, admins read through signed URLs. */
export const TOP_UP_PROOF_BUCKET = "store-top-up-proofs";
export const TOP_UP_PROOF_MAX_BYTES = 5 * 1024 * 1024;
export const TOP_UP_PROOF_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
/** A seller can have this many top-ups waiting for review at once. */
export const MAX_OPEN_MANUAL_TOP_UPS = 3;

const PROOF_EXT: Record<(typeof TOP_UP_PROOF_TYPES)[number], string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** "{sellerId}/{uuid}.{ext}" for a new receipt, or null for an unsupported file type. */
export function buildTopUpProofPath(sellerId: string, fileId: string, mimeType: string): string | null {
  const ext = PROOF_EXT[mimeType as keyof typeof PROOF_EXT];
  return ext ? `${sellerId}/${fileId}.${ext}` : null;
}

/** Only receipts inside the seller's own folder, in the shape buildTopUpProofPath makes. */
export function isOwnTopUpProofPath(sellerId: string, path: unknown): path is string {
  if (typeof path !== "string" || !new RegExp(`^${UUID}$`, "i").test(sellerId)) return false;
  return new RegExp(`^${sellerId}/${UUID}\\.(jpg|png|webp)$`, "i").test(path);
}

export const manualTopUpInputSchema = z
  .object({
    method: z.enum(MANUAL_TOP_UP_METHODS),
    amount: z.union([z.string(), z.number()]),
    proofPath: z.string().max(200),
    /** The number the seller sent from, so the admin can match the transfer. */
    senderPhone: z
      .string()
      .transform((v) => v.replace(/[\s-]/g, ""))
      .pipe(z.string().regex(EGYPT_MOBILE_REGEX))
      .optional(),
  })
  .strict();
export type ManualTopUpInput = z.input<typeof manualTopUpInputSchema>;
