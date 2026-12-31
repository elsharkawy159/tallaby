import type { NextRequest } from "next/server";
import { stopFrom } from "@/lib/invites/stop-invites.server";

const HEADERS = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };
const STATUS = { done: 200, invalid: 404, busy: 429, failed: 500 } as const;

type Context = { params: Promise<{ token: string }> };

/** The mail app's own "Unsubscribe" button: the List-Unsubscribe header of an invite email (RFC 8058). */
export async function POST(request: NextRequest, { params }: Context) {
  return new Response(null, { status: STATUS[await stopFrom((await params).token, request.headers)], headers: HEADERS });
}

/** A mail app that opens the address instead: the page asks first, in the language of the email. Scanners open links too, so this changes nothing. */
export async function GET(request: NextRequest, { params }: Context) {
  const { token } = await params;
  const prefix = new URL(request.url).searchParams.get("lang") === "en" ? "/en" : "";
  return new Response(null, { status: 303, headers: { ...HEADERS, Location: /^[\w-]+$/.test(token) ? `${prefix}/invite/stop/${token}` : "/" } });
}
