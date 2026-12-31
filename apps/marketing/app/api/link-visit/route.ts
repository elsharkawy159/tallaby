import { after, NextResponse } from "next/server";
import { logServerError } from "@workspace/db/log";
import { getClientNetwork } from "@workspace/lib/http/client-ip";
import { recordLinkVisit } from "@workspace/lib/referrals/server";
import { createSharedRateLimiter, hashIdentity, redisKey, withRedis } from "@workspace/redis";

const limiter = createSharedRateLimiter({ name: "link-visit", limit: 30, windowMs: 10 * 60_000 });
const MAX_BODY = 1_000;
/** A Cairo day, and the hour its clocks may move. */
const SEEN_SECONDS = 25 * 3600;

/** Always the same answer at once, so nobody can test here which codes exist. */
const done = () => new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });

/** Without Redis, this process remembers who came today. */
const seen = new Map<string, number>();
const MAX_SEEN = 20_000;
function firstInMemory(key: string): boolean {
  const now = Date.now();
  const until = seen.get(key);
  if (until !== undefined && until > now) return false;
  if (seen.size >= MAX_SEEN) seen.delete(seen.keys().next().value!);
  seen.delete(key);
  seen.set(key, now + SEEN_SECONDS * 1000);
  return true;
}

/** Who came is kept for a day, as a hash with our secret in it, and never beside the number. */
const isFirst = (visitor: string) => (codeAndDay: string) => {
  const key = hashIdentity(`${codeAndDay}:${visitor}`);
  return withRedis(
    async (redis) => (await redis.set(redisKey("link-visit", key), "1", "EX", SEEN_SECONDS, "NX")) === "OK",
    () => firstInMemory(key),
  );
};

/**
 * A page of tallaby.com that was opened by the link of a partner or an employee, once it has
 * loaded (ROADMAP.md F-202d): programs that only read the link aren't counted.
 */
export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return done();
  if (Number(request.headers.get("content-length")) > MAX_BODY) return done();
  // Checked again: the header may be missing or wrong.
  const text = await request.text().catch(() => "");
  if (!text || text.length > MAX_BODY) return done();
  const visitor = getClientNetwork(request.headers);
  after(async () => {
    try {
      const body = JSON.parse(text) as { code?: unknown; source?: unknown } | null;
      if (!body?.code || !(await limiter.consume(visitor)).ok) return;
      await recordLinkVisit({ code: body.code, source: body.source, first: isFirst(visitor) });
    } catch (error) {
      if (!(error instanceof SyntaxError)) logServerError("referrals", "a link's visit was not counted", {}, error);
    }
  });
  return done();
}
