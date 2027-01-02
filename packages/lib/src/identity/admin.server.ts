import { and, db, eq, identityChecks, sellerNotifications, sql } from "@workspace/db";
import { z } from "zod";

import { ADMIN_REASON_MAX, ADMIN_REASON_MIN } from "../admin/admin.lib";
import { AdminActorError, assertAdminActor, writeAdminAudit } from "../admin/guard.server";
import { ringTalentBell } from "../freelancers/bell.server";
import { ringPartner } from "../partners/bell.server";
import { idPhotoLink } from "./files.server";
import { parseIdNumber, type IdentitySource, type IdentityStatus, type IdType } from "./identity.lib";
import { lockIdentityAccount, type Tx } from "./identity.server";

/**
 * Admin › Identity checks (ROADMAP.md F-217). Server-only, behind
 * `canManageUsers`. Every write checks the admin again in its transaction,
 * refuses their own account and writes the audit log: never the legal name or
 * the number, which the log would outlive.
 */

export type IdentityAdminError = "not_admin" | "invalid_input" | "invalid_number" | "not_found" | "own_account" | "changed" | "no_photos" | "same_id";

export const IDENTITY_ADMIN_ERROR_MESSAGES: Record<IdentityAdminError | "generic", string> = {
  not_admin: "You don't have permission to check IDs.",
  invalid_input: "Give a reason of at least 3 characters.",
  invalid_number: "This isn't a valid number for this kind of document. Read it from the photo again.",
  not_found: "This check no longer exists.",
  own_account: "This is your account. Another admin must decide.",
  changed: "This check was already decided, or it changed. The page now shows the latest.",
  no_photos: "The photos can't be opened. They may be deleted already.",
  same_id: "Another account already has this ID number.",
  generic: "Something went wrong. Try again.",
};

type Failed = { success: false; error: IdentityAdminError; /** With `same_id`. */ others?: number };
class Failure extends Error {
  constructor(
    readonly code: IdentityAdminError,
    readonly others?: number,
  ) {
    super(code);
  }
}

async function run<T>(work: () => Promise<T>): Promise<{ success: true; data: T } | Failed> {
  try {
    return { success: true, data: await work() };
  } catch (error) {
    if (error instanceof AdminActorError) return { success: false, error: "not_admin" };
    if (error instanceof Failure) return { success: false, error: error.code, ...(error.others && { others: error.others }) };
    throw error;
  }
}

