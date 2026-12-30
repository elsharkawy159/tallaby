/** A partner's ID check (ROADMAP.md F-202a, 0242). Server-only. */
import { and, db, eq, partnerIdentities, tallabyPayKyc } from "@workspace/db";
import type { IdentityState } from "./partners.lib";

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
