import { NextResponse, type NextRequest } from "next/server";
import { dashboardOnline } from "@workspace/redis";
import { getSessionUser } from "@/lib/auth/session.server";
import { isSameOriginRequest } from "@/lib/http/same-origin.server";

/**
 * "This person has the dashboard open", for the admin's live count
 * (ROADMAP.md F-215h; components/layout/online-beat.client.tsx). Who it is comes
 * from the session only, and nothing about anyone else is answered.
 */
export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return new NextResponse(null, { status: 403 });
  const user = await getSessionUser();
  if (!user) return new NextResponse(null, { status: 401 });
  await dashboardOnline.touch(user.id);
  return new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
