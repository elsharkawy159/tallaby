import { type NextRequest, NextResponse } from "next/server";
import { requestOrigin } from "@workspace/lib/http/request-origin";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";
import { SELECTED_STORE_COOKIE } from "@/lib/stores/current-store.server";
import { safeNextPath } from "@/lib/stores/open-store.lib";
import { findSelectableStore, selectedStoreCookieOptions } from "@/lib/stores/select-store.server";

const NO_STORE = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

/**
 * Opens an account-level page (/orders, /coupons, /marketing/…) for one store
 * (docs/dashboard-ux-map.md §5.1 B1, B3): selects the store in the sidebar's
 * `tallaby_store` cookie, exactly like the store switcher, then redirects to
 * `?next=` (a same-site dashboard path, already locale-prefixed by the link).
 * The seller comes from the session only; a store that isn't one of theirs (or
 * is archived) leaves the cookie unchanged (CLAUDE.md rule 5). Navigation
 * preference only: nothing is written but the cookie.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const next = safeNextPath(request.nextUrl.searchParams.get("next"));
  const response = NextResponse.redirect(new URL(next, requestOrigin(request)), { status: 303, headers: NO_STORE });

  let sellerId: string;
  try {
    sellerId = (await requireSeller()).sellerId;
  } catch (error) {
    // Signed out or not a seller: the page itself sends them to log in.
    if (isAccessError(error)) return response;
    throw error;
  }

  const store = await findSelectableStore(sellerId, storeId);
  if (store) response.cookies.set(SELECTED_STORE_COOKIE, store.id, selectedStoreCookieOptions());
  return response;
}
