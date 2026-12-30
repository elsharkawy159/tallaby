import { NextResponse, type NextRequest } from "next/server";
import { logServerError } from "@workspace/db/log";
import { openFile, openOwnFile } from "@workspace/lib/careers/server";
import { createSharedRateLimiter } from "@workspace/redis";
import { currentAccess, currentCandidate } from "@/lib/auth/session.server";

const opens = createSharedRateLimiter({ name: "careers-file-open", limit: 200, windowMs: 60 * 60_000 });
const NO_STORE = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

/** Sends the team, or the applicant whose file it is (`?own=1`), to a link that lives a minute. Everyone else gets a 404. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const gone = () => new NextResponse("Not found", { status: 404, headers: NO_STORE });
  try {
    const { id } = await params;
    const own = request.nextUrl.searchParams.get("own") === "1";
    const candidate = own ? await currentCandidate() : null;
    const access = own ? null : await currentAccess();
    const who = candidate?.id ?? access?.userId;
    if (!who || !(await opens.consume(who)).ok) return gone();
    const url = candidate ? await openOwnFile(candidate.id, id) : access && (await openFile(access, id));
    return url ? NextResponse.redirect(url, { headers: NO_STORE }) : gone();
  } catch (error) {
    logServerError("careers", "file not opened", {}, error);
    return gone();
  }
}
