import { type NextRequest, NextResponse } from "next/server";
import { logServerError } from "@workspace/db/log";
import { getClientIp } from "@workspace/lib/http/client-ip";
import { normalizeReferralCode, parseReferralCookie, REFERRAL_COOKIE, type PartnerCodeCheck } from "@workspace/lib/referrals";
import { isPartnerCode } from "@workspace/lib/referrals/server";
import { createSharedRateLimiter } from "@workspace/redis";

// One limit with the dashboard's sign-up.
const limiter = createSharedRateLimiter({ name: "partner-code", limit: 60, windowMs: 10 * 60_000 });

async function check(raw: string, request: NextRequest): Promise<PartnerCodeCheck> {
  const code = normalizeReferralCode(raw);
  if (!code) return "unknown";
  try {
    if (!(await limiter.consume(getClientIp(request.headers) ?? "unknown")).ok) return "unchecked";
    return (await isPartnerCode(code)) ? "known" : "unknown";
  } catch (error) {
    logServerError("referrals", "a partner code was not checked", {}, error);
    return "unchecked";
  }
}

/**
 * For the code field of the sign-up dialog (ROADMAP.md F-202d). Without `code`: the code of the
 * link that brought this browser, while it works (its cookie can't be read by the page). With
 * one: only whether it exists, never whose it is. The sign-up decides again by itself.
 */
export async function GET(request: NextRequest) {
  const typed = request.nextUrl.searchParams.get("code");
  const link = typed === null ? parseReferralCookie(request.cookies.get(REFERRAL_COOKIE)?.value) : null;
  const body = typed !== null ? { check: await check(typed, request) } : { saved: link && (await check(link.code, request)) === "known" ? link.code : null };
  return NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });
}
