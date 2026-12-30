import { refresh } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { logServerError } from "@workspace/db/log";
import { getPartner } from "@workspace/lib/partners/server";
import { createSharedRateLimiter } from "@workspace/redis";
import { entryFor } from "./auth/session.lib";
import { freshUserId, sessionUserId } from "./auth/session.server";
import { AuthUnreachable } from "./auth/unreachable.lib";

export type OwnActionError = "signed_out" | "unavailable" | "closed" | "rate_limited" | "suspended" | "generic";
type Options = {
  /** Also asks Supabase whether the session still stands. For money and ID changes. */
  fresh?: boolean;
  /** A suspended partner is refused unless the change is harmless, such as a setting. */
  whenSuspended?: "allow" | "refuse";
  /** Its own limit, on top of the one all actions share. */
  tries?: ReturnType<typeof createSharedRateLimiter>;
};

const actions = createSharedRateLimiter({ name: "partners-action", limit: 120, windowMs: 10 * 60_000 });

/** For what someone does with their money or ID: a few tries in 10 minutes. */
export const fewTries = (name: string, limit = 5) => createSharedRateLimiter({ name: `partners-${name}`, limit, windowMs: 10 * 60_000 });

/** Runs one thing for the partner who is signed in. The id comes from the session, never from the page. */
export async function ownAction<T>(what: string, work: (partnerId: string) => Promise<T>, { fresh = false, whenSuspended = "refuse", tries }: Options = {}): Promise<T | { error: OwnActionError }> {
  let partnerId: string | null = null;
  try {
    partnerId = await (fresh ? freshUserId() : sessionUserId());
    if (!partnerId) return { error: "signed_out" };
    if (!(await actions.consume(partnerId)).ok || (tries && !(await tries.consume(partnerId)).ok)) return { error: "rate_limited" };
    // Read again, not from the page: an admin may have closed or suspended it since.
    const partner = await getPartner(partnerId);
    const entry = entryFor(partner, true);
    if (entry !== "ready") return { error: entry === "closed" ? "closed" : "signed_out" };
    if (partner?.status === "suspended" && whenSuspended === "refuse") {
      // The page was open before that: it now says why, instead of offering this.
      refresh();
      return { error: "suspended" };
    }
    return await work(partnerId);
  } catch (error) {
    unstable_rethrow(error);
    logServerError("referrals", `${what} failed`, { partnerId }, error);
    return { error: error instanceof AuthUnreachable ? "unavailable" : "generic" };
  }
}
