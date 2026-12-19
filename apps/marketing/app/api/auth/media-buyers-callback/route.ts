import { type NextRequest, NextResponse } from "next/server";
import { requestOrigin } from "@workspace/lib/http/request-origin";
import { MEDIA_BUYER_AUTH_ERROR_PARAM, mediaBuyersReturnPath } from "@/components/marketing/media-buyers/media-buyers.lib";
import { createClient } from "@/supabase/server";

/**
 * Sign-in callback of tallaby.com/media-buyers (Google and email link). It only
 * turns the code into a session and sends the visitor back to the page. It
 * never reads or writes sellers, stores or wallets (unlike signup-callback):
 * a media buyer is a plain Supabase user, and a seller who signs in here stays
 * exactly as they were. The return path is built from a fixed list, never from
 * a client-sent URL.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const origin = requestOrigin(request);
  const back = mediaBuyersReturnPath(searchParams.get("locale"));
  const code = searchParams.get("code");
  if (!code) return NextResponse.redirect(`${origin}${back}?${MEDIA_BUYER_AUTH_ERROR_PARAM}=1`);
  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(`${origin}${back}?${MEDIA_BUYER_AUTH_ERROR_PARAM}=1`);
  return NextResponse.redirect(`${origin}${back}#profile`);
}
