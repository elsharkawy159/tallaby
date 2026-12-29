import { NextResponse } from "next/server";
import { logServerError } from "@workspace/db/log";
import { sessionUserId } from "./auth/session.server";

export const PRIVATE_HEADERS = { "Cache-Control": "private, no-store" };

/** One person's own data for a page that is already open. The id comes from the session; `null` is "not theirs or not there". */
export async function privateJson<T>(what: string, read: (userId: string) => Promise<T | null>): Promise<NextResponse> {
  const answer = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: PRIVATE_HEADERS });
  const userId = await sessionUserId();
  if (!userId) return answer(null, 401);
  try {
    const data = await read(userId);
    return data === null ? answer(null, 404) : answer(data);
  } catch (error) {
    logServerError("freelancers", `${what} failed`, { userId }, error);
    return answer(null, 500);
  }
}