/** To the microsecond: a copied old row can be sent again under the same id, and an admin decides only on what they saw. */
const submission = sql<string>`to_char(${identityChecks.submittedAt} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;

/** Other people whose check, whatever was decided, has the same document number. */
const othersWith = (userId: unknown, idType: unknown, idNumber: unknown) =>
  sql`(SELECT count(DISTINCT o.user_id)::int FROM identity_checks o WHERE o.id_number = ${idNumber} AND o.id_type = ${idType} AND o.user_id <> ${userId})`;

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

export type AdminIdentityCheck = {
  id: string;
  userId: string;
  source: IdentitySource;
  /** Their name in the product they sent it from. */
  name: string;
  email: string | null;
  legalName: string;
  idType: IdType;
  /** In full: null until an admin typed it from the photo. */
  idNumber: string | null;
  hasPhotos: boolean;
  status: IdentityStatus;
  /** Hand it back with the decision. */
  submittedAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
  /** Other accounts with the same number. */
  sameId: number;
  /** Withdrawals of this person that wait. */
  openPayouts: number;
};

const LIST_LIMIT = 100;

/** Waiting ones oldest first, or the newest decisions. */
export async function listIdentityChecks(view: "submitted" | "reviewed"): Promise<AdminIdentityCheck[]> {
  const waiting = view === "submitted";
  const rows = await db.execute<AdminIdentityCheck>(sql`
    SELECT identity_checks.id, user_id AS "userId", source, legal_name AS "legalName", id_type AS "idType", id_number AS "idNumber",
           front_path IS NOT NULL AS "hasPhotos", identity_checks.status, ${submission} AS "submittedAt",
           reviewed_at::text AS "reviewedAt", identity_checks.rejection_reason AS "rejectionReason", u.email,
           coalesce(CASE source
             WHEN 'partners' THEN (SELECT p.name FROM partners p WHERE p.id = user_id)
             WHEN 'tallaby_pay' THEN (SELECT coalesce(nullif(s.display_name, ''), s.business_name) FROM sellers s WHERE s.id = user_id)
             ELSE (SELECT nullif(f.display_name, '') FROM freelancers f WHERE f.user_id = identity_checks.user_id)
           END, 'Closed account') AS name,
           ${othersWith(sql`identity_checks.user_id`, sql`identity_checks.id_type`, sql`identity_checks.id_number`)} AS "sameId",
           ((SELECT count(*) FROM tallaby_pay_payouts t WHERE t.seller_id = user_id AND t.status = 'requested')
             + (SELECT count(*) FROM referral_payouts r WHERE r.referrer_seller_id = user_id AND r.status = 'requested'))::int AS "openPayouts"
      FROM identity_checks JOIN users u ON u.id = user_id
     WHERE ${waiting ? sql`identity_checks.status = 'submitted'` : sql`identity_checks.status <> 'submitted'`}
     ORDER BY ${waiting ? sql`submitted_at` : sql`reviewed_at DESC NULLS LAST`}, identity_checks.id
     LIMIT ${LIST_LIMIT}`);
  return [...rows];
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

type Check = { id: string; userId: string; source: IdentitySource; idType: IdType; idNumber: string | null; legacy: string | null; status: IdentityStatus; submittedAt: string };
const checkColumns = {
  id: identityChecks.id,
  userId: identityChecks.userId,
  source: identityChecks.source,
  idType: identityChecks.idType,
  idNumber: identityChecks.idNumber,
  legacy: identityChecks.legacy,
  status: identityChecks.status,
  submittedAt: submission,
};

function audit(tx: Tx, actorId: string, check: Check, entry: Pick<Parameters<typeof writeAdminAudit>[1], "action" | "before" | "after" | "reason">) {
  const about = check.source === "tallaby_pay" ? { sellerId: check.userId } : { sellerId: null, targetType: check.source === "partners" ? "partner" : "freelancer", targetId: check.userId };
  return writeAdminAudit(tx, { actorId, ...about, ...entry });
}

/** Links to the photos that work for a minute. The opening is written down first. */
export async function openIdentityPhotos(actorId: string, input: unknown) {
  const parsed = z.object({ checkId: z.uuid() }).safeParse(input);
  if (!parsed.success) return { success: false, error: "not_found" } as Failed;
  return run(() =>
    db.transaction(async (tx) => {
      await assertAdminActor(tx, actorId);
      const [row] = await tx
        .select({ ...checkColumns, front: identityChecks.frontPath, back: identityChecks.backPath })
        .from(identityChecks)
        .where(eq(identityChecks.id, parsed.data.checkId));
      if (!row) throw new Failure("not_found");
      if (!row.front) throw new Failure("no_photos");
      await audit(tx, actorId, row as Check, { action: "identity_photos_opened", before: {}, after: { checkId: row.id }, reason: "ID photos opened" });
      const [front, back] = await Promise.all([idPhotoLink(row.front), row.back ? idPhotoLink(row.back) : null]);
      if (!front || (row.back && !back)) throw new Failure("no_photos");
      return { front, back };
    }),
  );
}

type Decision = { status: "verified"; idNumber: unknown; sameIdOk: boolean } | { status: "rejected"; from: "submitted" | "verified"; reason: string };

/** Decides on exactly the check the admin saw. Approves a waiting one; refuses a waiting one or takes back an approved one. */
function decide(actorId: string, { checkId, submittedAt }: { checkId: string; submittedAt: string }, decision: Decision) {
  return run(() =>
    db.transaction(async (tx) => {
      await assertAdminActor(tx, actorId);
      const seen = and(eq(identityChecks.id, checkId), sql`${submission} = ${submittedAt}`);
      const [found] = await tx.select(checkColumns).from(identityChecks).where(seen);
      if (!found) throw new Failure("changed");
      if (found.userId === actorId.toLowerCase()) throw new Failure("own_account");
      // The account before the check, as sending and closing do.
      await lockIdentityAccount(tx, found.source as IdentitySource, found.userId);
      const [row] = await tx.select(checkColumns).from(identityChecks).where(seen).for("update");
      const check = row as Check | undefined;
      // A refusal says what it saw: one on an old page never takes back what another admin just approved.
      if (!check || check.status !== (decision.status === "verified" ? "submitted" : decision.from)) throw new Failure("changed");

      let idNumber = check.idNumber;
      if (decision.status === "verified") {
        // An old check has the number the person typed; a photo's is typed by the admin.
        idNumber = check.legacy ? check.idNumber : parseIdNumber(check.idType, decision.idNumber);
        if (!idNumber) throw new Failure("invalid_number");
        // Two admins may approve the same number for two people at once.
        await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`identity:${check.idType}:${idNumber}`}, 0))`);
        const [same] = await tx.execute<{ others: number }>(sql`SELECT ${othersWith(check.userId, check.idType, idNumber)} AS others`);
        if (same!.others > 0 && !decision.sameIdOk) throw new Failure("same_id", same!.others);
      }
      const reason = decision.status === "rejected" ? decision.reason : null;
      await tx
        .update(identityChecks)
        .set({ status: decision.status, idNumber, rejectionReason: reason, reviewedBy: actorId, reviewedAt: sql`now()` })
        .where(eq(identityChecks.id, check.id));
      await audit(tx, actorId, check, {
        action: `identity_check_${decision.status}`,
        before: { status: check.status },
        after: { status: decision.status, checkId: check.id, idType: check.idType, ...(decision.status === "verified" && decision.sameIdOk && { sameIdAccepted: true }) },
        reason: reason ?? "ID checked",
      });
      await tell(tx, check, decision.status, reason);
      return { userId: check.userId, source: check.source };
    }),
  );
}

