import { cookies, headers } from "next/headers";
import type { User } from "@supabase/supabase-js";
import { logServerError } from "@workspace/db/log";
import { getClientIp } from "@workspace/lib/http/client-ip";
import { normalizeReferralCode, REFERRAL_COOKIE, signupReferral, type PartnerCodeCheck } from "@workspace/lib/referrals";
import { isPartnerCode } from "@workspace/lib/referrals/server";
import { createSharedRateLimiter } from "@workspace/redis";

// One limit with tallaby.com's sign-up.
const limiter = createSharedRateLimiter({ name: "partner-code", limit: 60, windowMs: 10 * 60_000 });

/** For the code field of the store form (F-202d): only whether a code exists, never whose it is. The sign-up decides again by itself. */
export async function askPartnerCode(code: unknown): Promise<PartnerCodeCheck> {
  if (!normalizeReferralCode(code)) return "unknown";
  try {
    if (!(await limiter.consume(getClientIp(await headers()) ?? "unknown")).ok) return "unchecked";
    return (await isPartnerCode(code)) ? "known" : "unknown";
  } catch (error) {
    logServerError("referrals", "a partner code was not checked", {}, error);
    return "unchecked";
  }
}

/** The code that would count now, while it works: typed on tallaby.com, or of the link that brought them. */
export async function savedPartnerCode(user: Pick<User, "user_metadata">): Promise<{ code: string; contact: boolean } | null> {
  const { referralCode, contact } = signupReferral({ metadata: user.user_metadata, cookie: (await cookies()).get(REFERRAL_COOKIE)?.value });
  if (!referralCode || (await askPartnerCode(referralCode)) !== "known") return null;
  return { code: referralCode, contact: contact !== undefined && "code" in contact && contact.code === referralCode };
}
