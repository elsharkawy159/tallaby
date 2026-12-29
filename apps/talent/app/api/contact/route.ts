import { NextResponse, type NextRequest } from "next/server";
import { openDealWhatsapp, openJobWhatsapp } from "@workspace/lib/freelancers/server";
import { requestOrigin } from "@workspace/lib/http/request-origin";
import { isSameOriginRequest } from "@workspace/lib/http/same-origin";
import { createSharedRateLimiter } from "@workspace/redis";
import { localePath, LOCALE_COOKIE, resolveLocale } from "@/i18n/routing";
import { sessionUserId } from "@/lib/auth/session.server";

const HEADERS = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
const opens = createSharedRateLimiter({ name: "talent-contact", limit: 20, windowMs: 60 * 60_000 });

/**
 * The WhatsApp buttons of a job and of an accepted proposal (ROADMAP.md
 * F-189d). A form posts here into a new tab, so no page holds a number, and no
 * link prefetch or other site can open one. The person comes from the session.
 */
export async function POST(request: NextRequest) {
  const refuse = (status: number) => new NextResponse(null, { status, headers: HEADERS });
  const open = (url: string | URL) => NextResponse.redirect(url, { status: 303, headers: HEADERS });
  const page = (path: string) => open(new URL(localePath(path, resolveLocale(request.cookies.get(LOCALE_COOKIE)?.value)), requestOrigin(request)));

  if (!isSameOriginRequest(request)) return refuse(403);
  const form = await request.formData().catch(() => null);
  const field = (name: string) => {
    const value = form?.get(name);
    return typeof value === "string" ? value : "";
  };
  const about = field("about");
  if (about !== "job" && about !== "proposal") return refuse(400);

  const userId = await sessionUserId();
  if (!userId) return page("/login");
  if (!(await opens.consume(userId)).ok) return page("/jobs?notice=busy");
  const result = await (about === "job" ? openJobWhatsapp : openDealWhatsapp)(userId, field("id"), field("message"));
  return result.success ? open(result.url) : page("/jobs?notice=gone");
}
