import { createHmac, hkdfSync, timingSafeEqual } from "node:crypto";

/**
 * Tallaby Souq's cart handoff token (docs/plans/souq-marketplace.md §7,
 * ROADMAP.md F-118e). Souq signs it on the server when a shopper presses Buy
 * now or Add to cart; the store host's `/souq/add?t=<token>` route verifies it,
 * checks the store is the host's own and the product is in it, then adds the
 * item to that store's cart. The token names the store, product, variant,
 * quantity and Buy now, and expires after a few minutes, so a crawler, a
 * prefetch or an edited link can't fill a cart with something Souq never
 * offered.
 *
 * Token: `base64url(json).base64url(mac)`, json = `{ v, s, p, va, q, b, e }`
 * (version, store id, product id, variant id or null, quantity, buy now,
 * expiry in Unix seconds). mac = HMAC-SHA256(key, "tallaby:souq-handoff|" + body),
 * key = HKDF-SHA256 of the server-only `SOUQ_HANDOFF_SECRET` (never
 * `NEXT_PUBLIC_`). Rotating the secret retires every live token. Server only
 * (node:crypto).
 */

export const SOUQ_HANDOFF_VERSION = 1;
/** How long a token stays valid after Souq signs it. */
export const SOUQ_HANDOFF_TTL_SECONDS = 10 * 60;
/** The shortest secret accepted; a shorter or missing one turns the handoff off. */
export const SOUQ_HANDOFF_MIN_SECRET_LENGTH = 32;
export const SOUQ_HANDOFF_MAX_QUANTITY = 99;
/** Clock skew allowed between the signer and the verifier. */
const SKEW_SECONDS = 60;
const MAX_TOKEN_LENGTH = 600;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const B64URL_RE = /^[A-Za-z0-9_-]+$/;

export type SouqHandoff = {
  storeId: string;
  productId: string;
  variantId: string | null;
  quantity: number;
  buyNow: boolean;
  /** Unix seconds. */
  expiresAt: number;
};

export type SouqHandoffInput = Omit<SouqHandoff, "expiresAt">;

export type SouqHandoffCheck =
  | { ok: true; handoff: SouqHandoff }
  | { ok: false; reason: "malformed" | "signature" | "version" | "expired" };

const isUuid = (value: unknown): value is string => typeof value === "string" && UUID_RE.test(value);

const isQuantity = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= SOUQ_HANDOFF_MAX_QUANTITY;

/** The HMAC key for a secret, or null when the secret is missing or too short. */
export function souqHandoffKey(secret: string | null | undefined): Buffer | null {
  const clean = typeof secret === "string" ? secret.trim() : "";
  if (clean.length < SOUQ_HANDOFF_MIN_SECRET_LENGTH) return null;
  return Buffer.from(hkdfSync("sha256", Buffer.from(clean, "utf8"), Buffer.alloc(0), "tallaby:souq-handoff:v1", 32));
}

function mac(body: string, key: Buffer): Buffer {
  return createHmac("sha256", key).update("tallaby:souq-handoff|").update(body).digest();
}

/** Signs a handoff valid for SOUQ_HANDOFF_TTL_SECONDS. Throws on ids or a quantity the route would refuse. */
export function signSouqHandoff(input: SouqHandoffInput, key: Buffer, now = Date.now()): string {
  if (!isUuid(input.storeId) || !isUuid(input.productId)) throw new Error("souq-handoff: invalid store or product id");
  if (input.variantId !== null && !isUuid(input.variantId)) throw new Error("souq-handoff: invalid variant id");
  if (!isQuantity(input.quantity)) throw new Error("souq-handoff: invalid quantity");
  const payload = {
    v: SOUQ_HANDOFF_VERSION,
    s: input.storeId.toLowerCase(),
    p: input.productId.toLowerCase(),
    va: input.variantId?.toLowerCase() ?? null,
    q: input.quantity,
    b: input.buyNow === true,
    e: Math.floor(now / 1000) + SOUQ_HANDOFF_TTL_SECONDS,
  };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${body}.${mac(body, key).toString("base64url")}`;
}

/**
 * The handoff a token carries, after checking its signature (constant time),
 * version and expiry. The caller still checks the store is the host's and the
 * product is in it: the token only proves Souq offered this.
 */
export function verifySouqHandoff(token: unknown, key: Buffer, now = Date.now()): SouqHandoffCheck {
  if (typeof token !== "string" || token.length === 0 || token.length > MAX_TOKEN_LENGTH) return { ok: false, reason: "malformed" };
  const parts = token.split(".");
  if (parts.length !== 2 || !B64URL_RE.test(parts[0]!) || !B64URL_RE.test(parts[1]!)) return { ok: false, reason: "malformed" };
  const [body, signature] = parts as [string, string];
  const given = Buffer.from(signature, "base64url");
  const expected = mac(body, key);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return { ok: false, reason: "signature" };

  let payload: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { ok: false, reason: "malformed" };
    payload = parsed as Record<string, unknown>;
  } catch {
    return { ok: false, reason: "malformed" };
  }
  if (payload.v !== SOUQ_HANDOFF_VERSION) return { ok: false, reason: "version" };
  const { s, p, va, q, b, e } = payload;
  if (!isUuid(s) || !isUuid(p) || (va !== null && !isUuid(va)) || !isQuantity(q) || typeof b !== "boolean") {
    return { ok: false, reason: "malformed" };
  }
  if (typeof e !== "number" || !Number.isInteger(e)) return { ok: false, reason: "malformed" };
  const nowSeconds = Math.floor(now / 1000);
  // Expired, or dated further ahead than any token Souq signs (a clock that ran ahead, or a forged expiry).
  if (e <= nowSeconds || e > nowSeconds + SOUQ_HANDOFF_TTL_SECONDS + SKEW_SECONDS) return { ok: false, reason: "expired" };
  return {
    ok: true,
    handoff: { storeId: s.toLowerCase(), productId: p.toLowerCase(), variantId: va ? va.toLowerCase() : null, quantity: q, buyNow: b, expiresAt: e },
  };
}
