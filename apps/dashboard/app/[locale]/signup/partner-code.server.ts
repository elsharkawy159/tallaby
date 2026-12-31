import { cookies, headers } from "next/headers";
import type { User } from "@supabase/supabase-js";
import { logServerError } from "@workspace/db/log";
import { getClientIp } from "@workspace/lib/http/client-ip";
import { REFERRAL_COOKIE, signupReferral, type PartnerCodeCheck } from "@workspace/lib/referrals";
import { isLinkCode } from "@workspace/lib/referrals/server";
import { createSharedRateLimiter } from "@workspace/redis";

// One limit with tallaby.com's sign-up.
const limiter = createSharedRateLimiter({ name: "partner-code", limit: 60, windowMs: 10 * 60_000 });

/** For the code field of the store form (F-202d): only whether a code exists, never whose it is. The sign-up decides again by itself. */
export async function askPartnerCode(code: unknown): Promise<PartnerCodeCheck> {
  try {
    if (!(await limiter.consume(getClientIp(await headers()) ?? "unknown")).ok) return "unchecked";
    return (await isLinkCode(code)) ? "known" : "unknown";
  } catch (error) {
    logServerError("referrals", "a partner code was not checked", {}, error);
    return "unchecked";
  }
}

/**
 * The code that will count if they leave the field alone, while it works: typed on tallaby.com,
 * else of the link that brought them. None after an emptied field, or when one can't be checked.
 */
export async function savedPartnerCode(user: Pick<User, "user_metadata">): Promise<{ code: string; contact: boolean } | null> {
  const { typedCodes, referralCode, contact } = signupReferral({ metadata: user.user_metadata, cookie: (await cookies()).get(REFERRAL_COOKIE)?.value });
  for (const code of [...typedCodes, referralCode]) {
    if (!code) return null;
    const answer = await askPartnerCode(code);
    if (answer === "known") return { code, contact: contact !== undefined && "code" in contact && contact.code === code };
    if (answer === "unchecked") return null;
  }
  return null;
}
