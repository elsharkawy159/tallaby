import { NextResponse, type NextRequest } from "next/server";
import { requestOrigin } from "@workspace/lib/http/request-origin";
import { parseNotificationIds } from "@workspace/lib/notifications";
import { markSellerNotificationsRead } from "@workspace/lib/notifications/server";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";
import { sellerBellUnreadCount } from "@/lib/notifications/seller-bell.server";

/**
 * Marks the signed-in seller's bell rows read: `{ ids: [uuid, ...] }` or
 * `{ all: true }`. Called by the dashboard and its service worker when a push
 * is tapped or the bell is opened, so every device shows the same unread
 * count. The seller comes from the cookie session only; ids of another seller
 * match nothing. Same-origin only (CSRF): a cookie-carrying request from
 * another site is refused. Answers `{ ok: true, unreadCount }` with the
 * bell's own count (sellerBellUnreadCount).
 *
 * proxy.ts's matcher skips `api/`, so a signed-out call gets a JSON 401 here,
 * never a redirect to the login page.
 */

const MAX_BODY_BYTES = 4096;

type ReadResponse = { ok: true; unreadCount: number } | { ok: false; error: "unauthorized" | "forbidden" | "invalid" };

const fail = (error: "unauthorized" | "forbidden" | "invalid", status: number) =>
  NextResponse.json<ReadResponse>({ ok: false, error }, { status, headers: { "Cache-Control": "no-store" } });

/**
 * A browser request from this app: `Sec-Fetch-Site` (set by the browser, a
 * page can't forge it) must say same-origin; without it, `Origin` must be this
 * app's public origin. A request with neither is refused.
 */
function isSameOriginRequest(request: NextRequest): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === requestOrigin(request);
  } catch {
    return false;
  }
}

function parseBody(raw: string): { ids?: string[] } | null {
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const { ids, all } = body as { ids?: unknown; all?: unknown };
  if (all === true && ids === undefined) return {};
  if (all !== undefined) return null;
  const parsed = parseNotificationIds(ids);
  return parsed ? { ids: parsed } : null;
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return fail("forbidden", 403);

  let sellerId: string;
  try {
    sellerId = (await requireSeller()).sellerId;
  } catch (error) {
    if (!isAccessError(error)) throw error;
    return error.code === "unauthorized" ? fail("unauthorized", 401) : fail("forbidden", 403);
  }

  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return fail("invalid", 413);
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return fail("invalid", 413);
  const body = parseBody(raw);
  if (!body) return fail("invalid", 400);

  await markSellerNotificationsRead(sellerId, body.ids);
  const unreadCount = await sellerBellUnreadCount(sellerId);
  return NextResponse.json<ReadResponse>({ ok: true, unreadCount }, { headers: { "Cache-Control": "no-store" } });
}
