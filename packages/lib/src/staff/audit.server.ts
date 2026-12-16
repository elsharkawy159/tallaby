/**
 * The seller audit log (0212, ROADMAP.md F-09b): who did what in a seller's
 * account. Server-only. Write it in the same transaction as the change it
 * records; the actor comes from the verified session, never from a client.
 * Metadata is a small object: never tokens, secrets, full addresses or phones.
 */
import { db, sellerAuditLog } from "@workspace/db";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type SellerAuditEntry = {
  /** The account owner the event belongs to. */
  sellerId: string;
  storeId?: string | null;
  actorUserId: string | null;
  actorKind: "owner" | "staff" | "system";
  /** e.g. `staff.added`; at most 80 characters. */
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
};

export async function writeSellerAudit(q: Tx | typeof db, entry: SellerAuditEntry): Promise<void> {
  await q.insert(sellerAuditLog).values({
    sellerId: entry.sellerId,
    storeId: entry.storeId ?? null,
    actorUserId: entry.actorUserId,
    actorKind: entry.actorKind,
    action: entry.action.slice(0, 80),
    targetType: entry.targetType?.slice(0, 40) ?? null,
    targetId: entry.targetId?.slice(0, 80) ?? null,
    metadata: entry.metadata ?? {},
  });
}
