import { NextResponse, type NextRequest } from "next/server";
import { logServerError } from "@workspace/db/log";
import { getClientIp } from "@workspace/lib/http/client-ip";
import { AFFILIATE_COOKIE, decodeAffiliateCookie, encodeAffiliateCookie, isSameVisit, parseAffiliateCode } from "@workspace/lib/store-affiliates";
import { openAffiliateLink } from "@workspace/lib/store-affiliates/server";
import { createSharedRateLimiter } from "@workspace/redis";
import { getCartScope } from "@/lib/storefront.server";

const limiter = createSharedRateLimiter({ name: "affiliate-visit", limit: 30, windowMs: 10 * 60_000 });

/** Always the same answer, so nobody can test which codes exist by its status. */
const done = () => new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });

/**
 * A shopper opened an affiliate's link on a store (0237, ROADMAP.md F-199). The store comes from the
 * host, never the body. The last link opened wins; opening it again within a day keeps the first
 * visit's time and isn't counted twice.
 */
export async function POST(request: NextRequest) {
  try {
    if (request.headers.get("sec-fetch-site") === "cross-site") return done();
    const body = (await request.json().catch(() => null)) as { code?: unknown } | null;
    const code = parseAffiliateCode(body?.code);
    const scope = code ? await getCartScope() : null;
    if (!code || !scope) return done();

    const now = Date.now();
    const previous = decodeAffiliateCookie(request.cookies.get(AFFILIATE_COOKIE)?.value);
    if (isSameVisit(previous, code, now)) return done();
    const { ok } = await limiter.consume(getClientIp(request.headers) ?? "unknown");
    // Over the limit the link still works for the shopper; it only stops adding to the count.
    const affiliate = await openAffiliateLink({ storeId: scope.storeId, code, count: ok });
    if (!affiliate) return done();

    const response = done();
    response.cookies.set(AFFILIATE_COOKIE, encodeAffiliateCookie({ code, at: now }), {
      maxAge: affiliate.cookieDays * 86_400,
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
    return response;
  } catch (error) {
    logServerError("affiliates", "visit not saved", {}, error);
    return done();
  }
}
