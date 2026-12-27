import { type NextRequest, NextResponse } from "next/server";
import { requestOrigin } from "@workspace/lib/http/request-origin";
import { localePath, resolveLocale } from "@/i18n/routing";
import { nextPath } from "@/lib/auth/next-path.lib";
import { createClient } from "@/supabase/server";

/**
 * Where Google and the emails (confirm, new password) come back. It only turns
 * the code into a session. It never reads or writes sellers, stores or wallets:
 * a freelancer is a plain account, and a seller who signs in here stays as they were.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const locale = resolveLocale(params.get("locale"));
  const go = (path: string) => NextResponse.redirect(`${requestOrigin(request)}${localePath(path, locale)}`);

  const next = nextPath(params.get("next"));
  const code = params.get("code");
  // A confirmation email that was sent again comes back without a code: the email is confirmed, they still sign in.
  if (!code) return go(params.has("error_code") ? "/login?notice=link" : "/login?notice=sign_in");

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (!error) return go(next);
  // The link works only in the browser that asked for it. A confirmed email can still sign in from here.
  return go(next === "/reset-password" ? "/login?notice=link" : "/login?notice=sign_in");
}
