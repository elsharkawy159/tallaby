import { and, db, eq, freelancers, identityChecks, isNull, sellers } from "@workspace/db";

import { lockPartner, pgCode } from "../partners/partners.server";
import { checkIdPhoto, removeIdPhotos } from "./files.server";
import { identitySchema, identityStateOf, idPhotoPath, idSides, idTypesFor, type IdentityScope, type IdentitySource, type IdentityState } from "./identity.lib";

/**
 * Sending an ID and reading what was decided (ROADMAP.md F-217, 0268).
 * Server-only. `userId` always comes from the SESSION. Never log a row: it
 * holds the legal name.
 */

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = Tx | typeof db;

/** Partners and Talent ask about the person (`personal`); Tallaby Pay also takes their business (`any`). */
export async function getIdentityChecks(q: Queryable, userId: string, scope: IdentityScope): Promise<IdentityState> {
  const rows = await q
    .select({
      status: identityChecks.status,
      idType: identityChecks.idType,
      legalName: identityChecks.legalName,
      idNumber: identityChecks.idNumber,
      rejectionReason: identityChecks.rejectionReason,
      submittedAt: identityChecks.submittedAt,
    })
    .from(identityChecks)
    .where(eq(identityChecks.userId, userId));
  return identityStateOf(rows, scope);
}

/** What someone sees about their own ID outside a transaction. */
export const getOwnIdentity = (userId: string) => getIdentityChecks(db, userId, "personal");

/** Holds the account the check is for, so it can't close at the same moment. False when it may not send one. */
export async function lockIdentityAccount(tx: Tx, source: IdentitySource, userId: string): Promise<boolean> {
  if (source === "partners") return (await lockPartner(tx, userId, "update")).status === "active";
  if (source === "tallaby_pay") return (await tx.select({ id: sellers.id }).from(sellers).where(eq(sellers.id, userId)).for("no key update")).length > 0;
  return (await tx.select({ id: freelancers.userId }).from(freelancers).where(and(eq(freelancers.userId, userId), isNull(freelancers.deletedAt))).for("no key update")).length > 0;
}

export type SubmitIdentityError = "invalid_input" | "not_allowed" | "pending" | "verified" | "photo_missing" | "photo_invalid";
export type SubmitIdentityResult = { success: true } | { success: false; error: SubmitIdentityError };
const refused = (error: SubmitIdentityError) => ({ success: false, error }) as const;

/**
 * Sends an ID to check, one waiting at a time; after a refusal a new one can be
 * sent. The photos are read where they were stored, in this person's folder:
 * the form names only their types. The Admin bell rings from the database.
 */
export async function submitIdentityCheck(userId: string, source: IdentitySource, input: unknown): Promise<SubmitIdentityResult> {
  const parsed = identitySchema.safeParse(input);
  if (!parsed.success || !idTypesFor(source).includes(parsed.data.idType)) return refused("invalid_input");
  const { checkId, legalName, idType, photos } = parsed.data;
  const paths = Object.fromEntries(idSides(idType).map((side) => [side, idPhotoPath(userId, checkId, side, photos[side]!)])) as { front: string; back?: string };
  const checks = await Promise.all(idSides(idType).map((side) => checkIdPhoto(paths[side]!, photos[side]!)));
  if (checks.includes("invalid")) {
    // Not when the check is already saved: the form was sent twice.
    const [saved] = await db.select({ id: identityChecks.id }).from(identityChecks).where(eq(identityChecks.id, checkId));
    if (!saved) await removeIdPhotos(Object.values(paths));
    return refused("photo_invalid");
  }
  if (checks.includes("missing")) return refused("photo_missing");

  try {
    return await db.transaction(async (tx) => {
      if (!(await lockIdentityAccount(tx, source, userId))) return refused("not_allowed");
      const { state } = await getIdentityChecks(tx, userId, source === "tallaby_pay" ? "any" : "personal");
      if (state === "verified") return refused("verified");
      if (state === "submitted") return refused("pending");
      await tx.insert(identityChecks).values({ id: checkId, userId, source, idType, legalName, frontPath: paths.front, backPath: paths.back ?? null });
      return { success: true };
    });
  } catch (error) {
    const code = pgCode(error);
    // Two products at the same moment, or the same form twice.
    if (code === "23505") return refused("pending");
    // A new error: a failed query's own message and its cause carry the name.
    throw new Error(`Could not save the ID check (${code ?? "unknown"})`);
  }
}
