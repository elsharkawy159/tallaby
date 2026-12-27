import { NextResponse, type NextRequest } from "next/server";
import { resolveCartReminderTarget } from "@workspace/lib/cart-reminders/link";

const NO_STORE = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };

/**
 * The button of a WhatsApp cart reminder: `https://tallaby.com/wa/c/<token>`
 * (ROADMAP.md F-158). The token is a signed reminder id (ORDER_ACCESS_SECRET, 7
 * days). It redirects to the cart on the store's own host. A bad or expired
 * token is a plain 404. Never cached.
 */
export async function GET(_request: NextRequest, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  let target: string | null = null;
  try {
    target = await resolveCartReminderTarget(decodeURIComponent(token));
  } catch (error) {
    console.error("cart reminder link: lookup failed", (error as Error)?.name);
  }
  if (!target) return new NextResponse(null, { status: 404, headers: NO_STORE });
  return NextResponse.redirect(target, { status: 302, headers: NO_STORE });
}
