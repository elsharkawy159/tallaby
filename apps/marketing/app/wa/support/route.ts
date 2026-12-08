import { NextResponse } from "next/server";
import { SUPPORT_WHATSAPP_URL } from "@workspace/lib/support/contact";

export const dynamic = "force-static";

/**
 * The WhatsApp "Contact support" button: `https://tallaby.com/wa/support`
 * (ROADMAP.md F-138, docs/whatsapp.md §11). A template URL button is fixed at
 * approval, and Meta may refuse one that points at wa.me itself, so the button
 * opens our own domain and this redirects to Tallaby's support chat.
 */
export function GET() {
  return NextResponse.redirect(SUPPORT_WHATSAPP_URL, {
    status: 302,
    headers: { "Cache-Control": "public, max-age=3600", "X-Robots-Tag": "noindex, nofollow" },
  });
}
