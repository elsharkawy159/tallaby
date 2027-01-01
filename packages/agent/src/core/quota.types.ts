/**
 * What a turn is paid with. AI points, chat replies or anything else: the core
 * only claims, gives back and reads, and never knows which one it is.
 */
export type AiQuota = {
  /** Takes one unit. Must be atomic, and the same `turnId` twice must take one unit only. */
  claim(turnId: string): Promise<{ ok: true; claimId: string } | { ok: false }>;
  /** Gives a claim back. Must be idempotent. */
  refund(claimId: string): Promise<void>;
  /** Units left, or null when there is no limit. */
  balance(): Promise<number | null>;
};
