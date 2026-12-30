import { unstable_rethrow } from "next/navigation";
import { logServerError } from "@workspace/db/log";
import type { Access } from "@workspace/lib/careers";
import type { CareersError, Result } from "@workspace/lib/careers/server";
import { createSharedRateLimiter } from "@workspace/redis";
import { currentAccess } from "./auth/session.server";

export type TeamActionError = CareersError | "signed_out" | "rate_limited" | "generic";
export type TeamResult<T extends object = object> = ({ ok: true } & T) | { ok: false; error: TeamActionError };

const actions = createSharedRateLimiter({ name: "careers-team-action", limit: 400, windowMs: 10 * 60_000 });

/** Runs one thing for the team member who is signed in. Who they are and what they may do is read again each time, never taken from the page. */
export async function teamAction<T extends object>(what: string, work: (access: Access) => Promise<Result<T>>): Promise<TeamResult<T>> {
  try {
    const access = await currentAccess();
    if (!access) return { ok: false, error: "signed_out" };
    if (!(await actions.consume(access.userId)).ok) return { ok: false, error: "rate_limited" };
    return await work(access);
  } catch (error) {
    unstable_rethrow(error);
    logServerError("careers", `${what} failed`, {}, error);
    return { ok: false, error: "generic" };
  }
}
