/**
 * name.com webhooks (F-133g): signature check. Each request carries
 * `X-NAMECOM-SIGNATURE: sha256=<hex>,<unix timestamp>,<nonce>`, an HMAC-SHA256
 * of `<subscription url>|<payload with keys sorted>` keyed with the account's
 * earliest v4 API token (NAMECOM_WEBHOOK_KEY). Signatures older than 5 minutes
 * are refused. Server-only (node:crypto).
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export const WEBHOOK_MAX_AGE_SECONDS = 300;

/** JSON with every object's keys sorted, at every depth. */
export function sortedJson(value: unknown): string {
  const sort = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(sort);
    if (v && typeof v === "object") {
      return Object.fromEntries(
        Object.keys(v as Record<string, unknown>)
          .sort()
          .map((k) => [k, sort((v as Record<string, unknown>)[k])]),
      );
    }
    return v;
  };
  return JSON.stringify(sort(value));
}

export type ParsedSignature = { algorithm: string; signature: string; timestamp: number; nonce: string };

export function parseSignatureHeader(header: string | null): ParsedSignature | null {
  if (!header) return null;
  const [sig, ts, nonce] = header.split(",").map((part) => part.trim());
  const match = /^([a-z0-9]+)=([0-9a-f]+)$/i.exec(sig ?? "");
  const timestamp = Number(ts);
  if (!match || !Number.isInteger(timestamp) || !nonce) return null;
  return { algorithm: match[1]!.toLowerCase(), signature: match[2]!.toLowerCase(), timestamp, nonce };
}

/** True when `header` signs `payload` for `url` with `key`, within the time window. */
export function verifyNamecomSignature(input: {
  header: string | null;
  url: string;
  payload: unknown;
  key: string;
  nowSeconds?: number;
}): boolean {
  const parsed = parseSignatureHeader(input.header);
  if (!parsed || parsed.algorithm !== "sha256" || !input.key) return false;
  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - parsed.timestamp) > WEBHOOK_MAX_AGE_SECONDS) return false;
  const expected = createHmac("sha256", input.key).update(`${input.url}|${sortedJson(input.payload)}`).digest("hex");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(parsed.signature, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}
