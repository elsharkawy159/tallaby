import { after, type NextRequest, NextResponse } from "next/server";
import { requestOrigin } from "@workspace/lib/http/request-origin";
import { noteSignIn } from "@workspace/lib/notifications/server";
import { localePath, resolveLocale } from "@/i18n/routing";
import { findEmployee } from "@/lib/auth/link-employee.server";
import { landingPage, nextPath, RESET_FROM_INVITATION, SIDE_COOKIE } from "@/lib/auth/next-path.lib";
import { createClient } from "@/supabase/server";

/**
 * Where Google and the emails (confirm, new password) come back. It only turns
 * the code into a session. It never opens an employee's invitation (`openInvitation` does, with its token), and
 * never reads or writes sellers, stores or wallets: a partner is a plain account, and a seller who signs in here
 * stays as they were.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const locale = resolveLocale(params.get("locale"));
  const go = (path: string) => NextResponse.redirect(`${requestOrigin(request)}${localePath(path, locale)}`);

  const next = nextPath(params.get("next"));
  const reset = next === "/reset-password" || next === RESET_FROM_INVITATION;
  // Signing in by hand still leads where the link was going. The overview needs no saying.
  const signIn = (notice: "link" | "sign_in") => go(`/login?${new URLSearchParams({ notice, ...(next === "/overview" || reset ? {} : { next }) })}`);
  const code = params.get("code");
  // A confirmation email that was sent again comes back without a code: the email is confirmed, they still sign in.
  if (!code) return signIn(params.has("error_code") ? "link" : "sign_in");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (!error) {
    if (!reset) noteSignIn(after, "partners", data.user.id);
    return go(landingPage(next, request.cookies.get(SIDE_COOKIE)?.value, await findEmployee(data.user.id)));
  }
  // The link works only in the browser that asked for it. A confirmed email can still sign in from here.
  return signIn(reset ? "link" : "sign_in");
}
