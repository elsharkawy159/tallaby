import { NextResponse, type NextRequest } from "next/server";
import { findOutsideSite } from "@workspace/chat-agent";
import { frameAncestors } from "@/lib/frame-rules.lib";

/** Only the frame: which website may show it is known from its key, before the page is made. */
export async function proxy(request: NextRequest) {
  const site = await findOutsideSite(request.nextUrl.pathname.split("/")[2] ?? "");
  const response = NextResponse.next();
  response.headers.set("Content-Security-Policy", frameAncestors(site));
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

export const config = { matcher: ["/frame/:path*"] };
