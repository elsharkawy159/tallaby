import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { type NextRequest, NextResponse } from "next/server";
import { requestOrigin } from "@workspace/lib/http/request-origin";
import { exchangeGoogleCode } from "@workspace/lib/integrations";
import { canUseGoogleSheets, nonceMatches, saveGoogleSheetsConnection, verifyOAuthState } from "@workspace/lib/integrations/server";
import { isAccessError, requireStore } from "@/lib/auth/require-seller.server";
import {
  GOOGLE_OAUTH_COOKIE_PATH,
  GOOGLE_OAUTH_NONCE_COOKIE,
  googleOAuthClient,
} from "@/lib/integrations/google-oauth.server";
import { LOCALE_COOKIE } from "@/i18n/config";
import { savedLocaleHref } from "@/lib/i18n/saved-locale-href.lib";

/**
 * Google OAuth callback for the Sheets app (PLAN.md P7-06). Accepted only
 * when the signed state is valid and unexpired, its nonce matches this
 * browser's httpOnly cookie, the session user still OWNS the store the state
 * names (owner only, F-09d: never a staff member's own Google account) and is
 * the user who started it. The refresh token is encrypted before it is stored and never
 * logged. 404 when the Google OAuth env is not configured.
 */
export async function GET(request: NextRequest) {
  const client = googleOAuthClient(requestOrigin(request));
  if (!client) return new NextResponse("Not found", { status: 404 });

  const params = request.nextUrl.searchParams;
  const state = verifyOAuthState(params.get("state"));
  const nonce = request.cookies.get(GOOGLE_OAUTH_NONCE_COOKIE)?.value;

  const finish = (path: string) => {
    // Back in the seller's saved language (this handler has no locale segment).
    const response = NextResponse.redirect(new URL(savedLocaleHref(path, request.cookies.get(LOCALE_COOKIE)?.value), requestOrigin(request)));
    response.cookies.set(GOOGLE_OAUTH_NONCE_COOKIE, "", { path: GOOGLE_OAUTH_COOKIE_PATH, maxAge: 0 });
    return response;
  };

  if (!state || !nonceMatches(state.nonce, nonce)) return finish("/?google=invalid");
  // App Center › Google Sheets › Settings, where the result toast shows (F-93).
  const appsPath = `/stores/${state.storeId}/apps/google-sheets/settings`;

  try {
    // The owner only, and the same user who started it.
    const { seller, store } = await requireStore(state.storeId, { forWrite: true });
    if (seller.sellerId !== state.sellerId || seller.userId !== state.userId) return finish("/?google=invalid");

    const code = params.get("code");
    // Denied consent (error=access_denied) or a missing code.
    if (!code || params.get("error") || code.length > 2048) return finish(`${appsPath}?google=cancelled`);

    // The plan can end between start and here: the code is left to expire, no token is made (F-204).
    if (!(await canUseGoogleSheets(seller.sellerId, store.id))) return finish(`${appsPath}?google=needsPlan`);

    const grant = await exchangeGoogleCode(client, code);
    if (!grant.ok) return finish(`${appsPath}?google=failed`);

    const saved = await saveGoogleSheetsConnection(seller.sellerId, seller.userId, store.id, {
      refreshToken: grant.data.refreshToken,
      scopes: grant.data.scopes,
    });
    if (!saved.success) return finish(`${appsPath}?google=failed`);

    revalidateDashboardPath(appsPath);
    revalidateDashboardPath(`/stores/${state.storeId}/apps`);
    return finish(`${appsPath}?google=connected`);
  } catch (error) {
    if (isAccessError(error)) return finish("/?google=invalid");
    console.error("[google-sheets] callback failed", (error as Error)?.name);
    return finish(`${appsPath}?google=failed`);
  }
}
