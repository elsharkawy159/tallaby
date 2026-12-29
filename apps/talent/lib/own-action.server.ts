import { logServerError } from "@workspace/db/log";
import type { OwnResult } from "@workspace/lib/freelancers/server";
import { createSharedRateLimiter } from "@workspace/redis";
import { sessionUserId } from "./auth/session.server";
import type { ActionError, ActionResult } from "./own-action.types";

const writes = createSharedRateLimiter({ name: "freelancers-write", limit: 120, windowMs: 10 * 60_000 });

/** Runs one change for the person who is signed in. The id comes from the session, never from the page. */
export async function ownAction<T>(what: string, work: (userId: string) => Promise<OwnResult<T> | { success: false; error: ActionError; problem?: undefined }>): Promise<ActionResult<T>> {
  const userId = await sessionUserId();
  if (!userId) return { error: "signed_out" };
  if (!(await writes.consume(userId)).ok) return { error: "rate_limited" };
  try {
    const result = await work(userId);
    if (!result.success) return { error: result.error, problem: result.problem };
    const { success: _success, ...rest } = result;
    return { error: null, ...rest } as ActionResult<T>;
  } catch (error) {
    logServerError("freelancers", `${what} failed`, { userId }, error);
    return { error: "generic" };
  }
}
