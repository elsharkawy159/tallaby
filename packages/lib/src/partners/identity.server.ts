/** A partner's ID check (ROADMAP.md F-202a, 0242). Server-only. */
import { and, db, eq, partnerIdentities, sql, tallabyPayKyc } from "@workspace/db";
import { identitySchema, type IdentityState } from "./partners.lib";
import { lockPartner, pgCode } from "./partners.server";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = Tx | typeof db;

export type PartnerIdentityState = {
  state: IdentityState;
  legalName: string | null;
  idLast4: string | null;
  /** Why the partner's own ID was refused. */
  reason: string | null;
  from: "partner" | "tallaby_pay" | null;
};

/**
 * Whether this person's ID was checked. Their own verified ID counts first, then
 * a national ID verified in Tallaby Pay, read live: a later refusal there takes
 * the pass away. A commercial register names a business, so it never counts.
 */
export async function getIdentityState(q: Queryable, partnerId: string): Promise<PartnerIdentityState> {
  const [own] = await q.select().from(partnerIdentities).where(eq(partnerIdentities.partnerId, partnerId)).limit(1);
  if (own?.status !== "verified") {
    const [kyc] = await q
      .select({ legalName: tallabyPayKyc.legalName, idNumber: tallabyPayKyc.idNumber })
      .from(tallabyPayKyc)
      .where(and(eq(tallabyPayKyc.sellerId, partnerId), eq(tallabyPayKyc.status, "verified"), eq(tallabyPayKyc.idType, "national_id")))
      .limit(1);
    if (kyc) return { state: "verified", legalName: kyc.legalName, idLast4: kyc.idNumber.slice(-4), reason: null, from: "tallaby_pay" };
  }
  if (!own) return { state: "missing", legalName: null, idLast4: null, reason: null, from: null };
  return {
    state: own.status as IdentityState,
    legalName: own.legalName,
    idLast4: own.idNumber.slice(-4),
    reason: own.rejectionReason,
    from: "partner",
  };
}

export type SubmitIdentityResult = { success: true } | { success: false; error: "invalid_input" | "pending" | "verified" };

/**
 * Sends an ID to check, one waiting at a time; after a refusal a new one takes
 * its place. A closed or suspended partner, and an id with no partner, get
 * `invalid_input`: their page has no form. The Admin bell rings from the
 * database (0242), once per `submitted_at`.
 */
export async function submitIdentity(partnerId: string, input: unknown): Promise<SubmitIdentityResult> {
  const parsed = identitySchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "invalid_input" };
  const { legalName, idType, idNumber } = parsed.data;
  try {
    return await db.transaction(async (tx) => {
      // Locked, so of two sent at once the second sees the first, and a close can't leave an ID behind.
      const { status } = await lockPartner(tx, partnerId, "update");
      if (status !== "active") return { success: false, error: "invalid_input" };
      const { state } = await getIdentityState(tx, partnerId);
      if (state === "verified") return { success: false, error: "verified" };
      if (state === "submitted") return { success: false, error: "pending" };

      const sent = { legalName, idType, idNumber, status: "submitted", submittedAt: sql`now()`, reviewedAt: null, reviewedBy: null, rejectionReason: null };
      await tx.insert(partnerIdentities).values({ partnerId, ...sent }).onConflictDoUpdate({ target: partnerIdentities.partnerId, set: sent });
      return { success: true };
    });
  } catch (error) {
    // A new error: a failed query's own message and its cause carry the values, so the name and the ID number.
    throw new Error(`Could not save the partner's ID (${pgCode(error) ?? "unknown"})`);
  }
}
