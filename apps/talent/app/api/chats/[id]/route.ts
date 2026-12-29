import type { NextRequest } from "next/server";
import { getTalentChat } from "@workspace/lib/freelancers/server";
import { privateJson } from "@/lib/private-json.server";

/** One conversation: messages `after` a number (the new ones) or `before` one (older ones). */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const seq = (name: string) => {
    const value = Number(request.nextUrl.searchParams.get(name) || NaN);
    return Number.isInteger(value) && value >= 0 && value < 2 ** 31 ? value : undefined;
  };
  return privateJson("chat read", (userId) => getTalentChat(userId, id, { after: seq("after"), before: seq("before") }));
}
