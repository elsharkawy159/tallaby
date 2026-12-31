import { type NextRequest, NextResponse } from "next/server";
import { logServerError } from "@workspace/db/log";
import { requestOrigin } from "@workspace/lib/http/request-origin";
import { getTeamMember } from "@workspace/lib/sales/server";
import { localePath, resolveLocale } from "@/i18n/routing";
import { landingPage, SIDE_COOKIE } from "@/lib/auth/next-path.lib";
import { createClient } from "@/supabase/server";

/**
 * Where proxy.ts sends somebody who is signed in, opens the site and was last in the team
 * (F-202d). It leads on to /team only while they work here. A page can't do this: its
 * redirect is streamed, and the browser repeats it at the next visit to that page.
 */
export async function GET(request: NextRequest) {
  // Read before anything else: Next then knows not to run this while building.
  const locale = resolveLocale(request.nextUrl.searchParams.get("locale"));
  const path = landingPage(null, request.cookies.get(SIDE_COOKIE)?.value, await signedInMember());
  return NextResponse.redirect(`${requestOrigin(request)}${localePath(path, locale)}`, { headers: { "Cache-Control": "private, no-store" } });
}

/** Any trouble leads to the overview, which says what is wrong. */
async function signedInMember() {
  try {
    const { data } = await (await createClient()).auth.getClaims();
    return data?.claims?.sub ? await getTeamMember(data.claims.sub) : null;
  } catch (error) {
    logServerError("sales", "finding the last side failed", {}, error);
    return null;
  }
}
