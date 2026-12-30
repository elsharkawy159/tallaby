import { NextResponse, type NextRequest } from "next/server";
import { getLocale } from "next-intl/server";
import { logServerError } from "@workspace/db/log";
import { calendarFile, interviewEvent, say } from "@workspace/lib/careers";
import { getInterview, getOwnInterview } from "@workspace/lib/careers/server";
import { careersOrigin } from "@workspace/lib/storefront/platform-hosts";
import { createSharedRateLimiter } from "@workspace/redis";
import { getPathname } from "@/i18n/navigation";
import { currentAccess, currentCandidate } from "@/lib/auth/session.server";

const opens = createSharedRateLimiter({ name: "careers-calendar", limit: 100, windowMs: 60 * 60_000 });
const NO_STORE = { "Cache-Control": "private, no-store" };

/** An interview as a calendar file, for the team, or for the applicant it is with (`?own=1`). Everyone else gets a 404. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const gone = () => new NextResponse("Not found", { status: 404, headers: NO_STORE });
  try {
    const { id } = await params;
    const own = request.nextUrl.searchParams.get("own") === "1";
    const candidate = own ? await currentCandidate() : null;
    const access = own ? null : await currentAccess();
    const who = candidate?.id ?? access?.userId;
    if (!who || !(await opens.consume(who)).ok) return gone();
    const interview = candidate ? await getOwnInterview(candidate.id, id) : access && (await getInterview(access, id));
    if (!interview || interview.status === "cancelled") return gone();
    const locale = await getLocale();
    const url = `${careersOrigin()}${getPathname({ href: `${own ? "/my-applications" : "/team/applications"}/${interview.applicationId}`, locale })}`;
    return new NextResponse(calendarFile(interviewEvent(interview, say(interview.job, locale), url, locale, { cancelled: false }), Date.now()), {
      headers: { ...NO_STORE, "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'attachment; filename="interview.ics"', "X-Content-Type-Options": "nosniff" },
    });
  } catch (error) {
    logServerError("careers", "calendar file failed", {}, error);
    return gone();
  }
}
