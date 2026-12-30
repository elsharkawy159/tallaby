import { unstable_rethrow } from "next/navigation";
import { logServerError } from "@workspace/db/log";
import { getPartner } from "@workspace/lib/partners/server";
import { createSharedRateLimiter } from "@workspace/redis";
import { entryFor } from "./auth/session.lib";
import { freshUserId, sessionUserId } from "./auth/session.server";

export type OwnActionError = "signed_out" | "rate_limited" | "suspended" | "generic";
type Options = {
  /** Also asks Supabase whether the session still stands. For money and ID changes. */
  fresh?: boolean;
  /** A suspended partner is refused unless the change is harmless, such as a setting. */
  whenSuspended?: "allow" | "refuse";
};

const actions = createSharedRateLimiter({ name: "partners-action", limit: 120, windowMs: 10 * 60_000 });

/** Runs one thing for the partner who is signed in. The id comes from the session, never from the page. */
export async function ownAction<T>(what: string, work: (partnerId: string) => Promise<T>, { fresh = false, whenSuspended = "refuse" }: Options = {}): Promise<T | { error: OwnActionError }> {
  const partnerId = await (fresh ? freshUserId() : sessionUserId());
  if (!partnerId) return { error: "signed_out" };
  try {
    if (!(await actions.consume(partnerId)).ok) return { error: "rate_limited" };
    // Read again, not from the page: an admin may have closed or suspended it since.
    const partner = await getPartner(partnerId);
    if (entryFor(partner, true) !== "ready") return { error: "signed_out" };
    if (partner?.status === "suspended" && whenSuspended === "refuse") return { error: "suspended" };
    return await work(partnerId);
  } catch (error) {
    unstable_rethrow(error);
    logServerError("referrals", `${what} failed`, { partnerId }, error);
    return { error: "generic" };
  }
}
