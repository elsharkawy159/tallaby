import { logServerError } from "@workspace/db/log";
import { getClientIp } from "@workspace/lib/http/client-ip";
import { stopInvites } from "@workspace/lib/sales/server";
import { createSharedRateLimiter } from "@workspace/redis";

/** `invalid`: there is no such link. `busy`: too many wrong ones from there. */
export type StopAnswer = "done" | "invalid" | "busy" | "failed";

// Only wrong links count: Gmail and others press the one-click button for many readers from a few addresses.
const limiter = createSharedRateLimiter({ name: "invite-stop", limit: 60, windowMs: 10 * 60_000 });

/** "Don't email me again" of an invite email, from its page or the mail app's own button (F-202d). Never says whose link it is. */
export async function stopFrom(token: unknown, headers: Headers): Promise<StopAnswer> {
  try {
    if (typeof token === "string" && (await stopInvites(token))) return "done";
    return (await limiter.consume(getClientIp(headers) ?? "unknown")).ok ? "invalid" : "busy";
  } catch (error) {
    logServerError("sales", "an opt-out of invites was not saved", {}, error);
    return "failed";
  }
}
