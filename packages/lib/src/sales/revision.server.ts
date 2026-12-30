/**
 * What an admin saw when they opened a page of the sales team (ROADMAP.md F-202d), as a
 * short code. A save sends it back, and one that is no longer true is refused
 * (`changed`), so two admins never overwrite each other. Read it after `lockTeam`.
 * No amount is in it. A salary saved with a person's plan writes that plan again, so an
 * admin without pay access can notice that something changed (ruling S9 accepts that),
 * never what. The pay itself has its own code in `./private`. Server-only.
 */
import { createHash } from "node:crypto";
import { asc, inArray, salesMembers, salesPlanVersions } from "@workspace/db";
import type { Queryable } from "./access.server";

export const revisionOf = (parts: string[]): string => createHash("sha256").update(JSON.stringify(parts)).digest("base64url").slice(0, 22);

/** One code per person, over their record and all their plans. */
export async function peopleRevisions(q: Queryable, memberIds: string[]): Promise<Map<string, string>> {
  const members = await q.select({ id: salesMembers.id, at: salesMembers.updatedAt }).from(salesMembers).where(inArray(salesMembers.id, memberIds));
  const plans = await q
    .select({ id: salesPlanVersions.memberId, month: salesPlanVersions.effectiveMonth, at: salesPlanVersions.updatedAt })
    .from(salesPlanVersions)
    .where(inArray(salesPlanVersions.memberId, memberIds))
    .orderBy(asc(salesPlanVersions.effectiveMonth));
  return new Map(members.map(({ id, at }) => [id, revisionOf([at, ...plans.filter((plan) => plan.id === id).flatMap((plan) => [plan.month, plan.at])])]));
}
