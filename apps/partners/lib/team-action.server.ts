import { refresh } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { logServerError } from "@workspace/db/log";
import { can, type SalesCapability } from "@workspace/lib/sales";
import { getTeamMember, type TeamMember } from "@workspace/lib/sales/server";
import type { createSharedRateLimiter } from "@workspace/redis";
import { freshUserId } from "./auth/session.server";
import { AuthUnreachable } from "./auth/unreachable.lib";

export type TeamActionError = "signed_out" | "unavailable" | "rate_limited" | "team_closed" | "team_paused" | "not_allowed" | "generic";

/** `ownAction` for an employee: runs one thing for the member behind the session, who is read again each time, as an admin may have paused them or closed the team since. */
export async function teamAction<T>(
  what: string,
  capability: SalesCapability,
  work: (memberId: string, /** Their login, which the functions of leads ask for. */ userId: string, member: TeamMember) => Promise<T>,
  tries?: ReturnType<typeof createSharedRateLimiter>,
): Promise<T | { error: TeamActionError }> {
  let userId: string | null = null;
  try {
    userId = await freshUserId();
    if (!userId) return { error: "signed_out" };
    if (tries && !(await tries.consume(userId)).ok) return { error: "rate_limited" };
    const member = await getTeamMember(userId);
    if (member?.status !== "active") {
      if (member?.status !== "paused") return { error: "team_closed" };
      // The page was open before that: it now says why, instead of offering this. A closed one couldn't: it is gone.
      refresh();
      return { error: "team_paused" };
    }
    if (!can(member.role, capability)) return { error: "not_allowed" };
    return await work(member.id, userId, member);
  } catch (error) {
    unstable_rethrow(error);
    logServerError("sales", `${what} failed`, { userId }, error);
    return { error: error instanceof AuthUnreachable ? "unavailable" : "generic" };
  }
}
