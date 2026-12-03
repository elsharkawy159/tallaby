/**
 * Webhook signatures (ROADMAP.md F-17c):
 * `Tallaby-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<body>">`.
 * `verifyWebhookSignature` is the check a receiver does (the docs show it in
 * Node and PHP); it runs on the raw body, before parsing the JSON. Pure apart
 * from node:crypto.
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const WEBHOOK_SECRET_PREFIX = "tby_whsec_";

export function generateWebhookSecret(): string {
  return `${WEBHOOK_SECRET_PREFIX}${randomBytes(32).toString("base64url")}`;
}

function digest(body: string, secret: string, timestamp: number): Buffer {
  return createHmac("sha256", secret).update(`${timestamp}.${body}`, "utf8").digest();
}

export function signWebhookBody(body: string, secret: string, now: Date = new Date()): string {
  const timestamp = Math.floor(now.getTime() / 1000);
  return `t=${timestamp},v1=${digest(body, secret, timestamp).toString("hex")}`;
}

/** True when the header signs exactly this body with this secret, less than `toleranceSeconds` ago. */
export function verifyWebhookSignature(
  body: string,
  header: string | null | undefined,
  secret: string,
  { toleranceSeconds = 300, now = new Date() }: { toleranceSeconds?: number; now?: Date } = {},
): boolean {
  const match = /^t=(\d{1,12}),v1=([0-9a-f]{64})$/.exec(header ?? "");
  if (!match) return false;
  const timestamp = Number(match[1]);
  if (Math.abs(now.getTime() / 1000 - timestamp) > toleranceSeconds) return false;
  return timingSafeEqual(digest(body, secret, timestamp), Buffer.from(match[2]!, "hex"));
}
