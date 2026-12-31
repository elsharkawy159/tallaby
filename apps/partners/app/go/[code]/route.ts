import { type NextRequest, NextResponse } from "next/server";
import { logServerError } from "@workspace/db/log";
import { getClientIp } from "@workspace/lib/http/client-ip";
import { cleanLinkSource, normalizeReferralCode } from "@workspace/lib/referrals";
import { isLinkCode } from "@workspace/lib/referrals/server";
import { SALES_CODE_RE } from "@workspace/lib/sales";
import { mainSiteOrigin } from "@workspace/lib/storefront/platform-hosts";
import { createSharedRateLimiter } from "@workspace/redis";

const limiter = createSharedRateLimiter({ name: "partner-go", limit: 120, windowMs: 10 * 60_000 });

/** A code of a partner or an employee, by its shape. Nothing else of the address ever goes on. */
function codeOf(raw: string): string | null {
  const code = raw.trim().toUpperCase();
  return normalizeReferralCode(code) ?? (SALES_CODE_RE.test(code) ? code : null);
}

/** An unknown code opens tallaby.com without one. When we can't ask, it goes along: the sign-up checks it again. */
async function works(code: string, request: NextRequest): Promise<boolean> {
  try {
    if (!(await limiter.consume(getClientIp(request.headers) ?? "unknown")).ok) return true;
    return await isLinkCode(code);
  } catch (error) {
    logServerError("referrals", "a shared link's code was not checked", {}, error);
    return true;
  }
}

/**
 * The link partners and employees share (ROADMAP.md F-202d): always to tallaby.com's own
 * front page, with the code and the link's source name (`l`). tallaby.com remembers the code and
 * counts the visit once its page has loaded.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const to = new URL("/", mainSiteOrigin());
  const code = codeOf((await params).code);
  if (code && (await works(code, request))) {
    to.searchParams.set("ref", code);
    const source = cleanLinkSource(request.nextUrl.searchParams.get("l"));
    if (source) to.searchParams.set("l", source);
  }
  return NextResponse.redirect(to, { status: 307, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}