/** In the product they sent it from. A check can be refused again, after it was approved, so the status is in the key. */
async function tell(tx: Tx, check: Check, status: "verified" | "rejected", reason: string | null): Promise<void> {
  const key = `${check.id}:${check.submittedAt}`;
  if (check.source === "partners") {
    await ringPartner(tx, { partnerId: check.userId, type: `identity_${status}`, data: reason ? { reason } : {}, dedupeKey: `identity_${status}:${key}` });
  } else if (check.source === "talent") {
    await ringTalentBell(tx, check.userId, `identity_${status}`, key, { title: reason ?? "" });
  } else {
    // The link opens the earnings of the oldest live store with a wallet, as 0176 did.
    const [wallet] = await tx.execute<{ storeId: string }>(sql`
      SELECT w.store_id AS "storeId" FROM tallaby_pay_wallets w JOIN stores st ON st.id = w.store_id AND st.deleted_at IS NULL
       WHERE w.seller_id = ${check.userId} ORDER BY w.created_at LIMIT 1`);
    const type = `tallaby_pay_kyc_${status}`;
    await tx
      .insert(sellerNotifications)
      .values({ sellerId: check.userId, storeId: wallet?.storeId ?? null, type, data: wallet ? { storeId: wallet.storeId } : {}, dedupeKey: `${type}:${key}` })
      .onConflictDoNothing();
  }
}

const seenSchema = z.object({ checkId: z.uuid(), submittedAt: z.string().min(1).max(40) });
const verifySchema = seenSchema.extend({ idNumber: z.string().max(80).optional(), sameIdOk: z.boolean().default(false) });
const rejectSchema = seenSchema.extend({ status: z.enum(["submitted", "verified"]), reason: z.string().trim().min(ADMIN_REASON_MIN).max(ADMIN_REASON_MAX) });

/** The photo, the name and the number are right. `same_id` asks the admin once more. */
export async function verifyIdentityCheck(actorId: string, input: unknown) {
  const parsed = verifySchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "invalid_number" } as Failed;
  const { idNumber, sameIdOk, ...seen } = parsed.data;
  return decide(actorId, seen, { status: "verified", idNumber, sameIdOk });
}

/** The person reads the reason and can send another one. Withdrawals that already wait are not touched. */
export async function rejectIdentityCheck(actorId: string, input: unknown) {
  const parsed = rejectSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "invalid_input" } as Failed;
  const { reason, status, ...seen } = parsed.data;
  return decide(actorId, seen, { status: "rejected", from: status, reason });
}
