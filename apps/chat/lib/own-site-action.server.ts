import { unstable_rethrow } from "next/navigation";
import { getLocale } from "next-intl/server";
import { openOwnSite, type ChatScope, type OwnSite } from "@workspace/chat-agent";
import { logServerError } from "@workspace/db/log";
import { createSharedRateLimiter } from "@workspace/redis";
import { redirect } from "@/i18n/navigation";
import { sessionUserId } from "./auth/session.server";
import { AuthUnreachable } from "./auth/unreachable.lib";

/**
 * What every action starts with. The person comes from the session, and a
 * website's id from the page is only looked up among their own (`openOwnSite`).
 */

export type Common = "signed_out" | "rate_limited" | "unavailable" | "not_found" | "generic";
export type Failed<E = never> = { ok: false; error: Common | E };

export const TEN_MINUTES = 10 * 60_000;
type Limiter = Pick<ReturnType<typeof createSharedRateLimiter>, "consume">;
const actions = createSharedRateLimiter({ name: "chat-setup", limit: 120, windowMs: TEN_MINUTES });

export async function asUser<T>(what: string, work: (userId: string) => Promise<T>, more?: Limiter): Promise<T | Failed> {
  try {
    const userId = await sessionUserId();
    if (!userId) return { ok: false, error: "signed_out" };
    if (!(await actions.consume(userId)).ok || (more && !(await more.consume(userId)).ok)) return { ok: false, error: "rate_limited" };
    return await work(userId);
  } catch (error) {
    unstable_rethrow(error);
    logServerError("store-chat", `${what} failed`, {}, error);
    return { ok: false, error: error instanceof AuthUnreachable ? "unavailable" : "generic" };
  }
}

export const onOwnSite = <T>(what: string, siteId: string, work: (scope: ChatScope, site: OwnSite) => Promise<T>, more?: Limiter) =>
  asUser(
    what,
    async (userId): Promise<T | Failed> => {
      const site = await openOwnSite(userId, String(siteId));
      return site ? work(site.scope, site) : { ok: false, error: "not_found" };
    },
    more,
  );

export const go = async (href: string) => redirect({ href, locale: await getLocale() });
