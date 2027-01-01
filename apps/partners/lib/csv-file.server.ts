/** The answers of the routes that give somebody of the sales team a spreadsheet (ROADMAP.md F-202d). Server-only. */
import { NextResponse } from "next/server";
import { logServerError } from "@workspace/db/log";
import { getTeamMember, type TeamMember } from "@workspace/lib/sales/server";
import { toCsv } from "@workspace/lib/store-forms";
import { freshUserId } from "@/lib/auth/session.server";

const NO_STORE = { "Cache-Control": "private, no-store" };
type Csv = { name: string; head: Parameters<typeof toCsv>[0]; rows: Parameters<typeof toCsv>[1] };

/**
 * No layout stands before a route, so this asks who is signed in by itself. `make` gets somebody who
 * works here now; null from it, and everybody else, is a 404. Somebody paused, or who left, reads
 * their months on /team and has no other page. A failure says so, and nothing else.
 */
export async function csvFile(what: string, make: (member: TeamMember, userId: string) => Promise<Csv | null>): Promise<NextResponse> {
  try {
    const userId = await freshUserId();
    const member = userId ? await getTeamMember(userId) : null;
    const file = userId && member?.status === "active" ? await make(member, userId) : null;
    if (!file) return new NextResponse("Not found", { status: 404, headers: NO_STORE });
    return new NextResponse(toCsv(file.head, file.rows), { headers: { ...NO_STORE, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${file.name}.csv"` } });
  } catch (error) {
    logServerError("sales", `${what} failed`, {}, error);
    return new NextResponse("Unavailable", { status: 503, headers: NO_STORE });
  }
}
