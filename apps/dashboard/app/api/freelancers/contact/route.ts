import { NextResponse, type NextRequest } from "next/server";
import { requestOrigin } from "@workspace/lib/http/request-origin";
import { LOCALE_COOKIE } from "@/i18n/config";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";
import { contactWithinLimit } from "@/lib/freelancers/contact.server";
import { isSameOriginRequest } from "@/lib/http/same-origin.server";
import { savedLocaleHref } from "@/lib/i18n/saved-locale-href.lib";

const HEADERS = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

/**
 * The WhatsApp and Telegram buttons on the Freelancers pages (ROADMAP.md F-182).
 * A form posts here into a new tab, so no page holds a number and no link
 * prefetch or other site can record a contact. The seller comes from the
 * session; the message is the seller's own and opens in WhatsApp for editing.
 * Phone and email go through `revealContactAction`.
 */
export async function POST(request: NextRequest) {
  const refuse = (status: number) => new NextResponse(null, { status, headers: HEADERS });
  const open = (url: string | URL) => NextResponse.redirect(url, { status: 303, headers: HEADERS });
  const page = (href: string) => open(new URL(savedLocaleHref(href, request.cookies.get(LOCALE_COOKIE)?.value), requestOrigin(request)));

  if (!isSameOriginRequest(request)) return refuse(403);
  const form = await request.formData().catch(() => null);
  const field = (name: string) => {
    const value = form?.get(name);
    return typeof value === "string" ? value : "";
  };
  const channel = field("channel");
  if (channel !== "whatsapp" && channel !== "telegram") return refuse(400);

  let sellerId: string;
  try {
    sellerId = (await requireSeller()).sellerId;
  } catch (error) {
    if (!isAccessError(error)) throw error;
    return page(error.code === "no_seller" ? "/signup" : "/login");
  }

  const result = await contactWithinLimit(sellerId, {
    freelancerId: field("freelancerId"),
    serviceId: field("serviceId") || null,
    channel,
    message: field("message"),
  });
  if (result.success) return open(result.url);
  return page(`/freelancers?notice=${result.error === "busy" ? "busy" : "gone"}`);
}
