import { NextResponse, type NextRequest } from "next/server";
import { openTalentFile } from "@workspace/lib/freelancers/server";
import { sessionUserId } from "@/lib/auth/session.server";

const refuse = (status: number) => new NextResponse(null, { status, headers: { "Cache-Control": "private, no-store" } });

/** A private file: checks the person, then leads to a link that works for 5 minutes. The browser keeps it for less, so a conversation doesn't ask twice for a picture. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const [userId, { id }] = await Promise.all([sessionUserId(), params]);
  if (!userId) return refuse(401);
  const url = await openTalentFile(userId, id);
  return url ? NextResponse.redirect(url, { status: 303, headers: { "Cache-Control": "private, max-age=240", Vary: "Cookie", "Referrer-Policy": "no-referrer" } }) : refuse(404);
}
