import { createHmac, hkdfSync, randomInt, timingSafeEqual } from "node:crypto";
import { ACCOUNT_DELETION_DAYS, DELETION_CODE_MAX_ATTEMPTS, DELETION_CODE_MINUTES } from "./delete-account.dto";

/**
 * Pure parts of Settings › Delete account (0207): the code, its HMAC, its
 * state and the purge date. Server-only (node:crypto).
 */

const DAY_MS = 86_400_000;

/** A random 6-digit code, zero-padded. */
export function newDeletionCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

/**
 * The HMAC key, derived from INTEGRATIONS_ENCRYPTION_KEY with HKDF like the
 * bulk-edit undo token (no extra secret).
 */
export function deriveDeletionCodeKey(key: Buffer): Buffer {
  return Buffer.from(hkdfSync("sha256", key, Buffer.alloc(0), "tallaby:account-deletion-code:v1", 32));
}

/** HMAC of the code, bound to the seller, so a code of one seller never matches another's row. */
export function hashDeletionCode(key: Buffer, sellerId: string, code: string): string {
  return createHmac("sha256", key).update(`${sellerId}:${code}`).digest("base64url");
}

/** Constant-time check of a typed code against the stored HMAC. */
export function deletionCodeMatches(key: Buffer, sellerId: string, code: string, storedHash: string): boolean {
  const a = Buffer.from(hashDeletionCode(key, sellerId, code));
  const b = Buffer.from(storedHash);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function deletionCodeExpiry(now: Date): Date {
  return new Date(now.getTime() + DELETION_CODE_MINUTES * 60_000);
}

export type DeletionCodeRow = { expiresAt: string | Date; attempts: number; usedAt: string | Date | null };
export type DeletionCodeState = "usable" | "used" | "expired" | "locked";

/** Whether the latest code can still be tried. */
export function deletionCodeState(row: DeletionCodeRow, now: Date): DeletionCodeState {
  if (row.usedAt) return "used";
  if (new Date(row.expiresAt).getTime() <= now.getTime()) return "expired";
  if (row.attempts >= DELETION_CODE_MAX_ATTEMPTS) return "locked";
  return "usable";
}

/** When the account is deleted for good: the request + 30 days. */
export function purgeAfterFrom(requestedAt: Date): Date {
  return new Date(requestedAt.getTime() + ACCOUNT_DELETION_DAYS * DAY_MS);
}

/** "2027-01-08" for the login page's notice (`?deleted=`). */
export function deletionNoticeDate(purgeAfter: Date): string {
  return purgeAfter.toISOString().slice(0, 10);
}

/** True when 0207 is not applied yet (Postgres 42P01, possibly wrapped by Drizzle). */
export function isDeletionTableMissing(error: unknown): boolean {
  const e = error as { code?: string; cause?: { code?: string } } | null;
  return (e?.cause?.code ?? e?.code) === "42P01";
}
